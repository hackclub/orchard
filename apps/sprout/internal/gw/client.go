package gw

import (
	"context"
	"errors"
	"fmt"
	"io"
	"os"
	"strings"
	"sync"

	"github.com/containerd/continuity/fs"
	"github.com/moby/buildkit/client/llb"
	"github.com/moby/buildkit/client/llb/sourceresolver"
	"github.com/moby/buildkit/frontend/dockerfile/builder"
	"github.com/moby/buildkit/frontend/gateway/client"
	gwpb "github.com/moby/buildkit/frontend/gateway/pb"
	"github.com/moby/buildkit/solver/pb"
	digest "github.com/opencontainers/go-digest"
	ocispecs "github.com/opencontainers/image-spec/specs-go/v1"
	fstypes "github.com/tonistiigi/fsutil/types"

	"github.com/hackclub/orchard/sprout/internal/solver"
)

type ImageResolver interface {
	ResolveConfig(ctx context.Context, ref string) (string, digest.Digest, []byte, error)
}

type Evaluator interface {
	Snapshot(ctx context.Context, def *pb.Definition) (solver.FS, error)
}

type Client struct {
	Opts      map[string]string
	Locals    map[string]string
	Resolver  ImageResolver
	Eval      Evaluator
	Warnf     func(string)
	Frontends FrontendRunner
	Memo      MemoStore
	Replayed  bool

	rec     []Record
	tainted bool

	mu       sync.Mutex
	resolved map[string]resolution
}

type resolution struct {
	ref    string
	dgst   digest.Digest
	config []byte
}

var ErrForward = errors.New("frontend forward")

type ForwardError struct{ Frontend string }

func (e *ForwardError) Error() string {
	return "the Dockerfile asks for frontend " + e.Frontend
}

var Platform = ocispecs.Platform{OS: "linux", Architecture: "amd64"}

func (c *Client) Run(ctx context.Context) (*Ref, []byte, error) {
	if c.Memo != nil {
		if ref, cfg, ok := c.replay(ctx); ok {
			c.Replayed = true
			return ref, cfg, nil
		}
	}
	return c.RunFresh(ctx)
}

func (c *Client) RunFresh(ctx context.Context) (*Ref, []byte, error) {
	key := c.memoKey()
	c.mu.Lock()
	c.rec, c.tainted = nil, false
	c.mu.Unlock()
	ref, cfg, err := c.run(ctx)
	if err == nil && c.Memo != nil {
		c.save(key, ref, cfg)
	}
	return ref, cfg, err
}

func (c *Client) run(ctx context.Context) (*Ref, []byte, error) {
	res, err := builder.Build(ctx, c)
	if err != nil {
		return nil, nil, err
	}
	var ref client.Reference
	if res.Ref != nil {
		ref = res.Ref
	} else if len(res.Refs) == 1 {
		for _, r := range res.Refs {
			ref = r
		}
	} else {
		return nil, nil, &solver.Unsupported{Reasons: []string{fmt.Sprintf("%d platform results", len(res.Refs))}}
	}
	cfg := res.Metadata["containerimage.config"]
	if cfg == nil {
		for k, v := range res.Metadata {
			if strings.HasPrefix(k, "containerimage.config/") {
				cfg = v
			}
		}
	}
	if cfg == nil {
		return nil, nil, fmt.Errorf("frontend returned no image config")
	}
	r, ok := ref.(*Ref)
	if !ok || r == nil {
		return nil, nil, fmt.Errorf("frontend returned an empty result")
	}
	return r, cfg, nil
}

func (c *Client) BuildOpts() client.BuildOpts {
	return client.BuildOpts{
		Opts:      c.Opts,
		SessionID: "sprout",
		Workers:   []client.WorkerInfo{{ID: "sprout", Platforms: []ocispecs.Platform{Platform}}},
		Product:   "sprout",
		LLBCaps:   pb.Caps.CapSet(pb.Caps.All()),
		Caps:      gwpb.Caps.CapSet(gwpb.Caps.All()),
	}
}

func (c *Client) Inputs(ctx context.Context) (map[string]llb.State, error) {
	return map[string]llb.State{}, nil
}

func (c *Client) NewContainer(ctx context.Context, req client.NewContainerRequest) (client.Container, error) {
	return nil, &solver.Unsupported{Reasons: []string{"frontend asked for an interactive container"}}
}

func (c *Client) Warn(ctx context.Context, dgst digest.Digest, msg string, opts client.WarnOpts) error {
	if c.Warnf != nil {
		c.Warnf(msg)
	}
	return nil
}

func (c *Client) Solve(ctx context.Context, req client.SolveRequest) (*client.Result, error) {
	if req.Frontend == "gateway.v0" {
		return c.runGateway(ctx, req)
	}
	if req.Frontend != "" {
		return nil, &ForwardError{Frontend: req.Frontend}
	}
	if len(req.FrontendInputs) > 0 || len(req.SourcePolicies) > 0 {
		return nil, &solver.Unsupported{Reasons: []string{"frontend inputs or source policies"}}
	}
	res := &client.Result{}
	if req.Definition == nil || len(req.Definition.Def) == 0 {
		return res, nil
	}
	r := &Ref{c: c, def: req.Definition}
	if req.Evaluate {
		if err := r.Evaluate(ctx); err != nil {
			return nil, err
		}
	}
	res.SetRef(r)
	return res, nil
}

