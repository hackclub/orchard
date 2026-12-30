package fsx

import (
	"archive/tar"
	"bytes"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

type tent struct {
	name, link, body string
	typ              byte
}

func mkTar(ents []tent) []byte {
	var b bytes.Buffer
	tw := tar.NewWriter(&b)
	for _, e := range ents {
		h := &tar.Header{Name: e.name, Linkname: e.link, Typeflag: e.typ, Mode: 0o644, Size: int64(len(e.body))}
		if e.typ != tar.TypeReg {
			h.Size = 0
		}
		tw.WriteHeader(h)
		if e.typ == tar.TypeReg {
			tw.Write([]byte(e.body))
		}
	}
	tw.Close()
	return b.Bytes()
}

func seeds(victim string) [][]tent {
	return [][]tent{
		{{name: "../../../../../../" + victim, typ: tar.TypeReg, body: "x"}},
		{{name: victim, typ: tar.TypeReg, body: "x"}},
		{{name: "l", typ: tar.TypeSymlink, link: "/"}, {name: "l" + victim, typ: tar.TypeReg, body: "x"}},
		{{name: "l", typ: tar.TypeSymlink, link: "../.."}, {name: "l/escape", typ: tar.TypeReg, body: "x"}},
		{{name: "d", typ: tar.TypeDir}, {name: "d/l", typ: tar.TypeSymlink, link: "../../.."}, {name: "d/l/x/y", typ: tar.TypeReg, body: "x"}},
		{{name: "h", typ: tar.TypeLink, link: "../../../../etc/passwd"}},
		{{name: "h", typ: tar.TypeLink, link: "/etc/passwd"}},
		{{name: "l", typ: tar.TypeSymlink, link: "/etc"}, {name: "h", typ: tar.TypeLink, link: "l/passwd"}},
		{{name: "l", typ: tar.TypeSymlink, link: "/tmp"}, {name: "l/.wh.victim", typ: tar.TypeReg}},
		{{name: "x/.wh...", typ: tar.TypeReg}},
		{{name: "l", typ: tar.TypeSymlink, link: "/"}, {name: "l/.wh..wh..opq", typ: tar.TypeReg}},
		{{name: "f", typ: tar.TypeReg, body: "x"}, {name: "f/g", typ: tar.TypeReg, body: "y"}},
		{{name: "c", typ: tar.TypeChar}, {name: "b", typ: tar.TypeBlock}},
	}
}

func escaped(t *testing.T, parent, dir, canary string) string {
	var bad string
	filepath.Walk(parent, func(p string, fi os.FileInfo, err error) error {
		if err != nil || p == parent || p == dir || p == canary {
			return nil
		}
		if !strings.HasPrefix(p, dir+string(os.PathSeparator)) {
			bad = p
		}
		return nil
	})
	if b, err := os.ReadFile(canary); err != nil || string(b) != "canary" {
		bad = canary + " changed"
	}
	return bad
}

func FuzzExtract(f *testing.F) {
	victim := filepath.Join(os.TempDir(), "sprout-fuzz-victim")
	for _, s := range seeds(victim) {
		f.Add(mkTar(s))
	}
	f.Fuzz(func(t *testing.T, data []byte) {
		parent := t.TempDir()
		dir := filepath.Join(parent, "layer")
		canary := filepath.Join(parent, "canary")
		os.WriteFile(canary, []byte("canary"), 0o644)
		Extract(bytes.NewReader(data), dir)
		if p := escaped(t, parent, dir, canary); p != "" {
			t.Fatalf("extraction escaped the layer dir: %s", p)
		}
		if _, err := os.Lstat(victim); err == nil {
			os.Remove(victim)
			t.Fatalf("extraction wrote %s", victim)
		}
		if b, err := os.ReadFile("/etc/passwd"); err == nil {
			hp := filepath.Join(dir, "h")
			if fi, err := os.Lstat(hp); err == nil && fi.Mode().IsRegular() {
				if c, err := os.ReadFile(hp); err == nil && bytes.Equal(c, b) && len(b) > 0 {
					t.Fatal("hardlink h exposes the host's /etc/passwd")
				}
			}
		}
	})
}

func TestExtractRejectsTraversal(t *testing.T) {
	victim := filepath.Join(os.TempDir(), "sprout-fuzz-victim")
	for i, s := range seeds(victim) {
		parent := t.TempDir()
		dir := filepath.Join(parent, "layer")
		canary := filepath.Join(parent, "canary")
		os.WriteFile(canary, []byte("canary"), 0o644)
		Extract(bytes.NewReader(mkTar(s)), dir)
		if p := escaped(t, parent, dir, canary); p != "" {
			t.Fatalf("seed %d escaped: %s", i, p)
		}
		if _, err := os.Lstat(victim); err == nil {
			os.Remove(victim)
			t.Fatalf("seed %d wrote %s", i, victim)
		}
	}
}
