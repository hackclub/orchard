package cmd

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/hackclub/orchard/cli/internal/exitcode"
)

func runJSON(t *testing.T, srvURL string, args ...string) (map[string]any, error) {
	t.Helper()
	root := deployTestRoot(t, srvURL)
	root.SetArgs(append(args, "-o", "json"))
	var err error
	out := captureStdout(t, func() { err = root.ExecuteContext(context.Background()) })
	var doc map[string]any
	if jerr := json.Unmarshal([]byte(out), &doc); jerr != nil {
		t.Fatalf("stdout is not one JSON object: %v\n%q", jerr, out)
	}
	return doc, err
}

func TestDBCreateWaitReportsFinalStatus(t *testing.T) {
	for _, tc := range []struct {
		name, provisioning, timeout, status, message string
		code                                         int
	}{
		{"ready", `{"status":"ready"}`, "5s", "ready", "", exitcode.OK},
		{"error", `{"status":"error","failed":true,"steps":[{"label":"Cluster resource created","status":"error","description":"Registering"}]}`, "5s", "error", "Cluster resource created", exitcode.Generic},
		{"failed", `{"status":"failed"}`, "5s", "failed", "failed", exitcode.Generic},
		{"failed import", `{"status":"provisioning","failed":true,"importStatus":"failed","steps":[{"label":"Migrating data","status":"error","description":"out of memory"}]}`, "5s", "provisioning", "out of memory", exitcode.Generic},
		{"timeout", `{"status":"provisioning"}`, "1ns", "provisioning", "timed out", exitcode.Deadline},
	} {
		t.Run(tc.name, func(t *testing.T) {
			srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				switch r.URL.Path {
				case "/apiv1/projects/slug/p1":
					io.WriteString(w, `{"id":"p1"}`)
				case "/apiv1/projects/p1/databases":
					io.WriteString(w, `{"id":"d1","name":"main","status":"provisioning"}`)
				case "/apiv1/databases/d1/provisioning":
					io.WriteString(w, tc.provisioning)
				default:
					t.Errorf("unexpected request %s %s", r.Method, r.URL.Path)
				}
			}))
			defer srv.Close()
			doc, err := runJSON(t, srv.URL, "db", "create", "--project", "p1", "--name", "main", "--wait", "--timeout", tc.timeout)
			if code := exitcode.FromError(err); code != tc.code {
				t.Errorf("exit code = %d (%v), want %d", code, err, tc.code)
			}
			if tc.message != "" && (err == nil || !strings.Contains(err.Error(), tc.message)) {
				t.Errorf("error = %v, want it to mention %q", err, tc.message)
			}
			if doc["id"] != "d1" || doc["status"] != tc.status {
				t.Errorf("stdout = %v, want id d1 and status %s", doc, tc.status)
			}
		})
	}
}

func TestDBMoveWaitReportsFinalOperation(t *testing.T) {
	for _, tc := range []struct {
		name, started, operation, timeout, status string
		code                                      int
	}{
		{"succeeded", "pending", `{"id":"op1","kind":"move","status":"succeeded"}`, "5s", "succeeded", exitcode.OK},
		{"failed", "pending", `{"id":"op1","kind":"move","status":"failed","error":"no space left"}`, "5s", "failed", exitcode.Generic},
		{"already failed", "failed", `{"id":"op1","kind":"move","status":"failed","error":"no space left"}`, "5s", "failed", exitcode.Generic},
		{"timeout", "pending", "", "100ms", "pending", exitcode.Deadline},
	} {
		t.Run(tc.name, func(t *testing.T) {
			_, srv := newDBFake(t, mergeMoveRoutes(map[string]func(w http.ResponseWriter, r *http.Request){
				"GET /databases/d1/move/preview": reply(`{"proposedName":"main","blockers":[]}`),
				"POST /databases/d1/move":        reply(`{"id":"op1","kind":"move","status":"` + tc.started + `"}`),
				"GET /database-operations/op1": func(w http.ResponseWriter, r *http.Request) {
					if tc.operation == "" {
						<-r.Context().Done()
						return
					}
					io.WriteString(w, tc.operation)
				},
			}))
			doc, err := runJSON(t, srv.URL, "db", "move", "d1", "--to-project", "the-game", "--yes", "--wait", "--timeout", tc.timeout)
			if code := exitcode.FromError(err); code != tc.code {
				t.Errorf("exit code = %d (%v), want %d", code, err, tc.code)
			}
			if tc.status == "failed" && (err == nil || !strings.Contains(err.Error(), "no space left")) {
				t.Errorf("error = %v, want the reason", err)
			}
			if doc["id"] != "op1" || doc["status"] != tc.status {
				t.Errorf("stdout = %v, want op1 %s", doc, tc.status)
			}
		})
	}
}

