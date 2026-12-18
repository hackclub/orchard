package main

import (
	"archive/tar"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"flag"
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

type fileEntry struct {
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

type flatFS struct {
	files map[string]*fileEntry
	next  int
}

type Volatile struct {
	Pattern string `json:"pattern"`
	Reason  string `json:"reason"`
}

type Diff struct {
	Path string `json:"path"`
	What string `json:"what"`
	A    string `json:"a,omitempty"`
	B    string `json:"b,omitempty"`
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

func flatten(img v1.Image) (*flatFS, error) {
	fs := &flatFS{files: map[string]*fileEntry{}}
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

func (fs *flatFS) removeTree(p string) {
	delete(fs.files, p)
	pre := p + "/"
	for k := range fs.files {
		if strings.HasPrefix(k, pre) {
			delete(fs.files, k)
		}
	}
}

func (fs *flatFS) apply(r io.Reader) error {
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
			for k := range fs.files {
				if k != dir && strings.HasPrefix(k, pre) {
					delete(fs.files, k)
				}
			}
			continue
		}
		if strings.HasPrefix(base, ".wh.") {
			fs.removeTree(path.Join(dir, strings.TrimPrefix(base, ".wh.")))
			continue
		}
		if old, ok := fs.files[p]; ok && !(old.Type == tar.TypeDir && hdr.Typeflag == tar.TypeDir) {
			fs.removeTree(p)
		}
		e := &fileEntry{Type: hdr.Typeflag, Mode: hdr.Mode & 0o7777, UID: hdr.Uid, GID: hdr.Gid}
		if v, ok := hdr.PAXRecords["SCHILY.xattr.security.capability"]; ok {
			e.Caps = hex.EncodeToString([]byte(v))
		}
		switch hdr.Typeflag {
		case tar.TypeReg, tar.TypeRegA:
			e.Type = tar.TypeReg
			h := sha256.New()
			n, err := io.Copy(h, tr)
			if err != nil {
				return err
			}
			e.Size = n
			e.Sum = hex.EncodeToString(h.Sum(nil))
			fs.next++
			e.inode = fs.next
		case tar.TypeLink:
			t, ok := fs.files[clean(hdr.Linkname)]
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
		if old, ok := fs.files[p]; ok && old.Type == tar.TypeDir && e.Type == tar.TypeDir {
			*old = *e
			continue
		}
		fs.files[p] = e
	}
}

func (fs *flatFS) links() map[string]string {
	groups := map[int][]string{}
	for p, e := range fs.files {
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

func describe(e *fileEntry) string {
	b, _ := json.Marshal(e)
	return string(b)
}

func loadVolatile(p string) ([]Volatile, *patternmatcher.PatternMatcher, error) {
	if p == "" {
		return nil, nil, nil
	}
	b, err := os.ReadFile(p)
	if err != nil {
		return nil, nil, err
	}
	var v []Volatile
	if err := json.Unmarshal(b, &v); err != nil {
		return nil, nil, err
	}
	pats := []string{}
	for _, x := range v {
		if strings.TrimSpace(x.Reason) == "" {
			return nil, nil, fmt.Errorf("volatile pattern %q has no reason", x.Pattern)
		}
		pats = append(pats, x.Pattern)
	}
	pm, err := patternmatcher.New(pats)
	return v, pm, err
}

func CompareImages(a, b v1.Image, vol *patternmatcher.PatternMatcher) (*CompareResult, error) {
	res := &CompareResult{}
	fa, err := flatten(a)
	if err != nil {
		return nil, fmt.Errorf("flatten a: %w", err)
	}
	fb, err := flatten(b)
	if err != nil {
		return nil, fmt.Errorf("flatten b: %w", err)
	}
	la, lb := fa.links(), fb.links()
	paths := map[string]bool{}
	for p := range fa.files {
		paths[p] = true
	}
	for p := range fb.files {
		paths[p] = true
	}
	keys := make([]string, 0, len(paths))
	for p := range paths {
		keys = append(keys, p)
	}
	sort.Strings(keys)
	res.Files = len(keys)
	for _, p := range keys {
		ea, oka := fa.files[p]
		eb, okb := fb.files[p]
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
		if vol != nil {
			if m, _ := vol.MatchesOrParentMatches(p); m {
				res.Ignored = append(res.Ignored, *d)
				continue
			}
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

func fetchImage(ref string, insecure bool) (v1.Image, error) {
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

func compare(args []string) int {
	fs := flag.NewFlagSet("compare", flag.ExitOnError)
	a := fs.String("a", "", "reference image (BuildKit)")
	b := fs.String("b", "", "candidate image (sprout)")
	insecure := fs.Bool("insecure", true, "plain http registry")
	volatile := fs.String("volatile", "", "JSON list of {pattern, reason}")
	out := fs.String("json", "", "write the result here")
	max := fs.Int("max", 40, "diffs to print")
	fs.Parse(args)
	_, pm, err := loadVolatile(*volatile)
	if err != nil {
		fmt.Fprintln(os.Stderr, "volatile:", err)
		return exitUsage
	}
	ia, err := fetchImage(*a, *insecure)
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		return exitInternal
	}
	ib, err := fetchImage(*b, *insecure)
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		return exitInternal
	}
	res, err := CompareImages(ia, ib, pm)
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		return exitInternal
	}
	res.A, res.B = *a, *b
	if *out != "" {
		bb, _ := json.MarshalIndent(res, "", "  ")
		os.WriteFile(*out, bb, 0o644)
	}
	fmt.Printf("%d paths, %d file diffs, %d config diffs, %d ignored as volatile\n", res.Files, len(res.FileDiffs), len(res.ConfigDiffs), len(res.Ignored))
	n := 0
	for _, d := range append(res.ConfigDiffs, res.FileDiffs...) {
		if n >= *max {
			break
		}
		fmt.Printf("  %s %s\n    a: %s\n    b: %s\n", d.What, d.Path, d.A, d.B)
		n++
	}
	if res.Identical {
		return exitOK
	}
	return exitFailed
}
