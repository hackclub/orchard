package solver

import (
	"fmt"
	"path"
	"sort"
	"strings"

	"github.com/moby/buildkit/solver/pb"
	digest "github.com/opencontainers/go-digest"
)

type Vertex struct {
	Digest digest.Digest
	Op     *pb.Op
	Meta   *pb.OpMetadata
	Inputs []Edge

	needsUnpackCheck []int
}

type Edge struct {
	V     *Vertex
	Index int64
}

type Graph struct {
	Root   Edge
	Vertex map[digest.Digest]*Vertex
}

func Load(def *pb.Definition) (*Graph, error) {
	if def == nil || len(def.Def) == 0 {
		return nil, fmt.Errorf("empty definition")
	}
	g := &Graph{Vertex: map[digest.Digest]*Vertex{}}
	ops := map[digest.Digest]*pb.Op{}
	var last digest.Digest
	for _, dt := range def.Def {
		var op pb.Op
		if err := op.UnmarshalVT(dt); err != nil {
			return nil, fmt.Errorf("parse op: %w", err)
		}
		d := digest.FromBytes(dt)
		ops[d] = &op
		last = d
	}
	var build func(d digest.Digest, stack map[digest.Digest]bool) (*Vertex, error)
	build = func(d digest.Digest, stack map[digest.Digest]bool) (*Vertex, error) {
		if v, ok := g.Vertex[d]; ok {
			return v, nil
		}
		if stack[d] {
			return nil, fmt.Errorf("cycle at %s", d)
		}
		op, ok := ops[d]
		if !ok {
			return nil, fmt.Errorf("missing op %s", d)
		}
		stack[d] = true
		v := &Vertex{Digest: d, Op: op}
		if def.Metadata != nil {
			v.Meta = def.Metadata[string(d)]
		}
		for _, in := range op.Inputs {
			iv, err := build(digest.Digest(in.Digest), stack)
			if err != nil {
				return nil, err
			}
			v.Inputs = append(v.Inputs, Edge{V: iv, Index: in.Index})
		}
		delete(stack, d)
		g.Vertex[d] = v
		return v, nil
	}
	term, err := build(last, map[digest.Digest]bool{})
	if err != nil {
		return nil, err
	}
	if term.Op.Op != nil || len(term.Inputs) != 1 {
		return nil, fmt.Errorf("definition has no terminal op")
	}
	g.Root = term.Inputs[0]
	delete(g.Vertex, term.Digest)
	return g, nil
}

func (v *Vertex) Name() string {
	if v.Meta != nil {
		if n := v.Meta.Description["llb.customname"]; n != "" {
			return n
		}
	}
	switch op := v.Op.Op.(type) {
	case *pb.Op_Source:
		return op.Source.Identifier
	case *pb.Op_Exec:
		return strings.Join(op.Exec.Meta.Args, " ")
	case *pb.Op_File:
		return "file"
	}
	return string(v.Digest)
}

type Unsupported struct {
	Reasons []string
}

func (u *Unsupported) Error() string {
	return "sprout cannot build this exactly as BuildKit would: " + strings.Join(u.Reasons, "; ")
}

var allowedLocalAttrs = map[string]bool{
	pb.AttrLocalSessionID:  true,
	pb.AttrIncludePatterns: true,
	pb.AttrExcludePatterns: true,
	pb.AttrFollowPaths:     true,
	pb.AttrSharedKeyHint:   true,
	pb.AttrLocalDiffer:     true,
	pb.AttrLocalUniqueID:   true,
}

var allowedImageAttrs = map[string]bool{
	pb.AttrImageResolveMode: true,
	pb.AttrImageRecordType:  true,
}

func (g *Graph) Reachable() []*Vertex {
	seen := map[*Vertex]bool{}
	var out []*Vertex
	var walk func(v *Vertex)
	walk = func(v *Vertex) {
		if seen[v] {
			return
		}
		seen[v] = true
		for _, in := range v.Inputs {
			walk(in.V)
		}
		out = append(out, v)
	}
	walk(g.Root.V)
	return out
}

