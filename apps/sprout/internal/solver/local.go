package solver

import (
	"context"
	"crypto/sha1"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"path"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"time"

	"github.com/containerd/continuity/fs"
	"github.com/moby/buildkit/solver/pb"
	"github.com/tonistiigi/fsutil"
	fstypes "github.com/tonistiigi/fsutil/types"
	"golang.org/x/sys/unix"
)

type localEntry struct {
	rel    string
	mode   os.FileMode
	digest string
	link   string
	uid    uint32
	gid    uint32
	mtime  int64
}

type localSource struct {
	name    string
	dir     string
	entries map[string]*localEntry
	order   []string
	key     string

	once    sync.Once
	farmDir string
	farmErr error
}

func jsonList(attrs map[string]string, k string) ([]string, error) {
	v, ok := attrs[k]
	if !ok || v == "" {
		return nil, nil
	}
	var out []string
	if err := json.Unmarshal([]byte(v), &out); err != nil {
		return nil, fmt.Errorf("local attribute %s: %w", k, err)
	}
	return out, nil
}

func (s *Solver) localSnap(ctx context.Context, v *Vertex, name string, attrs map[string]string) (*Snap, error) {
	l, ok := s.o.Locals[name]
	if !ok {
		return nil, &Unsupported{Reasons: []string{"local source " + name}}
	}
	pv := s.o.Progress.Start(v)
	inc, err := jsonList(attrs, pb.AttrIncludePatterns)
	if err != nil {
		pv.Done(err)
		return nil, err
	}
	exc, err := jsonList(attrs, pb.AttrExcludePatterns)
	if err != nil {
		pv.Done(err)
		return nil, err
	}
	fol, err := jsonList(attrs, pb.AttrFollowPaths)
	if err != nil {
		pv.Done(err)
		return nil, err
	}
	src := &localSource{name: name, dir: l.Dir, entries: map[string]*localEntry{}}
	var toHash []*localEntry
	opt := &fsutil.FilterOpt{IncludePatterns: inc, ExcludePatterns: exc, FollowPaths: fol}
	err = fsutil.Walk(ctx, l.Dir, opt, func(p string, fi os.FileInfo, err error) error {
		if err != nil {
			return err
		}
		rel := filepath.ToSlash(p)
		e := &localEntry{rel: rel, mode: fi.Mode(), mtime: fi.ModTime().UnixNano()}
		if st, ok := fi.Sys().(*fstypes.Stat); ok {
			e.link = st.Linkname
		}
		switch {
		case fi.Mode()&os.ModeSymlink != 0:
			t, err := os.Readlink(filepath.Join(l.Dir, p))
			if err != nil {
				return err
			}
			e.link = t
		case fi.Mode().IsRegular():
			toHash = append(toHash, e)
		}
		src.entries[rel] = e
		src.order = append(src.order, rel)
		return nil
	})
	if err == nil {
		err = hashAll(l.Dir, toHash)
	}
	if err != nil {
		pv.Done(err)
		return nil, err
	}
	sort.Strings(src.order)
	src.key = h(EngineVersion, "local", name, src.hashUnder([]string{""}))
	pv.Cached(true)
	pv.Done(nil)
	return &Snap{Key: src.key, local: src}, nil
}

func hashAll(dir string, ents []*localEntry) error {
	jobs := make(chan *localEntry)
	errs := make(chan error, 16)
	var wg sync.WaitGroup
	for i := 0; i < 16; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for e := range jobs {
				d, err := hashFile(filepath.Join(dir, e.rel))
				if err != nil {
					select {
					case errs <- err:
					default:
					}
					continue
				}
				e.digest = d
			}
		}()
	}
	for _, e := range ents {
		jobs <- e
	}
	close(jobs)
	wg.Wait()
	select {
	case err := <-errs:
		return err
	default:
		return nil
	}
}

func hashFile(p string) (string, error) {
	f, err := os.Open(p)
	if err != nil {
		return "", err
	}
	defer f.Close()
	st, err := f.Stat()
	if err != nil {
		return "", err
	}
	x := sha1.New()
	fmt.Fprintf(x, "blob %d\x00", st.Size())
	n, err := io.Copy(x, f)
	if err != nil {
		return "", err
	}
	if n != st.Size() {
		return "", fmt.Errorf("%s changed while it was hashed", p)
	}
	return "git:" + hex.EncodeToString(x.Sum(nil)), nil
}

func (l *localSource) hashUnder(prefixes []string) string {
	x := sha256.New()
	for _, rel := range l.order {
		for _, p := range prefixes {
			if p == "" || rel == p || strings.HasPrefix(rel, p+"/") {
				e := l.entries[rel]
				fmt.Fprintf(x, "%s\x00%o\x00%s\x00%s\n", rel, uint32(e.mode), e.digest, e.link)
				break
			}
		}
	}
	return hex.EncodeToString(x.Sum(nil))
}

func (l *localSource) resolve(p string, followFinal bool) (string, []string, bool) {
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
		cand := strings.Join(append(append([]string{}, resolved...), c), "/")
		e, ok := l.entries[cand]
		if !ok {
			return cand, hops, false
		}
		if e.mode&os.ModeSymlink != 0 && (len(todo) > 0 || followFinal) {
			links++
			if links > 40 {
				return cand, hops, false
			}
			hops = append(hops, cand)
			if path.IsAbs(e.link) {
				resolved = nil
			}
			todo = append(split(e.link), todo...)
			continue
		}
		resolved = append(resolved, c)
	}
	return strings.Join(resolved, "/"), hops, true
}

func split(p string) []string {
	p = path.Clean("/" + p)
	if p == "/" {
		return nil
	}
	return strings.Split(strings.TrimPrefix(p, "/"), "/")
}

