package state

import (
	"bytes"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"syscall"
	"time"

	"golang.org/x/sys/unix"

	"github.com/hackclub/orchard/sprout/internal/failpoint"
)

type Store struct {
	Root   string
	Branch string

	persists sync.WaitGroup

	mu    sync.Mutex
	locks map[string]*sync.Mutex
}

type Blob struct {
	Digest string `json:"digest"`
	DiffID string `json:"diffID"`
	Size   int64  `json:"size"`
	Media  string `json:"media"`
	Path   string `json:"path"`
}

type Record struct {
	Key         string           `json:"key"`
	Layer       string           `json:"layer"`
	Empty       bool             `json:"empty"`
	Fingerprint string           `json:"fp"`
	Chain       string           `json:"chain"`
	Clean       bool             `json:"clean"`
	CreatedBy   string           `json:"createdBy"`
	Blobs       map[string]*Blob `json:"blobs,omitempty"`
	Created     time.Time        `json:"created"`

	dir     string
	mu      sync.Mutex
	pending bool
}

var ErrCorrupt = errors.New("cache entry is corrupt")

func Open(root, branch string) (*Store, error) {
	s := &Store{Root: root, Branch: branch}
	for _, d := range []string{"L", "M", "blobs", "tmp", "locks", "images", "cache"} {
		if err := os.MkdirAll(filepath.Join(root, d), 0o700); err != nil {
			return nil, err
		}
	}
	if branch != "" {
		for _, d := range []string{"L", "M", "blobs", "cache"} {
			if err := os.MkdirAll(filepath.Join(s.writeRoot(), d), 0o700); err != nil {
				return nil, err
			}
		}
	}
	return s, nil
}

func BranchID(branch string) string {
	h := sha256.Sum256([]byte(branch))
	return hex.EncodeToString(h[:8])
}

func (s *Store) writeRoot() string {
	if s.Branch == "" {
		return s.Root
	}
	return filepath.Join(s.Root, "br", BranchID(s.Branch))
}

func (s *Store) roots() []string {
	if s.Branch == "" {
		return []string{s.Root}
	}
	return []string{s.writeRoot(), s.Root}
}

func (s *Store) Abs(rel string) string { return filepath.Join(s.Root, rel) }

func (s *Store) rel(abs string) string {
	r, err := filepath.Rel(s.Root, abs)
	if err != nil {
		return abs
	}
	return r
}

func (s *Store) TempDir(prefix string) (string, error) {
	b := make([]byte, 8)
	rand.Read(b)
	d := filepath.Join(s.Root, "tmp", prefix+"-"+hex.EncodeToString(b))
	return d, os.MkdirAll(d, 0o700)
}

func (s *Store) NewLayerDir() (string, error) {
	b := make([]byte, 6)
	rand.Read(b)
	d := filepath.Join(s.writeRoot(), "L", hex.EncodeToString(b))
	if err := os.Mkdir(d, 0o755); err != nil {
		return "", err
	}
	return d, nil
}

func (s *Store) BaseLayerDir(diffID string) string {
	return filepath.Join(s.Root, "L", "b"+diffID[:15])
}

func (s *Store) BlobPath(dgst string) string {
	return filepath.Join(s.writeRoot(), "blobs", dgst)
}

func (s *Store) SharedBlobPath(dgst string) string {
	return filepath.Join(s.Root, "blobs", dgst)
}

func markerName(key string) string { return key + ".json" }

func (s *Store) Lookup(key string) (*Record, error) {
	for _, r := range s.roots() {
		p := filepath.Join(r, "M", markerName(key))
		b, err := os.ReadFile(p)
		if err != nil {
			continue
		}
		var rec Record
		if err := json.Unmarshal(b, &rec); err != nil || rec.Key != key {
			return nil, ErrCorrupt
		}
		if !strings.HasPrefix(rec.Fingerprint, "v2:") {
			os.Remove(p)
			return nil, os.ErrNotExist
		}
		rec.dir = s.Abs(rec.Layer)
		if fi, err := os.Lstat(rec.dir); err != nil || !fi.IsDir() {
			return nil, ErrCorrupt
		}
		now := time.Now()
		os.Chtimes(p, now, now)
		return &rec, nil
	}
	return nil, os.ErrNotExist
}

