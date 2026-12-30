package fileop

import (
	"context"
	"crypto/sha256"
	"fmt"
	"math/rand"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"syscall"
	"testing"
	"time"

	"github.com/containerd/continuity/sysx"
	copy "github.com/tonistiigi/fsutil/copy"
	"golang.org/x/sys/unix"
)

func must(t *testing.T, err error) {
	t.Helper()
	if err != nil {
		t.Fatal(err)
	}
}

func buildTree(t *testing.T, root string, seed int64) {
	r := rand.New(rand.NewSource(seed))
	must(t, os.MkdirAll(filepath.Join(root, "app/node_modules/.bin"), 0o755))
	var files []string
	var dirs = []string{"app", "app/node_modules", "app/node_modules/.bin"}
	for i := range 40 {
		d := filepath.Join(dirs[r.Intn(len(dirs))], fmt.Sprintf("d%d", i))
		must(t, os.Mkdir(filepath.Join(root, d), os.FileMode([]int{0o755, 0o700, 0o1777, 0o2755, 0o555}[r.Intn(5)])))
		dirs = append(dirs, d)
	}
	for i := range 300 {
		d := dirs[r.Intn(len(dirs))]
		p := filepath.Join(d, fmt.Sprintf("f%d", i))
		b := make([]byte, r.Intn(70000))
		r.Read(b)
		must(t, os.WriteFile(filepath.Join(root, p), b, 0o644))
		must(t, os.Chmod(filepath.Join(root, p), os.FileMode([]int{0o644, 0o755, 0o4755, 0o600, 0o444}[r.Intn(5)])|[]os.FileMode{0, os.ModeSetuid, os.ModeSetgid, os.ModeSticky}[r.Intn(4)]))
		must(t, os.Lchown(filepath.Join(root, p), r.Intn(3)*1000, r.Intn(3)*1000))
		files = append(files, p)
	}
	for i := range 30 {
		src := files[r.Intn(len(files))]
		d := dirs[r.Intn(len(dirs))]
		must(t, os.Link(filepath.Join(root, src), filepath.Join(root, d, fmt.Sprintf("h%d", i))))
	}
	for i := range 30 {
		d := dirs[r.Intn(len(dirs))]
		target := []string{"../f1", "/etc/passwd", files[r.Intn(len(files))], "nope", "."}[r.Intn(5)]
		p := filepath.Join(root, d, fmt.Sprintf("s%d", i))
		must(t, os.Symlink(target, p))
		must(t, os.Lchown(p, r.Intn(3)*1000, 0))
	}
	must(t, unix.Mkfifo(filepath.Join(root, "app/fifo"), 0o640))
	must(t, unix.Mknod(filepath.Join(root, "app/null"), unix.S_IFCHR|0o666, int(unix.Mkdev(1, 3))))
	must(t, unix.Mknod(filepath.Join(root, "app/blk"), unix.S_IFBLK|0o600, int(unix.Mkdev(7, 0))))
	for _, f := range files[:20] {
		sysx.LSetxattr(filepath.Join(root, f), "user.k", []byte("v"+f), 0)
	}
	cap := []byte{1, 0, 0, 2, 0, 32, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0}
	must(t, sysx.LSetxattr(filepath.Join(root, files[3]), "security.capability", cap, 0))
	sysx.LSetxattr(filepath.Join(root, dirs[5]), "user.dir", []byte("x"), 0)
	all := []string{}
	filepath.Walk(root, func(p string, fi os.FileInfo, err error) error {
		all = append(all, p)
		return nil
	})
	for i := len(all) - 1; i >= 0; i-- {
		ts := time.Unix(1600000000+r.Int63n(1e8), r.Int63n(1e9))
		at := time.Unix(1500000000+r.Int63n(1e8), r.Int63n(1e9))
		unix.UtimesNanoAt(unix.AT_FDCWD, all[i], []unix.Timespec{unix.NsecToTimespec(at.UnixNano()), unix.NsecToTimespec(ts.UnixNano())}, unix.AT_SYMLINK_NOFOLLOW)
	}
}

func snapshot(t *testing.T, root string) []string {
	var out []string
	groups := map[uint64][]string{}
	filepath.Walk(root, func(p string, fi os.FileInfo, err error) error {
		must(t, err)
		rel, _ := filepath.Rel(root, p)
		st := fi.Sys().(*syscall.Stat_t)
		mt := fmt.Sprint(st.Mtim.Nano())
		if time.Since(time.Unix(0, st.Mtim.Nano())) < time.Hour {
			mt = "now"
		}
		line := fmt.Sprintf("%s mode=%o uid=%d gid=%d mtime=%s", rel, fi.Mode(), st.Uid, st.Gid, mt)
		switch {
		case fi.Mode().IsRegular():
			b, _ := os.ReadFile(p)
			line += fmt.Sprintf(" sha=%x nlink=%d", sha256.Sum256(b), st.Nlink)
			if st.Nlink > 1 {
				groups[st.Ino] = append(groups[st.Ino], rel)
			}
		case fi.Mode()&os.ModeSymlink != 0:
			l, _ := os.Readlink(p)
			line += " -> " + l
		case fi.Mode()&os.ModeDevice != 0:
			line += fmt.Sprintf(" rdev=%d", st.Rdev)
		}
		keys, _ := sysx.LListxattr(p)
		sort.Strings(keys)
		for _, k := range keys {
			v, _ := sysx.LGetxattr(p, k)
			line += fmt.Sprintf(" x:%s=%x", k, v)
		}
		out = append(out, line)
		return nil
	})
	for _, g := range groups {
		sort.Strings(g)
		out = append(out, "link "+strings.Join(g, ","))
	}
	sort.Strings(out)
	return out
}

