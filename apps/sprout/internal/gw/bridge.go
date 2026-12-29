package gw

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net"
	"os"
	"strings"
	"sync"
	"time"

	"github.com/distribution/reference"
	apitypes "github.com/moby/buildkit/api/types"
	"github.com/moby/buildkit/client/llb"
	"github.com/moby/buildkit/client/llb/sourceresolver"
	"github.com/moby/buildkit/frontend/gateway/client"
	gwpb "github.com/moby/buildkit/frontend/gateway/pb"
	"github.com/moby/buildkit/identity"
	opspb "github.com/moby/buildkit/solver/pb"
	"github.com/moby/buildkit/util/grpcerrors"
	ocispecs "github.com/opencontainers/image-spec/specs-go/v1"
	"golang.org/x/net/http2"
	"google.golang.org/grpc"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"

	"github.com/hackclub/orchard/sprout/internal/solver"
)

type FrontendImage struct {
	Ref    string
	Config ocispecs.Image
}

type FrontendRunner interface {
	RunFrontend(ctx context.Context, img FrontendImage, env []string, networkNone bool, metadata []byte, stdin io.ReadCloser, stdout io.WriteCloser) error
}

func AllowedFrontend(source string) bool {
	named, err := reference.ParseNormalizedNamed(source)
	if err != nil {
		return false
	}
	return reference.Domain(named) == "docker.io" && reference.Path(named) == "docker/dockerfile"
}

type bridge struct {
	gwpb.UnimplementedLLBBridgeServer
	c *Client

	mu     sync.Mutex
	refs   map[string]*Ref
	result *client.Result
	err    error
	done   bool
}

func (c *Client) runGateway(ctx context.Context, req client.SolveRequest) (*client.Result, error) {
	source := req.FrontendOpt["source"]
	if source == "" || !AllowedFrontend(source) {
		return nil, &ForwardError{Frontend: source}
	}
	if c.Frontends == nil {
		return nil, &ForwardError{Frontend: source}
	}
	named, err := reference.ParseNormalizedNamed(source)
	if err != nil {
		return nil, err
	}
	name, dgst, cfgJSON, err := c.ResolveImageConfig(ctx, reference.TagNameOnly(named).String(), sourceresolver.Opt{})
	if err != nil {
		return nil, err
	}
	var img ocispecs.Image
	if err := json.Unmarshal(cfgJSON, &img); err != nil {
		return nil, err
	}
	ref := name
	if dgst != "" {
		n, err := reference.ParseNormalizedNamed(name)
		if err != nil {
			return nil, err
		}
		d, err := reference.WithDigest(reference.TrimNamed(n), dgst)
		if err != nil {
			return nil, err
		}
		ref = d.String()
	}
	env := append([]string{}, img.Config.Env...)
	i := 0
	for k, v := range req.FrontendOpt {
		env = append(env, fmt.Sprintf("BUILDKIT_FRONTEND_OPT_%d", i)+"="+k+"="+v)
		i++
	}
	env = append(env, "BUILDKIT_SESSION_ID=sprout")
	workers, _ := json.Marshal([]client.WorkerInfo{{ID: "sprout", Platforms: []ocispecs.Platform{Platform}}})
	env = append(env, "BUILDKIT_WORKERS="+string(workers))
	env = append(env, "BUILDKIT_EXPORTEDPRODUCT=buildkit")
	networkNone := false
	if v := img.Config.Labels["moby.buildkit.frontend.network.none"]; v == "true" || v == "1" {
		networkNone = true
	}
	b := &bridge{c: c, refs: map[string]*Ref{}}
	pr1, pw1, err := os.Pipe()
	if err != nil {
		return nil, err
	}
	pr2, pw2, err := os.Pipe()
	if err != nil {
		return nil, err
	}
	conn := &pipeConn{Reader: pr2, Writer: pw1, closers: []io.Closer{pr2, pw1}}
	server := grpc.NewServer(
		grpc.UnaryInterceptor(grpcerrors.UnaryServerInterceptor),
		grpc.StreamInterceptor(grpcerrors.StreamServerInterceptor),
		grpc.MaxRecvMsgSize(16<<20),
		grpc.MaxSendMsgSize(16<<20),
	)
	gwpb.RegisterLLBBridgeServer(server, b)
	sctx, cancel := context.WithCancel(ctx)
	defer cancel()
	go func() {
		<-sctx.Done()
		conn.Close()
	}()
	go (&http2.Server{}).ServeConn(conn, &http2.ServeConnOpts{Handler: server})
	st := llb.Image(ref)
	mdef, err := st.Marshal(ctx)
	if err != nil {
		return nil, err
	}
	metaBytes, err := mdef.ToPB().MarshalVT()
	if err != nil {
		return nil, err
	}
	runErr := c.Frontends.RunFrontend(ctx, FrontendImage{Ref: ref, Config: img}, env, networkNone, metaBytes, pr1, pw2)
	b.mu.Lock()
	defer b.mu.Unlock()
	if b.done {
		if b.err != nil {
			return nil, b.err
		}
		return b.result, nil
	}
	if runErr != nil {
		return nil, fmt.Errorf("frontend %s: %w", source, runErr)
	}
	return nil, fmt.Errorf("frontend %s exited without a result", source)
}