func (r *Record) Dir() string { return r.dir }

func (s *Store) Verify(r *Record) error {
	fp, err := Fingerprint(r.dir)
	if err != nil {
		return fmt.Errorf("%w: %v", ErrCorrupt, err)
	}
	if fp != r.Fingerprint {
		return fmt.Errorf("%w: layer %s changed on disk", ErrCorrupt, r.Layer)
	}
	return nil
}

func (s *Store) Drop(key string) {
	for _, r := range s.roots() {
		p := filepath.Join(r, "M", markerName(key))
		b, err := os.ReadFile(p)
		if err != nil {
			continue
		}
		os.Remove(p)
		var rec Record
		if json.Unmarshal(b, &rec) == nil && rec.Layer != "" && (r == s.writeRoot()) {
			os.RemoveAll(s.Abs(rec.Layer))
		}
	}
}

func (s *Store) Commit(key, layerDir, createdBy, chain string) (*Record, error) {
	rec, err := s.CommitAsync(key, layerDir, createdBy, chain, nil)
	if err != nil {
		return nil, err
	}
	s.persists.Wait()
	return rec, nil
}

func (s *Store) CommitAsync(key, layerDir, createdBy, chain string, after func(error)) (*Record, error) {
	empty, err := isEmptyDir(layerDir)
	if err != nil {
		return nil, err
	}
	fp, clean, err := FingerprintClean(layerDir)
	if err != nil {
		return nil, err
	}
	rec := &Record{Key: key, Layer: s.rel(layerDir), Empty: empty, Fingerprint: fp, Clean: clean, Chain: chain, CreatedBy: createdBy, Created: time.Now().UTC(), dir: layerDir, pending: true}
	s.persists.Add(1)
	go func() {
		defer s.persists.Done()
		err := SyncFS(layerDir)
		if err == nil {
			failpoint.Hit("before-marker")
			rec.mu.Lock()
			err = s.writeMarkerLocked(rec)
			rec.pending = false
			rec.mu.Unlock()
		}
		if after != nil {
			after(err)
		}
	}()
	return rec, nil
}

func (s *Store) WaitPersisted() {
	s.persists.Wait()
}

func (s *Store) SetBlob(rec *Record, kind string, b *Blob) error {
	rec.mu.Lock()
	defer rec.mu.Unlock()
	if rec.Blobs == nil {
		rec.Blobs = map[string]*Blob{}
	}
	rec.Blobs[kind] = b
	if rec.pending {
		return nil
	}
	return s.writeMarkerLocked(rec)
}

func (r *Record) Blob(kind string) *Blob {
	r.mu.Lock()
	defer r.mu.Unlock()
	if r.Blobs == nil {
		return nil
	}
	return r.Blobs[kind]
}

func (s *Store) writeMarker(rec *Record) error {
	rec.mu.Lock()
	defer rec.mu.Unlock()
	return s.writeMarkerLocked(rec)
}

func (s *Store) writeMarkerLocked(rec *Record) error {
	b, err := json.Marshal(rec)
	if err != nil {
		return err
	}
	return WriteAtomic(filepath.Join(s.writeRoot(), "M", markerName(rec.Key)), b)
}

func WriteAtomic(p string, b []byte) error {
	tmp := fmt.Sprintf("%s.tmp%d", p, os.Getpid())
	f, err := os.OpenFile(tmp, os.O_CREATE|os.O_WRONLY|os.O_TRUNC, 0o600)
	if err != nil {
		return err
	}
	if _, err := f.Write(b); err != nil {
		f.Close()
		os.Remove(tmp)
		return err
	}
	if err := f.Sync(); err != nil {
		f.Close()
		os.Remove(tmp)
		return err
	}
	if err := f.Close(); err != nil {
		os.Remove(tmp)
		return err
	}
	if err := os.Rename(tmp, p); err != nil {
		os.Remove(tmp)
		return err
	}
	if d, err := os.Open(filepath.Dir(p)); err == nil {
		d.Sync()
		d.Close()
	}
	return nil
}

