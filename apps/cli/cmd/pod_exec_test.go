package cmd

import (
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"

	"github.com/hackclub/orchard/cli/internal/exitcode"
)

func captureStreams(t *testing.T, fn func() error) (stdout, stderr string, err error) {
	t.Helper()
	files := [2]*os.File{}
	for i := range files {
		f, ferr := os.CreateTemp(t.TempDir(), "stream")
		if ferr != nil {
			t.Fatal(ferr)
		}
		files[i] = f
	}
	prevOut, prevErr := os.Stdout, os.Stderr
	os.Stdout, os.Stderr = files[0], files[1]
	defer func() { os.Stdout, os.Stderr = prevOut, prevErr }()
	err = fn()
	texts := [2]string{}
	for i, f := range files {
		data, rerr := os.ReadFile(f.Name())
		if rerr != nil {
			t.Fatal(rerr)
		}
		texts[i] = string(data)
		f.Close()
	}
	return texts[0], texts[1], err
}

func execServer(t *testing.T, deployment, result string, execs *[]string) *httptest.Server {
	t.Helper()
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodGet && r.URL.Path == "/apiv1/deployments/d1" {
			io.WriteString(w, deployment)
			return
		}
		body, _ := io.ReadAll(r.Body)
		*execs = append(*execs, r.URL.Path+" "+string(body))
		io.WriteString(w, result)
	}))
	t.Cleanup(srv.Close)
	return srv
}

const execOK = `{"stdout":"ok\n","stderr":"","success":true,"container":"app","exitCode":0,"outcome":"exited","error":null}`

func TestPodExecDeploymentPicksNewestReadyPodOfCurrentRelease(t *testing.T) {
	var execs []string
	srv := execServer(t, `{"name":"web","namespace":"ns-web","rollout":{"currentRevision":"new"},"pods":[
		{"name":"web-old","status":"ready","revision":"old","createdAt":"2026-12-22T09:00:00Z"},
		{"name":"web-pooler","status":"ready","revision":"pool","createdAt":"2026-12-22T09:30:00Z"},
		{"name":"web-db-1","status":"ready","revision":null,"createdAt":"2026-12-22T09:40:00Z"},
		{"name":"web-a","status":"ready","revision":"new","createdAt":"2026-12-22T08:00:00Z"},
		{"name":"web-b","status":"ready","revision":"new","createdAt":"2026-12-22T08:30:00Z"},
		{"name":"web-c","status":"starting","revision":"new","createdAt":"2026-12-22T09:50:00Z"}]}`, execOK, &execs)
	root := podTestRoot(t, srv.URL)
	root.SetArgs([]string{"pod", "exec", "--deployment", "d1", "-o", "json", "--", "ls", "-la"})
	stdout, _, err := captureStreams(t, root.Execute)
	if err != nil {
		t.Fatalf("pod exec: %v", err)
	}
	if len(execs) != 1 || !strings.HasPrefix(execs[0], "/apiv1/pods/web-b/exec ") || !strings.Contains(execs[0], `"namespace":"ns-web"`) || !strings.Contains(execs[0], `["ls","-la"]`) {
		t.Fatalf("exec requests = %v", execs)
	}
	var got map[string]any
	if err := json.Unmarshal([]byte(stdout), &got); err != nil {
		t.Fatalf("stdout is not one JSON document: %v\n%s", err, stdout)
	}
	if got["pod"] != "web-b" || got["stdout"] != "ok\n" {
		t.Errorf("result = %v", got)
	}
}

func TestPodExecDeploymentWithoutReadyPodSaysWhy(t *testing.T) {
	cases := map[string]struct {
		deployment string
		want       []string
	}{
		"stopped":    {`{"name":"web","stopped":true,"rollout":{"currentRevision":"new"},"pods":[]}`, []string{"is stopped"}},
		"no release": {`{"name":"web","rollout":null,"pods":[]}`, []string{"no release in the cluster"}},
		"no pods":    {`{"name":"web","rollout":{"currentRevision":"new"},"pods":[]}`, []string{"it has no pods"}},
		"not ready": {`{"name":"web","rollout":{"currentRevision":"new"},"pods":[
			{"name":"web-old","status":"ready","revision":"old"},
			{"name":"web-new","status":"crashing","revision":"new"}]}`, []string{"web-new is crashing", "1 ready pod(s) still run an older release"}},
	}
	for name, tc := range cases {
		t.Run(name, func(t *testing.T) {
			var execs []string
			srv := execServer(t, tc.deployment, execOK, &execs)
			root := podTestRoot(t, srv.URL)
			root.SetArgs([]string{"pod", "exec", "--deployment", "d1", "--", "id"})
			err := root.Execute()
			if err == nil {
				t.Fatal("expected an error")
			}
			for _, want := range tc.want {
				if !strings.Contains(err.Error(), want) {
					t.Errorf("error %q does not mention %q", err, want)
				}
			}
			if len(execs) != 0 {
				t.Errorf("nothing should run, got %v", execs)
			}
		})
	}
}

func TestPodExecReportsTheSameInBothModes(t *testing.T) {
	cases := map[string]struct {
		result string
		code   int
		want   []string
	}{
		"exit code": {
			`{"stdout":"out\n","stderr":"bad\n","success":false,"container":"app","exitCode":3,"outcome":"exited","error":null}`,
			3, []string{"out", "bad", "web-1", "app", "exit code 3"},
		},
		"result lost": {
			`{"stdout":"out\n","stderr":"","success":false,"container":"app","exitCode":null,"outcome":"unknown","error":"The sandbox lost the result"}`,
			exitcode.NoResult, []string{"out", "web-1", "app", "may have run", "The sandbox lost the result"},
		},
		"not started": {
			`{"stdout":"","stderr":"","success":false,"container":"app","exitCode":null,"outcome":"not_started","error":"curl: executable file not found"}`,
			exitcode.NoResult, []string{"web-1", "app", "did not start", "executable file not found"},
		},
	}
	for name, tc := range cases {
		for _, mode := range []string{"table", "json"} {
			t.Run(name+"/"+mode, func(t *testing.T) {
				var execs []string
				srv := execServer(t, "", tc.result, &execs)
				root := podTestRoot(t, srv.URL)
				root.SetArgs([]string{"pod", "exec", "web-1", "-n", "ns1", "-o", mode, "--", "cmd"})
				stdout, stderr, err := captureStreams(t, root.Execute)
				if got := exitcode.FromError(err); got != tc.code {
					t.Errorf("exit code = %d, want %d (%v)", got, tc.code, err)
				}
				if len(execs) != 1 {
					t.Errorf("the command ran %d times, want 1", len(execs))
				}
				all := stdout + stderr + err.Error()
				for _, want := range tc.want {
					if !strings.Contains(all, want) {
						t.Errorf("output does not mention %q:\n%s", want, all)
					}
				}
				if mode == "json" && !json.Valid([]byte(stdout)) {
					t.Errorf("stdout is not one JSON document:\n%s", stdout)
				}
			})
		}
	}
}

func TestPodExecUsage(t *testing.T) {
	for _, args := range [][]string{
		{"web-1"},
		{"web-1", "extra", "--", "id"},
		{"--deployment", "d1", "id"},
		{"--deployment", "d1", "web-1", "--", "id"},
		{"--deployment", "d1", "-n", "ns1", "--", "id"},
	} {
		root := podTestRoot(t, "http://127.0.0.1:1")
		root.SetArgs(append([]string{"pod", "exec"}, args...))
		if err := root.Execute(); exitcode.FromError(err) != exitcode.Usage {
			t.Errorf("%v: err = %v, want a usage error", args, err)
		}
	}
}
