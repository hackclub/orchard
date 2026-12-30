package fsx

import (
	"archive/tar"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"os"
	"path"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"syscall"
	"time"

	"golang.org/x/sys/unix"
)

const (
	whiteoutPrefix = ".wh."
	opaqueMarker   = ".wh..wh..opq"
	OpaqueXattr    = "trusted.overlay.opaque"
)

var ErrUnsafeLayer = errors.New("unsafe layer")

func unsafeLayer(f string, a ...any) error {
	return fmt.Errorf("%w: %s", ErrUnsafeLayer, fmt.Sprintf(f, a...))
}

type dirTime struct {
	rel string
	t   time.Time
}

func Extract(r io.Reader, dir string) error {
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return err
	}
	root, err := OpenRoot(dir)
	if err != nil {
		return err
	}
	defer root.Close()
	tr := tar.NewReader(r)
	var dirTimes []dirTime
	for {
		hdr, err := tr.Next()
		if errors.Is(err, io.EOF) {
			break
		}
		if err != nil {
			return err
		}
		rel := cleanRel(hdr.Name)
		if within, err := filepath.Rel(dir, filepath.Join(dir, rel)); err != nil || within == ".." || strings.HasPrefix(within, ".."+string(filepath.Separator)) {
			return unsafeLayer("entry %q leaves the layer", hdr.Name)
		}
		if rel == "" {
			if hdr.Typeflag == tar.TypeDir {
				continue
			}
			return unsafeLayer("entry %q replaces the root", hdr.Name)
		}
		if err := extractOne(root, tr, hdr, rel, &dirTimes); err != nil {
			if errors.Is(err, ErrEscape) {
				return unsafeLayer("%q writes through a symlink", hdr.Name)
			}
			return fmt.Errorf("%s: %w", hdr.Name, err)
		}
	}
	for i := len(dirTimes) - 1; i >= 0; i-- {
		fd, err := openBeneath(root.fd, dirTimes[i].rel, unix.O_PATH|unix.O_NOFOLLOW, 0)
		if err != nil {
			continue
		}
		t := unix.NsecToTimespec(dirTimes[i].t.UnixNano())
		unix.UtimesNanoAt(fd, "", []unix.Timespec{t, t}, unix.AT_EMPTY_PATH)
		unix.Close(fd)
	}
	return nil
}

