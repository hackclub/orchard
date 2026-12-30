package fileop

import (
	"context"
	"errors"
	"io"
	"os"
	"path/filepath"
	"runtime"
	"slices"
	"strings"
	"sync"
	"sync/atomic"
	"syscall"
	"time"
	"unsafe"

	"github.com/containerd/continuity/fs"
	"github.com/containerd/continuity/sysx"
	"github.com/moby/buildkit/solver/pb"
	copy "github.com/tonistiigi/fsutil/copy"
	"golang.org/x/sys/unix"
)

type fastCopier struct {
	chown copy.Chowner
	utime *time.Time
	mode  *int
}

func fastRootPath(root, p string, followLinks bool) (string, error) {
	p = filepath.Join("/", p)
	if p == "/" {
		return root, nil
	}
	if followLinks {
		return fs.RootPath(root, p)
	}
	d, f := filepath.Split(p)
	ppath, err := fs.RootPath(root, d)
	if err != nil {
		return "", err
	}
	return filepath.Join(ppath, f), nil
}

func emptyOrMissingDir(p string) (bool, error) {
	fi, err := os.Lstat(p)
	if os.IsNotExist(err) {
		return true, nil
	}
	if err != nil || !fi.IsDir() {
		return false, err
	}
	f, err := os.Open(p)
	if err != nil {
		return false, err
	}
	defer f.Close()
	_, err = f.Readdirnames(1)
	if err == io.EOF {
		return true, nil
	}
	return false, err
}

func fastCopy(ctx context.Context, srcRoot, src, dstRoot, dst string, chown copy.Chowner, utime *time.Time, mode *int, copyDirContents, followLinks bool) (bool, error) {
	srcFollowed, err := fastRootPath(srcRoot, src, followLinks)
	if err != nil {
		return false, nil
	}
	fiSrc, err := os.Lstat(srcFollowed)
	if err != nil || !fiSrc.IsDir() {
		return false, nil
	}
	ensure := dst
	if d, f := filepath.Split(dst); f != "" && f != "." {
		ensure = d
	}
	var ensurePath string
	if ensure != "" {
		if ensurePath, err = fs.RootPath(dstRoot, ensure); err != nil {
			return false, nil
		}
		if fi, err := os.Stat(ensurePath); err == nil && !fi.IsDir() {
			return false, nil
		}
	}
	dstPath, err := fs.RootPath(dstRoot, filepath.Clean(dst))
	if err != nil {
		return false, nil
	}
	fiDest, err := os.Stat(dstPath)
	if err != nil && !os.IsNotExist(err) {
		return false, nil
	}
	if fiDest != nil && !fiDest.IsDir() {
		return false, nil
	}
	final := dstPath
	if !copyDirContents && fiDest != nil {
		final = filepath.Join(dstPath, filepath.Base(src))
	}
	if final == srcFollowed || strings.HasPrefix(final, srcFollowed+"/") || strings.HasPrefix(srcFollowed, final+"/") {
		return false, nil
	}
	if ok, err := emptyOrMissingDir(final); err != nil || !ok {
		return false, nil
	}

	perm := 0o755
	if mode != nil {
		perm = *mode
	}
	if ensurePath != "" {
		created, err := copy.MkdirAll(ensurePath, os.FileMode(perm), chown, utime)
		if err != nil {
			return true, err
		}
		defer fixDirs(created, utime)
	}
	target := filepath.Dir(final)
	if copyDirContents && fiDest == nil {
		target = final
	}
	created, err := copy.MkdirAll(target, os.FileMode(perm), chown, utime)
	if err != nil {
		return true, err
	}
	defer fixDirs(created, utime)

	c := &fastCopier{chown: chown, utime: utime, mode: mode}
	targetFi, err := os.Lstat(final)
	if err != nil && !os.IsNotExist(err) {
		return true, err
	}
	made := false
	if targetFi == nil {
		if err := os.Mkdir(final, fiSrc.Mode()); err != nil {
			return true, err
		}
		made = true
	}
	if err := c.tree(ctx, srcFollowed, final); err != nil {
		return true, err
	}
	if made {
		if err := c.info(fiSrc, final); err != nil {
			return true, err
		}
		return true, xattrs(final, srcFollowed)
	}
	if targetFi != nil {
		return true, c.times(fiSrc, final)
	}
	return true, nil
}

func fixDirs(dirs []string, tm *time.Time) {
	slices.Reverse(dirs)
	for _, d := range dirs {
		if tm != nil {
			copy.Utimes(d, tm)
		}
	}
}

