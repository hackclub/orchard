package solver

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"io"
	"os"
	"path"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/containerd/containerd/v2/core/mount"
	"github.com/moby/buildkit/executor"
	"github.com/moby/buildkit/identity"
	"github.com/moby/buildkit/solver/pb"
	"github.com/moby/sys/user"
	fscopy "github.com/tonistiigi/fsutil/copy"
	"golang.org/x/sys/unix"

	"github.com/hackclub/orchard/sprout/internal/failpoint"
	"github.com/hackclub/orchard/sprout/internal/state"
)

type mountable struct {
	mounts []mount.Mount
}

type mountableRef struct{ m *mountable }

func (r mountableRef) Mount() ([]mount.Mount, func() error, error) {
	return r.m.mounts, func() error { return nil }, nil
}
func (r mountableRef) IdentityMapping() *user.IdentityMapping { return nil }

type src struct{ m *mountable }

func (s src) Mount(ctx context.Context, readonly bool) (executor.MountableRef, error) {
	return mountableRef{s.m}, nil
}

func (s *Solver) overlay(lowers []string, upper, work string, ro bool) []mount.Mount {
	if upper == "" && len(lowers) == 1 {
		opts := []string{"rbind"}
		if ro {
			opts = append(opts, "ro")
		}
		return []mount.Mount{{Type: "bind", Source: lowers[0], Options: opts}}
	}
	lowers = s.shortLowers(lowers)
	rev := make([]string, len(lowers))
	for i, l := range lowers {
		rev[len(lowers)-1-i] = l
	}
	opts := []string{"index=off", "redirect_dir=off", "metacopy=off"}
	if upper != "" {
		opts = append(opts, "upperdir="+upper, "workdir="+work, "volatile")
	}
	opts = append(opts, "lowerdir="+strings.Join(rev, ":"))
	if ro {
		opts = append(opts, "ro")
	}
	return []mount.Mount{{Type: "overlay", Source: "overlay", Options: opts}}
}

