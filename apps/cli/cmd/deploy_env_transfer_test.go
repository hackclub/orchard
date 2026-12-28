package cmd

import (
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"reflect"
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
