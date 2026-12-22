package cmd

import (
	"errors"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/hackclub/orchard/cli/internal/api"
	"github.com/hackclub/orchard/cli/internal/exitcode"
)

func startIDScopeAPI(t *testing.T, routes map[string]string) *recorder {
	t.Helper()
	all := map[string]string{
		"GET /apiv1/deployments/d1":                        `{"id":"d1","projectId":"p1","environmentId":"e2","project":{"id":"p1","slug":"web","organizationId":"o1"},"envVars":[]}`,
		"GET /apiv1/databases/db1":                         `{"id":"db1","projectId":"p1","project":{"id":"p1","slug":"web","organizationId":"o1"}}`,
		"GET /apiv1/ingresses/i1":                          `{"id":"i1","projectId":"p1","host":"a.example.com"}`,
		"GET /apiv1/projects/slug/web":                     `{"id":"p1","slug":"web","organizationId":"o1"}`,
		"GET /apiv1/projects/slug/other":                   `{"id":"p2","slug":"other","organizationId":"o2"}`,
		"GET /apiv1/projects/p1":                           `{"id":"p1","slug":"web","organizationId":"o1"}`,
		"GET /apiv1/organizations/slug/acme":               `{"id":"o1","slug":"acme"}`,
		"GET /apiv1/organizations/slug/rival":              `{"id":"o2","slug":"rival"}`,
		"GET /apiv1/projects/p1/environments":              `[{"id":"e1","name":"production","isDefault":true},{"id":"e2","name":"staging"}]`,
		"GET /apiv1/environments/e2/shared-vars":           `[]`,
		"POST /apiv1/deployments/d1/restart":               `{}`,
		"DELETE /apiv1/databases/db1":                      `{}`,
		"DELETE /apiv1/projects/p1/ingresses/i1":           `{}`,
		"GET /apiv1/deployments/d1/move/preview":           `{"proposedName":"api","blockers":[]}`,
		"POST /apiv1/deployments/d1/move":                  `{"id":"d1"}`,
		"PUT /apiv1/deployments/d1/services/s1":            `{}`,
		"GET /apiv1/organizations/o1/metric-alerts":        `[]`,
		"GET /apiv1/organizations/o1/metric-alerts/states": `[]`,
	}
	for k, v := range routes {
		all[k] = v
	}
	rec := startProjectAPI(t, all)
	reset := func() { orgFlag, projectFlag, envFlag, yesFlag = "", "", "", false }
	reset()
	t.Cleanup(reset)
	return rec
}

func (rec *recorder) writes() []string {
	rec.mu.Lock()
	defer rec.mu.Unlock()
	out := []string{}
	for _, r := range rec.reqs {
		if r.Method != http.MethodGet {
			out = append(out, r.Method+" "+r.Path)
		}
	}
	return out
}

func TestExplicitScopeMustMatchTheID(t *testing.T) {
	commands := map[string][]string{
		"deployment":      {"deploy", "restart", "d1"},
		"database":        {"db", "delete", "db1", "--yes"},
		"domain":          {"domain", "delete", "i1", "--yes"},
		"deployment flag": {"service", "update", "s1", "--deployment", "d1", "--domain", "a.example.com"},
		"move source":     {"deploy", "move", "d1", "--to-project", "other", "--yes"},
	}
	scopes := []struct {
		flag, value string
		ok          bool
	}{
		{"--project", "web", true},
		{"--project", "other", false},
		{"--org", "acme", true},
		{"--org", "rival", false},
	}
	for name, args := range commands {
		for _, s := range scopes {
			t.Run(name+" "+s.flag+" "+s.value, func(t *testing.T) {
				rec := startIDScopeAPI(t, nil)
				err := runCLI(t, append(append([]string{}, args...), s.flag, s.value)...)
				if s.ok {
					if err != nil || len(rec.writes()) != 1 {
						t.Fatalf("err = %v, writes = %v, want one write", err, rec.writes())
					}
					return
				}
				if exitcode.FromError(err) != exitcode.Usage || !strings.Contains(err.Error(), s.flag+" "+s.value) {
					t.Errorf("err = %v, want a usage error naming %s %s", err, s.flag, s.value)
				}
				if w := rec.writes(); len(w) != 0 {
					t.Errorf("writes = %v, want none", w)
				}
			})
		}
	}
}

func TestIDOutsideTheCallersReachIsNotFound(t *testing.T) {
	startIDScopeAPI(t, nil)
	err := runCLI(t, "deploy", "restart", "hidden", "--project", "web")
	var apiErr *api.APIError
	if !errors.As(err, &apiErr) || apiErr.Status != http.StatusNotFound {
		t.Fatalf("err = %v, want a 404", err)
	}
}

func TestIDWinsOverAmbientScope(t *testing.T) {
	cases := []struct {
		name string
		args []string
		path string
	}{
		{"alert status", []string{"alert", "status", "d1"}, "/apiv1/organizations/o1/metric-alerts/states"},
		{"alert list", []string{"alert", "list", "--deployment", "d1"}, "/apiv1/organizations/o1/metric-alerts"},
		{"env pull", []string{"env", "pull", "--deployment", "d1"}, "/apiv1/environments/e2/shared-vars"},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			rec := startIDScopeAPI(t, nil)
			t.Setenv("ORCHARD_ORG", "rival")
			t.Setenv("ORCHARD_PROJECT", "other")
			t.Setenv("ORCHARD_ENV", "production")
			out := filepath.Join(t.TempDir(), "vars")
			args := tc.args
			if tc.name == "env pull" {
				args = append(args, "--out", out)
			}
			if err := runCLI(t, args...); err != nil {
				t.Fatalf("%v: %v", args, err)
			}
			if _, ok := rec.find(http.MethodGet, tc.path); !ok {
				t.Errorf("GET %s never sent", tc.path)
			}
			_ = os.Remove(out)
		})
	}
}

func TestSandboxPreviewUsesTheDeploymentsProject(t *testing.T) {
	routes := map[string]string{
		"GET /apiv1/instance/features":                         `{"grafts":["greenhouse"]}`,
		"GET /apiv1/sandboxes":                                 `{"sandboxes":[{"id":"sb1","name":"box"}]}`,
		"GET /apiv1/sandboxes/sb1/sessions":                    `{"sessions":[{"id":"s1","slug":"fix"}]}`,
		"POST /apiv1/sandboxes/sb1/sessions/s1/preview-deploy": `{"url":"https://a.example.com"}`,
	}
	args := []string{"sandbox", "session", "preview", "sb1", "s1", "--deployment", "d1"}
	rec := startIDScopeAPI(t, routes)
	t.Setenv("ORCHARD_PROJECT", "other")
	if err := runCLI(t, args...); err != nil {
		t.Fatal(err)
	}
	req, ok := rec.find(http.MethodPost, "/apiv1/sandboxes/sb1/sessions/s1/preview-deploy")
	if !ok || decodeBody(t, req)["projectId"] != "p1" {
		t.Errorf("preview request = %s, want project p1", req.Body)
	}
	rec = startIDScopeAPI(t, routes)
	if err := runCLI(t, append(args, "--project", "other")...); exitcode.FromError(err) != exitcode.Usage {
		t.Errorf("err = %v, want a usage error", err)
	}
	if w := rec.writes(); len(w) != 0 {
		t.Errorf("writes = %v, want none", w)
	}
}
