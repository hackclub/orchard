package oci

import (
	"bufio"
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"hash"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"github.com/google/go-containerregistry/pkg/authn"
	"github.com/google/go-containerregistry/pkg/name"
	v1 "github.com/google/go-containerregistry/pkg/v1"
	"github.com/google/go-containerregistry/pkg/v1/remote"
	"github.com/google/go-containerregistry/pkg/v1/types"
	kgzip "github.com/klauspost/compress/gzip"
	"github.com/klauspost/compress/zstd"
	digest "github.com/opencontainers/go-digest"

	"github.com/hackclub/orchard/sprout/internal/failpoint"
	"github.com/hackclub/orchard/sprout/internal/fsx"
	"github.com/hackclub/orchard/sprout/internal/state"
)

type Store struct {
	State    *state.Store
	Keychain authn.Keychain
	Mirrors  bool

	mu    sync.Mutex
	locks map[string]*sync.Mutex

	pullerOnce sync.Once
	puller     *remote.Puller
}

func (s *Store) lock(k string) func() {
	s.mu.Lock()
	if s.locks == nil {
		s.locks = map[string]*sync.Mutex{}
	}
	m, ok := s.locks[k]
	if !ok {
		m = &sync.Mutex{}
		s.locks[k] = m
	}
	s.mu.Unlock()
	m.Lock()
	return m.Unlock
}

type Layer struct {
	Digest  v1.Hash
	DiffIDv v1.Hash
	SizeV   int64
	Media   types.MediaType
	Path    string
	Dir     string
}

type fileLayer struct{ l *Layer }

func (f fileLayer) Digest() (v1.Hash, error)            { return f.l.Digest, nil }
func (f fileLayer) DiffID() (v1.Hash, error)            { return f.l.DiffIDv, nil }
func (f fileLayer) Size() (int64, error)                { return f.l.SizeV, nil }
func (f fileLayer) MediaType() (types.MediaType, error) { return f.l.Media, nil }
func (f fileLayer) Compressed() (io.ReadCloser, error) {
	fh, err := os.Open(f.l.Path)
	if err != nil {
		return nil, err
	}
	st, err := fh.Stat()
	if err != nil {
		fh.Close()
		return nil, err
	}
	if st.Size() != f.l.SizeV {
		fh.Close()
		return nil, fmt.Errorf("blob %s is %d bytes on disk, expected %d", f.l.Digest, st.Size(), f.l.SizeV)
	}
	return fh, nil
}
func (f fileLayer) Uncompressed() (io.ReadCloser, error) {
	fh, err := os.Open(f.l.Path)
	if err != nil {
		return nil, err
	}
	return decompress(fh, f.l.Media)
}

func (l *Layer) V1() v1.Layer { return fileLayer{l} }

type rc struct {
	io.Reader
	close func() error
}

func (r rc) Close() error { return r.close() }

func decompress(f io.ReadCloser, mt types.MediaType) (io.ReadCloser, error) {
	br := bufio.NewReaderSize(f, 1<<20)
	magic, _ := br.Peek(4)
	if len(magic) == 4 && magic[0] == 0x28 && magic[1] == 0xb5 && magic[2] == 0x2f && magic[3] == 0xfd {
		d, err := zstd.NewReader(br)
		if err != nil {
			f.Close()
			return nil, err
		}
		return rc{d, func() error { d.Close(); return f.Close() }}, nil
	}
	if len(magic) >= 2 && magic[0] == 0x1f && magic[1] == 0x8b {
		g, err := kgzip.NewReader(br)
		if err != nil {
			f.Close()
			return nil, err
		}
		return rc{g, func() error { g.Close(); return f.Close() }}, nil
	}
	return rc{br, f.Close}, nil
}

type Image struct {
	Digest     v1.Hash
	ConfigJSON []byte
	Config     v1.ConfigFile
	Layers     []*Layer
}

var Platform = v1.Platform{OS: "linux", Architecture: "amd64"}

func (s *Store) opts(ctx context.Context) []remote.Option {
	kc := s.Keychain
	if kc == nil {
		kc = authn.DefaultKeychain
	}
	base := []remote.Option{remote.WithAuthFromKeychain(kc), remote.WithPlatform(Platform), remote.WithTransport(remote.DefaultTransport)}
	s.pullerOnce.Do(func() {
		s.puller, _ = remote.NewPuller(base...)
	})
	out := append([]remote.Option{remote.WithContext(ctx)}, base...)
	if s.puller != nil {
		out = append(out, remote.Reuse(s.puller))
	}
	return out
}