type pipeConn struct {
	io.Reader
	io.Writer
	closers []io.Closer
	once    sync.Once
}

func (p *pipeConn) Close() error {
	p.once.Do(func() {
		for _, c := range p.closers {
			c.Close()
		}
	})
	return nil
}
func (p *pipeConn) LocalAddr() net.Addr                { return dummyAddr{} }
func (p *pipeConn) RemoteAddr() net.Addr               { return dummyAddr{} }
func (p *pipeConn) SetDeadline(t time.Time) error      { return nil }
func (p *pipeConn) SetReadDeadline(t time.Time) error  { return nil }
func (p *pipeConn) SetWriteDeadline(t time.Time) error { return nil }

type dummyAddr struct{}

func (dummyAddr) Network() string { return "pipe" }
func (dummyAddr) String() string  { return "localhost" }

func unsupported(what string) error {
	return status.Error(codes.Unimplemented, (&solver.Unsupported{Reasons: []string{what}}).Error())
}

func toPlatform(p *opspb.Platform) *ocispecs.Platform {
	if p == nil {
		return nil
	}
	return &ocispecs.Platform{OS: p.OS, Architecture: p.Architecture, Variant: p.Variant, OSVersion: p.OSVersion, OSFeatures: p.OSFeatures}
}

func (b *bridge) Ping(context.Context, *gwpb.PingRequest) (*gwpb.PongResponse, error) {
	return &gwpb.PongResponse{
		FrontendAPICaps: gwpb.Caps.All(),
		Workers:         []*apitypes.WorkerRecord{{ID: "sprout", Platforms: opspb.PlatformsFromSpec([]ocispecs.Platform{Platform})}},
		LLBCaps:         opspb.Caps.All(),
	}, nil
}

func (b *bridge) ResolveImageConfig(ctx context.Context, req *gwpb.ResolveImageConfigRequest) (*gwpb.ResolveImageConfigResponse, error) {
	if req.ResolverType != 0 {
		return nil, unsupported("oci layout resolver")
	}
	ref, dgst, dt, err := b.c.ResolveImageConfig(ctx, req.Ref, sourceresolver.Opt{ImageOpt: &sourceresolver.ResolveImageOpt{ResolveMode: req.ResolveMode, Platform: toPlatform(req.Platform)}})
	if err != nil {
		return nil, err
	}
	return &gwpb.ResolveImageConfigResponse{Ref: ref, Digest: string(dgst), Config: dt}, nil
}

func (b *bridge) ResolveSourceMeta(ctx context.Context, req *gwpb.ResolveSourceMetaRequest) (*gwpb.ResolveSourceMetaResponse, error) {
	if req.Source == nil {
		return nil, status.Error(codes.InvalidArgument, "source is required")
	}
	if req.Image != nil && (req.Image.AttestationChain || len(req.Image.ResolveAttestations) > 0) {
		return nil, unsupported("attestation resolution")
	}
	resp, err := b.c.ResolveSourceMetadata(ctx, req.Source, sourceresolver.Opt{ImageOpt: &sourceresolver.ResolveImageOpt{ResolveMode: req.ResolveMode, Platform: toPlatform(req.Platform)}})
	if err != nil {
		return nil, err
	}
	out := &gwpb.ResolveSourceMetaResponse{Source: resp.Op}
	if resp.Image != nil {
		out.Image = &gwpb.ResolveSourceImageResponse{Digest: string(resp.Image.Digest), Config: resp.Image.Config}
	}
	return out, nil
}

func (b *bridge) Solve(ctx context.Context, req *gwpb.SolveRequest) (*gwpb.SolveResponse, error) {
	if req.Frontend != "" {
		return nil, unsupported("nested frontend " + req.Frontend)
	}
	if len(req.CacheImports) > 0 || len(req.SourcePolicies) > 0 || len(req.FrontendInputs) > 0 {
		return nil, unsupported("cache imports, source policies or frontend inputs")
	}
	res, err := b.c.Solve(ctx, client.SolveRequest{Evaluate: req.Evaluate, Definition: req.Definition})
	if err != nil {
		return nil, err
	}
	pbRes := &gwpb.Result{Metadata: res.Metadata}
	var id string
	var def *opspb.Definition
	if res.Ref != nil {
		r := res.Ref.(*Ref)
		id = identity.NewID()
		def = r.def
		b.mu.Lock()
		b.refs[id] = r
		b.mu.Unlock()
	}
	if req.AllowResultArrayRef {
		pbRes.Result = &gwpb.Result_Ref{Ref: &gwpb.Ref{Id: id, Def: def}}
	} else {
		pbRes.Result = &gwpb.Result_RefDeprecated{RefDeprecated: id}
	}
	if req.AllowResultReturn {
		return &gwpb.SolveResponse{Result: pbRes}, nil
	}
	return &gwpb.SolveResponse{Ref: id}, nil
}