func SyncFS(dir string) error {
	f, err := os.Open(dir)
	if err != nil {
		return err
	}
	defer f.Close()
	return unix.Syncfs(int(f.Fd()))
}

func isEmptyDir(dir string) (bool, error) {
	f, err := os.Open(dir)
	if err != nil {
		return false, err
	}
	defer f.Close()
	names, err := f.Readdirnames(1)
	if err != nil && len(names) == 0 {
		return true, nil
	}
	return len(names) == 0, nil
}

func Fingerprint(dir string) (string, error) {
	fp, _, err := FingerprintClean(dir)
	return fp, err
}

type fpResult struct {
	sum   []byte
	clean bool
	err   error
}

func fingerprintEntry(h io.Writer, p, r string) (bool, bool, error) {
	var st unix.Stat_t
	if err := unix.Lstat(p, &st); err != nil {
		return false, true, err
	}
	clean := true
	fmt.Fprintf(h, "%s\x00%o\x00%d\x00%d\x00%d\x00%d\x00%d.%d\x00%d.%d\x00%d\x00", r, st.Mode, st.Uid, st.Gid, st.Size, st.Rdev, st.Mtim.Sec, st.Mtim.Nsec, st.Ctim.Sec, st.Ctim.Nsec, st.Ino)
	if st.Mode&unix.S_IFMT == unix.S_IFCHR && st.Rdev == 0 {
		clean = false
	}
	switch st.Mode & unix.S_IFMT {
	case unix.S_IFLNK:
		l, err := os.Readlink(p)
		if err != nil {
			return false, clean, err
		}
		fmt.Fprintf(h, "%s\x00", l)
	case unix.S_IFDIR:
		buf := make([]byte, 8)
		if n, err := unix.Lgetxattr(p, "trusted.overlay.opaque", buf); err == nil {
			fmt.Fprintf(h, "opq=%s\x00", buf[:n])
			if n > 0 && buf[0] == 'y' {
				clean = false
			}
		}
		return true, clean, nil
	}
	return false, clean, nil
}

func fingerprintTree(dir, rel string, sem chan struct{}) fpResult {
	abs := filepath.Join(dir, rel)
	f, err := os.Open(abs)
	if err != nil {
		return fpResult{err: err}
	}
	names, err := f.Readdirnames(-1)
	f.Close()
	if err != nil {
		return fpResult{err: err}
	}
	sort.Strings(names)
	heads := make([][]byte, len(names))
	subs := make([]chan fpResult, len(names))
	clean := true
	for i, n := range names {
		var b bytes.Buffer
		r := filepath.Join(rel, n)
		isDir, c, err := fingerprintEntry(&b, filepath.Join(abs, n), r)
		if err != nil {
			return fpResult{err: err}
		}
		clean = clean && c
		heads[i] = b.Bytes()
		if isDir {
			ch := make(chan fpResult, 1)
			subs[i] = ch
			select {
			case sem <- struct{}{}:
				go func(r string) {
					ch <- fingerprintTree(dir, r, sem)
					<-sem
				}(r)
			default:
				ch <- fingerprintTree(dir, r, sem)
			}
		}
	}
	h := sha256.New()
	for i := range names {
		h.Write(heads[i])
		if subs[i] != nil {
			sr := <-subs[i]
			if sr.err != nil {
				return sr
			}
			clean = clean && sr.clean
			h.Write(sr.sum)
		}
		h.Write([]byte{'\n'})
	}
	return fpResult{sum: h.Sum(nil), clean: clean}
}

func FingerprintClean(dir string) (string, bool, error) {
	r := fingerprintTree(dir, "", make(chan struct{}, 16))
	if r.err != nil {
		return "", false, r.err
	}
	return "v2:" + hex.EncodeToString(r.sum), r.clean, nil
}

func (s *Store) inproc(name string) *sync.Mutex {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.locks == nil {
		s.locks = map[string]*sync.Mutex{}
	}
	m, ok := s.locks[name]
	if !ok {
		m = &sync.Mutex{}
		s.locks[name] = m
	}
	return m
}

