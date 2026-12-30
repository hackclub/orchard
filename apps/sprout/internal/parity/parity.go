package parity

import (
	"archive/tar"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"path"
	"reflect"
	"sort"
	"strings"

	"github.com/google/go-containerregistry/pkg/name"
	v1 "github.com/google/go-containerregistry/pkg/v1"
	"github.com/google/go-containerregistry/pkg/v1/remote"
	"github.com/moby/patternmatcher"
)

type FileEntry struct {
	Type  byte   `json:"type"`
	Mode  int64  `json:"mode"`
	UID   int    `json:"uid"`
	GID   int    `json:"gid"`
	Size  int64  `json:"size"`
	Sum   string `json:"sum,omitempty"`
	Link  string `json:"link,omitempty"`
	Caps  string `json:"caps,omitempty"`
	Dev   string `json:"dev,omitempty"`
	inode int
}

type FlatFS struct {
	Files map[string]*FileEntry
	next  int
}

type Volatile struct {
	Pattern  string `json:"pattern"`
	Reason   string `json:"reason"`
	ModeOnly bool   `json:"modeOnly,omitempty"`
	Inherent bool   `json:"inherent,omitempty"`

	pm *patternmatcher.PatternMatcher
}

type Rules struct {
	Entries []*Volatile
}

type Diff struct {
	Path   string `json:"path"`
	What   string `json:"what"`
	A      string `json:"a,omitempty"`
	B      string `json:"b,omitempty"`
	Reason string `json:"reason,omitempty"`
}

const NoiseReason = "BuildKit produces different bytes here on two builds of the same input"

func (v *Volatile) matches(d Diff) bool {
	if m, _ := v.pm.MatchesOrParentMatches(d.Path); !m {
		return false
	}
	if !v.ModeOnly {
		return true
	}
	if d.What != "differs" {
		return false
	}
	var a, b FileEntry
	if json.Unmarshal([]byte(d.A), &a) != nil || json.Unmarshal([]byte(d.B), &b) != nil {
		return false
	}
	a.Mode, b.Mode = 0, 0
	return describe(&a) == describe(&b)
}

func (r *Rules) Explain(d Diff, noise map[string]bool, noiseDiffs []Diff) (string, bool) {
	if noise[d.Path] {
		return NoiseReason, true
	}
	if r == nil {
		return "", false
	}
	for _, v := range r.Entries {
		if !v.matches(d) {
			continue
		}
		if v.Inherent {
			return v.Reason, true
		}
		for _, n := range noiseDiffs {
			if v.matches(n) {
				return v.Reason, true
			}
		}
	}
	return "", false
}

type CompareResult struct {
	A           string `json:"a"`
	B           string `json:"b"`
	Identical   bool   `json:"identical"`
	FileDiffs   []Diff `json:"fileDiffs,omitempty"`
	ConfigDiffs []Diff `json:"configDiffs,omitempty"`
	Ignored     []Diff `json:"ignored,omitempty"`
	Files       int    `json:"files"`
}

func Flatten(img v1.Image) (*FlatFS, error) {
	fs := &FlatFS{Files: map[string]*FileEntry{}}
	layers, err := img.Layers()
	if err != nil {
		return nil, err
	}
	for _, l := range layers {
		rc, err := l.Uncompressed()
		if err != nil {
			return nil, err
		}
		err = fs.apply(rc)
		rc.Close()
		if err != nil {
			return nil, err
		}
	}
	return fs, nil
}

func clean(p string) string {
	return strings.TrimPrefix(path.Clean("/"+p), "/")
}

func (fs *FlatFS) removeTree(p string) {
	delete(fs.Files, p)
	pre := p + "/"
	for k := range fs.Files {
		if strings.HasPrefix(k, pre) {
			delete(fs.Files, k)
		}
	}
}