func extractOne(root *Root, tr *tar.Reader, hdr *tar.Header, rel string, dirTimes *[]dirTime) error {
	parentRel, base := path.Dir(rel), path.Base(rel)
	if parentRel == "." {
		parentRel = ""
	}
	pfd, err := root.dirFD(parentRel, true)
	if err != nil {
		if errors.Is(err, unix.ENOTDIR) {
			return ErrEscape
		}
		return err
	}
	defer unix.Close(pfd)
	if base == opaqueMarker {
		return unix.Fsetxattr(pfd, OpaqueXattr, []byte("y"), 0)
	}
	if name, ok := strings.CutPrefix(base, whiteoutPrefix); ok {
		if name == "" || name == "." || name == ".." {
			return unsafeLayer("whiteout %q", hdr.Name)
		}
		if err := removeAt(pfd, name); err != nil {
			return err
		}
		return unix.Mknodat(pfd, name, unix.S_IFCHR, 0)
	}
	mode := uint32(hdr.Mode) & 0o7777
	switch hdr.Typeflag {
	case tar.TypeDir:
		var st unix.Stat_t
		if err := unix.Fstatat(pfd, base, &st, unix.AT_SYMLINK_NOFOLLOW); err == nil && st.Mode&unix.S_IFMT != unix.S_IFDIR {
			if err := removeAt(pfd, base); err != nil {
				return err
			}
		}
		if err := unix.Mkdirat(pfd, base, 0o700); err != nil && err != unix.EEXIST {
			return err
		}
		*dirTimes = append(*dirTimes, dirTime{rel, hdr.ModTime})
	case tar.TypeReg, tar.TypeRegA, tar.TypeGNUSparse:
		if err := removeAt(pfd, base); err != nil {
			return err
		}
		fd, err := unix.Openat(pfd, base, unix.O_CREAT|unix.O_EXCL|unix.O_WRONLY|unix.O_NOFOLLOW|unix.O_CLOEXEC, 0o600)
		if err != nil {
			return err
		}
		f := os.NewFile(uintptr(fd), base)
		if _, err := io.Copy(f, tr); err != nil {
			f.Close()
			return err
		}
		if err := f.Close(); err != nil {
			return err
		}
	case tar.TypeSymlink:
		if err := removeAt(pfd, base); err != nil {
			return err
		}
		if err := unix.Symlinkat(hdr.Linkname, pfd, base); err != nil {
			return err
		}
	case tar.TypeLink:
		target := cleanRel(hdr.Linkname)
		if target == "" {
			return unsafeLayer("hardlink %q to the root", hdr.Name)
		}
		tfd, err := openBeneath(root.fd, target, unix.O_PATH|unix.O_NOFOLLOW, 0)
		if err != nil {
			return err
		}
		var st unix.Stat_t
		if err := unix.Fstat(tfd, &st); err != nil {
			unix.Close(tfd)
			return err
		}
		if st.Mode&unix.S_IFMT == unix.S_IFDIR {
			unix.Close(tfd)
			return unsafeLayer("hardlink %q to a directory", hdr.Name)
		}
		if err := removeAt(pfd, base); err != nil {
			unix.Close(tfd)
			return err
		}
		err = unix.Linkat(tfd, "", pfd, base, unix.AT_EMPTY_PATH)
		unix.Close(tfd)
		return err
	case tar.TypeChar, tar.TypeBlock, tar.TypeFifo:
		if err := removeAt(pfd, base); err != nil {
			return err
		}
		t := uint32(unix.S_IFIFO)
		if hdr.Typeflag == tar.TypeChar {
			t = unix.S_IFCHR
		} else if hdr.Typeflag == tar.TypeBlock {
			t = unix.S_IFBLK
		}
		if err := unix.Mknodat(pfd, base, t|mode, int(unix.Mkdev(uint32(hdr.Devmajor), uint32(hdr.Devminor)))); err != nil {
			return err
		}
	case tar.TypeXGlobalHeader:
		return nil
	default:
		return nil
	}
	if err := unix.Fchownat(pfd, base, hdr.Uid, hdr.Gid, unix.AT_SYMLINK_NOFOLLOW); err != nil {
		return err
	}
	if hdr.Typeflag == tar.TypeSymlink {
		t := unix.NsecToTimespec(hdr.ModTime.UnixNano())
		unix.UtimesNanoAt(pfd, base, []unix.Timespec{t, t}, unix.AT_SYMLINK_NOFOLLOW)
		return nil
	}
	fd, err := openBeneath(pfd, base, unix.O_PATH|unix.O_NOFOLLOW, 0)
	if err != nil {
		return err
	}
	defer unix.Close(fd)
	if err := unix.Fchmodat(pfd, base, mode, 0); err != nil {
		return err
	}
	if hdr.Typeflag == tar.TypeReg || hdr.Typeflag == tar.TypeRegA || hdr.Typeflag == tar.TypeDir {
		keys := make([]string, 0, len(hdr.PAXRecords))
		for k := range hdr.PAXRecords {
			keys = append(keys, k)
		}
		sort.Strings(keys)
		for _, k := range keys {
			x, ok := strings.CutPrefix(k, "SCHILY.xattr.")
			if !ok || !(strings.HasPrefix(x, "security.capability") || strings.HasPrefix(x, "user.")) {
				continue
			}
			rfd, err := openBeneath(pfd, base, unix.O_RDONLY|unix.O_NOFOLLOW, 0)
			if err != nil {
				return err
			}
			unix.Fsetxattr(rfd, x, []byte(hdr.PAXRecords[k]), 0)
			unix.Close(rfd)
		}
	}
	if hdr.Typeflag != tar.TypeDir {
		t := unix.NsecToTimespec(hdr.ModTime.UnixNano())
		unix.UtimesNanoAt(fd, "", []unix.Timespec{t, t}, unix.AT_EMPTY_PATH)
	}
	return nil
}

type packItem struct {
	pre   []*tar.Header
	hdr   *tar.Header
	path  string
	read  bool
	post  []*tar.Header
	done  chan struct{}
	buf   []byte
	large bool
	err   error
}

const (
	packInline  = 4 << 20
	packBudget  = 256 << 20
	packWorkers = 16
)

