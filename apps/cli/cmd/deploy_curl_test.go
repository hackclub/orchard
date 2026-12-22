package cmd

import (
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/hackclub/orchard/cli/internal/exitcode"
)

func runDeployCurl(t *testing.T, status int, response string, args ...string) (body map[string]any, stdout, stderr string, err error) {
	t.Helper()
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost || r.URL.Path != "/apiv1/deployments/d1/request" {
			t.Errorf("request = %s %s", r.Method, r.URL.Path)
		}
		if derr := json.NewDecoder(r.Body).Decode(&body); derr != nil {
			t.Error(derr)
		}
		w.WriteHeader(status)
		io.WriteString(w, response)
	}))
	defer srv.Close()
	root := podTestRoot(t, srv.URL)
	root.AddCommand(deployCmd())
	root.SetArgs(append([]string{"deploy", "curl", "d1"}, args...))
	stdout, stderr, err = captureStreams(t, root.Execute)
	return body, stdout, stderr, err
}

func TestDeployCurlPrintsAnErrorStatusAndExitsZero(t *testing.T) {
	body, stdout, _, err := runDeployCurl(t, 200,
		`{"status":503,"statusText":"Service Unavailable","headers":{"x-b":["2"],"set-cookie":["a=1","b=2"]},"body":"down\u001b[2J","bodyEncoding":"utf8","truncated":false}`,
		"/up?x=1", "--host", "app.example.com", "-X", "post", "-o", "table")
	if err != nil {
		t.Fatalf("deploy curl: %v", err)
	}
	if body["path"] != "/up?x=1" || body["method"] != "POST" || body["host"] != "app.example.com" {
		t.Errorf("body = %v", body)
	}
	want := "HTTP 503 Service Unavailable\nset-cookie: a=1\nset-cookie: b=2\nx-b: 2\n\ndown\n"
	if stdout != want {
		t.Errorf("stdout = %q, want %q", stdout, want)
	}
}

func TestDeployCurlJSONKeepsBinaryBodies(t *testing.T) {
	const response = `{"status":200,"statusText":"OK","headers":{},"body":"/wA=","bodyEncoding":"base64","truncated":true}`
	body, stdout, _, err := runDeployCurl(t, 200, response, "/logo.png", "-o", "json")
	if err != nil {
		t.Fatalf("deploy curl: %v", err)
	}
	if _, ok := body["host"]; ok {
		t.Errorf("host should only be sent when it is set: %v", body)
	}
	var got map[string]any
	if err := json.Unmarshal([]byte(stdout), &got); err != nil {
		t.Fatalf("stdout is not one JSON document: %v\n%s", err, stdout)
	}
	if got["body"] != "/wA=" || got["bodyEncoding"] != "base64" || got["status"] != float64(200) {
		t.Errorf("result = %v", got)
	}

	_, stdout, stderr, err := runDeployCurl(t, 200, response, "/logo.png", "-o", "table")
	if err != nil {
		t.Fatalf("deploy curl: %v", err)
	}
	if strings.Contains(stdout, "/wA=") || !strings.Contains(stderr, "2 bytes of binary data") || !strings.Contains(stderr, "cut short") {
		t.Errorf("stdout = %q, stderr = %q", stdout, stderr)
	}
}

func TestDeployCurlFailures(t *testing.T) {
	_, _, _, err := runDeployCurl(t, 502, `{"message":"Nothing accepted the connection"}`, "/")
	if exitcode.FromError(err) != exitcode.Server || !strings.Contains(err.Error(), "Nothing accepted") {
		t.Errorf("no answer: err = %v", err)
	}
	_, _, _, err = runDeployCurl(t, 403, `{"message":"Insufficient scope"}`, "/")
	if exitcode.FromError(err) != exitcode.Invalid || !strings.Contains(err.Error(), "'exec' scope") {
		t.Errorf("missing scope: err = %v", err)
	}
}
