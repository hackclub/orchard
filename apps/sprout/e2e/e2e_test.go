package e2e

import (
	"archive/tar"
	"bytes"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path"
	"path/filepath"
	"strings"
	"syscall"
	"testing"
	"time"

	"github.com/google/go-containerregistry/pkg/name"
	"github.com/google/go-containerregistry/pkg/registry"
	v1 "github.com/google/go-containerregistry/pkg/v1"
	"github.com/google/go-containerregistry/pkg/v1/empty"
	"github.com/google/go-containerregistry/pkg/v1/mutate"
	"github.com/google/go-containerregistry/pkg/v1/remote"
	"github.com/google/go-containerregistry/pkg/v1/tarball"

	"github.com/hackclub/orchard/sprout/internal/parity"
)

const busybox = "docker.io/library/busybox:1.36.1"

var (
	bin        string
	reg        string
	hostSecret string
	hostMarker = "/var/lib/sprout-e2e-host-secret"
)

func TestMain(m *testing.M) {
	if os.Getenv("SPROUT_E2E") != "1" || os.Geteuid() != 0 {
		fmt.Println("skipping: e2e tests need SPROUT_E2E=1 and root")
		os.Exit(0)
	}
	dir, err := os.MkdirTemp("", "sprout-e2e")
	if err != nil {
		panic(err)
	}
	bin = os.Getenv("SPROUT_BIN")
	if bin == "" {
		bin = filepath.Join(dir, "sprout")
		cmd := exec.Command("go", "build", "-o", bin, "../cmd/sprout")
		cmd.Stdout, cmd.Stderr = os.Stdout, os.Stderr
		if err := cmd.Run(); err != nil {
			panic(err)
		}
	}
	l, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		panic(err)
	}
	os.MkdirAll(filepath.Join(dir, "reg"), 0o755)
	go http.Serve(l, registry.New(registry.WithBlobHandler(registry.NewDiskBlobHandler(filepath.Join(dir, "reg")))))
	reg = l.Addr().String()
	hostSecret = "host-secret-" + randHex(16)
	os.MkdirAll(hostMarker, 0o700)
	os.WriteFile(filepath.Join(hostMarker, "shadow"), []byte(hostSecret+"\n"), 0o600)
	os.WriteFile(filepath.Join(hostMarker, "passwd"), []byte("evil:x:4242:4242::/:/bin/sh\n"), 0o644)
	code := m.Run()
	os.RemoveAll(hostMarker)
	os.RemoveAll(dir)
	os.Exit(code)
}

func randHex(n int) string {
	b := make([]byte, n)
	rand.Read(b)
	return hex.EncodeToString(b)
}

type result struct {
	Code   int
	Out    string
	Ref    string
	Report map[string]any
}

func writeTree(t *testing.T, dir string, files map[string]string) {
	t.Helper()
	for p, c := range files {
		full := filepath.Join(dir, p)
		if err := os.MkdirAll(filepath.Dir(full), 0o755); err != nil {
			t.Fatal(err)
		}
		os.RemoveAll(full)
		if target, ok := strings.CutPrefix(c, "@symlink:"); ok {
			if err := os.Symlink(target, full); err != nil {
				t.Fatal(err)
			}
			continue
		}
		if err := os.WriteFile(full, []byte(c), 0o644); err != nil {
			t.Fatal(err)
		}
	}
}

func newContext(t *testing.T, files map[string]string) string {
	t.Helper()
	dir := t.TempDir()
	writeTree(t, dir, files)
	return dir
}

func newState(t *testing.T) string {
	t.Helper()
	d, err := os.MkdirTemp("/var/tmp", "sprout-e2e-state-")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { os.RemoveAll(d) })
	return d
}

func refFor(t *testing.T) string {
	n := strings.ToLower(strings.NewReplacer("/", "-", "_", "-", "@", "-").Replace(t.Name()))
	return fmt.Sprintf("%s/e2e/%s:%s", reg, n, randHex(4))
}

func sproutCmd(env []string, args ...string) *exec.Cmd {
	cmd := exec.Command(bin, args...)
	cmd.Env = append(os.Environ(), env...)
	cmd.SysProcAttr = &syscall.SysProcAttr{Setpgid: true}
	return cmd
}

func runBuild(t *testing.T, env []string, state, ctx string, args ...string) result {
	t.Helper()
	ref := refFor(t)
	rep := filepath.Join(t.TempDir(), "report.json")
	all := append([]string{"build", "--context", ctx, "--state", state, "--push", ref, "--insecure", "--json", rep}, args...)
	cmd := sproutCmd(env, all...)
	var out bytes.Buffer
	cmd.Stdout, cmd.Stderr = &out, &out
	err := cmd.Run()
	code := 0
	if ee, ok := err.(*exec.ExitError); ok {
		code = ee.ExitCode()
	} else if err != nil {
		t.Fatal(err)
	}
	r := result{Code: code, Out: out.String(), Ref: ref}
	if b, err := os.ReadFile(rep); err == nil {
		json.Unmarshal(b, &r.Report)
	}
	return r
}

func build(t *testing.T, state, ctx string, args ...string) result {
	t.Helper()
	return runBuild(t, nil, state, ctx, args...)
}