func (c *Client) ResolveImageConfig(ctx context.Context, ref string, opt sourceresolver.Opt) (string, digest.Digest, []byte, error) {
	if opt.ImageOpt != nil {
		if p := opt.ImageOpt.Platform; p != nil && (p.OS != Platform.OS || p.Architecture != Platform.Architecture || p.Variant != "") {
			return "", "", nil, &solver.Unsupported{Reasons: []string{"base image for platform " + p.OS + "/" + p.Architecture}}
		}
		if m := opt.ImageOpt.ResolveMode; m != "" && m != pb.AttrImageResolveModeDefault {
			return "", "", nil, &solver.Unsupported{Reasons: []string{"image resolve mode " + m}}
		}
	}
	c.mu.Lock()
	if c.resolved == nil {
		c.resolved = map[string]resolution{}
	}
	if r, ok := c.resolved[ref]; ok {
		c.mu.Unlock()
		c.recordResolve(ref, r.ref, r.dgst, r.config, nil)
		return r.ref, r.dgst, r.config, nil
	}
	c.mu.Unlock()
	name, dgst, cfg, err := c.Resolver.ResolveConfig(ctx, ref)
	if err != nil {
		c.recordResolve(ref, "", "", nil, err)
		return "", "", nil, err
	}
	c.mu.Lock()
	c.resolved[ref] = resolution{name, dgst, cfg}
	c.mu.Unlock()
	c.recordResolve(ref, name, dgst, cfg, nil)
	return name, dgst, cfg, nil
}

func (c *Client) ResolveSourceMetadata(ctx context.Context, op *pb.SourceOp, opt sourceresolver.Opt) (*sourceresolver.MetaResponse, error) {
	id := op.Identifier
	ref, ok := strings.CutPrefix(id, "docker-image://")
	if !ok {
		return nil, &solver.Unsupported{Reasons: []string{"source metadata for " + strings.SplitN(id, "://", 2)[0]}}
	}
	_, dgst, cfg, err := c.ResolveImageConfig(ctx, ref, opt)
	if err != nil {
		return nil, err
	}
	return &sourceresolver.MetaResponse{Op: op, Image: &sourceresolver.ResolveImageResponse{Digest: dgst, Config: cfg}}, nil
}

type Ref struct {
	c   *Client
	def *pb.Definition

	once sync.Once
	fs   solver.FS
	err  error
}

func (r *Ref) Definition() *pb.Definition { return r.def }

func (r *Ref) ToState() (llb.State, error) {
	op, err := llb.NewDefinitionOp(r.def)
	if err != nil {
		return llb.State{}, err
	}
	return llb.NewState(op.Output()), nil
}

func (r *Ref) localName() (string, bool) {
	g, err := solver.Load(r.def)
	if err != nil {
		return "", false
	}
	src, ok := g.Root.V.Op.Op.(*pb.Op_Source)
	if !ok {
		return "", false
	}
	name, ok := strings.CutPrefix(src.Source.Identifier, "local://")
	if !ok {
		return "", false
	}
	_, ok = r.c.Locals[name]
	return name, ok
}

func (r *Ref) localDir() (string, bool) {
	name, ok := r.localName()
	if !ok {
		return "", false
	}
	return r.c.Locals[name], true
}

func (r *Ref) Evaluate(ctx context.Context) error {
	if _, ok := r.localDir(); ok {
		return nil
	}
	r.c.taint()
	_, err := r.snapshot(ctx)
	return err
}

func (r *Ref) snapshot(ctx context.Context) (solver.FS, error) {
	r.once.Do(func() {
		if r.c.Eval == nil {
			r.err = &solver.Unsupported{Reasons: []string{"frontend needs an intermediate result"}}
			return
		}
		r.fs, r.err = r.c.Eval.Snapshot(ctx, r.def)
	})
	return r.fs, r.err
}

func (r *Ref) open(ctx context.Context, name string) (io.ReadCloser, error) {
	if dir, ok := r.localDir(); ok {
		p, err := fs.RootPath(dir, "/"+name)
		if err != nil {
			return nil, err
		}
		return os.Open(p)
	}
	s, err := r.snapshot(ctx)
	if err != nil {
		return nil, err
	}
	return s.Open(name)
}

func (r *Ref) ReadFile(ctx context.Context, req client.ReadRequest) ([]byte, error) {
	name, local := r.localName()
	if !local {
		r.c.taint()
	}
	b, err := r.readFile(ctx, req)
	if local {
		r.c.recordRead(name, req, b, err)
	}
	return b, err
}

func (r *Ref) readFile(ctx context.Context, req client.ReadRequest) ([]byte, error) {
	f, err := r.open(ctx, req.Filename)
	if err != nil {
		return nil, err
	}
	defer f.Close()
	if req.Range != nil {
		if s, ok := f.(io.Seeker); ok {
			if _, err := s.Seek(int64(req.Range.Offset), io.SeekStart); err != nil {
				return nil, err
			}
		}
		return io.ReadAll(io.LimitReader(f, int64(req.Range.Length)))
	}
	return io.ReadAll(f)
}

func (r *Ref) StatFile(ctx context.Context, req client.StatRequest) (*fstypes.Stat, error) {
	name, local := r.localName()
	if !local {
		r.c.taint()
	}
	st, err := r.statFile(ctx, req)
	if local {
		r.c.recordStat(name, req.Path, st, err)
	}
	return st, err
}

func (r *Ref) statFile(ctx context.Context, req client.StatRequest) (*fstypes.Stat, error) {
	if dir, ok := r.localDir(); ok {
		p, err := fs.RootPath(dir, "/"+req.Path)
		if err != nil {
			return nil, err
		}
		fi, err := os.Lstat(p)
		if err != nil {
			return nil, err
		}
		return solver.StatOf(req.Path, fi), nil
	}
	s, err := r.snapshot(ctx)
	if err != nil {
		return nil, err
	}
	return s.Stat(req.Path)
}

func (r *Ref) ReadDir(ctx context.Context, req client.ReadDirRequest) ([]*fstypes.Stat, error) {
	return nil, &solver.Unsupported{Reasons: []string{"frontend directory listing"}}
}
