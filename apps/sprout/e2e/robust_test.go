package e2e

import (
	"bytes"
	"encoding/json"
	"fmt"
	"math/rand"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync"
	"syscall"
	"testing"
	"time"

	"github.com/hackclub/orchard/sprout/internal/parity"
)

func workload(t *testing.T) string {
	t.Helper()
	big := strings.Repeat("sprout robustness payload line\n", 200000)
	return newContext(t, map[string]string{
		"Dockerfile": "FROM " + busybox + " AS build\nWORKDIR /src\nCOPY big.txt ./\nRUN for i in $(seq 1 40); do cp big.txt copy-$i.txt; done && sha256sum copy-*.txt > sums && sleep 1\nCOPY small.txt ./\nRUN cat small.txt big.txt | sha256sum > combined\nFROM " + busybox + "\nCOPY --from=build /src/sums /src/combined /out/\nCOPY --from=build /src/copy-7.txt /out/copy.txt\nRUN ls -la /out > /out/listing.txt && wc -c /out/copy.txt > /out/size\n",
		"big.txt":    big,
		"small.txt":  "small\n",
	})
}

func sameImage(t *testing.T, a, b string) {
	t.Helper()
	res, err := parity.CompareImages(fetch(t, a), fetch(t, b), nil, nil)
	if err != nil {
		t.Fatal(err)
	}
	var diffs []parity.Diff
	for _, d := range res.FileDiffs {
		if d.Path == "out/listing.txt" {
			continue
		}
		diffs = append(diffs, d)
	}
	if len(diffs) > 0 || len(res.ConfigDiffs) > 0 {
		t.Fatalf("images differ: %+v %+v", diffs, res.ConfigDiffs)
	}
}

func cleanFsck(t *testing.T, state string) {
	t.Helper()
	if code, out := fsck(t, state); code != 0 {
		t.Fatalf("fsck found damage:\n%s", out)
	}
}

func TestKillAtFailpoints(t *testing.T) {
	ref := mustBuild(t, newState(t), workload(t))
	for _, fp := range []string{"mid-extract", "after-copy", "after-run", "after-run@1", "before-marker", "before-marker@3", "mid-pack", "mid-push"} {
		t.Run(fp, func(t *testing.T) {
			state := newState(t)
			ctx := workload(t)
			r := runBuild(t, []string{"SPROUT_FAILPOINT=" + fp}, state, ctx)
			if r.Code == 0 {
				t.Fatalf("failpoint %s never fired", fp)
			}
			cleanFsck(t, state)
			again := mustBuild(t, state, ctx)
			sameImage(t, ref.Ref, again.Ref)
			cleanFsck(t, state)
		})
	}
}

func TestKillAtRandomPoints(t *testing.T) {
	ref := mustBuild(t, newState(t), workload(t))
	state := newState(t)
	ctx := workload(t)
	rng := rand.New(rand.NewSource(time.Now().UnixNano()))
	for i := 0; i < 12; i++ {
		if i%2 == 0 {
			os.RemoveAll(filepath.Join(state, "M"))
		}
		delay := time.Duration(rng.Intn(4000)) * time.Millisecond
		cmd := sproutCmd(nil, "build", "--context", ctx, "--state", state, "--push", refFor(t), "--insecure")
		var out bytes.Buffer
		cmd.Stdout, cmd.Stderr = &out, &out
		if err := cmd.Start(); err != nil {
			t.Fatal(err)
		}
		done := make(chan error, 1)
		go func() { done <- cmd.Wait() }()
		select {
		case <-done:
		case <-time.After(delay):
			syscall.Kill(-cmd.Process.Pid, syscall.SIGKILL)
			<-done
		}
		cleanFsck(t, state)
		r := mustBuild(t, state, ctx)
		sameImage(t, ref.Ref, r.Ref)
	}
}