func (s *Store) Lock(name string) (func(), error) {
	m := s.inproc(name)
	m.Lock()
	f, err := os.OpenFile(filepath.Join(s.Root, "locks", name), os.O_CREATE|os.O_RDWR, 0o600)
	if err != nil {
		m.Unlock()
		return nil, err
	}
	for {
		err = unix.Flock(int(f.Fd()), unix.LOCK_EX)
		if err != syscall.EINTR {
			break
		}
	}
	if err != nil {
		f.Close()
		m.Unlock()
		return nil, err
	}
	return func() {
		unix.Flock(int(f.Fd()), unix.LOCK_UN)
		f.Close()
		m.Unlock()
	}, nil
}

func (s *Store) TryLock(name string, exclusive bool) (func(), bool, error) {
	f, err := os.OpenFile(filepath.Join(s.Root, "locks", name), os.O_CREATE|os.O_RDWR, 0o600)
	if err != nil {
		return nil, false, err
	}
	how := unix.LOCK_SH
	if exclusive {
		how = unix.LOCK_EX
	}
	if err := unix.Flock(int(f.Fd()), how|unix.LOCK_NB); err != nil {
		f.Close()
		if errors.Is(err, unix.EWOULDBLOCK) {
			return nil, false, nil
		}
		return nil, false, err
	}
	return func() {
		unix.Flock(int(f.Fd()), unix.LOCK_UN)
		f.Close()
	}, true, nil
}

func (s *Store) Shared(name string) (func(), error) {
	f, err := os.OpenFile(filepath.Join(s.Root, "locks", name), os.O_CREATE|os.O_RDWR, 0o600)
	if err != nil {
		return nil, err
	}
	if err := unix.Flock(int(f.Fd()), unix.LOCK_SH); err != nil {
		f.Close()
		return nil, err
	}
	return func() {
		unix.Flock(int(f.Fd()), unix.LOCK_UN)
		f.Close()
	}, nil
}

func (s *Store) allRoots() []string {
	roots := []string{s.Root}
	brs, _ := os.ReadDir(filepath.Join(s.Root, "br"))
	for _, b := range brs {
		roots = append(roots, filepath.Join(s.Root, "br", b.Name()))
	}
	return roots
}

func (s *Store) CleanTmp() {
	for _, d := range []string{"tmp", "runc"} {
		ents, _ := os.ReadDir(filepath.Join(s.Root, d))
		for _, e := range ents {
			RemoveAll(filepath.Join(s.Root, d, e.Name()))
		}
	}
	referenced := map[string]bool{}
	roots := s.allRoots()
	for _, r := range roots {
		ms, _ := os.ReadDir(filepath.Join(r, "M"))
		for _, m := range ms {
			switch filepath.Ext(m.Name()) {
			case ".link":
				continue
			case ".json":
			default:
				os.Remove(filepath.Join(r, "M", m.Name()))
				continue
			}
			b, err := os.ReadFile(filepath.Join(r, "M", m.Name()))
			if err != nil {
				continue
			}
			var rec Record
			if json.Unmarshal(b, &rec) == nil && rec.Layer != "" {
				referenced[filepath.Clean(rec.Layer)] = true
			}
		}
	}
	for _, r := range roots {
		ls, _ := os.ReadDir(filepath.Join(r, "L"))
		for _, l := range ls {
			n := l.Name()
			if r == s.Root && len(n) > 0 && n[0] == 'b' {
				continue
			}
			if !referenced[s.rel(filepath.Join(r, "L", n))] {
				RemoveAll(filepath.Join(r, "L", n))
			}
		}
	}
}

func RemoveAll(p string) error {
	err := os.RemoveAll(p)
	if err == nil {
		return nil
	}
	filepath.WalkDir(p, func(q string, d fs.DirEntry, err error) error {
		if err == nil && d.IsDir() {
			os.Chmod(q, 0o700)
		}
		return nil
	})
	return os.RemoveAll(p)
}