func mustBuild(t *testing.T, state, ctx string, args ...string) result {
	t.Helper()
	r := build(t, state, ctx, args...)
	if r.Code != 0 {
		t.Fatalf("build failed with %d:\n%s", r.Code, tail(r.Out, 6000))
	}
	return r
}

func tail(s string, n int) string {
	if len(s) > n {
		return s[len(s)-n:]
	}
	return s
}

func fetch(t *testing.T, ref string) v1.Image {
	t.Helper()
	img, err := parity.FetchImage(ref, true)
	if err != nil {
		t.Fatal(err)
	}
	return img
}

func fileIn(t *testing.T, ref, p string) (string, bool) {
	t.Helper()
	img := fetch(t, ref)
	layers, err := img.Layers()
	if err != nil {
		t.Fatal(err)
	}
	want := strings.TrimPrefix(path.Clean("/"+p), "/")
	var content string
	found := false
	for _, l := range layers {
		rc, err := l.Uncompressed()
		if err != nil {
			t.Fatal(err)
		}
		tr := tar.NewReader(rc)
		for {
			h, err := tr.Next()
			if err == io.EOF {
				break
			}
			if err != nil {
				t.Fatal(err)
			}
			n := strings.TrimPrefix(path.Clean("/"+h.Name), "/")
			if n == path.Join(path.Dir(want), ".wh."+path.Base(want)) {
				found, content = false, ""
			}
			if n == want {
				b, _ := io.ReadAll(tr)
				content, found = string(b), true
			}
		}
		rc.Close()
	}
	return content, found
}

func imageBytes(t *testing.T, ref string) []byte {
	t.Helper()
	img := fetch(t, ref)
	var buf bytes.Buffer
	cfg, err := img.RawConfigFile()
	if err != nil {
		t.Fatal(err)
	}
	buf.Write(cfg)
	m, _ := img.RawManifest()
	buf.Write(m)
	layers, err := img.Layers()
	if err != nil {
		t.Fatal(err)
	}
	for _, l := range layers {
		rc, err := l.Uncompressed()
		if err != nil {
			t.Fatal(err)
		}
		io.Copy(&buf, rc)
		rc.Close()
	}
	return buf.Bytes()
}

func grepTree(root string, needle []byte) []string {
	var hits []string
	filepath.Walk(root, func(p string, fi os.FileInfo, err error) error {
		if err != nil || !fi.Mode().IsRegular() {
			return nil
		}
		b, err := os.ReadFile(p)
		if err == nil && bytes.Contains(b, needle) {
			hits = append(hits, p)
		}
		return nil
	})
	return hits
}

type entry struct {
	name     string
	typ      byte
	body     string
	link     string
	mode     int64
	devmajor int64
	devminor int64
}

func layerTar(t *testing.T, ents []entry) []byte {
	t.Helper()
	var buf bytes.Buffer
	tw := tar.NewWriter(&buf)
	for _, e := range ents {
		mode := e.mode
		if mode == 0 {
			mode = 0o644
		}
		h := &tar.Header{Name: e.name, Typeflag: e.typ, Mode: mode, Linkname: e.link, Size: int64(len(e.body)), Devmajor: e.devmajor, Devminor: e.devminor, ModTime: time.Unix(1700000000, 0), Format: tar.FormatPAX}
		if e.typ != tar.TypeReg {
			h.Size = 0
		}
		if err := tw.WriteHeader(h); err != nil {
			t.Fatal(err)
		}
		if e.typ == tar.TypeReg {
			tw.Write([]byte(e.body))
		}
	}
	tw.Close()
	return buf.Bytes()
}

func pushImage(t *testing.T, base string, layers ...[]byte) string {
	t.Helper()
	var img v1.Image = empty.Image
	if base != "" {
		r, err := name.ParseReference(base)
		if err != nil {
			t.Fatal(err)
		}
		img, err = remote.Image(r, remote.WithPlatform(v1.Platform{OS: "linux", Architecture: "amd64"}))
		if err != nil {
			t.Fatal(err)
		}
	}
	for _, b := range layers {
		b := b
		l, err := tarball.LayerFromOpener(func() (io.ReadCloser, error) { return io.NopCloser(bytes.NewReader(b)), nil })
		if err != nil {
			t.Fatal(err)
		}
		img, err = mutate.AppendLayers(img, l)
		if err != nil {
			t.Fatal(err)
		}
	}
	cf, err := img.ConfigFile()
	if err != nil {
		t.Fatal(err)
	}
	cf = cf.DeepCopy()
	cf.OS, cf.Architecture = "linux", "amd64"
	img, err = mutate.ConfigFile(img, cf)
	if err != nil {
		t.Fatal(err)
	}
	ref := fmt.Sprintf("%s/base/%s:%s", reg, strings.ToLower(strings.NewReplacer("/", "-", "_", "-").Replace(t.Name())), randHex(4))
	r, err := name.ParseReference(ref)
	if err != nil {
		t.Fatal(err)
	}
	if err := remote.Write(r, img); err != nil {
		t.Fatal(err)
	}
	return ref
}

func fsck(t *testing.T, state string) (int, string) {
	t.Helper()
	cmd := sproutCmd(nil, "fsck", "--state", state)
	out, err := cmd.CombinedOutput()
	if ee, ok := err.(*exec.ExitError); ok {
		return ee.ExitCode(), string(out)
	}
	return 0, string(out)
}
