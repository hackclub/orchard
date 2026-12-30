package main

import (
	"context"
	"flag"
	"fmt"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"

	"golang.org/x/sys/unix"

	"github.com/hackclub/orchard/sprout/internal/oci"
	sstate "github.com/hackclub/orchard/sprout/internal/state"
)

func smoke(args []string) int {
	fs := flag.NewFlagSet("smoke", flag.ExitOnError)
	ref := fs.String("ref", "", "image to run")
	state := fs.String("state", "/var/lib/sprout", "state dir")
	port := fs.String("port", "3000", "port to probe")
	urlPath := fs.String("path", "/", "path to probe")
	wait := fs.Duration("wait", 40*time.Second, "how long to wait for a response")
	var envs multi
	fs.Var(&envs, "env", "KEY=VALUE")
	fs.Parse(args)
	ctx := context.Background()
	st, err := sstate.Open(filepath.Join(*state, "smoke"), "")
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		return 1
	}
	store := &oci.Store{State: st}
	img, err := store.Pull(ctx, *ref, func(f string, a ...any) { fmt.Fprintf(os.Stderr, f+"\n", a...) })
	if err != nil {
		fmt.Fprintln(os.Stderr, "pull:", err)
		return 1
	}
	tmp, _ := os.MkdirTemp(*state, "smoke-")
	defer os.RemoveAll(tmp)
	root, upper, work := filepath.Join(tmp, "r"), filepath.Join(tmp, "u"), filepath.Join(tmp, "w")
	for _, d := range []string{root, upper, work} {
		os.MkdirAll(d, 0o755)
	}
	var lowers []string
	for i := len(img.Layers) - 1; i >= 0; i-- {
		lowers = append(lowers, img.Layers[i].Dir)
	}
	if err := unix.Mount("overlay", root, "overlay", 0, "lowerdir="+strings.Join(lowers, ":")+",upperdir="+upper+",workdir="+work); err != nil {
		fmt.Fprintln(os.Stderr, "mount:", err)
		return 1
	}
	defer unix.Unmount(root, unix.MNT_DETACH)
	for _, d := range []string{"dev", "proc", "tmp", "etc"} {
		os.MkdirAll(filepath.Join(root, d), 0o755)
	}
	unix.Mount("/dev", filepath.Join(root, "dev"), "", unix.MS_BIND|unix.MS_REC, "")
	defer unix.Unmount(filepath.Join(root, "dev"), unix.MNT_DETACH)
	for _, f := range []string{"/etc/resolv.conf", "/etc/hosts"} {
		t := filepath.Join(root, f)
		if _, err := os.Stat(t); err != nil {
			os.WriteFile(t, nil, 0o644)
		}
		unix.Mount(f, t, "", unix.MS_BIND, "")
		defer unix.Unmount(t, unix.MNT_DETACH)
	}
	cfg := img.Config.Config
	argv := append(append([]string{}, cfg.Entrypoint...), cfg.Cmd...)
	wd := cfg.WorkingDir
	if wd == "" {
		wd = "/"
	}
	uargs := []string{"--pid", "--fork", "--kill-child", "--mount-proc", "--root=" + root, "--wd=" + wd}
	if u := cfg.User; u != "" && u != "root" && u != "0" {
		uid, gid := u, u
		if a, b, ok := strings.Cut(u, ":"); ok {
			uid, gid = a, b
		}
		if _, err := fmt.Sscanf(uid, "%d", new(int)); err == nil {
			if _, err := fmt.Sscanf(gid, "%d", new(int)); err != nil {
				gid = uid
			}
			uargs = append(uargs, "--setgid="+gid, "--setuid="+uid)
		}
	}
	env := append([]string{}, cfg.Env...)
	env = append(env, "PORT="+*port, "HOSTNAME=0.0.0.0")
	env = append(env, envs...)
	cmd := exec.Command("unshare", append(append(uargs, "--"), argv...)...)
	cmd.Env = env
	logf, _ := os.Create(filepath.Join(tmp, "log"))
	cmd.Stdout, cmd.Stderr = logf, logf
	start := time.Now()
	if err := cmd.Start(); err != nil {
		fmt.Fprintln(os.Stderr, "start:", err)
		return 1
	}
	exited := make(chan error, 1)
	go func() { exited <- cmd.Wait() }()
	code := 1
	client := &http.Client{Timeout: 2 * time.Second}
	deadline := time.After(*wait)
loop:
	for {
		select {
		case err := <-exited:
			fmt.Printf("process exited after %.1fs: %v\n", time.Since(start).Seconds(), err)
			break loop
		case <-deadline:
			fmt.Printf("no response on :%s after %s\n", *port, *wait)
			break loop
		case <-time.After(300 * time.Millisecond):
			resp, err := client.Get("http://127.0.0.1:" + *port + *urlPath)
			if err == nil {
				resp.Body.Close()
				fmt.Printf("HTTP %d from %s after %.1fs (argv %q)\n", resp.StatusCode, *urlPath, time.Since(start).Seconds(), argv)
				code = 0
				break loop
			}
		}
	}
	if cmd.Process != nil {
		cmd.Process.Kill()
	}
	logf.Close()
	b, _ := os.ReadFile(filepath.Join(tmp, "log"))
	lines := strings.Split(strings.TrimSpace(string(b)), "\n")
	if len(lines) > 12 {
		lines = lines[len(lines)-12:]
	}
	for _, l := range lines {
		fmt.Println("  | " + l)
	}
	return code
}
