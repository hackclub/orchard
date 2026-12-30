package main

import (
	"context"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"os/exec"
	"os/signal"
	"path/filepath"
	"runtime/pprof"
	"strconv"
	"strings"
	"syscall"
	"time"

	"github.com/google/go-containerregistry/pkg/registry"
	"github.com/moby/buildkit/executor"
	"github.com/moby/buildkit/executor/resources"
	"github.com/moby/buildkit/executor/runcexecutor"
	"github.com/moby/buildkit/solver/pb"
	"github.com/moby/buildkit/util/network"
	digest "github.com/opencontainers/go-digest"

	"github.com/hackclub/orchard/sprout/internal/fileop"
	"github.com/hackclub/orchard/sprout/internal/gw"
	"github.com/hackclub/orchard/sprout/internal/oci"
	"github.com/hackclub/orchard/sprout/internal/solver"
	"github.com/hackclub/orchard/sprout/internal/state"
)

const (
	exitOK          = 0
	exitFailed      = 1
	exitUsage       = 2
	exitUnsupported = 3
	exitInternal    = 4
	exitCorrupt     = 5
)

type multi []string

func (m *multi) String() string     { return strings.Join(*m, ",") }
func (m *multi) Set(v string) error { *m = append(*m, v); return nil }

type report struct {
	Image         string              `json:"image,omitempty"`
	Pushed        string              `json:"pushed,omitempty"`
	Outcome       string              `json:"outcome"`
	Reasons       []string            `json:"reasons,omitempty"`
	Error         string              `json:"error,omitempty"`
	UploadedBytes int64               `json:"uploadedBytes"`
	UploadedBlobs int64               `json:"uploadedBlobs"`
	PackedLayers  int                 `json:"packedLayers"`
	PackedBytes   int64               `json:"packedBytes"`
	Timings       map[string]int64    `json:"timingsMs"`
	FrontendMemo  bool                `json:"frontendMemo"`
	Speculated    bool                `json:"speculated"`
	Steps         []solver.StepReport `json:"steps"`
}

func main() {
	if len(os.Args) < 2 {
		fmt.Fprintln(os.Stderr, "usage: sprout build|check|compare|gc|registry|smoke [flags]")
		os.Exit(exitUsage)
	}
	switch os.Args[1] {
	case "__fileop":
		os.Exit(fileop.Main())
	case "build":
		os.Exit(inPrivateNS(func() int { return build(os.Args[2:], false) }))
	case "check":
		os.Exit(build(os.Args[2:], true))
	case "compare":
		os.Exit(compare(os.Args[2:]))
	case "gc":
		os.Exit(gcCmd(os.Args[2:]))
	case "fsck":
		os.Exit(fsckCmd(os.Args[2:]))
	case "registry":
		serveRegistry(os.Args[2:])
	case "smoke":
		os.Exit(inPrivateNS(func() int { return smoke(os.Args[2:]) }))
	default:
		fmt.Fprintln(os.Stderr, "unknown command", os.Args[1])
		os.Exit(exitUsage)
	}
}

func inPrivateNS(fn func() int) int {
	if os.Getenv("SPROUT_PRIVATE_NS") == "1" {
		return fn()
	}
	code := runPrivate(nil)
	for i := 0; i < 2 && code == exitCorrupt; i++ {
		fmt.Fprintln(os.Stderr, "sprout: a cache entry was corrupt and has been dropped, building again")
		extra := []string{}
		if i == 1 {
			extra = append(extra, "SPROUT_RETRIED=1")
		}
		code = runPrivate(extra)
	}
	if code == exitCorrupt {
		code = exitInternal
	}
	return code
}

func runPrivate(extra []string) int {
	self, err := os.Executable()
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		return exitInternal
	}
	cmd := exec.Command(self, os.Args[1:]...)
	cmd.Env = append(append(os.Environ(), "SPROUT_PRIVATE_NS=1"), extra...)
	cmd.Stdin, cmd.Stdout, cmd.Stderr = os.Stdin, os.Stdout, os.Stderr
	cmd.SysProcAttr = &syscall.SysProcAttr{Unshareflags: syscall.CLONE_NEWNS, Pdeathsig: syscall.SIGKILL}
	sigs := make(chan os.Signal, 4)
	signal.Notify(sigs, syscall.SIGINT, syscall.SIGTERM)
	if err := cmd.Start(); err != nil {
		fmt.Fprintln(os.Stderr, "sprout: private mount namespace:", err)
		return exitInternal
	}
	go func() {
		for s := range sigs {
			cmd.Process.Signal(s)
		}
	}()
	err = cmd.Wait()
	var ee *exec.ExitError
	if errors.As(err, &ee) {
		if ee.ExitCode() >= 0 {
			return ee.ExitCode()
		}
		return exitInternal
	}
	if err != nil {
		return exitInternal
	}
	return exitOK
}