type FsckResult struct {
	Records int
	Bad     []string
}

func (s *Store) Fsck() FsckResult {
	var res FsckResult
	roots := []string{s.Root}
	brs, _ := os.ReadDir(filepath.Join(s.Root, "br"))
	for _, b := range brs {
		roots = append(roots, filepath.Join(s.Root, "br", b.Name()))
	}
	for _, r := range roots {
		ms, _ := os.ReadDir(filepath.Join(r, "M"))
		for _, m := range ms {
			if filepath.Ext(m.Name()) != ".json" {
				continue
			}
			p := filepath.Join(r, "M", m.Name())
			res.Records++
			b, err := os.ReadFile(p)
			if err != nil {
				res.Bad = append(res.Bad, p+": "+err.Error())
				continue
			}
			var rec Record
			if err := json.Unmarshal(b, &rec); err != nil {
				res.Bad = append(res.Bad, p+": "+err.Error())
				continue
			}
			rec.dir = s.Abs(rec.Layer)
			if err := s.Verify(&rec); err != nil {
				res.Bad = append(res.Bad, p+": "+err.Error())
			}
			for kind, bl := range rec.Blobs {
				st, err := os.Stat(s.Abs(bl.Path))
				if err != nil || st.Size() != bl.Size {
					res.Bad = append(res.Bad, fmt.Sprintf("%s: %s blob %s missing or wrong size", p, kind, bl.Digest))
				}
			}
		}
	}
	ls, _ := os.ReadDir(filepath.Join(s.Root, "L"))
	for _, l := range ls {
		n := l.Name()
		if len(n) == 0 || n[0] != 'b' || filepath.Ext(n) == ".done" {
			continue
		}
		dir := filepath.Join(s.Root, "L", n)
		want, err := os.ReadFile(dir + ".done")
		if err != nil {
			continue
		}
		res.Records++
		got, err := Fingerprint(dir)
		if err != nil || got != string(want) {
			res.Bad = append(res.Bad, dir+": base layer changed on disk")
		}
	}
	return res
}

func (s *Store) MemoGet(key string) ([]byte, bool) {
	for _, r := range s.roots() {
		b, err := os.ReadFile(filepath.Join(r, "fm", key+".json"))
		if err == nil {
			return b, true
		}
	}
	return nil, false
}

func (s *Store) MemoPut(key string, b []byte) {
	dir := filepath.Join(s.writeRoot(), "fm")
	if err := os.MkdirAll(dir, 0o700); err != nil {
		return
	}
	WriteAtomic(filepath.Join(dir, key+".json"), b)
}

type alias struct {
	Key string `json:"key"`
}

func (s *Store) LookupAlias(ckey string) (*Record, error) {
	for _, r := range s.roots() {
		b, err := os.ReadFile(filepath.Join(r, "M", "a-"+ckey+".link"))
		if err != nil {
			continue
		}
		var a alias
		if json.Unmarshal(b, &a) != nil || a.Key == "" {
			continue
		}
		rec, err := s.Lookup(a.Key)
		if err != nil {
			continue
		}
		return rec, nil
	}
	return nil, os.ErrNotExist
}

func (s *Store) PutAlias(ckey, key string) {
	b, _ := json.Marshal(alias{Key: key})
	WriteAtomic(filepath.Join(s.writeRoot(), "M", "a-"+ckey+".link"), b)
}

func (s *Store) CommitAlias(key string, src *Record, createdBy, chain string) (*Record, error) {
	rec := &Record{Key: key, Layer: src.Layer, Empty: src.Empty, Fingerprint: src.Fingerprint, Clean: src.Clean, Chain: chain, CreatedBy: createdBy, Created: time.Now().UTC()}
	src.mu.Lock()
	defer src.mu.Unlock()
	for k, b := range src.Blobs {
		if rec.Blobs == nil {
			rec.Blobs = map[string]*Blob{}
		}
		cp := *b
		rec.Blobs[k] = &cp
	}
	if err := s.writeMarker(rec); err != nil {
		return nil, err
	}
	rec.dir = s.Abs(rec.Layer)
	return rec, nil
}