func (g *Graph) Check(locals map[string]bool) error {
	var reasons []string
	add := func(v *Vertex, f string, a ...any) {
		reasons = append(reasons, fmt.Sprintf("%s: %s", v.Name(), fmt.Sprintf(f, a...)))
	}
	for _, v := range g.Reachable() {
		if v.Op.Platform != nil && (v.Op.Platform.OS != "linux" || v.Op.Platform.Architecture != "amd64" || v.Op.Platform.Variant != "") {
			add(v, "platform %s/%s%s", v.Op.Platform.OS, v.Op.Platform.Architecture, variant(v.Op.Platform.Variant))
		}
		if v.Op.Constraints != nil && len(v.Op.Constraints.Filter) > 0 {
			add(v, "worker constraints")
		}
		if v.Meta != nil {
			if v.Meta.IgnoreCache {
				add(v, "--no-cache")
			}
		}
		switch op := v.Op.Op.(type) {
		case *pb.Op_Source:
			checkSource(v, op.Source, locals, add)
		case *pb.Op_Exec:
			checkExec(v, op.Exec, add)
		case *pb.Op_File:
			checkFile(v, op.File, add)
		case *pb.Op_Merge:
			add(v, "merge op (COPY --link)")
		case *pb.Op_Diff:
			add(v, "diff op")
		case *pb.Op_Build:
			add(v, "nested build op")
		default:
			add(v, "unknown op %T", op)
		}
	}
	if len(reasons) > 0 {
		sort.Strings(reasons)
		return &Unsupported{Reasons: dedupe(reasons)}
	}
	return nil
}

func variant(s string) string {
	if s == "" {
		return ""
	}
	return "/" + s
}

func dedupe(in []string) []string {
	out := in[:0]
	for i, s := range in {
		if i == 0 || s != in[i-1] {
			out = append(out, s)
		}
	}
	return out
}

func checkSource(v *Vertex, s *pb.SourceOp, locals map[string]bool, add func(*Vertex, string, ...any)) {
	id := s.Identifier
	switch {
	case strings.HasPrefix(id, "docker-image://"):
		for k, val := range s.Attrs {
			if !allowedImageAttrs[k] {
				add(v, "image source attribute %s", k)
			}
			if k == pb.AttrImageResolveMode && val != pb.AttrImageResolveModeDefault && val != "" {
				add(v, "image resolve mode %s", val)
			}
			if k == pb.AttrImageRecordType && val != "internal" && val != "" {
				add(v, "image record type %s", val)
			}
		}
	case strings.HasPrefix(id, "local://"):
		name := strings.TrimPrefix(id, "local://")
		if !locals[name] {
			add(v, "local source %q is not provided", name)
		}
		for k, val := range s.Attrs {
			if !allowedLocalAttrs[k] {
				add(v, "local source attribute %s", k)
			}
			if k == pb.AttrLocalDiffer && val != pb.AttrLocalDifferNone && val != "" {
				add(v, "local differ %s", val)
			}
		}
	case strings.HasPrefix(id, "git://"):
		add(v, "git source (ADD <git url>)")
	case strings.HasPrefix(id, "https://"), strings.HasPrefix(id, "http://"):
		add(v, "http source (ADD <url>)")
	case strings.HasPrefix(id, "oci-layout://"):
		add(v, "oci-layout source")
	default:
		add(v, "source %s", strings.SplitN(id, "://", 2)[0])
	}
}