func (s *Store) resolvedPath(top string) string {
	return filepath.Join(s.State.Root, "images", "cfg-"+strings.ReplaceAll(top, ":", "-"))
}

func (s *Store) ResolveConfig(ctx context.Context, ref string) (string, digest.Digest, []byte, error) {
	r, err := name.ParseReference(ref)
	if err != nil {
		return "", "", nil, err
	}
	var desc *remote.Descriptor
	var top string
	if d, ok := r.(name.Digest); ok {
		top = d.DigestStr()
	} else if hd, herr := remote.Head(r, s.opts(ctx)...); herr == nil {
		top = hd.Digest.String()
	}
	if top != "" {
		if cfg, err := os.ReadFile(s.resolvedPath(top)); err == nil {
			return r.Name(), digest.Digest(top), cfg, nil
		}
	}
	if top != "" && s.Mirrors && r.Context().RegistryStr() == name.DefaultRegistry {
		var d name.Digest
		d, err = name.NewDigest(r.Context().Name() + "@" + top)
		if err == nil {
			desc, err = s.getByDigest(ctx, d)
		}
	} else if top != "" {
		var d name.Digest
		d, err = name.NewDigest(r.Context().Name() + "@" + top)
		if err == nil {
			desc, err = remote.Get(d, s.opts(ctx)...)
		}
	} else {
		desc, err = remote.Get(r, s.opts(ctx)...)
	}
	if err != nil {
		return "", "", nil, fmt.Errorf("resolve %s: %w", ref, err)
	}
	img, err := s.platformImage(desc)
	if err != nil {
		return "", "", nil, fmt.Errorf("resolve %s: %w", ref, err)
	}
	cfg, err := img.RawConfigFile()
	if err != nil {
		return "", "", nil, err
	}
	if top != "" && desc.Digest.String() != top {
		return "", "", nil, fmt.Errorf("resolve %s: registry served %s, expected %s", ref, desc.Digest, top)
	}
	state.WriteAtomic(s.resolvedPath(desc.Digest.String()), cfg)
	return r.Name(), digest.Digest(desc.Digest.String()), cfg, nil
}

func (s *Store) platformImage(desc *remote.Descriptor) (v1.Image, error) {
	if !desc.MediaType.IsIndex() {
		return desc.Image()
	}
	idx, err := desc.ImageIndex()
	if err != nil {
		return nil, err
	}
	im, err := idx.IndexManifest()
	if err != nil {
		return nil, err
	}
	for i := range im.Manifests {
		p := im.Manifests[i].Platform
		if p != nil && p.OS == Platform.OS && p.Architecture == Platform.Architecture && (p.Variant == "" || p.Variant == "v1") {
			return idx.Image(im.Manifests[i].Digest)
		}
	}
	return nil, fmt.Errorf("no linux/amd64 image")
}

func mirrorsFor(ref name.Digest) []name.Reference {
	out := []name.Reference{}
	if ref.Context().RegistryStr() == name.DefaultRegistry {
		for _, m := range []string{"mirror.gcr.io/", "public.ecr.aws/docker/"} {
			if r, err := name.ParseReference(m + ref.Context().RepositoryStr() + "@" + ref.DigestStr()); err == nil {
				out = append(out, r)
			}
		}
	}
	return append(out, ref)
}

func (s *Store) getByDigest(ctx context.Context, d name.Digest) (*remote.Descriptor, error) {
	var lastErr error
	for _, cand := range mirrorsFor(d) {
		desc, err := remote.Get(cand, s.opts(ctx)...)
		if err != nil {
			lastErr = err
			continue
		}
		if desc.Digest.String() != d.DigestStr() {
			lastErr = fmt.Errorf("%s served %s", cand, desc.Digest)
			continue
		}
		return desc, nil
	}
	return nil, lastErr
}

func (s *Store) imageMetaPath(d string) string {
	return filepath.Join(s.State.Root, "images", strings.ReplaceAll(d, ":", "-")+".json")
}