func TestConcurrentBuilds(t *testing.T) {
	state := newState(t)
	same := workload(t)
	other := newContext(t, map[string]string{
		"Dockerfile": "FROM " + busybox + "\nCOPY a /a\nRUN cat /a /a > /b\n",
		"a":          "other commit\n",
	})
	other2 := newContext(t, map[string]string{
		"Dockerfile": "FROM " + busybox + "\nCOPY a /a\nRUN cat /a /a > /b\n",
		"a":          "a third commit\n",
	})
	ref := mustBuild(t, newState(t), workload(t))
	type job struct {
		ctx  string
		want string
	}
	jobs := []job{{same, ref.Ref}, {same, ref.Ref}, {same, ref.Ref}, {same, ref.Ref}, {other, ""}, {other2, ""}}
	results := make([]result, len(jobs))
	var wg sync.WaitGroup
	for i, j := range jobs {
		wg.Add(1)
		go func(i int, j job) {
			defer wg.Done()
			results[i] = build(t, state, j.ctx)
		}(i, j)
	}
	wg.Wait()
	for i, r := range results {
		if r.Code != 0 {
			t.Fatalf("concurrent build %d failed:\n%s", i, tail(r.Out, 4000))
		}
		if jobs[i].want != "" {
			sameImage(t, jobs[i].want, r.Ref)
		}
	}
	if c, _ := fileIn(t, results[4].Ref, "/b"); c != "other commit\nother commit\n" {
		t.Fatalf("other commit built %q", c)
	}
	if c, _ := fileIn(t, results[5].Ref, "/b"); c != "a third commit\na third commit\n" {
		t.Fatalf("third commit built %q", c)
	}
	cleanFsck(t, state)
}

func loopFS(t *testing.T, size string) string {
	t.Helper()
	img := filepath.Join("/var/tmp", "sprout-e2e-loop-"+randHex(4))
	mnt := img + ".mnt"
	for _, c := range [][]string{{"truncate", "-s", size, img}, {"mkfs.ext4", "-q", "-F", img}, {"mkdir", "-p", mnt}, {"mount", "-o", "loop", img, mnt}} {
		if out, err := exec.Command(c[0], c[1:]...).CombinedOutput(); err != nil {
			t.Skipf("cannot make a loop filesystem (%v): %s", err, out)
		}
	}
	t.Cleanup(func() {
		exec.Command("umount", "-l", mnt).Run()
		os.RemoveAll(mnt)
		os.Remove(img)
	})
	return mnt
}

func TestDiskFull(t *testing.T) {
	state := loopFS(t, "320M")
	cases := map[string]map[string]string{
		"run":  {"Dockerfile": "FROM " + busybox + "\nRUN dd if=/dev/zero of=/big bs=1M count=600\n"},
		"copy": {"Dockerfile": "FROM " + busybox + "\nCOPY big /big\n", "big": strings.Repeat("x", 400<<20)},
		"pack": {"Dockerfile": "FROM " + busybox + "\nRUN head -c 180000000 /dev/urandom > /a\n"},
	}
	for name, files := range cases {
		t.Run(name, func(t *testing.T) {
			r := build(t, state, newContext(t, files))
			if r.Code == 0 {
				t.Fatalf("a build that cannot fit succeeded")
			}
			if strings.Contains(r.Out, "panic:") {
				t.Fatalf("sprout panicked:\n%s", tail(r.Out, 3000))
			}
			if !strings.Contains(strings.ToLower(r.Out), "no space left") {
				t.Errorf("error does not say the disk is full:\n%s", tail(r.Out, 2000))
			}
			cleanFsck(t, state)
		})
	}
	ok := mustBuild(t, state, newContext(t, map[string]string{"Dockerfile": "FROM " + busybox + "\nRUN echo fits > /f\n"}))
	if c, _ := fileIn(t, ok.Ref, "/f"); c != "fits\n" {
		t.Fatalf("build after disk full produced %q", c)
	}
	cleanFsck(t, state)
}

func usage(state string) int64 {
	var total int64
	seen := map[[2]uint64]bool{}
	filepath.Walk(state, func(_ string, fi os.FileInfo, err error) error {
		if err == nil {
			if st, ok := fi.Sys().(*syscall.Stat_t); ok {
				k := [2]uint64{uint64(st.Dev), st.Ino}
				if !seen[k] {
					seen[k] = true
					total += st.Blocks * 512
				}
			}
		}
		return nil
	})
	return total
}