func (fs *FlatFS) apply(r io.Reader) error {
	tr := tar.NewReader(r)
	for {
		hdr, err := tr.Next()
		if err == io.EOF {
			return nil
		}
		if err != nil {
			return err
		}
		p := clean(hdr.Name)
		if p == "" {
			continue
		}
		dir, base := path.Dir(p), path.Base(p)
		if dir == "." {
			dir = ""
		}
		if base == ".wh..wh..opq" {
			pre := dir + "/"
			if dir == "" {
				pre = ""
			}
			for k := range fs.Files {
				if k != dir && strings.HasPrefix(k, pre) {
					delete(fs.Files, k)
				}
			}
			continue
		}
		if strings.HasPrefix(base, ".wh.") {
			fs.removeTree(path.Join(dir, strings.TrimPrefix(base, ".wh.")))
			continue
		}
		if old, ok := fs.Files[p]; ok && !(old.Type == tar.TypeDir && hdr.Typeflag == tar.TypeDir) {
			fs.removeTree(p)
		}
		e := &FileEntry{Type: hdr.Typeflag, Mode: hdr.Mode & 0o7777, UID: hdr.Uid, GID: hdr.Gid}
		if v, ok := hdr.PAXRecords["SCHILY.xattr.security.capability"]; ok {
			e.Caps = hex.EncodeToString([]byte(v))
		}
		switch hdr.Typeflag {
		case tar.TypeReg, tar.TypeRegA:
			e.Type = tar.TypeReg
			h := sha256.New()
			var n int64
			var err error
			if norm, ok := Normalizers[p]; ok {
				b, rerr := io.ReadAll(tr)
				if rerr != nil {
					return rerr
				}
				n = int64(len(b))
				h.Write(norm.Fn(b))
			} else {
				n, err = io.Copy(h, tr)
				if err != nil {
					return err
				}
			}
			e.Size = n
			e.Sum = hex.EncodeToString(h.Sum(nil))
			fs.next++
			e.inode = fs.next
		case tar.TypeLink:
			t, ok := fs.Files[clean(hdr.Linkname)]
			if !ok {
				return fmt.Errorf("hardlink %s to missing %s", p, hdr.Linkname)
			}
			cp := *t
			cp.Caps = t.Caps
			e = &cp
		case tar.TypeSymlink:
			e.Link = hdr.Linkname
		case tar.TypeChar, tar.TypeBlock:
			e.Dev = fmt.Sprintf("%d:%d", hdr.Devmajor, hdr.Devminor)
		}
		if old, ok := fs.Files[p]; ok && old.Type == tar.TypeDir && e.Type == tar.TypeDir {
			*old = *e
			continue
		}
		fs.Files[p] = e
	}
}

func (fs *FlatFS) links() map[string]string {
	groups := map[int][]string{}
	for p, e := range fs.Files {
		if e.inode > 0 {
			groups[e.inode] = append(groups[e.inode], p)
		}
	}
	out := map[string]string{}
	for _, g := range groups {
		if len(g) < 2 {
			continue
		}
		sort.Strings(g)
		for _, p := range g {
			out[p] = strings.Join(g, ",")
		}
	}
	return out
}

func describe(e *FileEntry) string {
	b, _ := json.Marshal(e)
	return string(b)
}

func LoadVolatile(p string) (*Rules, error) {
	if p == "" {
		return nil, nil
	}
	b, err := os.ReadFile(p)
	if err != nil {
		return nil, err
	}
	var v []*Volatile
	if err := json.Unmarshal(b, &v); err != nil {
		return nil, err
	}
	for _, x := range v {
		if strings.TrimSpace(x.Reason) == "" {
			return nil, fmt.Errorf("volatile pattern %q has no reason", x.Pattern)
		}
		if x.pm, err = patternmatcher.New([]string{x.Pattern}); err != nil {
			return nil, err
		}
	}
	return &Rules{Entries: v}, nil
}