func (b *bridge) ref(id string) (*Ref, error) {
	b.mu.Lock()
	defer b.mu.Unlock()
	if id == "" {
		return nil, status.Error(codes.InvalidArgument, "empty ref")
	}
	r, ok := b.refs[id]
	if !ok {
		return nil, status.Errorf(codes.NotFound, "no such ref %s", id)
	}
	return r, nil
}

func (b *bridge) ReadFile(ctx context.Context, req *gwpb.ReadFileRequest) (*gwpb.ReadFileResponse, error) {
	r, err := b.ref(req.Ref)
	if err != nil {
		return nil, err
	}
	rr := client.ReadRequest{Filename: req.FilePath}
	if req.Range != nil {
		rr.Range = &client.FileRange{Offset: int(req.Range.Offset), Length: int(req.Range.Length)}
	}
	dt, err := r.ReadFile(ctx, rr)
	if err != nil {
		return nil, err
	}
	return &gwpb.ReadFileResponse{Data: dt}, nil
}

func (b *bridge) ReadDir(ctx context.Context, req *gwpb.ReadDirRequest) (*gwpb.ReadDirResponse, error) {
	return nil, unsupported("frontend directory listing")
}

func (b *bridge) StatFile(ctx context.Context, req *gwpb.StatFileRequest) (*gwpb.StatFileResponse, error) {
	r, err := b.ref(req.Ref)
	if err != nil {
		return nil, err
	}
	st, err := r.StatFile(ctx, client.StatRequest{Path: req.Path})
	if err != nil {
		return nil, err
	}
	return &gwpb.StatFileResponse{Stat: st}, nil
}

func (b *bridge) Evaluate(ctx context.Context, req *gwpb.EvaluateRequest) (*gwpb.EvaluateResponse, error) {
	r, err := b.ref(req.Ref)
	if err != nil {
		return nil, err
	}
	if err := r.Evaluate(ctx); err != nil {
		return nil, err
	}
	return &gwpb.EvaluateResponse{}, nil
}

func (b *bridge) Inputs(ctx context.Context, req *gwpb.InputsRequest) (*gwpb.InputsResponse, error) {
	return &gwpb.InputsResponse{Definitions: map[string]*opspb.Definition{}}, nil
}

func (b *bridge) Warn(ctx context.Context, req *gwpb.WarnRequest) (*gwpb.WarnResponse, error) {
	if b.c.Warnf != nil {
		b.c.Warnf(strings.TrimSpace(string(req.Short)))
	}
	return &gwpb.WarnResponse{}, nil
}

func (b *bridge) Return(ctx context.Context, in *gwpb.ReturnRequest) (*gwpb.ReturnResponse, error) {
	b.mu.Lock()
	defer b.mu.Unlock()
	if b.done {
		return &gwpb.ReturnResponse{}, nil
	}
	b.done = true
	if in.Error != nil {
		b.err = fmt.Errorf("%s", in.Error.Message)
		if in.Error.Code == int32(codes.Unimplemented) || strings.Contains(in.Error.Message, "sprout cannot build") {
			b.err = &solver.Unsupported{Reasons: []string{in.Error.Message}}
		}
		return &gwpb.ReturnResponse{}, nil
	}
	if in.Result == nil {
		b.err = fmt.Errorf("frontend returned no result")
		return &gwpb.ReturnResponse{}, nil
	}
	if len(in.Result.Attestations) > 0 {
		b.err = &solver.Unsupported{Reasons: []string{"frontend attestations"}}
		return &gwpb.ReturnResponse{}, nil
	}
	res := &client.Result{Metadata: in.Result.Metadata}
	var id string
	switch r := in.Result.Result.(type) {
	case *gwpb.Result_RefDeprecated:
		id = r.RefDeprecated
	case *gwpb.Result_Ref:
		id = r.Ref.Id
	case *gwpb.Result_Refs, *gwpb.Result_RefsDeprecated:
		b.err = &solver.Unsupported{Reasons: []string{"multi-platform frontend result"}}
		return &gwpb.ReturnResponse{}, nil
	}
	ref, ok := b.refs[id]
	if !ok {
		b.err = fmt.Errorf("frontend returned unknown ref %q", id)
		return &gwpb.ReturnResponse{}, nil
	}
	res.SetRef(ref)
	b.result = res
	return &gwpb.ReturnResponse{}, nil
}

func (b *bridge) NewContainer(ctx context.Context, req *gwpb.NewContainerRequest) (*gwpb.NewContainerResponse, error) {
	return nil, unsupported("frontend containers")
}