func TestEvictionAtQuota(t *testing.T) {
	state := newState(t)
	var refs []result
	for i := 0; i < 6; i++ {
		ctx := newContext(t, map[string]string{"Dockerfile": fmt.Sprintf("FROM %s\nRUN head -c 25000000 /dev/urandom > /blob-%d\n", busybox, i)})
		refs = append(refs, mustBuild(t, state, ctx))
		time.Sleep(1100 * time.Millisecond)
	}
	before := usage(state)
	quota := before / 2
	slow := newContext(t, map[string]string{"Dockerfile": "FROM " + busybox + "\nRUN sleep 8 && echo slow > /s\n"})
	done := make(chan result, 1)
	go func() { done <- build(t, state, slow) }()
	time.Sleep(3 * time.Second)
	gc := sproutCmd(nil, "gc", "--state", state, "--quota", fmt.Sprint(quota))
	out, err := gc.CombinedOutput()
	if err == nil {
		t.Fatalf("gc ran while a build was using the cache:\n%s", out)
	}
	if r := <-done; r.Code != 0 {
		t.Fatalf("build running during gc failed:\n%s", tail(r.Out, 3000))
	}
	gc = sproutCmd(nil, "gc", "--state", state, "--quota", fmt.Sprint(quota))
	out, err = gc.CombinedOutput()
	if err != nil {
		t.Fatalf("gc failed: %v\n%s", err, out)
	}
	after := usage(state)
	if after > quota {
		t.Fatalf("usage %d is still above quota %d after gc:\n%s", after, quota, out)
	}
	t.Logf("gc: %d -> %d bytes (quota %d)\n%s", before, after, quota, out)
	cleanFsck(t, state)
	newest := newContext(t, map[string]string{"Dockerfile": fmt.Sprintf("FROM %s\nRUN head -c 25000000 /dev/urandom > /blob-%d\n", busybox, 5)})
	r := mustBuild(t, state, newest)
	if !strings.Contains(r.Out, "CACHED") {
		t.Errorf("gc evicted the most recently used entry")
	}
	oldest := newContext(t, map[string]string{"Dockerfile": fmt.Sprintf("FROM %s\nRUN head -c 25000000 /dev/urandom > /blob-%d\n", busybox, 0)})
	mustBuild(t, state, oldest)
	cleanFsck(t, state)
}

type marker struct {
	Key       string `json:"key"`
	Layer     string `json:"layer"`
	CreatedBy string `json:"createdBy"`
	Blobs     map[string]struct {
		Path string `json:"path"`
		Size int64  `json:"size"`
	} `json:"blobs"`
}

func findMarker(t *testing.T, state, needle string) marker {
	t.Helper()
	ms, _ := filepath.Glob(filepath.Join(state, "M", "*.json"))
	for _, p := range ms {
		b, _ := os.ReadFile(p)
		var m marker
		if json.Unmarshal(b, &m) == nil && strings.Contains(m.CreatedBy, needle) {
			return m
		}
	}
	t.Fatalf("no cache entry for %q", needle)
	return marker{}
}

func tamper(t *testing.T, p string) {
	t.Helper()
	st, err := os.Stat(p)
	if err != nil {
		t.Fatal(err)
	}
	b, err := os.ReadFile(p)
	if err != nil {
		t.Fatal(err)
	}
	b[0] ^= 0xff
	if err := os.WriteFile(p, b, st.Mode()); err != nil {
		t.Fatal(err)
	}
	os.Chtimes(p, st.ModTime(), st.ModTime())
}