func (s *Store) Pull(ctx context.Context, refStr string, log func(string, ...any)) (*Image, error) {
	ref, err := name.ParseReference(refStr)
	if err != nil {
		return nil, err
	}
	dref, ok := ref.(name.Digest)
	if !ok {
		_, dg, _, err := s.ResolveConfig(ctx, refStr)
		if err != nil {
			return nil, err
		}
		dref, err = name.NewDigest(ref.Context().Name() + "@" + dg.String())
		if err != nil {
			return nil, err
		}
	}
	unlock := s.lock("img:" + dref.String())
	defer unlock()
	if img, err := s.loadLocal(dref.DigestStr()); err == nil {
		return img, nil
	}
	var lastErr error
	cands := []name.Reference{dref}
	if s.Mirrors {
		cands = mirrorsFor(dref)
	}
	for _, cand := range cands {
		img, err := s.fetch(ctx, cand, dref.DigestStr(), log)
		if err != nil {
			lastErr = err
			continue
		}
		return img, nil
	}
	return nil, fmt.Errorf("pull %s: %w", refStr, lastErr)
}

func (s *Store) loadLocal(top string) (*Image, error) {
	b, err := os.ReadFile(s.imageMetaPath(top))
	if err != nil {
		return nil, err
	}
	var img Image
	if err := json.Unmarshal(b, &img); err != nil {
		return nil, err
	}
	now := time.Now()
	os.Chtimes(s.imageMetaPath(top), now, now)
	for _, l := range img.Layers {
		if _, err := os.Stat(doneMarker(l.Dir)); err != nil {
			return nil, err
		}
		if st, err := os.Stat(l.Path); err != nil || st.Size() != l.SizeV {
			return nil, fmt.Errorf("blob %s missing or truncated", l.Digest)
		}
	}
	return &img, nil
}

func doneMarker(dir string) string { return dir + ".done" }

func (s *Store) VerifyBase(l *Layer) error {
	want, err := os.ReadFile(doneMarker(l.Dir))
	if err == nil && !strings.HasPrefix(string(want), "v2:") {
		err = fmt.Errorf("base layer %s has an old fingerprint", l.DiffIDv)
	}
	if err == nil {
		var got string
		got, err = state.Fingerprint(l.Dir)
		if err == nil && got == string(want) {
			return nil
		}
		if err == nil {
			err = fmt.Errorf("base layer %s changed on disk", l.DiffIDv)
		}
	}
	os.Remove(doneMarker(l.Dir))
	state.RemoveAll(l.Dir)
	return fmt.Errorf("%w: %v", state.ErrCorrupt, err)
}

func (s *Store) fetch(ctx context.Context, ref name.Reference, top string, log func(string, ...any)) (*Image, error) {
	desc, err := remote.Get(ref, s.opts(ctx)...)
	if err != nil {
		return nil, err
	}
	if desc.Digest.String() != top {
		return nil, fmt.Errorf("%s served %s, want %s", ref, desc.Digest, top)
	}
	rimg, err := s.platformImage(desc)
	if err != nil {
		return nil, err
	}
	dg, err := rimg.Digest()
	if err != nil {
		return nil, err
	}
	cfgJSON, err := rimg.RawConfigFile()
	if err != nil {
		return nil, err
	}
	cfg, err := rimg.ConfigFile()
	if err != nil {
		return nil, err
	}
	rls, err := rimg.Layers()
	if err != nil {
		return nil, err
	}
	if len(rls) != len(cfg.RootFS.DiffIDs) {
		return nil, fmt.Errorf("image has %d layers but %d diff ids", len(rls), len(cfg.RootFS.DiffIDs))
	}
	if log != nil {
		log("pull %s (%d layers)", ref, len(rls))
	}
	out := &Image{Digest: dg, ConfigJSON: cfgJSON, Config: *cfg, Layers: make([]*Layer, len(rls))}
	var wg sync.WaitGroup
	errs := make([]error, len(rls))
	for i, rl := range rls {
		wg.Add(1)
		go func(i int, rl v1.Layer) {
			defer wg.Done()
			l, err := s.materialize(rl, cfg.RootFS.DiffIDs[i])
			out.Layers[i], errs[i] = l, err
		}(i, rl)
	}
	wg.Wait()
	for _, e := range errs {
		if e != nil {
			return nil, e
		}
	}
	b, _ := json.Marshal(out)
	if err := state.WriteAtomic(s.imageMetaPath(top), b); err != nil {
		return nil, err
	}
	return out, nil
}