func serveRegistry(args []string) {
	fs := flag.NewFlagSet("registry", flag.ExitOnError)
	addr := fs.String("addr", ":5000", "listen address")
	dir := fs.String("dir", "/var/lib/sprout-registry", "blob directory")
	fs.Parse(args)
	os.MkdirAll(*dir, 0o755)
	h := registry.New(registry.WithBlobHandler(registry.NewDiskBlobHandler(*dir)), registry.Logger(log.New(io.Discard, "", 0)))
	log.Printf("registry on %s", *addr)
	log.Fatal(http.ListenAndServe(*addr, h))
}

func readSecrets(specs []string) (map[string][]byte, error) {
	out := map[string][]byte{}
	for _, s := range specs {
		var id, src, env string
		for _, part := range strings.Split(s, ",") {
			k, v, _ := strings.Cut(part, "=")
			switch k {
			case "id":
				id = v
			case "src", "source":
				src = v
			case "env":
				env = v
			}
		}
		if id == "" {
			return nil, fmt.Errorf("secret %q has no id", s)
		}
		switch {
		case src != "":
			b, err := os.ReadFile(src)
			if err != nil {
				return nil, fmt.Errorf("secret %s: %w", id, err)
			}
			out[id] = b
		case env != "":
			if v, ok := os.LookupEnv(env); ok {
				out[id] = []byte(v)
			}
		default:
			if v, ok := os.LookupEnv(id); ok {
				out[id] = []byte(v)
			}
		}
	}
	return out, nil
}

