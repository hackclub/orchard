package state

import (
	"encoding/json"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"syscall"
	"time"

	"golang.org/x/sys/unix"
)

type GCResult struct {
	Before  int64
	After   int64
	Evicted int
	Freed   int64
}

type gcEntry struct {
	kind  string
	name  string
	used  time.Time
	paths []string
	refs  []string
	size  int64
}

func du(p string) int64 {
	return duSeen(p, map[[2]uint64]bool{})
}

func duSeen(p string, seen map[[2]uint64]bool) int64 {
	var total int64
	filepath.Walk(p, func(_ string, fi os.FileInfo, err error) error {
		if err != nil {
			return nil
		}
		st, ok := fi.Sys().(*syscall.Stat_t)
		if !ok {
			total += fi.Size()
			return nil
		}
		k := [2]uint64{uint64(st.Dev), st.Ino}
		if seen[k] {
			return nil
		}
		seen[k] = true
		total += st.Blocks * 512
		return nil
	})
	return total
}

func fsUsed(p string) int64 {
	var st unix.Statfs_t
	if err := unix.Statfs(p, &st); err != nil {
		return -1
	}
	return int64(st.Blocks-st.Bfree) * int64(st.Bsize)
}

func (s *Store) Usage() int64 { return du(s.Root) }

func (s *Store) GC(quota int64, logf func(string, ...any)) GCResult {
	var res GCResult
	if quota <= 0 {
		return res
	}
	if used := fsUsed(s.Root); used >= 0 && used <= quota {
		res.Before, res.After = used, used
		return res
	}
	total := du(s.Root)
	res.Before = total
	if total <= quota {
		res.After = total
		return res
	}
	target := quota * 8 / 10
	var entries []*gcEntry
	roots := []string{s.Root}
	brs, _ := os.ReadDir(filepath.Join(s.Root, "br"))
	for _, b := range brs {
		roots = append(roots, filepath.Join(s.Root, "br", b.Name()))
	}
	baseRefs := map[string]int{}
	for _, root := range roots {
		ms, _ := os.ReadDir(filepath.Join(root, "M"))
		for _, m := range ms {
			p := filepath.Join(root, "M", m.Name())
			fi, err := os.Stat(p)
			if err != nil {
				continue
			}
			e := &gcEntry{kind: "step", name: m.Name(), used: fi.ModTime(), paths: []string{p}}
			if b, err := os.ReadFile(p); err == nil {
				var rec Record
				if json.Unmarshal(b, &rec) == nil {
					if rec.Layer != "" {
						e.refs = append(e.refs, s.Abs(rec.Layer))
					}
					for _, bl := range rec.Blobs {
						e.refs = append(e.refs, s.Abs(bl.Path))
					}
					for _, r := range e.refs {
						baseRefs[r]++
					}
				}
			}
			entries = append(entries, e)
		}
		cs, _ := os.ReadDir(filepath.Join(root, "cache"))
		for _, c := range cs {
			p := filepath.Join(root, "cache", c.Name())
			fi, err := os.Stat(p)
			if err != nil {
				continue
			}
			if root == s.Root {
				if !strings.HasSuffix(c.Name(), ".ready") {
					continue
				}
				entries = append(entries, &gcEntry{kind: "cache", name: c.Name(), used: fi.ModTime(), paths: []string{p, strings.TrimSuffix(p, ".ready")}})
				continue
			}
			entries = append(entries, &gcEntry{kind: "branch-cache", name: c.Name(), used: fi.ModTime(), paths: []string{p}})
		}
	}
	is, _ := os.ReadDir(filepath.Join(s.Root, "images"))
	for _, m := range is {
		p := filepath.Join(s.Root, "images", m.Name())
		fi, err := os.Stat(p)
		if err != nil {
			continue
		}
		e := &gcEntry{kind: "image", name: m.Name(), used: fi.ModTime(), paths: []string{p}}
		var img struct {
			Layers []struct {
				Path string
				Dir  string
			}
		}
		if b, err := os.ReadFile(p); err == nil && json.Unmarshal(b, &img) == nil {
			for _, l := range img.Layers {
				e.refs = append(e.refs, l.Dir, l.Path)
				baseRefs[l.Dir]++
				baseRefs[l.Path]++
			}
		}
		entries = append(entries, e)
	}
	sort.Slice(entries, func(i, j int) bool { return entries[i].used.Before(entries[j].used) })
	seen := map[[2]uint64]bool{}
	cur := total
	for _, e := range entries {
		if cur <= target {
			break
		}
		var freed int64
		paths := append([]string{}, e.paths...)
		for _, r := range e.refs {
			baseRefs[r]--
			if baseRefs[r] == 0 {
				paths = append(paths, r, r+".done")
			}
		}
		for _, p := range paths {
			n := duSeen(p, seen)
			freed += n
			RemoveAll(p)
			if logf != nil && n > 0 {
				logf("  %s %d", p, n)
			}
		}
		cur -= freed
		res.Evicted++
		res.Freed += freed
		if logf != nil {
			logf("evicted %s %s (%d bytes, last used %s)", e.kind, e.name, freed, e.used.Format(time.RFC3339))
		}
	}
	res.After = cur
	return res
}

func (s *Store) GCDue(every time.Duration) bool {
	var fs unix.Statfs_t
	if err := unix.Statfs(s.Root, &fs); err == nil && fs.Blocks > 0 && fs.Bavail*10 < fs.Blocks {
		return true
	}
	fi, err := os.Stat(filepath.Join(s.Root, "gc.stamp"))
	if err != nil {
		return true
	}
	return time.Since(fi.ModTime()) > every
}

func (s *Store) MarkGC() {
	WriteAtomic(filepath.Join(s.Root, "gc.stamp"), []byte(time.Now().UTC().Format(time.RFC3339)))
}
