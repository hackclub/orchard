package cmd

import (
	"encoding/json"
	"io"
	"net/http"
	"reflect"
	"testing"
)

func TestOrgAppDefaultsSet(t *testing.T) {
	for _, tc := range []struct {
		args []string
		want map[string]any
	}{
		{[]string{"--memory", "1Gi", "--cpu", "500"}, map[string]any{"newAppCpuMilli": float64(500), "newAppMemoryBytes": float64(1 << 30)}},
		{[]string{"--memory", "0"}, map[string]any{"newAppMemoryBytes": nil}},
		{[]string{"--cpu", "0"}, map[string]any{"newAppCpuMilli": nil}},
	} {
		mux := http.NewServeMux()
		serveOrgHQ(mux)
		orgTestServer(t, mux)
		orgFlag = "hq"
		var body map[string]any
		mux.HandleFunc("/apiv1/organizations/o1", func(w http.ResponseWriter, r *http.Request) {
			if r.Method != http.MethodPatch {
				t.Errorf("method = %s", r.Method)
			}
			if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
				t.Error(err)
			}
			io.WriteString(w, `{"id":"o1","newAppCpuMilli":500,"newAppMemoryBytes":"1073741824"}`)
		})
		if err := runOrg(t, append([]string{"app-defaults", "set"}, tc.args...)...); err != nil {
			t.Fatal(err)
		}
		if !reflect.DeepEqual(body, tc.want) {
			t.Errorf("body = %v, want %v", body, tc.want)
		}
	}
}

func TestOrgAppDefaultsSetNeedsAFlag(t *testing.T) {
	mux := http.NewServeMux()
	orgTestServer(t, mux)
	if err := runOrg(t, "app-defaults", "set"); err == nil {
		t.Fatal("want an error when neither --cpu nor --memory is given")
	}
}