type fastJob struct {
	src, dst string
	fi       os.FileInfo
	link     string
}

func (c *fastCopier) tree(ctx context.Context, src, dst string) error {
	n := runtime.NumCPU() * 2
	jobs := make(chan fastJob, 8192)
	var (
		wg    sync.WaitGroup
		mu    sync.Mutex
		first error
		bad   atomic.Bool
	)
	fail := func(err error) {
		mu.Lock()
		if first == nil {
			first = err
		}
		mu.Unlock()
		bad.Store(true)
	}
	failed := bad.Load
	for range n {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for j := range jobs {
				if failed() {
					continue
				}
				if err := c.entry(j); err != nil {
					fail(err)
				}
			}
		}()
	}
	var dirs, links []fastJob
	inodes := map[uint64]string{}
	var walk func(s, d string) error
	walk = func(s, d string) error {
		if err := ctx.Err(); err != nil {
			return err
		}
		ents, err := os.ReadDir(s)
		if err != nil {
			return err
		}
		for _, e := range ents {
			if failed() {
				return nil
			}
			sp, dp := filepath.Join(s, e.Name()), filepath.Join(d, e.Name())
			fi, err := os.Lstat(sp)
			if err != nil {
				return err
			}
			switch {
			case fi.IsDir():
				if err := os.Mkdir(dp, fi.Mode()); err != nil {
					return err
				}
				dirs = append(dirs, fastJob{src: sp, dst: dp, fi: fi})
				if err := walk(sp, dp); err != nil {
					return err
				}
			case fi.Mode()&os.ModeType == 0:
				st := fi.Sys().(*syscall.Stat_t)
				if st.Nlink > 1 {
					if l, ok := inodes[st.Ino]; ok {
						links = append(links, fastJob{src: sp, dst: dp, fi: fi, link: l})
						continue
					}
					inodes[st.Ino] = dp
				}
				jobs <- fastJob{src: sp, dst: dp, fi: fi}
			default:
				jobs <- fastJob{src: sp, dst: dp, fi: fi}
			}
		}
		return nil
	}
	werr := walk(src, dst)
	close(jobs)
	wg.Wait()
	if werr != nil {
		return werr
	}
	if first != nil {
		return first
	}
	for _, l := range links {
		if err := os.Link(l.link, l.dst); err != nil {
			return err
		}
		if err := c.info(l.fi, l.dst); err != nil {
			return err
		}
		if err := xattrs(l.dst, l.src); err != nil {
			return err
		}
	}
	for i := len(dirs) - 1; i >= 0; i-- {
		d := dirs[i]
		if err := c.info(d.fi, d.dst); err != nil {
			return err
		}
		if err := xattrs(d.dst, d.src); err != nil {
			return err
		}
	}
	return nil
}

func (c *fastCopier) entry(j fastJob) error {
	m := j.fi.Mode()
	switch {
	case m&os.ModeType == 0:
		return c.file(j)
	case m&os.ModeSymlink != 0:
		l, err := os.Readlink(j.src)
		if err != nil {
			return err
		}
		if err := os.Symlink(l, j.dst); err != nil {
			return err
		}
	case m&os.ModeDevice != 0, m&os.ModeNamedPipe != 0, m&os.ModeSocket != 0:
		st := j.fi.Sys().(*syscall.Stat_t)
		var rdev int
		if m&os.ModeDevice != 0 || m&os.ModeCharDevice != 0 {
			rdev = int(st.Rdev)
		}
		if err := unix.Mknod(j.dst, st.Mode&^syscall.S_IFSOCK, rdev); err != nil {
			return err
		}
	default:
		return errors.New("unsupported file type " + j.src)
	}
	if err := c.info(j.fi, j.dst); err != nil {
		return err
	}
	return xattrs(j.dst, j.src)
}

