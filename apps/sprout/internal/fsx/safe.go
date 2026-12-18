package fsx

import (
	"errors"
	"fmt"
	"os"
	"path"
	"strings"

	"golang.org/x/sys/unix"
)

var ErrEscape = errors.New("path leaves its root")

const beneath = unix.RESOLVE_BENEATH | unix.RESOLVE_NO_SYMLINKS | unix.RESOLVE_NO_MAGICLINKS

func openBeneath(rootfd int, rel string, flags int, mode uint32) (int, error) {
	if rel == "" {
		rel = "."
	}
	how := &unix.OpenHow{Flags: uint64(flags | unix.O_CLOEXEC), Mode: uint64(mode), Resolve: beneath}
	for {
		fd, err := unix.Openat2(rootfd, rel, how)
		if err == unix.EINTR || err == unix.EAGAIN {
			continue
		}
		if err == unix.ELOOP || err == unix.EXDEV {
			return -1, fmt.Errorf("%s: %w", rel, ErrEscape)
		}
		return fd, err
	}
}

type Root struct {
	fd   int
	Path string
}

func OpenRoot(p string) (*Root, error) {
	fd, err := unix.Open(p, unix.O_PATH|unix.O_DIRECTORY|unix.O_NOFOLLOW|unix.O_CLOEXEC, 0)
	if err != nil {
		return nil, &os.PathError{Op: "open", Path: p, Err: err}
	}
	return &Root{fd: fd, Path: p}, nil
}

func (r *Root) Close() error { return unix.Close(r.fd) }

func cleanRel(p string) string {
	return strings.TrimPrefix(path.Clean("/"+p), "/")
}

func (r *Root) Open(rel string, flags int) (*os.File, error) {
	rel = cleanRel(rel)
	fd, err := openBeneath(r.fd, rel, flags, 0)
	if err != nil {
		return nil, &os.PathError{Op: "open", Path: rel, Err: err}
	}
	return os.NewFile(uintptr(fd), path.Join(r.Path, rel)), nil
}

func (r *Root) Lstat(rel string) (*unix.Stat_t, error) {
	rel = cleanRel(rel)
	fd, err := openBeneath(r.fd, rel, unix.O_PATH|unix.O_NOFOLLOW, 0)
	if err != nil {
		return nil, &os.PathError{Op: "lstat", Path: rel, Err: err}
	}
	defer unix.Close(fd)
	var st unix.Stat_t
	if err := unix.Fstat(fd, &st); err != nil {
		return nil, err
	}
	return &st, nil
}

func (r *Root) dirFD(rel string, create bool) (int, error) {
	rel = cleanRel(rel)
	fd, err := openBeneath(r.fd, rel, unix.O_RDONLY|unix.O_DIRECTORY, 0)
	if err == nil || !create || !errors.Is(err, unix.ENOENT) {
		if err != nil {
			return -1, &os.PathError{Op: "open", Path: rel, Err: err}
		}
		return fd, nil
	}
	cur, err := unix.Dup(r.fd)
	if err != nil {
		return -1, err
	}
	if rel == "" {
		return cur, nil
	}
	for _, c := range strings.Split(rel, "/") {
		next, err := openBeneath(cur, c, unix.O_RDONLY|unix.O_DIRECTORY, 0)
		if errors.Is(err, unix.ENOENT) {
			if err := unix.Mkdirat(cur, c, 0o755); err != nil && err != unix.EEXIST {
				unix.Close(cur)
				return -1, &os.PathError{Op: "mkdir", Path: rel, Err: err}
			}
			next, err = openBeneath(cur, c, unix.O_RDONLY|unix.O_DIRECTORY, 0)
		}
		unix.Close(cur)
		if err != nil {
			return -1, &os.PathError{Op: "open", Path: rel, Err: err}
		}
		cur = next
	}
	return cur, nil
}

func removeAt(dirfd int, name string) error {
	err := unix.Unlinkat(dirfd, name, 0)
	if err == nil || err == unix.ENOENT {
		return nil
	}
	if err != unix.EISDIR && err != unix.EPERM {
		return err
	}
	sub, err := openBeneath(dirfd, name, unix.O_RDONLY|unix.O_DIRECTORY, 0)
	if err != nil {
		return err
	}
	f := os.NewFile(uintptr(sub), name)
	names, _ := f.Readdirnames(-1)
	for _, n := range names {
		if err := removeAt(sub, n); err != nil {
			f.Close()
			return err
		}
	}
	f.Close()
	return unix.Unlinkat(dirfd, name, unix.AT_REMOVEDIR)
}
