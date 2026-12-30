package solver

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"sync"
	"time"

	v1 "github.com/google/go-containerregistry/pkg/v1"
	"github.com/google/go-containerregistry/pkg/v1/empty"
	"github.com/google/go-containerregistry/pkg/v1/mutate"
	"github.com/google/go-containerregistry/pkg/v1/types"

	"github.com/hackclub/orchard/sprout/internal/oci"
	"github.com/hackclub/orchard/sprout/internal/state"
)

type ExportStats struct {
	PackedLayers int
	PackedBytes  int64
	Ms           int64
}

type Export struct {
	Compression string
	Level       int
}

func (s *Solver) blobFor(l *Layer, x Export) (*oci.Layer, bool, error) {
	if l.Base != nil {
		b := *l.Base
		switch b.Media {
		case types.DockerLayer:
			b.Media = types.OCILayer
		case types.DockerUncompressedLayer:
			b.Media = types.OCIUncompressedLayer
		}
		return &b, false, nil
	}
	kind := x.Compression
	unlock, err := s.o.State.Lock("blob-" + l.Key[:32])
	if err != nil {
		return nil, false, err
	}
	defer unlock()
	if b := l.Rec.Blob(kind); b != nil {
		if st, err := os.Stat(s.o.State.Abs(b.Path)); err == nil && st.Size() == b.Size {
			d, _ := v1.NewHash(b.Digest)
			u, _ := v1.NewHash(b.DiffID)
			return &oci.Layer{Digest: d, DiffIDv: u, SizeV: b.Size, Media: types.MediaType(b.Media), Path: s.o.State.Abs(b.Path), Dir: l.Dir}, false, nil
		}
	}
	if err := s.verifyRec(l.Rec); err != nil {
		s.o.State.Drop(l.Rec.Key)
		return nil, false, fmt.Errorf("%w (cache entry dropped, run the build again)", err)
	}
	tmpOut := s.o.State.BlobPath("pack-" + l.Key[:32])
	tp := time.Now()
	ol, err := oci.PackDir(l.Dir, tmpOut, kind, x.Level)
	if err != nil {
		return nil, false, err
	}
	if traceOn {
		fmt.Fprintf(s.o.Log, "trace pack %s %d bytes in %dms\n", l.CreatedBy, ol.SizeV, time.Since(tp).Milliseconds())
	}
	final := s.o.State.BlobPath(ol.Digest.String())
	if err := os.Rename(tmpOut, final); err != nil {
		return nil, false, err
	}
	ol.Path = final
	rel := final
	if r, err := relTo(s.o.State.Root, final); err == nil {
		rel = r
	}
	if err := s.o.State.SetBlob(l.Rec, kind, &state.Blob{Digest: ol.Digest.String(), DiffID: ol.DiffIDv.String(), Size: ol.SizeV, Media: string(ol.Media), Path: rel}); err != nil {
		return nil, false, err
	}
	return ol, true, nil
}

func (s *Solver) Assemble(snap *Snap, configJSON []byte, x Export) (v1.Image, ExportStats, error) {
	t0 := time.Now()
	s.packs.Wait()
	var stats ExportStats
	if snap.local != nil {
		return nil, stats, &Unsupported{Reasons: []string{"the build result is the raw context"}}
	}
	var cfg v1.ConfigFile
	if err := json.Unmarshal(configJSON, &cfg); err != nil {
		return nil, stats, fmt.Errorf("image config: %w", err)
	}
	type slot struct {
		l   *oci.Layer
		new bool
		err error
	}
	slots := make([]slot, len(snap.Layers))
	var wg sync.WaitGroup
	sem := make(chan struct{}, 4)
	for i, l := range snap.Layers {
		if l.Empty {
			continue
		}
		wg.Add(1)
		go func(i int, l *Layer) {
			defer wg.Done()
			sem <- struct{}{}
			defer func() { <-sem }()
			ol, isNew, err := s.blobFor(l, x)
			slots[i] = slot{ol, isNew, err}
		}(i, l)
	}
	wg.Wait()
	for _, sl := range slots {
		if sl.err != nil {
			return nil, stats, sl.err
		}
		if sl.new {
			stats.PackedLayers++
			stats.PackedBytes += sl.l.SizeV
		}
	}
	now := time.Now().UTC()
	var history []v1.History
	li := 0
	var layers []*oci.Layer
	var layerHist []v1.History
	for _, hst := range cfg.History {
		if hst.EmptyLayer {
			history = append(history, hst)
			continue
		}
		if li >= len(snap.Layers) {
			hst.EmptyLayer = true
			history = append(history, hst)
			continue
		}
		l := snap.Layers[li]
		li++
		if l.Empty {
			hst.EmptyLayer = true
			history = append(history, hst)
			continue
		}
		if hst.Created.IsZero() {
			hst.Created = v1.Time{Time: now}
		}
		history = append(history, hst)
		layers = append(layers, slots[li-1].l)
		layerHist = append(layerHist, hst)
	}
	for ; li < len(snap.Layers); li++ {
		l := snap.Layers[li]
		if l.Empty {
			continue
		}
		hst := v1.History{Created: v1.Time{Time: now}, CreatedBy: l.CreatedBy, Comment: "buildkit.exporter.image.v0"}
		history = append(history, hst)
		layers = append(layers, slots[li].l)
		layerHist = append(layerHist, hst)
	}
	cfg.History = nil
	cfg.RootFS = v1.RootFS{Type: "layers"}
	img := mutate.MediaType(empty.Image, types.OCIManifestSchema1)
	img = mutate.ConfigMediaType(img, types.OCIConfigJSON)
	adds := make([]mutate.Addendum, 0, len(layers))
	for i, l := range layers {
		adds = append(adds, mutate.Addendum{Layer: l.V1(), History: layerHist[i], MediaType: l.Media})
	}
	base, err := mutate.Append(img, adds...)
	if err != nil {
		return nil, stats, err
	}
	bcfg, err := base.ConfigFile()
	if err != nil {
		return nil, stats, err
	}
	out := cfg.DeepCopy()
	out.RootFS = bcfg.RootFS
	out.History = history
	final, err := mutate.ConfigFile(base, out)
	if err != nil {
		return nil, stats, err
	}
	stats.Ms = time.Since(t0).Milliseconds()
	return final, stats, nil
}

func relTo(root, p string) (string, error) {
	return filepath.Rel(root, p)
}