func (s *Store) materialize(rl v1.Layer, diffID v1.Hash) (*Layer, error) {
	dg, err := rl.Digest()
	if err != nil {
		return nil, err
	}
	mt, err := rl.MediaType()
	if err != nil {
		return nil, err
	}
	size, err := rl.Size()
	if err != nil {
		return nil, err
	}
	if diffID.Algorithm != "sha256" || len(diffID.Hex) != 64 {
		return nil, fmt.Errorf("bad diff id %s", diffID)
	}
	l := &Layer{Digest: dg, DiffIDv: diffID, SizeV: size, Media: mt, Path: s.State.SharedBlobPath(dg.String()), Dir: s.State.BaseLayerDir(diffID.Hex)}
	unlock, err := s.State.Lock("blob-" + dg.Hex)
	if err != nil {
		return nil, err
	}
	defer unlock()
	if st, err := os.Stat(l.Path); err != nil || st.Size() != size {
		r, err := rl.Compressed()
		if err != nil {
			return nil, err
		}
		tmp := l.Path + ".tmp"
		f, err := os.Create(tmp)
		if err != nil {
			r.Close()
			return nil, err
		}
		n, err := io.Copy(f, r)
		cerr := r.Close()
		if err == nil {
			err = cerr
		}
		if err == nil && n != size {
			err = fmt.Errorf("blob %s: got %d bytes, want %d", dg, n, size)
		}
		if ferr := f.Close(); err == nil {
			err = ferr
		}
		if err != nil {
			os.Remove(tmp)
			return nil, err
		}
		if err := os.Rename(tmp, l.Path); err != nil {
			return nil, err
		}
	}
	if _, err := os.Stat(doneMarker(l.Dir)); err != nil {
		state.RemoveAll(l.Dir)
		failpoint.Hit("mid-extract")
		if err := ExtractVerified(l.Path, l.Dir, diffID); err != nil {
			state.RemoveAll(l.Dir)
			return nil, fmt.Errorf("extract %s: %w", dg, err)
		}
		fp, err := state.Fingerprint(l.Dir)
		if err != nil {
			return nil, err
		}
		if err := state.SyncFS(l.Dir); err != nil {
			return nil, err
		}
		if err := state.WriteAtomic(doneMarker(l.Dir), []byte(fp)); err != nil {
			return nil, err
		}
	}
	return l, nil
}

func ExtractVerified(blob, dir string, diffID v1.Hash) error {
	f, err := os.Open(blob)
	if err != nil {
		return err
	}
	r, err := decompress(f, "")
	if err != nil {
		return err
	}
	defer r.Close()
	h := sha256.New()
	tee := io.TeeReader(r, h)
	if err := fsx.Extract(tee, dir); err != nil {
		return err
	}
	if _, err := io.Copy(h, r); err != nil {
		return err
	}
	if got := hex.EncodeToString(h.Sum(nil)); got != diffID.Hex {
		return fmt.Errorf("layer content is sha256:%s, the image says %s", got, diffID)
	}
	return nil
}

type hashWriter struct {
	h hash.Hash
	n int64
}

func (w *hashWriter) Write(p []byte) (int, error) {
	w.n += int64(len(p))
	return w.h.Write(p)
}

type stage struct {
	ch   chan []byte
	done chan error
}

func newStage(depth int, fn func([]byte) error) *stage {
	st := &stage{ch: make(chan []byte, depth), done: make(chan error, 1)}
	go func() {
		var err error
		for b := range st.ch {
			if err == nil {
				err = fn(b)
			}
		}
		st.done <- err
	}()
	return st
}

func (st *stage) Write(p []byte) (int, error) {
	b := make([]byte, len(p))
	copy(b, p)
	st.ch <- b
	return len(p), nil
}

func (st *stage) wait() error {
	close(st.ch)
	return <-st.done
}

