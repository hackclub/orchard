package fileop

import (
	"archive/tar"
	"bufio"
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"time"

	"github.com/containerd/containerd/v2/core/mount"
	"github.com/containerd/continuity/fs"
	"github.com/moby/buildkit/solver/pb"
	"github.com/moby/go-archive"
	"github.com/moby/go-archive/chrootarchive"
	"github.com/moby/go-archive/compression"
	copy "github.com/tonistiigi/fsutil/copy"
	"github.com/ulikunitz/xz"
	"golang.org/x/sys/unix"
)

type User struct {
	UID int `json:"uid"`
	GID int `json:"gid"`
}

type Action struct {
	Proto []byte `json:"proto"`
	Src   int    `json:"src"`
	Owner *User  `json:"owner,omitempty"`
}

type Spec struct {
	XZ      bool            `json:"xz"`
	Jail    string          `json:"jail"`
	Dest    []mount.Mount   `json:"dest"`
	Sources [][]mount.Mount `json:"sources"`
	Actions []Action        `json:"actions"`
}

func Main() int {
	runtime.LockOSThread()
	var spec Spec
	if err := json.NewDecoder(os.Stdin).Decode(&spec); err != nil {
		fmt.Fprintln(os.Stderr, "fileop spec:", err)
		return 2
	}
	if err := run(spec); err != nil {
		fmt.Fprintln(os.Stderr, err)
		return 1
	}
	return 0
}

var xzAvailable bool

func run(spec Spec) error {
	t0 := time.Now()
	marks := []string{}
	mark := func(n string) { marks = append(marks, fmt.Sprintf("%s=%dms", n, time.Since(t0).Milliseconds())) }
	if os.Getenv("SPROUT_TRACE") != "" {
		defer func() { fmt.Fprintln(os.Stderr, "trace fileop", strings.Join(marks, " ")) }()
	}
	unix.Umask(0o022)
	xzAvailable = spec.XZ
	jail := spec.Jail
	if err := os.MkdirAll(jail, 0o700); err != nil {
		return err
	}
	if err := unix.Mount("tmpfs", jail, "tmpfs", unix.MS_NOSUID|unix.MS_NODEV|unix.MS_NOEXEC, "mode=0700,size=1m"); err != nil {
		return fmt.Errorf("jail tmpfs: %w", err)
	}
	dst := filepath.Join(jail, "dst")
	if err := os.Mkdir(dst, 0o755); err != nil {
		return err
	}
	if err := mount.All(spec.Dest, dst); err != nil {
		return fmt.Errorf("mount destination: %w", err)
	}
	mark("dest")
	for i, ms := range spec.Sources {
		p := filepath.Join(jail, fmt.Sprintf("src%d", i))
		if err := os.Mkdir(p, 0o755); err != nil {
			return err
		}
		if len(ms) == 0 {
			continue
		}
		if err := mount.All(ms, p); err != nil {
			return fmt.Errorf("mount source %d: %w", i, err)
		}
		unix.Mount("", p, "", unix.MS_REMOUNT|unix.MS_BIND|unix.MS_RDONLY, "")
	}
	old := filepath.Join(jail, ".old")
	if err := os.Mkdir(old, 0o700); err != nil {
		return err
	}
	mark("sources")
	if err := unix.PivotRoot(jail, old); err != nil {
		return fmt.Errorf("pivot_root: %w", err)
	}
	if err := unix.Chdir("/"); err != nil {
		return err
	}
	if err := unix.Unmount("/.old", unix.MNT_DETACH); err != nil {
		return fmt.Errorf("detach old root: %w", err)
	}
	os.Remove("/.old")
	mark("pivot")
	ctx := context.Background()
	defer mark("actions")
	for _, a := range spec.Actions {
		var fa pb.FileAction
		if err := fa.UnmarshalVT(a.Proto); err != nil {
			return err
		}
		var u *copy.User
		if a.Owner != nil {
			u = &copy.User{UID: a.Owner.UID, GID: a.Owner.GID}
		}
		var err error
		switch act := fa.Action.(type) {
		case *pb.FileAction_Copy:
			srcRoot := fmt.Sprintf("/src%d", a.Src)
			if a.Src < 0 {
				srcRoot = "/empty"
				os.Mkdir(srcRoot, 0o755)
			}
			err = docopy(ctx, srcRoot, "/dst", act.Copy, u)
		case *pb.FileAction_Mkdir:
			err = mkdir("/dst", act.Mkdir, u)
		case *pb.FileAction_Mkfile:
			err = mkfile("/dst", act.Mkfile, u)
		case *pb.FileAction_Rm:
			err = rm("/dst", act.Rm)
		default:
			err = fmt.Errorf("unsupported file action %T", act)
		}
		if err != nil {
			return err
		}
	}
	return nil
}

