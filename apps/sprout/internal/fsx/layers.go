package fsx

import (
	"errors"
	"io/fs"
	"os"
	"path"
	"path/filepath"
	"strings"
	"syscall"

	"golang.org/x/sys/unix"
)

type Entry struct {
	Layer int
	Real  string
	Info  os.FileInfo
}

func isWhiteout(fi os.FileInfo) bool {
	if fi.Mode()&fs.ModeCharDevice == 0 {
		return false
	}
	return fi.Sys().(*syscall.Stat_t).Rdev == 0
}

func isOpaque(p string) bool {
	buf := make([]byte, 4)
	n, err := unix.Lgetxattr(p, OpaqueXattr, buf)
	return err == nil && n > 0 && buf[0] == 'y'
}

func split(p string) []string {
	p = path.Clean("/" + p)
	if p == "/" {
		return nil
	}
	return strings.Split(strings.TrimPrefix(p, "/"), "/")
}

type state int

const (
	absent state = iota
	present
	blocked
)

func probe(layer string, comps []string) (state, string, os.FileInfo, bool) {
	cur := layer
	stopBelow := false
	for j, c := range comps {
		cur = filepath.Join(cur, c)
		fi, err := os.Lstat(cur)
		if err != nil {
			return absent, "", nil, stopBelow
		}
		if isWhiteout(fi) {
			return blocked, "", nil, true
		}
		if j == len(comps)-1 {
			return present, cur, fi, stopBelow || (fi.IsDir() && isOpaque(cur))
		}
		if !fi.IsDir() {
			return blocked, "", nil, true
		}
		if isOpaque(cur) {
			stopBelow = true
		}
	}
	fi, err := os.Lstat(layer)
	if err != nil {
		return absent, "", nil, false
	}
	return present, layer, fi, false
}

func Lookup(layers []string, p string) (Entry, bool) {
	comps := split(p)
	for i := len(layers) - 1; i >= 0; i-- {
		st, real, fi, stop := probe(layers[i], comps)
		switch st {
		case present:
			return Entry{Layer: i, Real: real, Info: fi}, true
		case blocked:
			return Entry{}, false
		}
		if stop {
			return Entry{}, false
		}
	}
	return Entry{}, false
}

var ErrLoop = errors.New("too many levels of symbolic links")

func Resolve(layers []string, p string, followFinal bool) (string, []string, error) {
	var resolved []string
	var hops []string
	todo := split(p)
	links := 0
	for len(todo) > 0 {
		c := todo[0]
		todo = todo[1:]
		switch c {
		case "", ".":
			continue
		case "..":
			if len(resolved) > 0 {
				resolved = resolved[:len(resolved)-1]
			}
			continue
		}
		cand := "/" + strings.Join(append(append([]string{}, resolved...), c), "/")
		e, ok := Lookup(layers, cand)
		if !ok {
			return "", hops, os.ErrNotExist
		}
		if e.Info.Mode()&fs.ModeSymlink != 0 && (len(todo) > 0 || followFinal) {
			links++
			if links > 40 {
				return "", hops, ErrLoop
			}
			hops = append(hops, cand)
			target, err := os.Readlink(e.Real)
			if err != nil {
				return "", hops, err
			}
			if path.IsAbs(target) {
				resolved = nil
			}
			todo = append(split(target), todo...)
			continue
		}
		if len(todo) > 0 && !e.Info.IsDir() {
			return "", hops, syscall.ENOTDIR
		}
		resolved = append(resolved, c)
	}
	return "/" + strings.Join(resolved, "/"), hops, nil
}

func ReadFile(layers []string, p string) ([]byte, error) {
	r, _, err := Resolve(layers, p, true)
	if err != nil {
		return nil, err
	}
	e, ok := Lookup(layers, r)
	if !ok || !e.Info.Mode().IsRegular() {
		return nil, os.ErrNotExist
	}
	root, err := OpenRoot(layers[e.Layer])
	if err != nil {
		return nil, err
	}
	defer root.Close()
	f, err := root.Open(r, unix.O_RDONLY|unix.O_NOFOLLOW)
	if err != nil {
		return nil, err
	}
	defer f.Close()
	st, err := f.Stat()
	if err != nil {
		return nil, err
	}
	buf := make([]byte, st.Size())
	n, err := f.ReadAt(buf, 0)
	if err != nil && n != len(buf) {
		return nil, err
	}
	return buf, nil
}

func Touches(layer string, p string) bool {
	comps := split(p)
	if len(comps) == 0 {
		return true
	}
	cur := layer
	for i, c := range comps {
		cur = filepath.Join(cur, c)
		fi, err := os.Lstat(cur)
		if err != nil {
			return false
		}
		if i == len(comps)-1 || !fi.IsDir() || isWhiteout(fi) || isOpaque(cur) {
			return true
		}
	}
	return false
}
