package cmd

import (
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
)

func TestDeployEnvCopy(t *testing.T) {
	const response = `{"sourceDeploymentId":"d1","targetDeploymentId":"d2","added":["TOKEN"],"overwritten":[],"skippedExisting":["PORT"],"skippedUnconnected":["DATABASE_URL"],"missingShared":[],"status":"running"}`
	for _, tc := range []struct {
		name string
		args []string
		body map[string]any
	}{
		{"default", nil, map[string]any{"sourceDeploymentId": "d1"}},
		{"overwrite", []string{"--overwrite"}, map[string]any{"sourceDeploymentId": "d1", "overwrite": true}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			var requests []string
			var body map[string]any
			srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				requests = append(requests, r.Method+" "+r.URL.Path)
				body = deployDecodeBody(t, r)
				io.WriteString(w, response)
			}))
			defer srv.Close()

			root := deployTestRoot(t, srv.URL)
			root.SetArgs(append([]string{"deploy", "env", "copy", "d1", "d2", "-o", "json"}, tc.args...))
			var err error
			out := captureStdout(t, func() { err = root.Execute() })
			if err != nil {
				t.Fatalf("deploy env copy: %v", err)
			}
			if want := []string{"POST /apiv1/deployments/d2/env/copy"}; !reflect.DeepEqual(requests, want) {
				t.Errorf("requests = %v, want %v", requests, want)
			}
			if !reflect.DeepEqual(body, tc.body) {
				t.Errorf("body = %v, want %v", body, tc.body)
			}
			var got map[string]any
			if err := json.Unmarshal([]byte(out), &got); err != nil {
				t.Fatalf("stdout isn't one JSON document: %v\n%s", err, out)
			}
			if !reflect.DeepEqual(envKeyNames(got["added"]), []string{"TOKEN"}) {
				t.Errorf("added = %v", got["added"])
			}
		})
	}
}

func TestDeployEnvExport(t *testing.T) {
	want := map[string]string{
		"TOKEN":  "fake-token",
		"SPACES": " fake with $dollar, \"quotes\", back\\slash and # hash ",
		"QUOTE":  "it's fake",
		"EMPTY":  "",
		"PEM":    "fake-line-1\nfake-line-2",
	}
	env := []map[string]any{}
	for k, v := range want {
		env = append(env, map[string]any{"key": k, "value": v, "secret": true})
	}
	response, err := json.Marshal(map[string]any{"deploymentId": "d1", "env": env})
	if err != nil {
		t.Fatal(err)
	}
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet || r.URL.Path != "/apiv1/deployments/d1/env/export" {
			t.Errorf("unexpected request %s %s", r.Method, r.URL.Path)
		}
		w.Write(response)
	}))
	defer srv.Close()

	path := filepath.Join(t.TempDir(), "web.env")
	if err := os.WriteFile(path, []byte("OLD=1\n"), 0o644); err != nil {
		t.Fatal(err)
	}
	root := deployTestRoot(t, srv.URL)
	root.SetArgs([]string{"deploy", "env", "export", "d1", "--to-file", path, "-o", "json"})
	out := captureStdout(t, func() { err = root.Execute() })
	if err != nil {
		t.Fatalf("deploy env export: %v", err)
	}
	if !json.Valid([]byte(out)) || strings.Contains(out, "fake") {
		t.Errorf("stdout must be JSON without values:\n%s", out)
	}
	assertPerm(t, path, 0o600)
	got, err := parseEnvFile(path)
	if err != nil {
		t.Fatal(err)
	}
	want["PEM"] = `fake-line-1\nfake-line-2`
	if !reflect.DeepEqual(got, want) {
		t.Errorf("file reads back as %q, want %q", got, want)
	}
}

func TestDeployEnvExportRefusesBeforeReading(t *testing.T) {
	hits := 0
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { hits++ }))
	defer srv.Close()
	for _, args := range [][]string{{}, {"--to-file", ""}, {"--to-file", os.DevNull}} {
		root := deployTestRoot(t, srv.URL)
		root.SetArgs(append([]string{"deploy", "env", "export", "d1"}, args...))
		if err := root.Execute(); err == nil {
			t.Errorf("%q should be refused", args)
		}
	}
	if hits != 0 {
		t.Errorf("a refused export made %d request(s)", hits)
	}
}