func build(args []string, checkOnly bool) int {
	if p := os.Getenv("SPROUT_CPUPROFILE"); p != "" {
		if f, err := os.Create(p); err == nil {
			pprof.StartCPUProfile(f)
			defer pprof.StopCPUProfile()
		}
	}
	fs := flag.NewFlagSet("build", flag.ExitOnError)
	ctxDir := fs.String("context", ".", "build context directory")
	dfDir := fs.String("dockerfile-dir", "", "directory holding the Dockerfile (defaults to the context)")
	file := fs.String("file", "Dockerfile", "Dockerfile name inside the Dockerfile directory")
	target := fs.String("target", "", "target stage")
	stateDir := fs.String("state", "/var/lib/sprout", "state directory")
	push := fs.String("push", "", "image reference to push")
	insecure := fs.Bool("insecure", false, "allow a plain http registry")
	progress := fs.String("progress", "plain", "plain or rawjson")
	quiet := fs.Bool("quiet", false, "hide command output in plain progress")
	branch := fs.String("branch", "", "branch being built")
	trusted := fs.Bool("trusted", false, "this build may write the shared caches (default branch only)")
	compress := fs.String("compression", "zstd", "zstd or gzip")
	level := fs.Int("compression-level", 0, "zstd level, 0 for fastest")
	mirrors := fs.Bool("mirrors", true, "fetch Docker Hub blobs by digest through public mirrors")
	quota := fs.String("quota", "", "evict least recently used cache above this size, e.g. 40G")
	runcRoot := fs.String("runc-root", "", "runc state directory")
	jsonOut := fs.String("json", "", "write a report here")
	var buildArgs, secrets, rawOpts multi
	fs.Var(&rawOpts, "opt", "raw frontend option KEY=VALUE")
	fs.Var(&buildArgs, "build-arg", "KEY=VALUE")
	fs.Var(&secrets, "secret", "id=ID,env=VAR or id=ID,src=PATH")
	fs.Parse(args)

	t0 := time.Now()
	rep := &report{Timings: map[string]int64{}}
	finish := func(code int, outcome string, err error) int {
		rep.Outcome = outcome
		if err != nil {
			rep.Error = err.Error()
			var u *solver.Unsupported
			if errors.As(err, &u) {
				rep.Reasons = u.Reasons
			}
		}
		rep.Timings["total"] = time.Since(t0).Milliseconds()
		if *jsonOut != "" {
			b, _ := json.MarshalIndent(rep, "", "  ")
			os.WriteFile(*jsonOut, b, 0o644)
		}
		switch code {
		case exitUnsupported:
			fmt.Fprintf(os.Stderr, "sprout: falling back to BuildKit: %v\n", err)
		case exitInternal:
			fmt.Fprintf(os.Stderr, "sprout: internal failure, falling back to BuildKit: %v\n", err)
		case exitFailed:
			fmt.Fprintf(os.Stderr, "error: %v\n", err)
		}
		return code
	}

	ctx, cancel := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer cancel()

	contextAbs, err := filepath.Abs(*ctxDir)
	if err != nil {
		return finish(exitUsage, "usage", err)
	}
	dockerfileAbs := contextAbs
	if *dfDir != "" {
		if dockerfileAbs, err = filepath.Abs(*dfDir); err != nil {
			return finish(exitUsage, "usage", err)
		}
	}
	sec, err := readSecrets(secrets)
	if err != nil {
		return finish(exitUsage, "usage", err)
	}
	if *progress != "plain" && *progress != "rawjson" {
		return finish(exitUsage, "usage", fmt.Errorf("unknown progress mode %q", *progress))
	}
	br := ""
	if !*trusted {
		br = *branch
		if br == "" {
			br = "untrusted"
		}
	}
	st, err := state.Open(*stateDir, br)
	if err != nil {
		return finish(exitInternal, "internal", err)
	}
	release, err := startup(st, *quota)
	if err != nil {
		return finish(exitInternal, "internal", err)
	}
	defer release()
	defer st.WaitPersisted()

	pr := &solver.Progress{W: os.Stdout, Mode: *progress, Quiet: *quiet}
	pr.SetOrigin(t0)
	images := &oci.Store{State: st, Mirrors: *mirrors}
	opts := map[string]string{
		"filename": *file,
		"platform": "linux/amd64",
	}
	if *target != "" {
		opts["target"] = *target
	}
	for _, kv := range buildArgs {
		k, v, _ := strings.Cut(kv, "=")
		opts["build-arg:"+k] = v
	}
	for _, kv := range rawOpts {
		k, v, _ := strings.Cut(kv, "=")
		opts[k] = v
	}
	locals := map[string]*solver.Local{
		"context":    {Dir: contextAbs},
		"dockerfile": {Dir: dockerfileAbs},
	}
	mark := time.Now()

	self, err := os.Executable()
	if err != nil {
		return finish(exitInternal, "internal", err)
	}
	var ex executor.Executor
	var execErr error
	{
		rr := *runcRoot
		if rr == "" {
			rr = filepath.Join(*stateDir, "runc", strconv.Itoa(os.Getpid()))
		}
		defer os.RemoveAll(rr)
		mon, err := resources.NewMonitor()
		if err != nil {
			return finish(exitInternal, "internal", err)
		}
		os.MkdirAll(rr, 0o711)
		stopTrace, err := solver.ServeTraceSocket(filepath.Join(rr, "otel-grpc.sock"))
		if err != nil {
			return finish(exitInternal, "internal", err)
		}
		defer stopTrace()
		ex, execErr = runcexecutor.New(runcexecutor.Opt{Root: rr, CommandCandidates: []string{"buildkit-runc", "runc"}, ResourceMonitor: mon, TracingSocket: filepath.Join(rr, "otel-grpc.sock")}, map[pb.NetMode]network.Provider{
			pb.NetMode_UNSET: network.NewHostProvider(),
			pb.NetMode_NONE:  network.NewNoneProvider(),
		})
	}
	newSolver := func(p *solver.Progress, images *oci.Store) (*solver.Solver, error) {
		return solver.New(solver.Options{State: st, Images: images, Locals: locals, Secrets: sec, Exec: ex, Progress: p, Helper: self, Log: os.Stderr, Export: solver.Export{Compression: *compress, Level: *level}})
	}
	var sv *solver.Solver
	defer func() {
		if sv != nil {
			sv.Close()
		}
	}()
	c := &gw.Client{Opts: opts, Locals: map[string]string{"context": contextAbs, "dockerfile": dockerfileAbs}, Resolver: images, Warnf: func(m string) {
		if *progress == "plain" {
			fmt.Fprintln(os.Stderr, "warning:", m)
		}
	}}
	c.Eval = evaluator{&sv}
	c.Frontends = frontendRunner{&sv}
	if os.Getenv("SPROUT_NO_FRONTEND_MEMO") == "" {
		c.Memo = memoStore{st}
	}

	var snap *solver.Snap
	var cfg []byte
	var solveErr error
	solved, tried := false, false
	if !checkOnly && execErr == nil && os.Getenv("SPROUT_NO_SPECULATE") == "" {
		mark = time.Now()
		tried = true
		if sp, ok := c.Speculate(ctx); ok {
			if g, err := solver.Load(sp.Ref.Definition()); err == nil && g.Check(map[string]bool{"context": true, "dockerfile": true}) == nil {
				spr := &solver.Progress{W: pr.W, Mode: pr.Mode, Quiet: pr.Quiet}
				spr.SetOrigin(t0)
				spr.Hold()
				ssv, err := newSolver(spr, &oci.Store{State: st, Mirrors: *mirrors})
				if err != nil {
					return finish(exitInternal, "internal", err)
				}
				sctx, scancel := context.WithCancel(ctx)
				type solveResult struct {
					snap *solver.Snap
					err  error
				}
				done := make(chan solveResult, 1)
				go func() {
					sn, err := ssv.Solve(sctx, g)
					done <- solveResult{sn, err}
				}()
				valid := sp.Validate(ctx)
				rep.Timings["frontend"] = time.Since(mark).Milliseconds()
				if valid {
					spr.Release()
					r := <-done
					scancel()
					sv, pr, snap, cfg, solveErr, solved = ssv, spr, r.snap, sp.Config, r.err, true
					c.Replayed = true
					rep.Speculated = true
				} else {
					scancel()
					<-done
					ssv.Wait()
					ssv.Close()
				}
			}
		}
	}
	if !solved {
		var err error
		if sv, err = newSolver(pr, images); err != nil {
			return finish(exitInternal, "internal", err)
		}
		mark = time.Now()
		var ref *gw.Ref
		if tried {
			ref, cfg, err = c.RunFresh(ctx)
		} else {
			ref, cfg, err = c.Run(ctx)
		}
		rep.Timings["frontend"] += time.Since(mark).Milliseconds()
		rep.FrontendMemo = c.Replayed
		if err != nil {
			return finish(exitUnsupported, "fallback", err)
		}
		g, err := solver.Load(ref.Definition())
		if err != nil {
			return finish(exitUnsupported, "fallback", err)
		}
		if err := g.Check(map[string]bool{"context": true, "dockerfile": true}); err != nil {
			return finish(exitUnsupported, "fallback", err)
		}
		if checkOnly {
			return finish(exitOK, "supported", nil)
		}
		if execErr != nil {
			return finish(exitInternal, "internal", execErr)
		}
		mark = time.Now()
		snap, solveErr = sv.Solve(ctx, g)
		rep.Timings["build"] = time.Since(mark).Milliseconds()
	} else {
		rep.FrontendMemo = true
		rep.Timings["build"] = time.Since(mark).Milliseconds() - rep.Timings["frontend"]
	}
	rep.Steps = pr.Steps()
	if err := solveErr; err != nil {
		var ee *solver.ExecError
		var u *solver.Unsupported
		switch {
		case errors.As(err, &ee):
			return finish(exitFailed, "failed", err)
		case errors.As(err, &u):
			return finish(exitUnsupported, "fallback", err)
		case ctx.Err() != nil:
			return finish(exitFailed, "cancelled", err)
		case errors.Is(err, state.ErrCorrupt) && os.Getenv("SPROUT_RETRIED") == "":
			return finish(exitCorrupt, "corrupt", err)
		default:
			return finish(exitInternal, "internal", err)
		}
	}
	mark = time.Now()
	exportPV := pr.StartNamed(digest.FromString("export"), "exporting to image")
	img, stats, err := sv.Assemble(snap, cfg, solver.Export{Compression: *compress, Level: *level})
	rep.Timings["pack"] = time.Since(mark).Milliseconds()
	rep.PackedLayers, rep.PackedBytes = stats.PackedLayers, stats.PackedBytes
	if err != nil {
		exportPV.Done(err)
		if errors.Is(err, state.ErrCorrupt) && os.Getenv("SPROUT_RETRIED") == "" {
			return finish(exitCorrupt, "corrupt", err)
		}
		return finish(exitInternal, "internal", err)
	}
	dg, err := img.Digest()
	if err != nil {
		exportPV.Done(err)
		return finish(exitInternal, "internal", err)
	}
	rep.Image = dg.String()
	if *push != "" {
		mark = time.Now()
		exportPV.Logf("pushing layers")
		res, err := oci.Push(ctx, *push, img, *insecure, nil)
		rep.Timings["push"] = time.Since(mark).Milliseconds()
		if err != nil {
			exportPV.Done(err)
			return finish(exitInternal, "internal", fmt.Errorf("push: %w", err))
		}
		exportPV.Logf("pushing manifest for %s@%s", *push, dg)
		rep.Pushed = *push
		rep.UploadedBytes, rep.UploadedBlobs = res.UploadedBytes, res.UploadedBlobs
	}
	exportPV.Done(nil)
	rep.Steps = pr.Steps()
	if *progress == "plain" {
		fmt.Fprintf(os.Stderr, "done %s in %.2fs (frontend %.2fs, build %.2fs, pack %.2fs, push %.2fs)\n", dg.String()[:19],
			secs(time.Since(t0).Milliseconds()), secs(rep.Timings["frontend"]), secs(rep.Timings["build"]), secs(rep.Timings["pack"]), secs(rep.Timings["push"]))
	}
	return finish(exitOK, "built", nil)
}