func timestampToTime(ts int64) *time.Time {
	if ts == -1 {
		return nil
	}
	tm := time.Unix(ts/1e9, ts%1e9)
	return &tm
}

func mapUserToChowner(u *copy.User) copy.Chowner {
	if u == nil {
		return func(old *copy.User) (*copy.User, error) { return old, nil }
	}
	cu := *u
	return func(*copy.User) (*copy.User, error) { return &cu, nil }
}

func trim(err error, root string) error {
	var osErr *os.PathError
	if errors.As(err, &osErr) {
		osErr.Path = strings.TrimPrefix(osErr.Path, root)
	}
	return err
}

func mkdir(d string, action *pb.FileActionMkDir, u *copy.User) (err error) {
	defer func() { err = trim(err, d) }()
	p, err := fs.RootPath(d, action.Path)
	if err != nil {
		return err
	}
	ch := mapUserToChowner(u)
	if action.MakeParents {
		_, err := copy.MkdirAll(p, os.FileMode(action.Mode)&0o777, ch, timestampToTime(action.Timestamp))
		return err
	}
	if err := os.Mkdir(p, os.FileMode(action.Mode)&0o777); err != nil {
		if errors.Is(err, os.ErrExist) {
			return nil
		}
		return err
	}
	if err := copy.Chown(p, nil, ch); err != nil {
		return err
	}
	return copy.Utimes(p, timestampToTime(action.Timestamp))
}

func mkfile(d string, action *pb.FileActionMkFile, u *copy.User) (err error) {
	defer func() { err = trim(err, d) }()
	p, err := fs.RootPath(d, filepath.Join("/", action.Path))
	if err != nil {
		return err
	}
	ch := mapUserToChowner(u)
	if err := os.WriteFile(p, action.Data, os.FileMode(action.Mode)&0o777); err != nil {
		return err
	}
	if err := copy.Chown(p, nil, ch); err != nil {
		return err
	}
	return copy.Utimes(p, timestampToTime(action.Timestamp))
}

func rm(d string, action *pb.FileActionRm) (err error) {
	defer func() { err = trim(err, d) }()
	if action.AllowWildcard {
		src := cleanPath(action.Path)
		m, err := copy.ResolveWildcards(d, src, false)
		if err != nil {
			return err
		}
		for _, s := range m {
			if err := rmPath(d, s, action.AllowNotFound); err != nil {
				return err
			}
		}
		return nil
	}
	return rmPath(d, action.Path, action.AllowNotFound)
}

func rmPath(root, src string, allowNotFound bool) error {
	src = filepath.Clean(src)
	dir, base := filepath.Split(src)
	if base == "" {
		return errors.New("rmPath: invalid empty path")
	}
	dir, err := fs.RootPath(root, filepath.Join("/", dir))
	if err != nil {
		return err
	}
	p := filepath.Join(dir, base)
	if !allowNotFound {
		if _, err := os.Stat(p); errors.Is(err, os.ErrNotExist) {
			return err
		}
	}
	return os.RemoveAll(p)
}

func cleanPath(s string) string {
	s2 := filepath.Join("/", s)
	if strings.HasSuffix(s, "/.") {
		if s2 != "/" {
			s2 += "/"
		}
		s2 += "."
	} else if strings.HasSuffix(s, "/") && s2 != "/" {
		s2 += "/"
	}
	return s2
}

