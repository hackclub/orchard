package solver

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"os"
	"path"
	"sort"
	"strings"
	"sync"
	"syscall"
	"time"

	"github.com/moby/buildkit/executor"
	"github.com/moby/buildkit/solver/pb"
	fstypes "github.com/tonistiigi/fsutil/types"

	"github.com/hackclub/orchard/sprout/internal/fsx"
	"github.com/hackclub/orchard/sprout/internal/oci"
	"github.com/hackclub/orchard/sprout/internal/state"
)

type Local struct {
	Dir string
}

type Options struct {
	State    *state.Store
	Images   *oci.Store
	Locals   map[string]*Local
	Secrets  map[string][]byte
	Exec     executor.Executor
	Progress *Progress
	Helper   string
	Log      io.Writer
	Export   Export
}

type Layer struct {
	Dir       string
	Key       string
	Rec       *state.Record
	Base      *oci.Layer
	CreatedBy string
	Empty     bool
}

type Snap struct {
	Key    string
	Layers []*Layer
	local  *localSource
}

func (s *Snap) Dirs() []string {
	out := make([]string, 0, len(s.Layers))
	for _, l := range s.Layers {
		if !l.Empty {
			out = append(out, l.Dir)
		}
	}
	return out
}

type FS interface {
	Open(name string) (io.ReadCloser, error)
	Stat(name string) (*fstypes.Stat, error)
}

type future struct {
	done chan struct{}
	snap *Snap
	err  error
}

type Solver struct {
	o Options

	mu      sync.Mutex
	results map[*Vertex]*future
	verify  map[string]*future
	links   map[string]string
	chain   map[*Vertex]bool
	packs   sync.WaitGroup
	tmp     string
}

func New(o Options) (*Solver, error) {
	tmp, err := o.State.TempDir("solve")
	if err != nil {
		return nil, err
	}
	return &Solver{o: o, results: map[*Vertex]*future{}, verify: map[string]*future{}, tmp: tmp}, nil
}

func (s *Solver) Close() {
	state.RemoveAll(s.tmp)
}

func h(parts ...string) string {
	x := sha256.New()
	for _, p := range parts {
		x.Write([]byte(p))
		x.Write([]byte{0})
	}
	return hex.EncodeToString(x.Sum(nil))
}

const EngineVersion = "sprout-engine-2"

var traceOn = os.Getenv("SPROUT_TRACE") != ""

var emptySnap = &Snap{Key: h(EngineVersion, "scratch")}

func (s *Solver) Solve(ctx context.Context, g *Graph) (*Snap, error) {
	s.mu.Lock()
	s.chain = exportChain(g)
	s.mu.Unlock()
	return s.edge(ctx, g.Root)
}

func exportChain(g *Graph) map[*Vertex]bool {
	out := map[*Vertex]bool{}
	v := g.Root.V
	for v != nil && !out[v] {
		out[v] = true
		var next int64 = -1
		switch op := v.Op.Op.(type) {
		case *pb.Op_Exec:
			for _, m := range op.Exec.Mounts {
				if m.Dest == pb.RootMount {
					next = m.Input
				}
			}
		case *pb.Op_File:
			if len(op.File.Actions) > 0 {
				next = op.File.Actions[0].Input
			}
		}
		if next < 0 || int(next) >= len(v.Inputs) {
			break
		}
		v = v.Inputs[next].V
	}
	return out
}

func (s *Solver) finish(v *Vertex, out *Snap) *Snap {
	if len(out.Layers) > 0 {
		s.prepack(v, out.Layers[len(out.Layers)-1])
	}
	return out
}

func (s *Solver) prepack(v *Vertex, l *Layer) {
	s.mu.Lock()
	on := s.chain[v]
	s.mu.Unlock()
	if !on || l == nil || l.Empty || l.Rec == nil || s.o.Export.Compression == "" {
		return
	}
	s.packs.Add(1)
	go func() {
		defer s.packs.Done()
		s.blobFor(l, s.o.Export)
	}()
}

func (s *Solver) edge(ctx context.Context, e Edge) (*Snap, error) {
	if e.Index != 0 {
		return nil, &Unsupported{Reasons: []string{fmt.Sprintf("%s: output %d", e.V.Name(), e.Index)}}
	}
	return s.vertex(ctx, e.V)
}

