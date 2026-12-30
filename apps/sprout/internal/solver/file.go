package solver

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"os"
	"os/exec"
	"path"
	"path/filepath"
	"strings"
	"sync"
	"syscall"
	"time"

	"github.com/moby/buildkit/identity"
	"github.com/moby/buildkit/solver/pb"
	"github.com/moby/sys/user"

	"github.com/hackclub/orchard/sprout/internal/failpoint"
	"github.com/hackclub/orchard/sprout/internal/fileop"
	"github.com/hackclub/orchard/sprout/internal/fsx"
	"github.com/hackclub/orchard/sprout/internal/state"
)

func (s *Solver) fileKey(ctx context.Context, v *Vertex, f *pb.FileOp, ins []*Snap) (string, error) {
	parts := []string{EngineVersion, "file"}
	full := map[int64]bool{}
	sel := map[int64][]string{}
	follow := map[int64]bool{}
	for i, a := range f.Actions {
		b, err := a.MarshalVT()
		if err != nil {
			return "", err
		}
		parts = append(parts, string(b))
		if i == 0 && a.Input >= 0 {
			full[a.Input] = true
		}
		owners := []*pb.ChownOpt{}
		switch act := a.Action.(type) {
		case *pb.FileAction_Copy:
			if act.Copy.AttemptUnpackDockerCompatibility {
				parts = append(parts, fmt.Sprintf("xz=%v", hostHasXZ()))
			}
			if a.SecondaryInput >= 0 {
				sel[a.SecondaryInput] = append(sel[a.SecondaryInput], act.Copy.Src)
				if act.Copy.FollowSymlink {
					follow[a.SecondaryInput] = true
				}
			}
			owners = append(owners, act.Copy.Owner)
		case *pb.FileAction_Mkdir:
			owners = append(owners, act.Mkdir.Owner)
		case *pb.FileAction_Mkfile:
			owners = append(owners, act.Mkfile.Owner)
		}
		for _, o := range owners {
			if o == nil {
				continue
			}
			for _, u := range []*pb.UserOpt{o.User, o.Group} {
				if u == nil {
					continue
				}
				if n, ok := u.User.(*pb.UserOpt_ByName); ok {
					full[n.ByName.Input] = true
				}
			}
		}
	}
	for j, in := range ins {
		idx := int64(j)
		switch {
		case full[idx]:
			parts = append(parts, fmt.Sprintf("in%d", j), in.Key)
		case len(sel[idx]) > 0:
			k, err := s.selectedKey(ctx, in, sel[idx], follow[idx])
			if err != nil {
				return "", err
			}
			parts = append(parts, fmt.Sprintf("sel%d", j), k)
		default:
			parts = append(parts, fmt.Sprintf("unused%d", j))
		}
	}
	return h(parts...), nil
}

func (s *Solver) file(ctx context.Context, v *Vertex, f *pb.FileOp, ins []*Snap) (*Snap, error) {
	key, err := s.fileKey(ctx, v, f, ins)
	if err != nil {
		return nil, err
	}
	base := emptySnap
	if in := f.Actions[0].Input; in >= 0 {
		base = ins[in]
	}
	if base.local != nil {
		return nil, &Unsupported{Reasons: []string{v.Name() + ": file op on a local source"}}
	}
	needs := func() []*Snap { return ins }
	ckey := s.fileContentKey(ctx, f, ins)
	safe := func(src *state.Record) bool { return s.aliasSafe(f, base, src) }
	return s.stepAlias(ctx, v, base, key, ckey, safe, needs, func(ctx context.Context, layer string, pv *ProgressVertex) error {
		return s.runFile(ctx, v, f, ins, base, layer)
	})
}

func (s *Solver) resolveOwner(o *pb.ChownOpt, ins []*Snap) (*fileop.User, error) {
	if o == nil {
		return nil, nil
	}
	var us fileop.User
	if o.User != nil {
		switch u := o.User.User.(type) {
		case *pb.UserOpt_ByName:
			data, err := s.readUserFile(ins[u.ByName.Input], "/etc/passwd")
			if err == nil {
				users, err := user.ParsePasswdFilter(bytes.NewReader(data), func(uu user.User) bool { return uu.Name == u.ByName.Name })
				if err != nil {
					return nil, err
				}
				if len(users) > 0 {
					us.UID, us.GID = users[0].Uid, users[0].Gid
				}
			}
		case *pb.UserOpt_ByID:
			us.UID, us.GID = int(u.ByID), int(u.ByID)
		}
	}
	if o.Group != nil {
		switch u := o.Group.User.(type) {
		case *pb.UserOpt_ByName:
			data, err := s.readUserFile(ins[u.ByName.Input], "/etc/group")
			if err == nil {
				groups, err := user.ParseGroupFilter(bytes.NewReader(data), func(g user.Group) bool { return g.Name == u.ByName.Name })
				if err != nil {
					return nil, err
				}
				if len(groups) > 0 {
					us.GID = groups[0].Gid
				}
			}
		case *pb.UserOpt_ByID:
			us.GID = int(u.ByID)
		}
	}
	return &us, nil
}