func (s *Solver) shortLowers(lowers []string) []string {
	n := 0
	for _, l := range lowers {
		n += len(l) + 1
	}
	if n < 2048 {
		return lowers
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.links == nil {
		s.links = map[string]string{}
	}
	dir := filepath.Join(s.tmp, "lf")
	os.MkdirAll(dir, 0o755)
	out := make([]string, len(lowers))
	for i, l := range lowers {
		short, ok := s.links[l]
		if !ok {
			short = filepath.Join(dir, strconv.FormatInt(int64(len(s.links)), 36))
			os.Remove(short)
			if err := os.Symlink(l, short); err != nil {
				return lowers
			}
			s.links[l] = short
		}
		out[i] = short
	}
	return out
}

func (s *Solver) emptyDir() (string, error) {
	d := filepath.Join(s.tmp, "empty")
	if err := os.MkdirAll(d, 0o755); err != nil {
		return "", err
	}
	return d, nil
}

func (s *Solver) readonlyView(snap *Snap) ([]mount.Mount, error) {
	if snap.local != nil {
		dir, err := snap.local.farm(s)
		if err != nil {
			return nil, err
		}
		return []mount.Mount{{Type: "bind", Source: dir, Options: []string{"rbind", "ro"}}}, nil
	}
	dirs := snap.Dirs()
	if len(dirs) == 0 {
		d, err := s.emptyDir()
		if err != nil {
			return nil, err
		}
		dirs = []string{d}
	}
	if len(dirs) == 1 {
		return s.overlay(dirs, "", "", true), nil
	}
	return s.overlay(dirs, "", "", true), nil
}

func (s *Solver) scratchUpper() (string, string, error) {
	d := filepath.Join(s.tmp, identity.NewID())
	up, wk := filepath.Join(d, "u"), filepath.Join(d, "w")
	for _, x := range []string{up, wk} {
		if err := os.MkdirAll(x, 0o755); err != nil {
			return "", "", err
		}
	}
	return up, wk, nil
}

func (s *Solver) writableView(snap *Snap) ([]mount.Mount, error) {
	up, wk, err := s.scratchUpper()
	if err != nil {
		return nil, err
	}
	var dirs []string
	if snap.local != nil {
		dir, err := snap.local.farm(s)
		if err != nil {
			return nil, err
		}
		dirs = []string{dir}
	} else {
		dirs = snap.Dirs()
	}
	if len(dirs) == 0 {
		d, err := s.emptyDir()
		if err != nil {
			return nil, err
		}
		dirs = []string{d}
	}
	return s.overlay(dirs, up, wk, false), nil
}

func (s *Solver) execKey(ctx context.Context, v *Vertex, e *pb.ExecOp, ins []*Snap) (string, error) {
	cp := e.CloneVT()
	if cp.Meta != nil {
		cp.Meta.ProxyEnv = nil
	}
	b, err := cp.MarshalVT()
	if err != nil {
		return "", err
	}
	parts := []string{EngineVersion, "exec", string(b)}
	for _, m := range e.Mounts {
		if m.Input < 0 {
			parts = append(parts, "-")
			continue
		}
		in := ins[m.Input]
		if m.Dest != pb.RootMount && m.MountType == pb.MountType_BIND && m.Readonly && m.Selector != "" {
			k, err := s.selectedKey(ctx, in, []string{m.Selector}, true)
			if err != nil {
				return "", err
			}
			parts = append(parts, k)
			continue
		}
		parts = append(parts, in.Key)
	}
	return h(parts...), nil
}

func (s *Solver) exec(ctx context.Context, v *Vertex, e *pb.ExecOp, ins []*Snap) (*Snap, error) {
	key, err := s.execKey(ctx, v, e, ins)
	if err != nil {
		return nil, err
	}
	var rootMount *pb.Mount
	for _, m := range e.Mounts {
		if m.Dest == pb.RootMount {
			rootMount = m
		}
	}
	base := emptySnap
	if rootMount.Input >= 0 {
		base = ins[rootMount.Input]
	}
	if base.local != nil {
		return nil, &Unsupported{Reasons: []string{v.Name() + ": exec on a local source"}}
	}
	needs := func() []*Snap { return ins }
	return s.step(ctx, v, base, key, needs, func(ctx context.Context, layer string, pv *ProgressVertex) error {
		return s.runExec(ctx, v, e, ins, base, layer, pv)
	})
}

func (s *Solver) runExec(ctx context.Context, v *Vertex, e *pb.ExecOp, ins []*Snap, base *Snap, layer string, pv *ProgressVertex) error {
	work := layer + ".work"
	if err := os.MkdirAll(work, 0o700); err != nil {
		return err
	}
	defer state.RemoveAll(work)
	lowers := base.Dirs()
	if len(lowers) == 0 {
		d, err := s.emptyDir()
		if err != nil {
			return err
		}
		lowers = []string{d}
	}
	root := executor.Mount{Src: src{&mountable{mounts: s.overlay(lowers, layer, work, false)}}, Dest: "/"}
	var mounts []executor.Mount
	var cleanups []func()
	defer func() {
		for i := len(cleanups) - 1; i >= 0; i-- {
			cleanups[i]()
		}
	}()
	wd := e.Meta.Cwd
	for _, m := range e.Mounts {
		if m.Dest == pb.RootMount {
			continue
		}
		dest := m.Dest
		if !path.IsAbs(dest) {
			dest = path.Join("/", wd, dest)
		}
		var ms []mount.Mount
		switch m.MountType {
		case pb.MountType_BIND:
			in := emptySnap
			if m.Input >= 0 {
				in = ins[m.Input]
			}
			var err error
			if m.Readonly {
				ms, err = s.readonlyView(in)
			} else {
				ms, err = s.writableView(in)
			}
			if err != nil {
				return err
			}
		case pb.MountType_CACHE:
			var in *Snap
			if m.Input >= 0 {
				in = ins[m.Input]
			}
			dir, release, err := s.cacheDir(ctx, m.CacheOpt, in)
			if err != nil {
				return err
			}
			cleanups = append(cleanups, release)
			ms = []mount.Mount{{Type: "bind", Source: dir, Options: []string{"rbind"}}}
			if m.Readonly {
				ms[0].Options = append(ms[0].Options, "ro")
			}
		case pb.MountType_TMPFS:
			opt := []string{"nosuid"}
			if m.Readonly {
				opt = append(opt, "ro")
			}
			if m.TmpfsOpt != nil && m.TmpfsOpt.Size > 0 {
				opt = append(opt, fmt.Sprintf("size=%d", m.TmpfsOpt.Size))
			}
			ms = []mount.Mount{{Type: "tmpfs", Source: "tmpfs", Options: opt}}
		case pb.MountType_SECRET:
			data, ok := s.o.Secrets[m.SecretOpt.ID]
			if !ok {
				if m.SecretOpt.Optional {
					continue
				}
				return fmt.Errorf("secret %s: not provided", m.SecretOpt.ID)
			}
			sm, release, err := s.secretMount(m.SecretOpt, data)
			if err != nil {
				return err
			}
			cleanups = append(cleanups, release)
			ms = sm
		default:
			return &Unsupported{Reasons: []string{"mount type " + m.MountType.String()}}
		}
		mounts = append(mounts, executor.Mount{Src: src{&mountable{mounts: ms}}, Selector: m.Selector, Dest: dest, Readonly: m.Readonly})
	}
	sortMounts(mounts)
	env := append([]string{}, e.Meta.Env...)
	if e.Meta.ProxyEnv != nil {
		env = append(env, proxyEnvList(e.Meta.ProxyEnv)...)
	}
	env = addDefaultEnv(env, "PATH", "/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin")
	for _, se := range e.Secretenv {
		data, ok := s.o.Secrets[se.ID]
		if !ok && !se.Optional {
			return fmt.Errorf("secret %s: not provided", se.ID)
		}
		env = append(env, se.Name+"="+string(data))
	}
	meta := executor.Meta{
		Args:                      e.Meta.Args,
		Env:                       env,
		Cwd:                       e.Meta.Cwd,
		User:                      e.Meta.User,
		Hostname:                  e.Meta.Hostname,
		NetMode:                   e.Network,
		SecurityMode:              e.Security,
		RemoveMountStubsRecursive: e.Meta.RemoveMountStubsRecursive,
	}
	out := pv.Writer(1)
	errw := pv.Writer(2)
	defer out.Close()
	defer errw.Close()
	tail := &tailBuffer{max: 8192}
	ctx, span := execSpan(ctx, v.Name())
	defer span.End()
	_, err := s.o.Exec.Run(ctx, "", root, mounts, executor.ProcessInfo{
		Meta:   meta,
		Stdin:  io.NopCloser(bytes.NewReader(nil)),
		Stdout: multiCloser{io.MultiWriter(out, tail), out},
		Stderr: multiCloser{io.MultiWriter(errw, tail), errw},
	}, nil)
	failpoint.Hit("after-run")
	if err != nil {
		var ee interface{ ExitCode() int }
		code := -1
		if errors.As(err, &ee) {
			code = ee.ExitCode()
		}
		return &ExecError{Cmd: v.Name(), Code: code, Err: err}
	}
	return nil
}

type ExecError struct {
	Cmd  string
	Code int
	Err  error
}

func (e *ExecError) Error() string {
	return fmt.Sprintf("process %q did not complete successfully: %v", e.Cmd, e.Err)
}

func (e *ExecError) Unwrap() error { return e.Err }

type multiCloser struct {
	io.Writer
	c io.Closer
}

func (m multiCloser) Close() error { return nil }

type tailBuffer struct {
	mu  sync.Mutex
	buf []byte
	max int
}

func (t *tailBuffer) Write(p []byte) (int, error) {
	t.mu.Lock()
	defer t.mu.Unlock()
	t.buf = append(t.buf, p...)
	if len(t.buf) > t.max {
		t.buf = t.buf[len(t.buf)-t.max:]
	}
	return len(p), nil
}

func sortMounts(m []executor.Mount) {
	for i := 1; i < len(m); i++ {
		for j := i; j > 0 && m[j].Dest < m[j-1].Dest; j-- {
			m[j], m[j-1] = m[j-1], m[j]
		}
	}
}

func addDefaultEnv(env []string, k, v string) []string {
	for _, kv := range env {
		if strings.HasPrefix(kv, k+"=") {
			return env
		}
	}
	return append(env, k+"="+v)
}

func proxyEnvList(p *pb.ProxyEnv) []string {
	var out []string
	add := func(k, v string) {
		if v != "" {
			out = append(out, k+"="+v, strings.ToLower(k)+"="+v)
		}
	}
	add("HTTP_PROXY", p.HttpProxy)
	add("HTTPS_PROXY", p.HttpsProxy)
	add("FTP_PROXY", p.FtpProxy)
	add("NO_PROXY", p.NoProxy)
	add("ALL_PROXY", p.AllProxy)
	return out
}

func (s *Solver) secretMount(opt *pb.SecretOpt, data []byte) ([]mount.Mount, func(), error) {
	dir, err := os.MkdirTemp(s.tmp, "secret")
	if err != nil {
		return nil, nil, err
	}
	if err := os.Chmod(dir, 0o711); err != nil {
		os.RemoveAll(dir)
		return nil, nil, err
	}
	var extra []string
	if opt.Mode&0o111 == 0 {
		extra = append(extra, "noexec")
	}
	tmpOpts := append([]string{"nodev", "nosuid", fmt.Sprintf("uid=%d,gid=%d", os.Geteuid(), os.Getegid())}, extra...)
	if err := mount.All([]mount.Mount{{Type: "tmpfs", Source: "tmpfs", Options: tmpOpts}}, dir); err != nil {
		os.RemoveAll(dir)
		return nil, nil, err
	}
	release := func() {
		unix.Unmount(dir, unix.MNT_DETACH)
		os.RemoveAll(dir)
	}
	fp := filepath.Join(dir, identity.NewID())
	if err := os.WriteFile(fp, data, 0o600); err != nil {
		release()
		return nil, nil, err
	}
	if err := os.Chown(fp, int(opt.Uid), int(opt.Gid)); err != nil {
		release()
		return nil, nil, err
	}
	if err := os.Chmod(fp, os.FileMode(opt.Mode&0o777)); err != nil {
		release()
		return nil, nil, err
	}
	return []mount.Mount{{Type: "bind", Source: fp, Options: append([]string{"ro", "rbind", "nodev", "nosuid"}, extra...)}}, release, nil
}

func (s *Solver) cacheDir(ctx context.Context, opt *pb.CacheOpt, in *Snap) (string, func(), error) {
	id := opt.ID
	sum := h("cache", id)[:24]
	if in != nil {
		sum = h("cache", id, in.Key)[:24]
	}
	shared := s.o.State.Abs(filepath.Join("cache", sum))
	unlockInit, err := s.o.State.Lock("cache-init-" + sum)
	if err != nil {
		return "", nil, err
	}
	if _, err := os.Stat(shared + ".ready"); err != nil {
		state.RemoveAll(shared)
		if err := os.MkdirAll(shared, 0o755); err != nil {
			unlockInit()
			return "", nil, err
		}
		if in != nil && len(in.Layers) > 0 {
			if err := s.materializeInto(ctx, in, shared); err != nil {
				unlockInit()
				return "", nil, err
			}
		}
		if err := state.WriteAtomic(shared+".ready", nil); err != nil {
			unlockInit()
			return "", nil, err
		}
	}
	unlockInit()
	now := nowTime()
	os.Chtimes(shared+".ready", now, now)
	release := func() {}
	dir := shared
	switch opt.Sharing {
	case pb.CacheSharingOpt_LOCKED:
		unlock, err := s.o.State.Lock("cache-" + sum)
		if err != nil {
			return "", nil, err
		}
		release = unlock
	case pb.CacheSharingOpt_PRIVATE:
		unlock, ok, err := s.o.State.TryLock("cache-"+sum, true)
		if err != nil {
			return "", nil, err
		}
		if ok {
			release = unlock
		} else {
			d, err := os.MkdirTemp(s.tmp, "cache-private")
			if err != nil {
				return "", nil, err
			}
			dir = d
		}
	default:
		unlock, err := s.o.State.Shared("cache-" + sum)
		if err != nil {
			return "", nil, err
		}
		release = unlock
	}
	if s.o.State.Branch != "" && dir == shared {
		up := filepath.Join(s.o.State.Root, "br", state.BranchID(s.o.State.Branch), "cache", sum)
		wk := up + ".work"
		merged := filepath.Join(s.tmp, "cachemnt-"+identity.NewID())
		for _, d := range []string{up, wk, merged} {
			if err := os.MkdirAll(d, 0o755); err != nil {
				release()
				return "", nil, err
			}
		}
		opts := "lowerdir=" + shared + ",upperdir=" + up + ",workdir=" + wk + ",index=off,redirect_dir=off,metacopy=off"
		if err := unix.Mount("overlay", merged, "overlay", 0, opts); err != nil {
			release()
			return "", nil, fmt.Errorf("branch cache view: %w", err)
		}
		prev := release
		release = func() {
			unix.Unmount(merged, unix.MNT_DETACH)
			prev()
		}
		dir = merged
	}
	return dir, release, nil
}

func (s *Solver) materializeInto(ctx context.Context, in *Snap, dst string) error {
	ms, err := s.readonlyView(in)
	if err != nil {
		return err
	}
	view := filepath.Join(s.tmp, "view-"+identity.NewID())
	if err := os.MkdirAll(view, 0o755); err != nil {
		return err
	}
	if err := mount.All(ms, view); err != nil {
		return err
	}
	defer mount.Unmount(view, 0)
	return copyTree(ctx, view, dst)
}

func copyTree(ctx context.Context, src, dst string) error {
	return fscopy.Copy(ctx, src, "/", dst, "/", func(ci *fscopy.CopyInfo) {
		ci.CopyDirContents = true
		ci.XAttrErrorHandler = func(string, string, string, error) error { return nil }
	})
}

func nowTime() time.Time { return time.Now() }