func (s *Solver) input(ctx context.Context, v *Vertex, idx int64) (*Snap, error) {
	if idx < 0 {
		return emptySnap, nil
	}
	if int(idx) >= len(v.Inputs) {
		return nil, fmt.Errorf("%s: missing input %d", v.Name(), idx)
	}
	return s.edge(ctx, v.Inputs[idx])
}

func (s *Solver) vertex(ctx context.Context, v *Vertex) (*Snap, error) {
	s.mu.Lock()
	f, ok := s.results[v]
	if !ok {
		f = &future{done: make(chan struct{})}
		s.results[v] = f
		s.mu.Unlock()
		f.snap, f.err = s.run(ctx, v)
		close(f.done)
		return f.snap, f.err
	}
	s.mu.Unlock()
	select {
	case <-f.done:
		return f.snap, f.err
	case <-ctx.Done():
		return nil, ctx.Err()
	}
}

func (s *Solver) inputs(ctx context.Context, v *Vertex) ([]*Snap, error) {
	out := make([]*Snap, len(v.Inputs))
	errs := make([]error, len(v.Inputs))
	var wg sync.WaitGroup
	for i := range v.Inputs {
		wg.Add(1)
		go func(i int) {
			defer wg.Done()
			out[i], errs[i] = s.edge(ctx, v.Inputs[i])
		}(i)
	}
	wg.Wait()
	for _, err := range errs {
		if err != nil {
			return nil, err
		}
	}
	return out, nil
}

func (s *Solver) run(ctx context.Context, v *Vertex) (*Snap, error) {
	ins, err := s.inputs(ctx, v)
	if err != nil {
		return nil, err
	}
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	switch op := v.Op.Op.(type) {
	case *pb.Op_Source:
		return s.source(ctx, v, op.Source)
	case *pb.Op_Exec:
		return s.exec(ctx, v, op.Exec, ins)
	case *pb.Op_File:
		return s.file(ctx, v, op.File, ins)
	}
	return nil, &Unsupported{Reasons: []string{v.Name() + ": unsupported op"}}
}

func (s *Solver) source(ctx context.Context, v *Vertex, src *pb.SourceOp) (*Snap, error) {
	id := src.Identifier
	if ref, ok := strings.CutPrefix(id, "docker-image://"); ok {
		t0 := time.Now()
		pv := s.o.Progress.Start(v)
		img, err := s.o.Images.Pull(ctx, ref, func(f string, a ...any) { pv.Logf(f, a...) })
		if err != nil {
			pv.Done(err)
			return nil, err
		}
		snap := &Snap{Key: h(EngineVersion, "image", img.Digest.String())}
		for _, l := range img.Layers {
			snap.Layers = append(snap.Layers, &Layer{Dir: l.Dir, Key: "base:" + l.DiffIDv.String(), Base: l})
		}
		pv.Cached(time.Since(t0) < 100*time.Millisecond)
		pv.Done(nil)
		return snap, nil
	}
	if name, ok := strings.CutPrefix(id, "local://"); ok {
		return s.localSnap(ctx, v, name, src.Attrs)
	}
	return nil, &Unsupported{Reasons: []string{v.Name() + ": source " + id}}
}

type stepFn func(ctx context.Context, layerDir string, pv *ProgressVertex) error

func (s *Solver) step(ctx context.Context, v *Vertex, base *Snap, key string, needs func() []*Snap, fn stepFn) (*Snap, error) {
	return s.stepAlias(ctx, v, base, key, "", nil, needs, fn)
}