func docopy(ctx context.Context, src, dest string, action *pb.FileActionCopy, u *copy.User) (err error) {
	srcPath := cleanPath(action.Src)
	destPath := cleanPath(action.Dest)
	if !action.CreateDestPath {
		p, err := fs.RootPath(dest, filepath.Join("/", action.Dest))
		if err != nil {
			return err
		}
		if _, err := os.Lstat(filepath.Dir(p)); err != nil {
			return fmt.Errorf("failed to stat %s: %w", action.Dest, err)
		}
	}
	for _, rp := range action.RequiredPaths {
		p, err := fs.RootPath(src, filepath.Join("/", rp))
		if err != nil {
			return err
		}
		if _, err := os.Lstat(p); err != nil {
			return fmt.Errorf("failed to calculate checksum: %q: not found", rp)
		}
	}
	xattrErrorHandler := func(dst, src, key string, err error) error { return nil }
	ch := mapUserToChowner(u)
	opt := []copy.Opt{
		func(ci *copy.CopyInfo) {
			ci.IncludePatterns = action.IncludePatterns
			ci.ExcludePatterns = action.ExcludePatterns
			ci.Chown = ch
			ci.Utime = timestampToTime(action.Timestamp)
			if action.ModeStr != "" {
				ci.ModeStr = action.ModeStr
			} else if m := int(action.Mode); m != -1 {
				ci.Mode = &m
			}
			ci.CopyDirContents = action.DirCopyContents
			ci.FollowLinks = action.FollowSymlink
			ci.AlwaysReplaceExistingDestPaths = action.AlwaysReplaceExistingDestPaths
		},
		copy.WithXAttrErrorHandler(xattrErrorHandler),
	}
	defer func() {
		var osErr *os.PathError
		if errors.As(err, &osErr) {
			osErr.Path = strings.TrimPrefix(osErr.Path, src)
			osErr.Path = strings.TrimPrefix(osErr.Path, dest)
		}
	}()
	var m []string
	if !action.AllowWildcard {
		m = []string{srcPath}
	} else {
		m, err = copy.ResolveWildcards(src, srcPath, action.FollowSymlink)
		if err != nil {
			return err
		}
		if len(m) == 0 {
			if action.AllowEmptyWildcard {
				return nil
			}
			return fmt.Errorf("%s not found", srcPath)
		}
	}
	for _, s := range m {
		if action.AttemptUnpackDockerCompatibility {
			if ok, err := unpack(src, s, dest, destPath, ch, u, timestampToTime(action.Timestamp)); err != nil {
				return err
			} else if ok {
				continue
			}
		}
		if fastCopyOK(action) {
			if done, err := fastCopy(ctx, src, s, dest, destPath, ch, timestampToTime(action.Timestamp), fastMode(action), action.DirCopyContents, action.FollowSymlink); done {
				if err != nil {
					return err
				}
				continue
			}
		}
		if err := copy.Copy(ctx, src, s, dest, destPath, opt...); err != nil {
			return err
		}
	}
	return nil
}

var xzMagic = []byte{0xfd, '7', 'z', 'X', 'Z', 0x00}

func openArchive(path string) (io.ReadCloser, bool) {
	fi, err := os.Lstat(path)
	if err != nil || fi.Mode()&os.ModeType != 0 {
		return nil, false
	}
	file, err := os.Open(path)
	if err != nil {
		return nil, false
	}
	br := bufio.NewReader(file)
	head, _ := br.Peek(len(xzMagic))
	var rdr io.ReadCloser
	if bytes.Equal(head, xzMagic) {
		if !xzAvailable {
			file.Close()
			return nil, false
		}
		x, err := xz.NewReader(br)
		if err != nil {
			file.Close()
			return nil, false
		}
		rdr = readCloser{x, file}
	} else {
		d, err := compression.DecompressStream(br)
		if err != nil {
			file.Close()
			return nil, false
		}
		rdr = readCloser{d, multiCloser{d, file}}
	}
	return rdr, true
}

type readCloser struct {
	io.Reader
	c io.Closer
}

func (r readCloser) Close() error { return r.c.Close() }

type multiCloser []io.Closer

func (m multiCloser) Close() error {
	var first error
	for _, c := range m {
		if err := c.Close(); err != nil && first == nil {
			first = err
		}
	}
	return first
}

func IsArchivePath(path string) bool {
	rdr, ok := openArchive(path)
	if !ok {
		return false
	}
	defer rdr.Close()
	_, err := tar.NewReader(rdr).Next()
	return err == nil
}

func unpack(srcRoot string, src string, destRoot string, dest string, ch copy.Chowner, u *copy.User, tm *time.Time) (bool, error) {
	src, err := fs.RootPath(srcRoot, src)
	if err != nil {
		return false, err
	}
	if !IsArchivePath(src) {
		return false, nil
	}
	dest, err = fs.RootPath(destRoot, dest)
	if err != nil {
		return false, err
	}
	if _, err := copy.MkdirAll(dest, 0o755, ch, tm); err != nil {
		return false, err
	}
	rdr, ok := openArchive(src)
	if !ok {
		return false, fmt.Errorf("reopen archive %s", src)
	}
	defer rdr.Close()
	opts := &archive.TarOptions{BestEffortXattrs: true}
	if u != nil {
		opts.ChownOpts = &archive.ChownOpts{UID: u.UID, GID: u.GID}
	}
	return true, chrootarchive.UntarUncompressed(rdr, dest, opts)
}