func TestCorruptionDetection(t *testing.T) {
	df := "FROM " + busybox + "\nCOPY a /a\nARG N=1\nRUN cat /a > /b && echo $N >> /b\n"
	t.Run("step-layer", func(t *testing.T) {
		state := newState(t)
		ctx := newContext(t, map[string]string{"Dockerfile": df, "a": "genuine\n"})
		mustBuild(t, state, ctx, "--trusted")
		m := findMarker(t, state, "COPY a /a")
		tamper(t, filepath.Join(state, m.Layer, "a"))
		if code, _ := fsck(t, state); code == 0 {
			t.Fatal("fsck missed a tampered layer that kept its size and mtime")
		}
		r := mustBuild(t, state, ctx, "--trusted", "--build-arg", "N=2")
		if c, _ := fileIn(t, r.Ref, "/b"); c != "genuine\n2\n" {
			t.Fatalf("built from a tampered layer: %q", c)
		}
		if c, _ := fileIn(t, r.Ref, "/a"); c != "genuine\n" {
			t.Fatalf("shipped a tampered layer: %q", c)
		}
		cleanFsck(t, state)
	})
	t.Run("truncated-blob", func(t *testing.T) {
		state := newState(t)
		ctx := newContext(t, map[string]string{"Dockerfile": df, "a": "genuine\n"})
		first := mustBuild(t, state, ctx, "--trusted")
		m := findMarker(t, state, "COPY a /a")
		for _, b := range m.Blobs {
			if err := os.Truncate(filepath.Join(state, b.Path), b.Size/2); err != nil {
				t.Fatal(err)
			}
		}
		r := mustBuild(t, state, ctx, "--trusted")
		sameImage(t, first.Ref, r.Ref)
	})
	t.Run("base-layer", func(t *testing.T) {
		state := newState(t)
		ctx := newContext(t, map[string]string{"Dockerfile": df, "a": "genuine\n"})
		mustBuild(t, state, ctx, "--trusted")
		bases, _ := filepath.Glob(filepath.Join(state, "L", "b*", "bin", "busybox"))
		if len(bases) == 0 {
			t.Fatal("no extracted busybox layer")
		}
		tamper(t, bases[0])
		if code, _ := fsck(t, state); code == 0 {
			t.Fatal("fsck missed a tampered base layer")
		}
		r := mustBuild(t, state, ctx, "--trusted", "--build-arg", "N=3")
		if c, _ := fileIn(t, r.Ref, "/b"); c != "genuine\n3\n" {
			t.Fatalf("RUN on a tampered base produced %q", c)
		}
		cleanFsck(t, state)
	})
	t.Run("marker-garbage", func(t *testing.T) {
		state := newState(t)
		ctx := newContext(t, map[string]string{"Dockerfile": df, "a": "genuine\n"})
		mustBuild(t, state, ctx, "--trusted")
		m := findMarker(t, state, "COPY a /a")
		os.WriteFile(filepath.Join(state, "M", m.Key+".json"), []byte("{\"key\":"), 0o600)
		r := mustBuild(t, state, ctx, "--trusted", "--build-arg", "N=4")
		if c, _ := fileIn(t, r.Ref, "/b"); c != "genuine\n4\n" {
			t.Fatalf("got %q", c)
		}
	})
}

func TestManyLayers(t *testing.T) {
	for _, n := range []int{130, 260} {
		t.Run(fmt.Sprint(n), func(t *testing.T) {
			var sb strings.Builder
			sb.WriteString("FROM " + busybox + "\n")
			for i := 0; i < n; i++ {
				fmt.Fprintf(&sb, "RUN echo %d > /f%d && rm -f /f%d\n", i, i, i-1)
			}
			sb.WriteString("RUN ls / | grep -c '^f' > /count\n")
			r := mustBuild(t, newState(t), newContext(t, map[string]string{"Dockerfile": sb.String()}))
			if c, _ := fileIn(t, r.Ref, "/count"); strings.TrimSpace(c) != "1" {
				t.Fatalf("whiteouts across %d layers left %q files", n, strings.TrimSpace(c))
			}
			if c, _ := fileIn(t, r.Ref, fmt.Sprintf("/f%d", n-1)); strings.TrimSpace(c) != fmt.Sprint(n-1) {
				t.Fatalf("last layer content %q", c)
			}
			img := fetch(t, r.Ref)
			ls, _ := img.Layers()
			if len(ls) < n {
				t.Fatalf("image has %d layers, want at least %d", len(ls), n)
			}
		})
	}
}