func (s *Solver) stepAlias(ctx context.Context, v *Vertex, base *Snap, key, ckey string, safe func(*state.Record) bool, needs func() []*Snap, fn stepFn) (*Snap, error) {
	createdBy := v.Name()
	pv := s.o.Progress.Start(v)
	chain := base.chain()
	if rec, err := s.lookupChain(key, chain); err == nil {
		pv.Cached(true)
		pv.Done(nil)
		return s.finish(v, base.with(key, rec, createdBy)), nil
	}
	unlockStep, err := s.o.State.Lock("step-" + key[:32])
	if err != nil {
		pv.Done(err)
		return nil, err
	}
	var unlockOnce sync.Once
	unlock := func() { unlockOnce.Do(unlockStep) }
	handedOff := false
	defer func() {
		if !handedOff {
			unlock()
		}
	}()
	if rec, err := s.lookupChain(key, chain); err == nil {
		pv.Cached(true)
		pv.Done(nil)
		return s.finish(v, base.with(key, rec, createdBy)), nil
	}
	if ckey != "" {
		if src, err := s.o.State.LookupAlias(ckey); err == nil && safe != nil && safe(src) && s.verifyRec(src) == nil {
			if rec, err := s.o.State.CommitAlias(key, src, createdBy, chain); err == nil {
				pv.Cached(true)
				pv.Done(nil)
				return s.finish(v, base.with(key, rec, createdBy)), nil
			}
		}
	}
	tv := time.Now()
	verified := make(chan error, 1)
	var verifyMs int64
	go func() {
		var err error
		if needs != nil {
			for _, n := range needs() {
				if err = s.verifySnap(n); err != nil {
					break
				}
			}
		}
		verifyMs = time.Since(tv).Milliseconds()
		verified <- err
	}()
	dir, err := s.o.State.NewLayerDir()
	if err != nil {
		<-verified
		pv.Done(err)
		return nil, err
	}
	tf := time.Now()
	if err := fn(ctx, dir, pv); err != nil {
		if verr := <-verified; verr != nil {
			err = verr
		}
		state.RemoveAll(dir)
		pv.Done(err)
		return nil, err
	}
	fnMs := time.Since(tf).Milliseconds()
	if err := <-verified; err != nil {
		state.RemoveAll(dir)
		pv.Done(err)
		return nil, err
	}
	tc := time.Now()
	rec, err := s.o.State.CommitAsync(key, dir, createdBy, chain, func(perr error) {
		if perr == nil && ckey != "" {
			s.o.State.PutAlias(ckey, key)
		}
		unlock()
	})
	if err == nil {
		handedOff = true
	}
	if traceOn {
		fmt.Fprintf(s.o.Log, "trace %s verify=%dms fn=%dms commit=%dms\n", createdBy, verifyMs, fnMs, time.Since(tc).Milliseconds())
	}
	if err != nil {
		state.RemoveAll(dir)
		pv.Done(err)
		return nil, err
	}
	pv.Done(nil)
	return s.finish(v, base.with(key, rec, createdBy)), nil
}

func (s *Solver) lookup(key string) (*state.Record, error) {
	rec, err := s.o.State.Lookup(key)
	if errors.Is(err, state.ErrCorrupt) {
		s.o.State.Drop(key)
		fmt.Fprintf(s.o.Log, "cache entry %s was corrupt, rebuilding\n", key[:12])
	}
	return rec, err
}

func (s *Solver) lookupChain(key, chain string) (*state.Record, error) {
	rec, err := s.lookup(key)
	if err != nil {
		return nil, err
	}
	if rec.Chain != chain {
		s.o.State.Drop(key)
		return nil, os.ErrNotExist
	}
	return rec, nil
}

func (b *Snap) chain() string {
	parts := []string{"chain"}
	for _, l := range b.Layers {
		switch {
		case l.Base != nil:
			parts = append(parts, l.Base.DiffIDv.String())
		case l.Rec != nil:
			parts = append(parts, l.Rec.Fingerprint)
		}
	}
	return h(parts...)
}

func (s *Solver) verifySnap(n *Snap) error {
	errs := make([]error, len(n.Layers))
	var wg sync.WaitGroup
	for i, l := range n.Layers {
		if l.Base == nil && (l.Rec == nil || l.Empty) {
			continue
		}
		wg.Add(1)
		go func(i int, l *Layer) {
			defer wg.Done()
			if l.Base != nil {
				errs[i] = s.verifyBase(l.Base)
				return
			}
			if err := s.verifyRec(l.Rec); err != nil {
				s.o.State.Drop(l.Rec.Key)
				errs[i] = fmt.Errorf("%w (cache entry dropped)", err)
			}
		}(i, l)
	}
	wg.Wait()
	for _, err := range errs {
		if err != nil {
			return err
		}
	}
	return nil
}