func (c *fastCopier) file(j fastJob) error {
	in, err := os.Open(j.src)
	if err != nil {
		return err
	}
	defer in.Close()
	out, err := os.Create(j.dst)
	if err != nil {
		return err
	}
	defer out.Close()
	if err := copyContent(in, out, j.fi.Size()); err != nil {
		return err
	}
	st := j.fi.Sys().(*syscall.Stat_t)
	if c.chown != nil {
		u, err := c.chown(&copy.User{UID: int(st.Uid), GID: int(st.Gid)})
		if err != nil {
			return err
		}
		if u != nil {
			if err := out.Chown(u.UID, u.GID); err != nil {
				return err
			}
		}
	}
	if err := out.Chmod(c.perm(j.fi)); err != nil {
		return err
	}
	var ts [2]unix.Timespec
	if c.utime != nil {
		t, err := unix.TimeToTimespec(*c.utime)
		if err != nil {
			return err
		}
		ts = [2]unix.Timespec{t, t}
	} else {
		ts = [2]unix.Timespec{unix.Timespec(st.Atim), unix.Timespec(st.Mtim)}
	}
	if _, _, e := unix.Syscall6(unix.SYS_UTIMENSAT, out.Fd(), 0, uintptr(unsafe.Pointer(&ts[0])), 0, 0, 0); e != 0 {
		return e
	}
	fdXattrs(int(out.Fd()), int(in.Fd()))
	return nil
}

func fdXattrs(dst, src int) {
	sz, err := unix.Flistxattr(src, nil)
	if err != nil || sz <= 0 {
		return
	}
	buf := make([]byte, sz)
	sz, err = unix.Flistxattr(src, buf)
	if err != nil {
		return
	}
	for _, k := range strings.Split(strings.TrimRight(string(buf[:sz]), "\x00"), "\x00") {
		if k == "" {
			continue
		}
		n, err := unix.Fgetxattr(src, k, nil)
		if err != nil {
			return
		}
		v := make([]byte, n)
		n, err = unix.Fgetxattr(src, k, v)
		if err != nil {
			return
		}
		if err := unix.Fsetxattr(dst, k, v[:n], 0); err != nil {
			return
		}
	}
}

func copyContent(in, out *os.File, size int64) error {
	var written int64
	first := true
	for written < size {
		want := int(min(size-written, 1<<31-1))
		k, err := unix.CopyFileRange(int(in.Fd()), nil, int(out.Fd()), nil, want, 0)
		if err != nil {
			if !first || (err != unix.ENOSYS && err != unix.EXDEV && err != unix.EPERM && err != syscall.EIO && err != unix.EOPNOTSUPP && err != syscall.EINVAL) {
				return err
			}
			_, err = io.Copy(out, in)
			return err
		}
		if k == 0 {
			break
		}
		first = false
		written += int64(k)
	}
	return nil
}

func (c *fastCopier) perm(fi os.FileInfo) os.FileMode {
	m := fi.Mode()
	if c.mode != nil {
		m = os.FileMode(*c.mode).Perm()
		if *c.mode&syscall.S_ISGID != 0 {
			m |= os.ModeSetgid
		}
		if *c.mode&syscall.S_ISUID != 0 {
			m |= os.ModeSetuid
		}
		if *c.mode&syscall.S_ISVTX != 0 {
			m |= os.ModeSticky
		}
	}
	return m
}

func (c *fastCopier) info(fi os.FileInfo, name string) error {
	st := fi.Sys().(*syscall.Stat_t)
	if err := copy.Chown(name, &copy.User{UID: int(st.Uid), GID: int(st.Gid)}, c.chown); err != nil {
		return err
	}
	if fi.Mode()&os.ModeSymlink == 0 {
		if err := os.Chmod(name, c.perm(fi)); err != nil {
			return err
		}
	}
	return c.times(fi, name)
}

func (c *fastCopier) times(fi os.FileInfo, name string) error {
	if c.utime != nil {
		return copy.Utimes(name, c.utime)
	}
	st := fi.Sys().(*syscall.Stat_t)
	ts := []unix.Timespec{unix.Timespec(st.Atim), unix.Timespec(st.Mtim)}
	return unix.UtimesNanoAt(unix.AT_FDCWD, name, ts, unix.AT_SYMLINK_NOFOLLOW)
}

func xattrs(dst, src string) error {
	keys, err := sysx.LListxattr(src)
	if err != nil {
		return nil
	}
	for _, k := range keys {
		data, err := sysx.LGetxattr(src, k)
		if err != nil {
			return nil
		}
		if err := sysx.LSetxattr(dst, k, data, 0); err != nil {
			return nil
		}
	}
	return nil
}

var fastCopyOff = os.Getenv("SPROUT_NO_FASTCOPY") != ""

func fastCopyOK(a *pb.FileActionCopy) bool {
	return !fastCopyOff && len(a.IncludePatterns) == 0 && len(a.ExcludePatterns) == 0 && a.ModeStr == ""
}

func fastMode(a *pb.FileActionCopy) *int {
	if m := int(a.Mode); m != -1 {
		return &m
	}
	return nil
}
