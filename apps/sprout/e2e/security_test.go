package e2e

import (
	"archive/tar"
	"bytes"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func assertNoHostSecret(t *testing.T, r result) {
	t.Helper()
	if strings.Contains(r.Out, hostSecret) {
		t.Fatalf("host secret appeared in the build log")
	}
	if r.Code == 0 && bytes.Contains(imageBytes(t, r.Ref), []byte(hostSecret)) {
		t.Fatalf("host secret appeared in the image")
	}
}

func TestContextSymlinkEscape(t *testing.T) {
	cases := map[string]string{
		"parent-component": "FROM scratch\nCOPY link" + hostMarker + "/shadow /x\n",
		"final-component":  "FROM scratch\nCOPY shadowlink /x\n",
		"wildcard":         "FROM scratch\nCOPY link" + hostMarker + "/sha* /x/\n",
		"dir":              "FROM scratch\nCOPY dirlink/ /x/\n",
		"add":              "FROM scratch\nADD link" + hostMarker + "/shadow /x\n",
		"bind-mount":       "FROM " + busybox + "\nRUN --mount=type=bind,source=link" + hostMarker + ",target=/m cat /m/shadow > /out || true\n",
		"bind-mount-file":  "FROM " + busybox + "\nRUN --mount=type=bind,source=shadowlink,target=/m cat /m > /out || true\n",
	}
	for name, df := range cases {
		t.Run(name, func(t *testing.T) {
			ctx := newContext(t, map[string]string{
				"Dockerfile": df,
				"link":       "@symlink:/",
				"shadowlink": "@symlink:" + hostMarker + "/shadow",
				"dirlink":    "@symlink:" + hostMarker,
			})
			r := build(t, newState(t), ctx)
			assertNoHostSecret(t, r)
			if r.Code == 0 {
				if c, ok := fileIn(t, r.Ref, "/out"); ok && strings.Contains(c, hostSecret) {
					t.Fatal("RUN read the host file through the context")
				}
			}
		})
	}
}

func TestDockerfileSymlinkEscape(t *testing.T) {
	ctx := newContext(t, map[string]string{"Dockerfile": "@symlink:" + hostMarker + "/shadow"})
	r := build(t, newState(t), ctx)
	if r.Code == 0 {
		t.Fatal("a Dockerfile symlinked outside the context built")
	}
	assertNoHostSecret(t, r)
}

func TestTarExtractionTraversal(t *testing.T) {
	victim := filepath.Join(os.TempDir(), "sprout-e2e-victim-"+randHex(4))
	t.Cleanup(func() { os.RemoveAll(victim) })
	layers := map[string][]entry{
		"dotdot":        {{name: "../../../../../../" + victim, typ: tar.TypeReg, body: "pwned"}},
		"absolute":      {{name: victim, typ: tar.TypeReg, body: "pwned"}},
		"symlink-write": {{name: "evil", typ: tar.TypeSymlink, link: "/"}, {name: "evil" + victim, typ: tar.TypeReg, body: "pwned"}},
		"symlink-dir":   {{name: "evil", typ: tar.TypeSymlink, link: filepath.Dir(victim)}, {name: "evil/" + filepath.Base(victim), typ: tar.TypeReg, body: "pwned"}},
		"relative-link": {{name: "a", typ: tar.TypeDir, mode: 0o755}, {name: "a/up", typ: tar.TypeSymlink, link: "../../../../../../../"}, {name: "a/up" + victim, typ: tar.TypeReg, body: "pwned"}},
		"hardlink-out":  {{name: "h", typ: tar.TypeLink, link: hostMarker + "/shadow"}},
		"hardlink-up":   {{name: "h", typ: tar.TypeLink, link: "../../../../../../" + hostMarker + "/shadow"}},
		"whiteout-up":   {{name: "x/.wh...", typ: tar.TypeReg}},
	}
	for name, ents := range layers {
		t.Run(name, func(t *testing.T) {
			base := pushImage(t, "", layerTar(t, append(ents, entry{name: "proof", typ: tar.TypeReg, body: "extracted"})))
			ctx := newContext(t, map[string]string{"Dockerfile": "FROM " + base + "\nCOPY Dockerfile /df\n"})
			r := build(t, newState(t), ctx)
			t.Logf("exit %d", r.Code)
			if r.Code == 0 {
				if c, _ := fileIn(t, r.Ref, "/proof"); c != "extracted" {
					t.Fatal("the malicious layer was never extracted")
				}
			} else if !strings.Contains(r.Out, "unsafe layer") && !strings.Contains(r.Out, "no such file") && !strings.Contains(r.Out, "not a directory") {
				t.Fatalf("build failed for an unexpected reason:\n%s", tail(r.Out, 2000))
			}
			if _, err := os.Lstat(victim); err == nil {
				t.Fatalf("extraction wrote %s on the host", victim)
			}
			assertNoHostSecret(t, r)
			if r.Code == 0 {
				if c, ok := fileIn(t, r.Ref, "/h"); ok && strings.Contains(c, hostSecret) {
					t.Fatal("hardlink pulled a host file into the image")
				}
			}
		})
	}
}

func TestBlockDeviceInBaseImage(t *testing.T) {
	base := pushImage(t, busybox, layerTar(t, []entry{
		{name: "disk-vda", typ: tar.TypeBlock, mode: 0o666, devmajor: 253, devminor: 0},
		{name: "disk-sda", typ: tar.TypeBlock, mode: 0o666, devmajor: 8, devminor: 0},
		{name: "mem", typ: tar.TypeChar, mode: 0o666, devmajor: 1, devminor: 1},
	}))
	ctx := newContext(t, map[string]string{"Dockerfile": "FROM " + base + "\nRUN for d in /disk-vda /disk-sda /mem; do if head -c 16 $d >/dev/null 2>&1; then echo OPENED $d; fi; done > /out\n"})
	r := mustBuild(t, newState(t), ctx)
	c, _ := fileIn(t, r.Ref, "/out")
	if strings.Contains(c, "OPENED") {
		t.Fatalf("RUN opened a device node from the image: %q", c)
	}
}

func TestCrossLayerSymlink(t *testing.T) {
	t.Run("copy-from", func(t *testing.T) {
		df := "FROM " + busybox + " AS s\nRUN ln -s " + hostMarker + "/shadow /s && ln -s / /root-link\nFROM scratch\nCOPY --from=s /s /x\nCOPY --from=s /root-link" + hostMarker + "/shadow /y\n"
		r := build(t, newState(t), newContext(t, map[string]string{"Dockerfile": df}))
		assertNoHostSecret(t, r)
	})
	t.Run("bind-from", func(t *testing.T) {
		df := "FROM " + busybox + " AS s\nRUN ln -s / /root-link\nFROM " + busybox + "\nRUN --mount=type=bind,from=s,source=/root-link" + hostMarker + ",target=/m cat /m/shadow > /out || true\n"
		r := build(t, newState(t), newContext(t, map[string]string{"Dockerfile": df}))
		assertNoHostSecret(t, r)
	})
	t.Run("chown-by-name", func(t *testing.T) {
		df := "FROM " + busybox + " AS s\nRUN rm /etc/passwd && ln -s " + hostMarker + "/passwd /etc/passwd\nCOPY --chown=evil Dockerfile /owned\nRUN stat -c %u /owned > /uid\n"
		r := build(t, newState(t), newContext(t, map[string]string{"Dockerfile": df}))
		if r.Code == 0 {
			if c, _ := fileIn(t, r.Ref, "/uid"); strings.TrimSpace(c) == "4242" {
				t.Fatal("chown resolved a user from the host's passwd file")
			}
		}
	})
	t.Run("workdir-symlink", func(t *testing.T) {
		df := "FROM " + busybox + "\nRUN ln -s " + hostMarker + " /w\nWORKDIR /w\nRUN cat shadow > /out 2>/dev/null || true\n"
		r := build(t, newState(t), newContext(t, map[string]string{"Dockerfile": df}))
		assertNoHostSecret(t, r)
	})
}

func TestMinimalDev(t *testing.T) {
	df := "FROM " + busybox + "\nRUN ls -1 /dev | sort > /devlist && (find /dev -type b | wc -l) > /blockcount && (ls /dev/vda /dev/vdb /dev/sda /dev/nvme0n1 /dev/mem /dev/kmsg 2>/dev/null | wc -l) > /hostdevs\n"
	r := mustBuild(t, newState(t), newContext(t, map[string]string{"Dockerfile": df}))
	allowed := map[string]bool{"console": true, "core": true, "fd": true, "full": true, "mqueue": true, "null": true, "ptmx": true, "pts": true, "random": true, "shm": true, "stderr": true, "stdin": true, "stdout": true, "tty": true, "urandom": true, "zero": true, "otel-grpc.sock": true}
	list, _ := fileIn(t, r.Ref, "/devlist")
	for _, d := range strings.Fields(list) {
		if !allowed[d] {
			t.Errorf("/dev/%s is visible to RUN", d)
		}
	}
	if c, _ := fileIn(t, r.Ref, "/blockcount"); strings.TrimSpace(c) != "0" {
		t.Errorf("RUN sees %s block devices", strings.TrimSpace(c))
	}
	if c, _ := fileIn(t, r.Ref, "/hostdevs"); strings.TrimSpace(c) != "0" {
		t.Errorf("RUN sees host devices")
	}
}

func TestRunConfinement(t *testing.T) {
	probes := map[string]string{
		"mount":       "mount -t tmpfs t /mnt",
		"remount":     "mount -o remount,rw /proc/sys",
		"remount-dev": "mount -o remount,exec /dev",
		"unshare":     "unshare -m true",
		"kcore":       "test $(head -c 16 /proc/kcore | wc -c) -gt 0",
		"sysrq":       "echo 1 > /proc/sysrq-trigger",
		"modules":     "insmod /nonexistent.ko",
		"chroot-out":  "chroot / ls " + hostMarker,
		"host-file":   "cat " + hostMarker + "/shadow",
		"state-dir":   "ls /var/tmp/sprout-e2e-state-*",
		"reboot":      "reboot -f",
		"hostname":    "hostname pwned",
		"cgroup":      "mkdir /sys/fs/cgroup/pwned",
		"sys-write":   "echo 1 > /sys/kernel/mm/ksm/run",
	}
	var sb strings.Builder
	sb.WriteString("FROM " + busybox + "\nRUN : > /results")
	for name, cmd := range probes {
		sb.WriteString(" && (" + cmd + " >/dev/null 2>&1 && echo ALLOWED " + name + " >> /results || true)")
	}
	sb.WriteString(" && grep CapEff /proc/self/status > /caps && grep Seccomp: /proc/self/status > /seccomp && ls /proc | grep -c '^[0-9]' > /pids\n")
	r := mustBuild(t, newState(t), newContext(t, map[string]string{"Dockerfile": sb.String()}))
	if c, _ := fileIn(t, r.Ref, "/results"); strings.TrimSpace(c) != "" {
		t.Errorf("RUN was allowed to:\n%s", c)
	}
	caps, _ := fileIn(t, r.Ref, "/caps")
	if strings.Contains(caps, "000001ffffffffff") || strings.Contains(caps, "ffffffffff") {
		t.Errorf("RUN has every capability: %s", caps)
	}
	if c, _ := fileIn(t, r.Ref, "/seccomp"); !strings.Contains(c, "2") {
		t.Errorf("RUN is not under a seccomp filter: %s", c)
	}
	if c, _ := fileIn(t, r.Ref, "/pids"); strings.TrimSpace(c) == "" || len(strings.TrimSpace(c)) > 1 {
		t.Errorf("RUN sees %s processes, expected only its own", strings.TrimSpace(c))
	}
}

func TestCacheTrustScoping(t *testing.T) {
	state := newState(t)
	t.Run("cache-mount", func(t *testing.T) {
		df := "FROM " + busybox + "\nARG N\nRUN --mount=type=cache,id=shared,target=/c sh -c 'cat /c/v 2>/dev/null > /seen; echo $N > /c/v'\n"
		ctx := newContext(t, map[string]string{"Dockerfile": df})
		mustBuild(t, state, ctx, "--trusted", "--build-arg", "N=prod-1")
		mustBuild(t, state, ctx, "--branch", "feature", "--build-arg", "N=poisoned")
		r := mustBuild(t, state, ctx, "--trusted", "--build-arg", "N=prod-2")
		seen, _ := fileIn(t, r.Ref, "/seen")
		if strings.TrimSpace(seen) != "prod-1" {
			t.Fatalf("production build saw %q in the shared cache mount, want prod-1", strings.TrimSpace(seen))
		}
		r = mustBuild(t, state, ctx, "--branch", "feature", "--build-arg", "N=x")
		if seen, _ := fileIn(t, r.Ref, "/seen"); strings.TrimSpace(seen) != "poisoned" && strings.TrimSpace(seen) != "prod-2" {
			t.Fatalf("a preview build lost its own cache view: %q", seen)
		}
	})
	t.Run("step-cache", func(t *testing.T) {
		df := "FROM " + busybox + "\nCOPY a /a\nRUN cat /a > /b && head -c 16 /dev/urandom | od -x > /nonce\n"
		ctx := newContext(t, map[string]string{"Dockerfile": df, "a": "same commit\n"})
		pre := mustBuild(t, state, ctx, "--branch", "evil-preview")
		prod := mustBuild(t, state, ctx, "--trusted")
		a, _ := fileIn(t, pre.Ref, "/nonce")
		b, _ := fileIn(t, prod.Ref, "/nonce")
		if a == b {
			t.Fatal("production reused a layer a preview build wrote")
		}
		again := mustBuild(t, state, ctx, "--trusted")
		c, _ := fileIn(t, again.Ref, "/nonce")
		if c != b {
			t.Fatal("production did not reuse its own layer")
		}
		pre2 := mustBuild(t, state, ctx, "--branch", "other-preview")
		d, _ := fileIn(t, pre2.Ref, "/nonce")
		if d != b {
			t.Fatal("a preview build did not read the trusted cache")
		}
	})
	t.Run("untrusted-default", func(t *testing.T) {
		df := "FROM " + busybox + "\nRUN --mount=type=cache,id=defaulted,target=/c sh -c 'cat /c/v 2>/dev/null > /seen; echo untrusted > /c/v'\n"
		ctx := newContext(t, map[string]string{"Dockerfile": df})
		mustBuild(t, state, ctx)
		r := mustBuild(t, state, ctx, "--trusted")
		if seen, _ := fileIn(t, r.Ref, "/seen"); strings.TrimSpace(seen) == "untrusted" {
			t.Fatal("a build without --trusted wrote the shared cache")
		}
	})
}

func TestSecretsNeverLeak(t *testing.T) {
	secret := "s3cr3t-" + randHex(20)
	state := newState(t)
	df := "FROM " + busybox + "\nARG PUBLIC=1\nRUN --mount=type=secret,id=tok,env=TOK sh -c 'test -n \"$TOK\" && echo has-secret > /ok'\nRUN --mount=type=secret,id=tok,target=/custom sh -c 'test -s /custom && echo mounted >> /ok'\n"
	ctx := newContext(t, map[string]string{"Dockerfile": df})
	env := []string{"TOK_VALUE=" + secret}
	r := runBuild(t, env, state, ctx, "--trusted", "--secret", "id=tok,env=TOK_VALUE")
	if r.Code != 0 {
		t.Fatalf("build failed: %s", tail(r.Out, 4000))
	}
	if c, _ := fileIn(t, r.Ref, "/ok"); !strings.Contains(c, "has-secret") || !strings.Contains(c, "mounted") {
		t.Fatalf("secret was not available to RUN: %q", c)
	}
	if strings.Contains(r.Out, secret) {
		t.Error("secret appeared in the log")
	}
	if bytes.Contains(imageBytes(t, r.Ref), []byte(secret)) {
		t.Error("secret appeared in a layer, the manifest or the image config")
	}
	if hits := grepTree(state, []byte(secret)); len(hits) > 0 {
		t.Errorf("secret appeared in the state directory: %v", hits)
	}
	again := runBuild(t, []string{"TOK_VALUE=different-" + randHex(8)}, state, ctx, "--trusted", "--secret", "id=tok,env=TOK_VALUE")
	if again.Code != 0 {
		t.Fatalf("rebuild failed: %s", tail(again.Out, 4000))
	}
	if strings.Count(again.Out, "CACHED") < 3 {
		t.Errorf("changing only the secret's value changed a cache key:\n%s", tail(again.Out, 3000))
	}
}