func TestFastCopyMatchesFsutil(t *testing.T) {
	if os.Geteuid() != 0 {
		t.Skip("needs root")
	}
	base := t.TempDir()
	src := filepath.Join(base, "src")
	must(t, os.Mkdir(src, 0o755))
	buildTree(t, src, 1)
	five := 0o640
	tm := time.Unix(1700000000, 123)
	cases := []struct {
		name     string
		from     string
		to       string
		contents bool
		follow   bool
		chown    *copy.User
		mode     *int
		utime    *time.Time
		pre      func(dst string)
	}{
		{name: "contents-fresh", from: "/app/node_modules", to: "/app/node_modules", contents: true},
		{name: "contents-chown", from: "/app/node_modules", to: "/srv/nm", contents: true, chown: &copy.User{UID: 1001, GID: 1002}},
		{name: "contents-mode", from: "/app", to: "/x/", contents: true, mode: &five},
		{name: "contents-utime", from: "/app", to: "/x", contents: true, utime: &tm},
		{name: "dir-into-existing", from: "/app/node_modules", to: "/srv/", pre: func(d string) { os.MkdirAll(filepath.Join(d, "srv"), 0o711) }},
		{name: "dir-into-missing", from: "/app/node_modules", to: "/a/b/c"},
		{name: "contents-existing-empty", from: "/app", to: "/app", contents: true, pre: func(d string) { os.MkdirAll(filepath.Join(d, "app"), 0o700) }},
		{name: "follow", from: "/app", to: "/y", contents: true, follow: true},
		{name: "root", from: "/", to: "/", contents: true},
		{name: "symlinked-dest", from: "/app", to: "/link/z", contents: true, pre: func(d string) {
			os.MkdirAll(filepath.Join(d, "real"), 0o755)
			os.Symlink("/real", filepath.Join(d, "link"))
		}},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			a, b := filepath.Join(base, c.name, "a"), filepath.Join(base, c.name, "b")
			must(t, os.MkdirAll(a, 0o755))
			must(t, os.MkdirAll(b, 0o755))
			if c.pre != nil {
				c.pre(a)
				c.pre(b)
			}
			ch := mapUserToChowner(c.chown)
			opt := func(ci *copy.CopyInfo) {
				ci.Chown = ch
				ci.Utime = c.utime
				ci.Mode = c.mode
				ci.CopyDirContents = c.contents
				ci.FollowLinks = c.follow
			}
			must(t, copy.Copy(context.Background(), src, c.from, a, c.to, opt, copy.WithXAttrErrorHandler(func(dst, src, key string, err error) error { return nil })))
			done, err := fastCopy(context.Background(), src, c.from, b, c.to, ch, c.utime, c.mode, c.contents, c.follow)
			must(t, err)
			if !done {
				t.Fatal("fast path declined")
			}
			sa, sb := snapshot(t, a), snapshot(t, b)
			if strings.Join(sa, "\n") != strings.Join(sb, "\n") {
				for i := range max(len(sa), len(sb)) {
					var x, y string
					if i < len(sa) {
						x = sa[i]
					}
					if i < len(sb) {
						y = sb[i]
					}
					if x != y {
						t.Fatalf("differs at %d:\nfsutil: %s\nfast:   %s", i, x, y)
					}
				}
			}
		})
	}
}

func TestFastCopyDeclines(t *testing.T) {
	if os.Geteuid() != 0 {
		t.Skip("needs root")
	}
	base := t.TempDir()
	src := filepath.Join(base, "src")
	must(t, os.MkdirAll(filepath.Join(src, "app"), 0o755))
	must(t, os.WriteFile(filepath.Join(src, "app/f"), []byte("x"), 0o644))
	dst := filepath.Join(base, "dst")
	must(t, os.MkdirAll(filepath.Join(dst, "app"), 0o755))
	must(t, os.WriteFile(filepath.Join(dst, "app/old"), []byte("x"), 0o644))
	ch := mapUserToChowner(nil)
	for _, c := range []struct{ from, to string }{{"/app", "/app"}, {"/app/f", "/g"}, {"/nope", "/z"}} {
		done, err := fastCopy(context.Background(), src, c.from, dst, c.to, ch, nil, nil, true, false)
		if done || err != nil {
			t.Fatalf("%v: fast path should decline, got done=%v err=%v", c, done, err)
		}
	}
	if _, err := os.Stat(filepath.Join(dst, "z")); err == nil {
		t.Fatal("declined copy left side effects")
	}
}