func (l *localSource) selectedKey(paths []string, followFinal bool) (string, error) {
	var prefixes []string
	for _, p := range paths {
		if hasWildcard(p) {
			prefixes = append(prefixes, l.wildcardPrefixes(p, followFinal)...)
			prefixes = append(prefixes, "wild:"+p)
			continue
		}
		r, hops, ok := l.resolve(p, followFinal)
		prefixes = append(prefixes, hops...)
		if ok {
			prefixes = append(prefixes, r)
		} else {
			prefixes = append(prefixes, "missing:"+r)
		}
	}
	sort.Strings(prefixes)
	return h("localsel", l.name, strings.Join(prefixes, "\x00"), l.hashUnder(prefixes)), nil
}

func (l *localSource) wildcardPrefixes(pattern string, followFinal bool) []string {
	comps := split(pattern)
	fixed := 0
	for fixed < len(comps) && !hasWildcard(comps[fixed]) {
		fixed++
	}
	base := strings.Join(comps[:fixed], "/")
	out := []string{}
	if base != "" {
		r, hops, ok := l.resolve(base, true)
		out = append(out, hops...)
		if !ok {
			return append(out, "missing:"+r)
		}
		base = r
	}
	rest := comps[fixed:]
	for _, rel := range l.order {
		var tail string
		if base == "" {
			tail = rel
		} else if strings.HasPrefix(rel, base+"/") {
			tail = strings.TrimPrefix(rel, base+"/")
		} else {
			continue
		}
		tc := strings.Split(tail, "/")
		if len(tc) != len(rest) {
			continue
		}
		match := true
		for i := range rest {
			if ok, _ := path.Match(rest[i], tc[i]); !ok {
				match = false
				break
			}
		}
		if match {
			out = append(out, rel)
			if e := l.entries[rel]; e.mode&os.ModeSymlink != 0 && followFinal {
				if r, hops, ok := l.resolve(rel, true); ok {
					out = append(out, r)
					out = append(out, hops...)
				}
			}
		}
	}
	return out
}

func (l *localSource) open(name string) (io.ReadCloser, error) {
	p, err := fs.RootPath(l.dir, "/"+name)
	if err != nil {
		return nil, err
	}
	return os.Open(p)
}

func (l *localSource) stat(name string) (*fstypes.Stat, error) {
	p, err := fs.RootPath(l.dir, "/"+name)
	if err != nil {
		return nil, err
	}
	fi, err := os.Lstat(p)
	if err != nil {
		return nil, err
	}
	return StatOf(name, fi), nil
}

func (l *localSource) farm(s *Solver) (string, error) {
	l.once.Do(func() {
		t0 := time.Now()
		dir := filepath.Join(s.tmp, "ctx-"+l.name)
		l.farmDir, l.farmErr = dir, l.materialize(dir)
		if traceOn {
			fmt.Fprintf(s.o.Log, "trace farm %s %d entries %dms\n", l.name, len(l.order), time.Since(t0).Milliseconds())
		}
	})
	return l.farmDir, l.farmErr
}

func (l *localSource) materialize(dir string) error {
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return err
	}
	if err := os.Lchown(dir, 0, 0); err != nil {
		return err
	}
	type dt struct {
		p string
		t int64
	}
	var dirs []dt
	for _, rel := range l.order {
		e := l.entries[rel]
		src := filepath.Join(l.dir, rel)
		dst := filepath.Join(dir, rel)
		switch {
		case e.mode.IsDir():
			if err := os.Mkdir(dst, 0o755); err != nil && !os.IsExist(err) {
				return err
			}
			if err := os.Chmod(dst, e.mode.Perm()|(e.mode&(os.ModeSetuid|os.ModeSetgid|os.ModeSticky))); err != nil {
				return err
			}
			if err := os.Lchown(dst, 0, 0); err != nil {
				return err
			}
			dirs = append(dirs, dt{dst, e.mtime})
		case e.mode&os.ModeSymlink != 0:
			if err := os.Symlink(e.link, dst); err != nil {
				return err
			}
			if err := os.Lchown(dst, 0, 0); err != nil {
				return err
			}
			ts := unix.NsecToTimespec(e.mtime)
			unix.UtimesNanoAt(unix.AT_FDCWD, dst, []unix.Timespec{ts, ts}, unix.AT_SYMLINK_NOFOLLOW)
		case e.mode.IsRegular():
			var st unix.Stat_t
			if err := unix.Lstat(src, &st); err != nil {
				return err
			}
			if st.Uid == 0 && st.Gid == 0 {
				if err := os.Link(src, dst); err == nil {
					continue
				}
			}
			if err := copyRegular(src, dst, e); err != nil {
				return err
			}
		default:
			return &Unsupported{Reasons: []string{fmt.Sprintf("special file %s in the build context", rel)}}
		}
	}
	for i := len(dirs) - 1; i >= 0; i-- {
		t := time.Unix(0, dirs[i].t)
		os.Chtimes(dirs[i].p, t, t)
	}
	return nil
}

func copyRegular(src, dst string, e *localEntry) error {
	in, err := os.Open(src)
	if err != nil {
		return err
	}
	defer in.Close()
	out, err := os.OpenFile(dst, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0o600)
	if err != nil {
		return err
	}
	if _, err := io.Copy(out, in); err != nil {
		out.Close()
		return err
	}
	if err := out.Close(); err != nil {
		return err
	}
	if err := os.Chmod(dst, e.mode.Perm()|(e.mode&(os.ModeSetuid|os.ModeSetgid|os.ModeSticky))); err != nil {
		return err
	}
	if err := os.Lchown(dst, 0, 0); err != nil {
		return err
	}
	t := time.Unix(0, e.mtime)
	return os.Chtimes(dst, t, t)
}