func PackDir(dir, outPath string, compress string, level int) (*Layer, error) {
	os.MkdirAll(filepath.Dir(outPath), 0o700)
	tmp := fmt.Sprintf("%s.tmp%d", outPath, os.Getpid())
	f, err := os.Create(tmp)
	if err != nil {
		return nil, err
	}
	defer os.Remove(tmp)
	bw := bufio.NewWriterSize(f, 1<<20)
	ch := &hashWriter{h: sha256.New()}
	sink := io.MultiWriter(ch, bw)
	uh := &hashWriter{h: sha256.New()}
	mt := types.OCILayerZStd
	var compressFrame func(dst, src []byte) ([]byte, error)
	if compress == "gzip" {
		mt = types.OCILayer
		compressFrame = func(dst, src []byte) ([]byte, error) {
			buf := bytes.NewBuffer(dst)
			g, _ := kgzip.NewWriterLevel(buf, kgzip.BestSpeed)
			if _, err := g.Write(src); err != nil {
				return nil, err
			}
			if err := g.Close(); err != nil {
				return nil, err
			}
			return buf.Bytes(), nil
		}
	} else {
		lvl := zstd.SpeedFastest
		if level > 0 {
			lvl = zstd.EncoderLevelFromZstd(level)
		}
		z, err := zstd.NewWriter(nil, zstd.WithEncoderLevel(lvl), zstd.WithEncoderConcurrency(runtime.NumCPU()))
		if err != nil {
			f.Close()
			return nil, err
		}
		defer z.Close()
		compressFrame = func(dst, src []byte) ([]byte, error) {
			return z.EncodeAll(src, dst), nil
		}
	}
	fw := newFramer(sink, compressFrame)
	hashU := newStage(64, func(b []byte) error {
		uh.Write(b)
		return nil
	})
	tee := io.MultiWriter(hashU, fw)
	tw := bufio.NewWriterSize(tee, 1<<20)
	perr := fsx.Pack(dir, tw)
	if perr == nil {
		perr = tw.Flush()
	}
	herr := hashU.wait()
	cerr := fw.Close()
	for _, e := range []error{perr, herr, cerr} {
		if e != nil {
			f.Close()
			return nil, e
		}
	}
	if err := bw.Flush(); err != nil {
		f.Close()
		return nil, err
	}
	if err := f.Close(); err != nil {
		return nil, err
	}
	failpoint.Hit("mid-pack")
	if err := os.Rename(tmp, outPath); err != nil {
		return nil, err
	}
	return &Layer{
		Digest:  v1.Hash{Algorithm: "sha256", Hex: hex.EncodeToString(ch.h.Sum(nil))},
		DiffIDv: v1.Hash{Algorithm: "sha256", Hex: hex.EncodeToString(uh.h.Sum(nil))},
		SizeV:   ch.n,
		Media:   mt,
		Path:    outPath,
		Dir:     dir,
	}, nil
}

type countingTransport struct {
	base     http.RoundTripper
	uploaded atomic.Int64
	blobs    atomic.Int64
}

func (c *countingTransport) RoundTrip(r *http.Request) (*http.Response, error) {
	if (r.Method == http.MethodPatch || r.Method == http.MethodPut) && strings.Contains(r.URL.Path, "/blobs/uploads/") && r.ContentLength != 0 {
		if r.ContentLength > 0 {
			c.uploaded.Add(r.ContentLength)
		}
		if r.Method == http.MethodPatch || r.ContentLength > 0 {
			c.blobs.Add(1)
		}
	}
	resp, err := c.base.RoundTrip(r)
	if err == nil && r.Method == http.MethodPut && strings.Contains(r.URL.Path, "/blobs/uploads/") {
		failpoint.Hit("mid-push")
	}
	return resp, err
}

type PushResult struct {
	Digest        string `json:"digest"`
	UploadedBytes int64  `json:"uploadedBytes"`
	UploadedBlobs int64  `json:"uploadedBlobs"`
}

func Push(ctx context.Context, refStr string, img v1.Image, insecure bool, kc authn.Keychain) (*PushResult, error) {
	opts := []name.Option{}
	if insecure {
		opts = append(opts, name.Insecure)
	}
	ref, err := name.ParseReference(refStr, opts...)
	if err != nil {
		return nil, err
	}
	if kc == nil {
		kc = authn.DefaultKeychain
	}
	ct := &countingTransport{base: remote.DefaultTransport}
	if err := remote.Write(ref, img, remote.WithContext(ctx), remote.WithTransport(ct), remote.WithJobs(8), remote.WithAuthFromKeychain(kc)); err != nil {
		return nil, err
	}
	dg, err := img.Digest()
	if err != nil {
		return nil, err
	}
	return &PushResult{Digest: dg.String(), UploadedBytes: ct.uploaded.Load(), UploadedBlobs: ct.blobs.Load()}, nil
}
