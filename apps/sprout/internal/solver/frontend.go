package solver

import (
	"context"
	"io"
	"os"
	"path/filepath"

	"github.com/containerd/containerd/v2/core/mount"
	"github.com/moby/buildkit/executor"
	"github.com/moby/buildkit/identity"
	"github.com/moby/buildkit/solver/pb"
	ocispecs "github.com/opencontainers/image-spec/specs-go/v1"
)

func (s *Solver) RunFrontend(ctx context.Context, ref string, cfg ocispecs.Image, env []string, networkNone bool, metadata []byte, stdin io.ReadCloser, stdout io.WriteCloser) error {
	pv := s.o.Progress.StartNamed(digestOf("frontend", ref), "[internal] load frontend "+ref)
	img, err := s.o.Images.Pull(ctx, ref, func(f string, a ...any) { pv.Logf(f, a...) })
	if err != nil {
		pv.Done(err)
		return err
	}
	pv.Cached(true)
	pv.Done(nil)
	var lowers []string
	for _, l := range img.Layers {
		lowers = append(lowers, l.Dir)
	}
	up, wk, err := s.scratchUpper()
	if err != nil {
		return err
	}
	if len(lowers) == 0 {
		d, err := s.emptyDir()
		if err != nil {
			return err
		}
		lowers = []string{d}
	}
	md := filepath.Join(s.tmp, "frontend-meta-"+identity.NewID())
	if err := os.MkdirAll(md, 0o755); err != nil {
		return err
	}
	if err := os.WriteFile(filepath.Join(md, "frontend.bin"), metadata, 0o400); err != nil {
		return err
	}
	args := []string{"/run"}
	if cfg.Config.Entrypoint != nil {
		args = cfg.Config.Entrypoint
	}
	cwd := "/"
	if cfg.Config.WorkingDir != "" {
		cwd = cfg.Config.WorkingDir
	}
	meta := executor.Meta{Env: env, Args: args, Cwd: cwd, RemoveMountStubsRecursive: true}
	if networkNone {
		meta.NetMode = pb.NetMode_NONE
	}
	root := executor.Mount{Src: src{&mountable{mounts: s.overlay(lowers, up, wk, false)}}, Dest: "/"}
	mounts := []executor.Mount{{Src: src{&mountable{mounts: []mount.Mount{{Type: "bind", Source: md, Options: []string{"rbind", "ro"}}}}}, Dest: "/run/config/buildkit/metadata", Readonly: true}}
	ctx, span := execSpan(ctx, "frontend")
	defer span.End()
	_, err = s.o.Exec.Run(ctx, "", root, mounts, executor.ProcessInfo{Meta: meta, Stdin: stdin, Stdout: stdout, Stderr: nopCloser{s.o.Log}}, nil)
	return err
}

type nopCloser struct{ io.Writer }

func (nopCloser) Close() error { return nil }
