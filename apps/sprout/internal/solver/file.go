package solver

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync"
	"syscall"

	"github.com/moby/buildkit/identity"
	"github.com/moby/buildkit/solver/pb"
	"github.com/moby/sys/user"

	"github.com/hackclub/orchard/sprout/internal/failpoint"
	"github.com/hackclub/orchard/sprout/internal/fileop"
	"github.com/hackclub/orchard/sprout/internal/fsx"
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
	return s.step(ctx, v, base, key, needs, func(ctx context.Context, layer string, pv *ProgressVertex) error {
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
	if err := s.runHelper(ctx, spec); err != nil {
		return err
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
	if err := cmd.Run(); err != nil {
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