func (s *Solver) readUserFile(in *Snap, p string) ([]byte, error) {
	if in.local != nil {
		rc, err := in.local.open(p)
		if err != nil {
			return nil, err
		}
		defer rc.Close()
		var b bytes.Buffer
		_, err = b.ReadFrom(rc)
		return b.Bytes(), err
	}
	return fsx.ReadFile(in.Dirs(), p)
}

func (s *Solver) runFile(ctx context.Context, v *Vertex, f *pb.FileOp, ins []*Snap, base *Snap, layer string) error {
	work := layer + ".work"
	if err := os.MkdirAll(work, 0o700); err != nil {
		return err
	}
	defer os.RemoveAll(work)
	lowers := base.Dirs()
	if len(lowers) == 0 {
		d, err := s.emptyDir()
		if err != nil {
			return err
		}
		lowers = []string{d}
	}
	spec := fileop.Spec{
		XZ:   hostHasXZ(),
		Jail: filepath.Join(s.tmp, "jail-"+identity.NewID()),
		Dest: s.overlay(lowers, layer, work, false),
	}
	slot := map[int64]int{}
	for _, a := range f.Actions {
		b, err := a.MarshalVT()
		if err != nil {
			return err
		}
		act := fileop.Action{Proto: b, Src: -1}
		switch x := a.Action.(type) {
		case *pb.FileAction_Copy:
			if a.SecondaryInput >= 0 {
				n, ok := slot[a.SecondaryInput]
				if !ok {
					ms, err := s.readonlyView(ins[a.SecondaryInput])
					if err != nil {
						return err
					}
					n = len(spec.Sources)
					spec.Sources = append(spec.Sources, ms)
					slot[a.SecondaryInput] = n
				}
				act.Src = n
			}
			if act.Owner, err = s.resolveOwner(x.Copy.Owner, ins); err != nil {
				return err
			}
		case *pb.FileAction_Mkdir:
			if act.Owner, err = s.resolveOwner(x.Mkdir.Owner, ins); err != nil {
				return err
			}
		case *pb.FileAction_Mkfile:
			if act.Owner, err = s.resolveOwner(x.Mkfile.Owner, ins); err != nil {
				return err
			}
		}
		spec.Actions = append(spec.Actions, act)
	}
	defer os.RemoveAll(spec.Jail)
	th := time.Now()
	if err := s.runHelper(ctx, spec); err != nil {
		return err
	}
	if traceOn {
		fmt.Fprintf(s.o.Log, "trace helper %s %dms\n", v.Name(), time.Since(th).Milliseconds())
	}
	failpoint.Hit("after-copy")
	return nil
}

func (s *Solver) runHelper(ctx context.Context, spec fileop.Spec) error {
	b, err := json.Marshal(spec)
	if err != nil {
		return err
	}
	cmd := exec.CommandContext(ctx, s.o.Helper, "__fileop")
	cmd.Stdin = bytes.NewReader(b)
	var stderr bytes.Buffer
	cmd.Stderr = &stderr
	cmd.Stdout = &stderr
	cmd.SysProcAttr = &syscall.SysProcAttr{Unshareflags: syscall.CLONE_NEWNS, Pdeathsig: syscall.SIGKILL}
	cmd.Env = []string{"PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"}
	if traceOn {
		cmd.Env = append(cmd.Env, "SPROUT_TRACE=1")
	}
	err = cmd.Run()
	if traceOn {
		fmt.Fprint(s.o.Log, stderr.String())
	}
	if err != nil {
		msg := strings.TrimSpace(stderr.String())
		if msg == "" {
			msg = err.Error()
		}
		return fmt.Errorf("%s", msg)
	}
	return nil
}

var (
	xzOnce sync.Once
	xzOK   bool
)

func hostHasXZ() bool {
	xzOnce.Do(func() {
		_, err := exec.LookPath("xz")
		xzOK = err == nil
	})
	return xzOK
}

func ancestors(p string) []string {
	p = path.Clean(p)
	var out []string
	for q := path.Dir(p); q != "/" && q != "."; q = path.Dir(q) {
		out = append(out, q)
	}
	return out
}

func (s *Solver) attrKey(snap *Snap, p string) string {
	dirs := snap.Dirs()
	resolved, hops, err := fsx.Resolve(dirs, p, true)
	parts := []string{p}
	for _, hop := range append(hops, resolved) {
		if hop == "" {
			continue
		}
		e, ok := fsx.Lookup(dirs, hop)
		if !ok {
			parts = append(parts, hop, "absent")
			continue
		}
		st := e.Info.Sys().(*syscall.Stat_t)
		link := ""
		if e.Info.Mode()&os.ModeSymlink != 0 {
			link, _ = os.Readlink(e.Real)
		}
		parts = append(parts, hop, fmt.Sprintf("%o:%d:%d:%s", st.Mode, st.Uid, st.Gid, link))
	}
	if err != nil {
		parts = append(parts, "err", err.Error())
	}
	return h(parts...)
}