type evaluator struct{ s **solver.Solver }

func (e evaluator) Snapshot(ctx context.Context, def *pb.Definition) (solver.FS, error) {
	g, err := solver.Load(def)
	if err != nil {
		return nil, err
	}
	if err := g.Check(map[string]bool{"context": true, "dockerfile": true}); err != nil {
		return nil, err
	}
	return (*e.s).Snapshot(ctx, g)
}

type frontendRunner struct{ s **solver.Solver }

func (f frontendRunner) RunFrontend(ctx context.Context, img gw.FrontendImage, env []string, networkNone bool, metadata []byte, stdin io.ReadCloser, stdout io.WriteCloser) error {
	return (*f.s).RunFrontend(ctx, img.Ref, img.Config, env, networkNone, metadata, stdin, stdout)
}

func secs(ms int64) float64 { return float64(ms) / 1000 }

func startup(st *state.Store, quota string) (func(), error) {
	unlock, ok, err := st.TryLock("state", true)
	if err != nil {
		return nil, err
	}
	if ok {
		st.CleanTmp()
		if quota != "" {
			if q, err := parseSize(quota); err == nil && st.GCDue(10*time.Minute) {
				st.GC(q, nil)
				st.MarkGC()
			}
		}
		unlock()
	}
	return st.Shared("state")
}