func checkExec(v *Vertex, e *pb.ExecOp, add func(*Vertex, string, ...any)) {
	m := e.Meta
	if m == nil {
		add(v, "exec without meta")
		return
	}
	if len(m.Args) == 0 {
		add(v, "exec without args")
	}
	if len(m.ExtraHosts) > 0 {
		add(v, "--add-host")
	}
	if len(m.Ulimit) > 0 {
		add(v, "--ulimit")
	}
	if m.CgroupParent != "" {
		add(v, "cgroup parent")
	}
	if len(m.ValidExitCodes) > 0 {
		add(v, "valid exit codes")
	}
	if e.Network != pb.NetMode_UNSET && e.Network != pb.NetMode_NONE {
		add(v, "RUN --network=%s", strings.ToLower(e.Network.String()))
	}
	if e.Security != pb.SecurityMode_SANDBOX {
		add(v, "RUN --security=%s", strings.ToLower(e.Security.String()))
	}
	if len(e.CdiDevices) > 0 {
		add(v, "RUN --device")
	}
	for _, se := range e.Secretenv {
		if se.ID == "" || se.Name == "" {
			add(v, "secret env without id")
		}
	}
	hasRoot := false
	for _, mnt := range e.Mounts {
		if mnt.ResultID != "" {
			add(v, "mount by result id")
		}
		if mnt.ContentCache != pb.MountContentCache_DEFAULT {
			add(v, "mount content cache mode")
		}
		if mnt.Dest == pb.RootMount {
			hasRoot = true
			if mnt.MountType != pb.MountType_BIND || mnt.Readonly || mnt.Selector != "" {
				add(v, "unusual root mount")
			}
			continue
		}
		if !path.IsAbs(mnt.Dest) {
			add(v, "relative mount target %s", mnt.Dest)
		}
		switch mnt.MountType {
		case pb.MountType_BIND:
			if mnt.Output != int64(pb.SkipOutput) {
				add(v, "writable bind mount with an output")
			}
		case pb.MountType_CACHE:
			if mnt.CacheOpt == nil {
				add(v, "cache mount without options")
			}
			if mnt.Output != int64(pb.SkipOutput) {
				add(v, "cache mount with an output")
			}
		case pb.MountType_TMPFS:
		case pb.MountType_SECRET:
			if mnt.SecretOpt == nil {
				add(v, "secret mount without options")
			}
		case pb.MountType_SSH:
			add(v, "RUN --mount=type=ssh")
		default:
			add(v, "mount type %s", mnt.MountType)
		}
	}
	if !hasRoot {
		add(v, "exec without root mount")
	}
	if outputs := countOutputs(e); outputs > 1 {
		add(v, "exec with %d outputs", outputs)
	}
}

func countOutputs(e *pb.ExecOp) int {
	n := 0
	for _, m := range e.Mounts {
		if m.MountType == pb.MountType_BIND && m.Output != int64(pb.SkipOutput) {
			n++
		}
	}
	return n
}

func checkFile(v *Vertex, f *pb.FileOp, add func(*Vertex, string, ...any)) {
	nin := int64(len(v.Inputs))
	if len(f.Actions) == 0 {
		add(v, "empty file op")
		return
	}
	for i, a := range f.Actions {
		want := int64(-1)
		if i > 0 {
			want = nin + int64(i) - 1
		}
		if i == 0 {
			if a.Input >= nin {
				add(v, "file action reads a later action")
			}
		} else if a.Input != want {
			add(v, "file action graph is not a chain")
		}
		last := i == len(f.Actions)-1
		if last && a.Output != 0 {
			add(v, "file op output layout")
		}
		if !last && a.Output != -1 {
			add(v, "file op with several outputs")
		}
		switch act := a.Action.(type) {
		case *pb.FileAction_Copy:
			if a.SecondaryInput >= nin || a.SecondaryInput < -1 {
				add(v, "copy from an intermediate action")
			}
			c := act.Copy
			if c.Timestamp != -1 && c.Timestamp != 0 {
				add(v, "copy with a fixed timestamp (SOURCE_DATE_EPOCH)")
			}
			if len(c.IncludePatterns) > 0 || len(c.RequiredPaths) > 0 {
				add(v, "COPY --parents")
			}
			if c.AttemptUnpackDockerCompatibility {
				v.needsUnpackCheck = append(v.needsUnpackCheck, i)
			}
			checkOwner(v, c.Owner, nin, add)
		case *pb.FileAction_Mkdir:
			if act.Mkdir.Timestamp != -1 && act.Mkdir.Timestamp != 0 {
				add(v, "mkdir with a fixed timestamp")
			}
			checkOwner(v, act.Mkdir.Owner, nin, add)
		case *pb.FileAction_Mkfile:
			if act.Mkfile.Timestamp != -1 && act.Mkfile.Timestamp != 0 {
				add(v, "mkfile with a fixed timestamp")
			}
			checkOwner(v, act.Mkfile.Owner, nin, add)
		case *pb.FileAction_Rm:
		case *pb.FileAction_Symlink:
			add(v, "symlink file action")
		default:
			add(v, "file action %T", act)
		}
	}
}

func checkOwner(v *Vertex, o *pb.ChownOpt, nin int64, add func(*Vertex, string, ...any)) {
	if o == nil {
		return
	}
	for _, u := range []*pb.UserOpt{o.User, o.Group} {
		if u == nil {
			continue
		}
		if n, ok := u.User.(*pb.UserOpt_ByName); ok {
			if n.ByName.Input < 0 || n.ByName.Input >= nin {
				add(v, "chown by name without a base")
			}
		}
	}
}