func (s *Solver) fileContentKey(ctx context.Context, f *pb.FileOp, ins []*Snap) string {
	baseIdx := f.Actions[0].Input
	var base *Snap
	if baseIdx >= 0 {
		base = ins[baseIdx]
	} else {
		base = emptySnap
	}
	if base.local != nil {
		return ""
	}
	parts := []string{EngineVersion, "filecontent"}
	var dests []string
	sel := map[int64][]string{}
	follow := map[int64]bool{}
	names := map[int64]bool{}
	for _, a := range f.Actions {
		b, err := a.MarshalVT()
		if err != nil {
			return ""
		}
		parts = append(parts, string(b))
		var p string
		var owners []*pb.ChownOpt
		switch act := a.Action.(type) {
		case *pb.FileAction_Copy:
			p = act.Copy.Dest
			if act.Copy.AttemptUnpackDockerCompatibility {
				parts = append(parts, fmt.Sprintf("xz=%v", hostHasXZ()))
			}
			if a.SecondaryInput >= 0 {
				sel[a.SecondaryInput] = append(sel[a.SecondaryInput], act.Copy.Src)
				if act.Copy.FollowSymlink {
					follow[a.SecondaryInput] = true
				}
			}
			owners = append(owners, act.Copy.Owner)
		case *pb.FileAction_Mkdir:
			p = act.Mkdir.Path
			owners = append(owners, act.Mkdir.Owner)
		case *pb.FileAction_Mkfile:
			p = act.Mkfile.Path
			owners = append(owners, act.Mkfile.Owner)
		case *pb.FileAction_Rm:
			if act.Rm.AllowWildcard {
				return ""
			}
			p = act.Rm.Path
		default:
			return ""
		}
		if !path.IsAbs(p) || hasWildcard(p) {
			return ""
		}
		dests = append(dests, path.Clean(p))
		for _, o := range owners {
			if o == nil {
				continue
			}
			for _, u := range []*pb.UserOpt{o.User, o.Group} {
				if u == nil {
					continue
				}
				if n, ok := u.User.(*pb.UserOpt_ByName); ok {
					names[n.ByName.Input] = true
				}
			}
		}
	}
	for j, in := range ins {
		idx := int64(j)
		if len(sel[idx]) > 0 {
			k, err := s.selectedKey(ctx, in, sel[idx], follow[idx])
			if err != nil {
				return ""
			}
			parts = append(parts, fmt.Sprintf("sel%d", j), k)
		}
		if names[idx] {
			if in.local != nil {
				return ""
			}
			k, err := s.selectedKey(ctx, in, []string{"/etc/passwd", "/etc/group"}, true)
			if err != nil {
				return ""
			}
			parts = append(parts, fmt.Sprintf("names%d", j), k)
		}
	}
	for _, d := range dests {
		parts = append(parts, "dest", d, s.typeKey(base, d))
		for _, q := range ancestors(d) {
			parts = append(parts, "parent", s.attrKey(base, q))
		}
	}
	return h(parts...)
}

func (s *Solver) typeKey(snap *Snap, p string) string {
	dirs := snap.Dirs()
	resolved, hops, err := fsx.Resolve(dirs, p, true)
	if err != nil {
		return h("type", p, "unresolved", err.Error())
	}
	if len(hops) > 0 {
		return h("type", p, "symlinked", snap.Key)
	}
	e, ok := fsx.Lookup(dirs, resolved)
	switch {
	case !ok:
		return h("type", p, "absent")
	case e.Info.IsDir():
		return h("type", p, "dir")
	default:
		return h("type", p, "nondir")
	}
}

func (s *Solver) aliasSafe(f *pb.FileOp, base *Snap, src *state.Record) bool {
	if !src.Clean {
		return false
	}
	for _, a := range f.Actions {
		var d string
		switch act := a.Action.(type) {
		case *pb.FileAction_Copy:
			d = act.Copy.Dest
		case *pb.FileAction_Mkdir:
			d = act.Mkdir.Path
		case *pb.FileAction_Mkfile:
			d = act.Mkfile.Path
		default:
			return false
		}
		d = path.Clean(d)
		for _, l := range base.Layers {
			if l.Empty || !fsx.Touches(l.Dir, d) {
				continue
			}
			if !noDirConflicts(l.Dir, src.Dir(), d) {
				return false
			}
		}
	}
	return true
}

func noDirConflicts(lower, upper, dest string) bool {
	root := filepath.Join(lower, dest)
	ok := true
	filepath.Walk(root, func(p string, fi os.FileInfo, err error) error {
		if err != nil {
			if p == root && os.IsNotExist(err) {
				return nil
			}
			ok = false
			return filepath.SkipAll
		}
		if fi.IsDir() {
			return nil
		}
		rel, rerr := filepath.Rel(lower, p)
		if rerr != nil {
			ok = false
			return filepath.SkipAll
		}
		if ufi, err := os.Lstat(filepath.Join(upper, rel)); err == nil && ufi.IsDir() {
			ok = false
			return filepath.SkipAll
		}
		return nil
	})
	if !ok {
		return false
	}
	for q := path.Dir(dest); q != "/" && q != "."; q = path.Dir(q) {
		fi, err := os.Lstat(filepath.Join(lower, q))
		if err == nil && !fi.IsDir() {
			return false
		}
	}
	return true
}