func CompareImages(a, b v1.Image, rules *Rules, noiseDiffs []Diff) (*CompareResult, error) {
	noise := map[string]bool{}
	for _, d := range noiseDiffs {
		noise[d.Path] = true
	}
	res := &CompareResult{}
	fa, err := Flatten(a)
	if err != nil {
		return nil, fmt.Errorf("flatten a: %w", err)
	}
	fb, err := Flatten(b)
	if err != nil {
		return nil, fmt.Errorf("flatten b: %w", err)
	}
	la, lb := fa.links(), fb.links()
	paths := map[string]bool{}
	for p := range fa.Files {
		paths[p] = true
	}
	for p := range fb.Files {
		paths[p] = true
	}
	keys := make([]string, 0, len(paths))
	for p := range paths {
		keys = append(keys, p)
	}
	sort.Strings(keys)
	res.Files = len(keys)
	for _, p := range keys {
		ea, oka := fa.Files[p]
		eb, okb := fb.Files[p]
		var d *Diff
		switch {
		case !oka:
			d = &Diff{Path: p, What: "only in b", B: describe(eb)}
		case !okb:
			d = &Diff{Path: p, What: "only in a", A: describe(ea)}
		case describe(ea) != describe(eb):
			d = &Diff{Path: p, What: "differs", A: describe(ea), B: describe(eb)}
		case la[p] != lb[p]:
			d = &Diff{Path: p, What: "hardlinks", A: la[p], B: lb[p]}
		}
		if d == nil {
			continue
		}
		if why, ok := rules.Explain(*d, noise, noiseDiffs); ok {
			d.Reason = why
			res.Ignored = append(res.Ignored, *d)
			continue
		}
		res.FileDiffs = append(res.FileDiffs, *d)
	}
	ca, err := a.ConfigFile()
	if err != nil {
		return nil, err
	}
	cb, err := b.ConfigFile()
	if err != nil {
		return nil, err
	}
	fields := []struct {
		n    string
		x, y any
	}{
		{"env", ca.Config.Env, cb.Config.Env},
		{"entrypoint", ca.Config.Entrypoint, cb.Config.Entrypoint},
		{"cmd", ca.Config.Cmd, cb.Config.Cmd},
		{"workdir", ca.Config.WorkingDir, cb.Config.WorkingDir},
		{"user", ca.Config.User, cb.Config.User},
		{"exposedPorts", ca.Config.ExposedPorts, cb.Config.ExposedPorts},
		{"labels", ca.Config.Labels, cb.Config.Labels},
		{"healthcheck", ca.Config.Healthcheck, cb.Config.Healthcheck},
		{"stopSignal", ca.Config.StopSignal, cb.Config.StopSignal},
		{"volumes", ca.Config.Volumes, cb.Config.Volumes},
		{"onBuild", ca.Config.OnBuild, cb.Config.OnBuild},
		{"shell", ca.Config.Shell, cb.Config.Shell},
		{"argsEscaped", ca.Config.ArgsEscaped, cb.Config.ArgsEscaped},
		{"os", ca.OS, cb.OS},
		{"architecture", ca.Architecture, cb.Architecture},
	}
	for _, f := range fields {
		if !reflect.DeepEqual(norm(f.x), norm(f.y)) {
			ja, _ := json.Marshal(f.x)
			jb, _ := json.Marshal(f.y)
			res.ConfigDiffs = append(res.ConfigDiffs, Diff{Path: f.n, What: "config", A: string(ja), B: string(jb)})
		}
	}
	res.Identical = len(res.FileDiffs) == 0 && len(res.ConfigDiffs) == 0
	return res, nil
}

func norm(x any) any {
	v := reflect.ValueOf(x)
	switch v.Kind() {
	case reflect.Slice, reflect.Map:
		if v.Len() == 0 {
			return nil
		}
	}
	return x
}

func FetchImage(ref string, insecure bool) (v1.Image, error) {
	opts := []name.Option{}
	if insecure {
		opts = append(opts, name.Insecure)
	}
	r, err := name.ParseReference(ref, opts...)
	if err != nil {
		return nil, err
	}
	return remote.Image(r, remote.WithPlatform(v1.Platform{OS: "linux", Architecture: "amd64"}))
}

func SumBytes(b []byte) string {
	h := sha256.Sum256(b)
	return hex.EncodeToString(h[:])
}

type Normalizer struct {
	Reason string
	Fn     func([]byte) []byte
}

func blankShadowDates(b []byte) []byte {
	lines := strings.Split(string(b), "\n")
	for i, l := range lines {
		f := strings.Split(l, ":")
		if len(f) >= 3 {
			f[2] = ""
			lines[i] = strings.Join(f, ":")
		}
	}
	return []byte(strings.Join(lines, "\n"))
}

var Normalizers = map[string]Normalizer{
	"etc/shadow":  {Reason: "useradd writes the day the account was created into the third field; only that field is blanked", Fn: blankShadowDates},
	"etc/shadow-": {Reason: "useradd's backup copy of /etc/shadow, same date field", Fn: blankShadowDates},
}
