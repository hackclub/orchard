package cmd

import (
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"testing"

	"github.com/hackclub/orchard/cli/internal/exitcode"
)

func writeEnvFixture(t *testing.T, name, body string) string {
	t.Helper()
	path := filepath.Join(t.TempDir(), name)
	if err := os.WriteFile(path, []byte(body), 0o600); err != nil {
		t.Fatal(err)
	}
	return path
}

func TestDeployCreateSendsSecretsInTheCreateRequest(t *testing.T) {
	var requests []string
	var body map[string]any
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodGet {
			io.WriteString(w, `{"id":"p1","slug":"myproj"}`)
			return
		}
		requests = append(requests, r.Method+" "+r.URL.Path)
		body = deployDecodeBody(t, r)
		io.WriteString(w, `{"id":"d1"}`)
	}))
	defer srv.Close()

	plain := writeEnvFixture(t, "plain", "LOG_LEVEL=info\nSHARED=plain-fake\n")
	secret := writeEnvFixture(t, "secret", "SESSION=session-fake\nSHARED=secret-fake\nFLAG=file-fake\n")
	root := deployTestRoot(t, srv.URL)
	root.SetArgs([]string{"deploy", "create", "--project", "myproj", "--name", "web", "--github", "team/app",
		"--env-file", plain, "--env", "FLAG=flag-fake", "--secret-env-file", secret})
	if err := root.Execute(); err != nil {
		t.Fatal(err)
	}
	if want := []string{"POST /apiv1/projects/p1/deployments/from-github"}; !reflect.DeepEqual(requests, want) {
		t.Errorf("mutations = %v, want %v", requests, want)
	}
	want := []any{
		map[string]any{"key": "FLAG", "value": "file-fake", "secret": true},
		map[string]any{"key": "LOG_LEVEL", "value": "info"},
		map[string]any{"key": "SESSION", "value": "session-fake", "secret": true},
		map[string]any{"key": "SHARED", "value": "secret-fake", "secret": true},
	}
	if !reflect.DeepEqual(body["env"], want) {
		t.Errorf("env = %v, want %v", body["env"], want)
	}
}

func TestDeployEnvArgsNamesKeysSetTwiceWithoutValues(t *testing.T) {
	r, w, err := os.Pipe()
	if err != nil {
		t.Fatal(err)
	}
	stderr := os.Stderr
	os.Stderr = w
	_, err = deployEnvArgs([]string{"SHARED=plain-fake"}, "", writeEnvFixture(t, "secret", "SHARED=secret-fake\n"))
	os.Stderr = stderr
	w.Close()
	out, _ := io.ReadAll(r)
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(out), "SHARED") || strings.Contains(string(out), "fake") {
		t.Errorf("warning = %q, want the key and no value", out)
	}
}

func TestDeployEnvArgsMissingSecretFile(t *testing.T) {
	if _, err := deployEnvArgs(nil, "", filepath.Join(t.TempDir(), "absent")); err == nil {
		t.Fatal("a missing secret file must stop the create")
	}
}

func TestDeployEnvCheck(t *testing.T) {
	cases := []struct {
		name, reply string
		args        []string
		query       string
		differs     bool
	}{
		{"match", `{"state":"match","injected":["HOST"],"pods":[{"name":"web-1","missing":[],"unexpected":[]}]}`, nil, "", false},
		{"live", `{"state":"match","pods":[]}`, []string{"--live"}, "live=1", false},
		{"differs", `{"state":"differs","missing":["SESSION"],"pods":[{"name":"web-1","missing":["SESSION"],"unexpected":[]}]}`, nil, "", true},
		{"not running", `{"state":"not_running","pods":[],"notStarted":[{"name":"web-1","reason":null}]}`, nil, "", true},
	}
	for _, tc := range cases {
		for _, format := range []string{"json", "table"} {
			t.Run(tc.name+" "+format, func(t *testing.T) {
				srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
					if r.URL.Path != "/apiv1/deployments/d1/env/check" || r.URL.RawQuery != tc.query {
						t.Errorf("request = %s, want env/check with query %q", r.URL, tc.query)
					}
					io.WriteString(w, tc.reply)
				}))
				defer srv.Close()
				root := deployTestRoot(t, srv.URL)
				root.SetArgs(append([]string{"deploy", "env", "check", "d1", "-o", format}, tc.args...))
				var err error
				out := captureStdout(t, func() { err = root.Execute() })
				if errors.Is(err, exitcode.ErrChecksFailed) != tc.differs || (!tc.differs && err != nil) {
					t.Errorf("err = %v, want failed check %v", err, tc.differs)
				}
				if format == "json" && !json.Valid([]byte(out)) {
					t.Errorf("stdout is not one JSON document: %q", out)
				}
				if format == "table" && tc.name == "differs" && !strings.Contains(out, "SESSION") {
					t.Errorf("table does not name the missing variable: %q", out)
				}
			})
		}
	}
}