func TestDeployWaitAlwaysPrintsOneObject(t *testing.T) {
	for _, tc := range []struct {
		name, rollout, status string
		code                  int
	}{
		{"live", rolloutBody("live", true), "running", exitcode.OK},
		{"build failed", rolloutBody("build_failed", true), "failed", exitcode.DeployFailed},
		{"crashing", rolloutBody("crashing", true), "failed", exitcode.DeployCrashing},
		{"no rollout endpoint", "", "running", exitcode.OK},
	} {
		for _, command := range []string{"create", "rebuild"} {
			t.Run(command+" "+tc.name, func(t *testing.T) {
				srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
					switch {
					case r.URL.Path == "/apiv1/projects/slug/p1":
						io.WriteString(w, `{"id":"p1"}`)
					case r.Method == http.MethodPost:
						io.WriteString(w, `{"id":"a1","status":"pending"}`)
					case strings.HasSuffix(r.URL.Path, "/rollout"):
						if tc.rollout == "" {
							w.WriteHeader(404)
						}
						io.WriteString(w, tc.rollout)
					default:
						io.WriteString(w, `{"id":"a1","status":"running","buildStatus":"succeeded"}`)
					}
				}))
				defer srv.Close()
				args := []string{"deploy", "rebuild", "a1", "--wait"}
				if command == "create" {
					args = []string{"deploy", "create", "--project", "p1", "--name", "web", "--image", "nginx", "--port", "80", "--wait"}
				}
				doc, err := runJSON(t, srv.URL, args...)
				if code := exitcode.FromError(err); code != tc.code {
					t.Errorf("exit code = %d (%v), want %d", code, err, tc.code)
				}
				if doc["id"] != "a1" || doc["status"] != tc.status {
					t.Errorf("stdout = %v, want id a1 and status %s", doc, tc.status)
				}
			})
		}
	}
}

func TestOrgListsIgnoreSavedProject(t *testing.T) {
	saved := `{"current":"default","contexts":{"default":{"apiUrl":"URL","token":"tok","context":{"orgId":"other","projectId":"stale"}}}}`
	for _, tc := range []struct{ list, orgPath, projectPath string }{
		{"db", "/apiv1/databases?orgId=o1", "/databases"},
		{"deploy", "/apiv1/deployments?orgId=o1", "/deployments"},
		{"job", "/apiv1/organizations/o1/jobs", "/jobs"},
	} {
		for _, scope := range []struct {
			name, orgEnv, projectEnv string
			flags                    []string
			project                  string
		}{
			{"org flag", "", "", []string{"--org", "ysws"}, ""},
			{"org env", "ysws", "", nil, ""},
			{"org flag over project env", "", "envproj", []string{"--org", "ysws"}, ""},
			{"both flags", "", "", []string{"--org", "ysws", "--project", "flagproj"}, "flagproj"},
			{"both env", "ysws", "envproj", nil, "envproj"},
			{"saved", "", "", nil, "stale"},
		} {
			t.Run(tc.list+" "+scope.name, func(t *testing.T) {
				var got string
				srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
					if name, ok := strings.CutPrefix(r.URL.Path, "/apiv1/projects/slug/"); ok {
						io.WriteString(w, `{"id":"`+name+`"}`)
						return
					}
					if r.URL.Path == "/apiv1/organizations/slug/ysws" {
						io.WriteString(w, `{"id":"o1"}`)
						return
					}
					got = r.URL.RequestURI()
					io.WriteString(w, `[]`)
				}))
				defer srv.Close()
				root := deployTestRoot(t, srv.URL)
				t.Setenv("ORCHARD_ORG", scope.orgEnv)
				t.Setenv("ORCHARD_PROJECT", scope.projectEnv)
				dir := filepath.Join(os.Getenv("HOME"), ".orchard")
				if err := os.MkdirAll(dir, 0o700); err != nil {
					t.Fatal(err)
				}
				if err := os.WriteFile(filepath.Join(dir, "config.json"), []byte(strings.ReplaceAll(saved, "URL", srv.URL)), 0o600); err != nil {
					t.Fatal(err)
				}
				root.SetArgs(append([]string{tc.list, "list"}, scope.flags...))
				captureStdout(t, func() {
					if err := root.ExecuteContext(context.Background()); err != nil {
						t.Fatal(err)
					}
				})
				want := tc.orgPath
				if scope.project != "" {
					want = "/apiv1/projects/" + scope.project + tc.projectPath
				}
				if got != want {
					t.Errorf("listed %s, want %s", got, want)
				}
			})
		}
	}
}

func TestPodListPrintsArray(t *testing.T) {
	for body, want := range map[string]int{
		`{"namespace":"ns1","podCount":1,"pods":[{"name":"web-1","namespace":"ns1"}]}`: 1,
		`{"namespace":"ns1","podCount":0,"pods":[]}`:                                   0,
	} {
		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { io.WriteString(w, body) }))
		root := deployTestRoot(t, srv.URL)
		root.SetArgs([]string{"pod", "list", "-n", "ns1", "-o", "json"})
		out := captureStdout(t, func() {
			if err := root.ExecuteContext(context.Background()); err != nil {
				t.Fatal(err)
			}
		})
		srv.Close()
		var pods []map[string]any
		if err := json.Unmarshal([]byte(out), &pods); err != nil || pods == nil || len(pods) != want {
			t.Errorf("pod list = %q (%v), want an array of %d", out, err, want)
		}
	}
}