func parseSize(s string) (int64, error) {
	s = strings.TrimSpace(strings.ToUpper(s))
	mult := int64(1)
	for _, u := range []struct {
		suf string
		m   int64
	}{{"T", 1 << 40}, {"G", 1 << 30}, {"M", 1 << 20}, {"K", 1 << 10}} {
		if strings.HasSuffix(s, u.suf) {
			mult = u.m
			s = strings.TrimSuffix(s, u.suf)
			break
		}
	}
	var n int64
	if _, err := fmt.Sscanf(s, "%d", &n); err != nil {
		return 0, err
	}
	return n * mult, nil
}

func gcCmd(args []string) int {
	fs := flag.NewFlagSet("gc", flag.ExitOnError)
	stateDir := fs.String("state", "/var/lib/sprout", "state directory")
	quota := fs.String("quota", "", "target size")
	fs.Parse(args)
	q, err := parseSize(*quota)
	if err != nil {
		fmt.Fprintln(os.Stderr, "quota:", err)
		return exitUsage
	}
	st, err := state.Open(*stateDir, "")
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		return exitInternal
	}
	unlock, ok, err := st.TryLock("state", true)
	if err != nil || !ok {
		fmt.Fprintln(os.Stderr, "a build is running, not collecting")
		return exitFailed
	}
	defer unlock()
	st.CleanTmp()
	res := st.GC(q, func(f string, a ...any) { fmt.Printf(f+"\n", a...) })
	fmt.Printf("gc: %d bytes in use after evicting %d entries (%d bytes)\n", res.After, res.Evicted, res.Freed)
	return exitOK
}

func fsckCmd(args []string) int {
	fs := flag.NewFlagSet("fsck", flag.ExitOnError)
	stateDir := fs.String("state", "/var/lib/sprout", "state directory")
	fs.Parse(args)
	st, err := state.Open(*stateDir, "")
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		return exitInternal
	}
	res := st.Fsck()
	for _, b := range res.Bad {
		fmt.Println("bad:", b)
	}
	fmt.Printf("fsck: %d entries, %d bad\n", res.Records, len(res.Bad))
	if len(res.Bad) > 0 {
		return exitFailed
	}
	return exitOK
}

type memoStore struct{ s *state.Store }

func (m memoStore) Get(key string) ([]byte, bool) { return m.s.MemoGet(key) }
func (m memoStore) Put(key string, b []byte)      { m.s.MemoPut(key, b) }