func (s *Solver) verifyBase(l *oci.Layer) error {
	k := "base:" + l.DiffIDv.String()
	s.mu.Lock()
	f, ok := s.verify[k]
	if !ok {
		f = &future{done: make(chan struct{})}
		s.verify[k] = f
		s.mu.Unlock()
		f.err = s.o.Images.VerifyBase(l)
		close(f.done)
		return f.err
	}
	s.mu.Unlock()
	<-f.done
	return f.err
}

func (s *Solver) verifyRec(rec *state.Record) error {
	s.mu.Lock()
	f, ok := s.verify[rec.Key]
	if !ok {
		f = &future{done: make(chan struct{})}
		s.verify[rec.Key] = f
		s.mu.Unlock()
		f.err = s.o.State.Verify(rec)
		close(f.done)
		return f.err
	}
	s.mu.Unlock()
	<-f.done
	return f.err
}

func (b *Snap) with(key string, rec *state.Record, createdBy string) *Snap {
	out := &Snap{Key: key, Layers: append([]*Layer{}, b.Layers...)}
	out.Layers = append(out.Layers, &Layer{Dir: rec.Dir(), Key: key, Rec: rec, CreatedBy: createdBy, Empty: rec.Empty})
	return out
}

func (s *Solver) selectedKey(ctx context.Context, snap *Snap, paths []string, followFinal bool) (string, error) {
	if snap.local != nil {
		return snap.local.selectedKey(paths, followFinal)
	}
	if len(paths) == 0 {
		return snap.Key, nil
	}
	dirs := snap.Dirs()
	parts := []string{"sel"}
	for _, p := range paths {
		if p == "" || p == "/" || hasWildcard(p) {
			return snap.Key, nil
		}
		resolved, hops, err := fsx.Resolve(dirs, p, followFinal)
		deps := append([]string{}, hops...)
		if err == nil {
			deps = append(deps, resolved)
		} else {
			deps = append(deps, path.Clean("/"+p))
		}
		parts = append(parts, p, resolved)
		for _, d := range deps {
			for _, l := range snap.Layers {
				if !l.Empty && fsx.Touches(l.Dir, d) {
					parts = append(parts, d, l.Key)
				}
			}
		}
	}
	return h(parts...), nil
}

func hasWildcard(p string) bool {
	return strings.ContainsAny(p, "*?[\\")
}

func (s *Solver) snapFS(snap *Snap) FS {
	return &layerFS{s: snap}
}

type layerFS struct{ s *Snap }

func (l *layerFS) Open(name string) (io.ReadCloser, error) {
	if l.s.local != nil {
		return l.s.local.open(name)
	}
	b, err := fsx.ReadFile(l.s.Dirs(), name)
	if err != nil {
		return nil, err
	}
	return io.NopCloser(strings.NewReader(string(b))), nil
}

func (l *layerFS) Stat(name string) (*fstypes.Stat, error) {
	if l.s.local != nil {
		return l.s.local.stat(name)
	}
	r, _, err := fsx.Resolve(l.s.Dirs(), name, false)
	if err != nil {
		return nil, err
	}
	e, ok := fsx.Lookup(l.s.Dirs(), r)
	if !ok {
		return nil, os.ErrNotExist
	}
	return StatOf(name, e.Info), nil
}

func StatOf(name string, fi os.FileInfo) *fstypes.Stat {
	st := &fstypes.Stat{Path: name, Mode: uint32(fi.Mode()), Size: fi.Size(), ModTime: fi.ModTime().UnixNano()}
	if sys, ok := fi.Sys().(*syscall.Stat_t); ok {
		st.Uid, st.Gid = sys.Uid, sys.Gid
	}
	return st
}

func (s *Solver) Snapshot(ctx context.Context, g *Graph) (FS, error) {
	snap, err := s.Solve(ctx, g)
	if err != nil {
		return nil, err
	}
	return s.snapFS(snap), nil
}

func sortedKeys(m map[string]string) []string {
	out := make([]string, 0, len(m))
	for k := range m {
		out = append(out, k)
	}
	sort.Strings(out)
	return out
}

func (s *Solver) Wait() {
	s.packs.Wait()
}