func Pack(dir string, w io.Writer) error {
	items := make(chan *packItem, 4096)
	jobs := make(chan *packItem, 4096)
	budget := make(chan struct{}, packBudget/(64<<10))
	walkErr := make(chan error, 1)
	stop := make(chan struct{})
	defer close(stop)
	var workers sync.WaitGroup
	for i := 0; i < packWorkers; i++ {
		workers.Add(1)
		go func() {
			defer workers.Done()
			for it := range jobs {
				if x := xattrs(it.path); len(x) > 0 {
					it.hdr.PAXRecords = x
				}
				if it.read && it.hdr.Size <= packInline {
					it.buf, it.err = readNoFollow(it.path, it.hdr.Size)
				} else if it.read {
					it.large = true
				}
				close(it.done)
			}
		}()
	}
	go func() {
		defer close(items)
		defer func() {
			close(jobs)
			workers.Wait()
		}()
		seen := map[[2]uint64]string{}
		send := func(it *packItem) bool {
			if it.done == nil {
				it.done = make(chan struct{})
				close(it.done)
			}
			select {
			case items <- it:
				return true
			case <-stop:
				return false
			}
		}
		var walk func(rel string) error
		walk = func(rel string) error {
			abs := path.Join(dir, rel)
			f, err := os.Open(abs)
			if err != nil {
				return err
			}
			names, err := f.Readdirnames(-1)
			f.Close()
			if err != nil {
				return err
			}
			sort.Strings(names)
			for _, n := range names {
				r := path.Join(rel, n)
				p := path.Join(dir, r)
				fi, err := os.Lstat(p)
				if err != nil {
					return err
				}
				st := fi.Sys().(*syscall.Stat_t)
				if fi.Mode()&fs.ModeCharDevice != 0 && st.Rdev == 0 {
					if !send(&packItem{hdr: &tar.Header{Name: path.Join(rel, whiteoutPrefix+n), Typeflag: tar.TypeReg, Mode: 0o644, ModTime: fi.ModTime(), Format: tar.FormatPAX}}) {
						return errors.New("stopped")
					}
					continue
				}
				hdr, err := tar.FileInfoHeader(fi, "")
				if err != nil {
					return err
				}
				hdr.Name = r
				hdr.Uid, hdr.Gid = int(st.Uid), int(st.Gid)
				hdr.Uname, hdr.Gname = "", ""
				hdr.Format = tar.FormatPAX
				hdr.AccessTime, hdr.ChangeTime = time.Time{}, time.Time{}
				it := &packItem{hdr: hdr, path: p}
				switch {
				case fi.Mode()&fs.ModeSymlink != 0:
					l, err := os.Readlink(p)
					if err != nil {
						return err
					}
					hdr.Linkname = l
				case fi.Mode().IsRegular() && st.Nlink > 1:
					k := [2]uint64{uint64(st.Dev), st.Ino}
					if first, ok := seen[k]; ok {
						hdr.Typeflag = tar.TypeLink
						hdr.Linkname = first
						hdr.Size = 0
					} else {
						seen[k] = r
					}
				}
				if fi.IsDir() {
					hdr.Name += "/"
					if x := xattrs(p); len(x) > 0 {
						hdr.PAXRecords = x
					}
					buf := make([]byte, 4)
					if n, err := unix.Lgetxattr(p, OpaqueXattr, buf); err == nil && n > 0 && buf[0] == 'y' {
						it.post = append(it.post, &tar.Header{Name: path.Join(r, opaqueMarker), Typeflag: tar.TypeReg, Mode: 0o644, ModTime: fi.ModTime(), Format: tar.FormatPAX})
					}
					if !send(it) {
						return errors.New("stopped")
					}
					if err := walk(r); err != nil {
						return err
					}
					continue
				}
				if fi.Mode().IsRegular() {
					it.read = hdr.Typeflag == tar.TypeReg
					it.done = make(chan struct{})
					if it.read && hdr.Size <= packInline {
						for k := int64(0); k < (hdr.Size>>16)+1; k++ {
							select {
							case budget <- struct{}{}:
							case <-stop:
								return errors.New("stopped")
							}
						}
					}
					select {
					case jobs <- it:
					case <-stop:
						return errors.New("stopped")
					}
				}
				if !send(it) {
					return errors.New("stopped")
				}
			}
			return nil
		}
		walkErr <- walk("")
	}()
	tw := tar.NewWriter(w)
	for it := range items {
		<-it.done
		if it.read && !it.large && it.hdr.Size <= packInline {
			for k := int64(0); k < (it.hdr.Size>>16)+1; k++ {
				<-budget
			}
		}
		if it.err != nil {
			return it.err
		}
		if err := tw.WriteHeader(it.hdr); err != nil {
			return err
		}
		if it.read {
			if it.large {
				f, err := os.OpenFile(it.path, os.O_RDONLY|syscall.O_NOFOLLOW, 0)
				if err != nil {
					return err
				}
				n, err := io.Copy(tw, f)
				f.Close()
				if err != nil {
					return err
				}
				if n != it.hdr.Size {
					return fmt.Errorf("%s changed size while packing", it.path)
				}
			} else if _, err := tw.Write(it.buf); err != nil {
				return err
			}
		}
		for _, h := range it.post {
			if err := tw.WriteHeader(h); err != nil {
				return err
			}
		}
	}
	if err := <-walkErr; err != nil {
		return err
	}
	return tw.Close()
}

func readNoFollow(p string, size int64) ([]byte, error) {
	f, err := os.OpenFile(p, os.O_RDONLY|syscall.O_NOFOLLOW, 0)
	if err != nil {
		return nil, err
	}
	defer f.Close()
	buf := make([]byte, size)
	n, err := io.ReadFull(f, buf)
	if err != nil {
		return nil, fmt.Errorf("%s: read %d of %d bytes: %w", p, n, size, err)
	}
	return buf, nil
}

func xattrs(p string) map[string]string {
	sz, err := unix.Llistxattr(p, nil)
	if err != nil || sz <= 0 {
		return nil
	}
	buf := make([]byte, sz)
	sz, err = unix.Llistxattr(p, buf)
	if err != nil {
		return nil
	}
	out := map[string]string{}
	for _, k := range strings.Split(strings.TrimRight(string(buf[:sz]), "\x00"), "\x00") {
		if !(strings.HasPrefix(k, "security.capability") || strings.HasPrefix(k, "user.")) {
			continue
		}
		v := make([]byte, 256)
		n, err := unix.Lgetxattr(p, k, v)
		if err != nil {
			continue
		}
		out["SCHILY.xattr."+k] = string(v[:n])
	}
	return out
}

func IsEmptyDir(dir string) bool {
	f, err := os.Open(dir)
	if err != nil {
		return true
	}
	defer f.Close()
	_, err = f.Readdirnames(1)
	return errors.Is(err, io.EOF)
}
