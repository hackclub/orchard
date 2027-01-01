package cmd

import (
	"io"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func runNotes(t *testing.T, url string, args ...string) error {
	t.Helper()
	t.Setenv("HOME", t.TempDir())
	t.Setenv("ORCHARD_API_URL", url)
	t.Setenv("ORCHARD_API_TOKEN", "tok")
	origStdout := os.Stdout
	devnull, err := os.OpenFile(os.DevNull, os.O_WRONLY, 0)
	if err != nil {
		t.Fatalf("open devnull: %v", err)
	}
	os.Stdout = devnull
	t.Cleanup(func() { os.Stdout = origStdout; devnull.Close() })
	root := rootCmd()
	root.SetArgs(args)
	root.SetOut(io.Discard)
	root.SetErr(io.Discard)
	return root.ExecuteContext(t.Context())
}

func TestNotesSetSendsToEachResource(t *testing.T) {
	srv, calls := composeTestServer(t, map[string]string{
		"PATCH /apiv1/deployments/d1/notes": `{"id":"d1","notes":"a"}`,
		"PATCH /apiv1/databases/db1/notes":  `{"id":"db1","notes":"b"}`,
		"PATCH /apiv1/jobs/j1/notes":        `{"id":"j1","notes":null}`,
	})
	file := filepath.Join(t.TempDir(), "NOTES.md")
	if err := os.WriteFile(file, []byte("from a file"), 0o600); err != nil {
		t.Fatal(err)
	}
	for _, args := range [][]string{
		{"deploy", "notes", "set", "d1", "behind cloudflare"},
		{"db", "notes", "set", "db1", "--file", file},
		{"job", "notes", "set", "j1", "--clear"},
	} {
		if err := runNotes(t, srv.URL, args...); err != nil {
			t.Fatalf("%v: %v", args, err)
		}
	}
	want := []composeCall{
		{"PATCH", "/apiv1/deployments/d1/notes", map[string]any{"notes": "behind cloudflare"}},
		{"PATCH", "/apiv1/databases/db1/notes", map[string]any{"notes": "from a file"}},
		{"PATCH", "/apiv1/jobs/j1/notes", map[string]any{"notes": ""}},
	}
	if len(*calls) != len(want) {
		t.Fatalf("calls = %v", composeCallSigs(*calls))
	}
	for i, c := range *calls {
		if c.method != want[i].method || c.path != want[i].path || c.body["notes"] != want[i].body["notes"] {
			t.Errorf("call %d = %+v, want %+v", i, c, want[i])
		}
	}
}

func TestNotesSetNeedsExactlyOneSource(t *testing.T) {
	srv, calls := composeTestServer(t, map[string]string{})
	for _, args := range [][]string{
		{"deploy", "notes", "set", "d1"},
		{"deploy", "notes", "set", "d1", "text", "--clear"},
	} {
		if err := runNotes(t, srv.URL, args...); err == nil {
			t.Errorf("%v: expected a usage error", args)
		}
	}
	if len(*calls) != 0 {
		t.Errorf("no request expected, got %v", composeCallSigs(*calls))
	}
}

func TestNotesGetReadsTheResource(t *testing.T) {
	srv, calls := composeTestServer(t, map[string]string{
		"GET /apiv1/jobs/j1": `{"id":"j1","notes":"nightly"}`,
	})
	if err := runNotes(t, srv.URL, "job", "notes", "get", "j1"); err != nil {
		t.Fatal(err)
	}
	if got := composeCallSigs(*calls); len(got) != 1 || got[0] != "GET /apiv1/jobs/j1" {
		t.Errorf("calls = %v", got)
	}
}

func TestNotesSetRejectsOverLimit(t *testing.T) {
	srv, calls := composeTestServer(t, map[string]string{})
	path := filepath.Join(t.TempDir(), "big.md")
	if err := os.WriteFile(path, []byte(strings.Repeat("a", notesMax+1)), 0o600); err != nil {
		t.Fatal(err)
	}
	for _, args := range [][]string{
		{"deploy", "notes", "set", "d1", "--file", path},
		{"deploy", "notes", "set", "d1", strings.Repeat("é", notesMax+1)},
	} {
		if err := runNotes(t, srv.URL, args...); err == nil {
			t.Errorf("%s: expected a usage error", args[len(args)-2])
		}
	}
	if len(*calls) != 0 {
		t.Errorf("no request expected, got %v", composeCallSigs(*calls))
	}
}

func TestNotesSetRejectsTruncatedOrBlankInput(t *testing.T) {
	srv, calls := composeTestServer(t, map[string]string{})
	dir := t.TempDir()
	padded := strings.Repeat(" ", notesMax*4) + "real notes"
	bigPath := filepath.Join(dir, "big.md")
	blankPath := filepath.Join(dir, "blank.md")
	if err := os.WriteFile(bigPath, []byte(padded), 0o600); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(blankPath, []byte(" \n\t\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	withStdin := func(content string, fn func()) {
		r, w, err := os.Pipe()
		if err != nil {
			t.Fatal(err)
		}
		go func() { io.WriteString(w, content); w.Close() }()
		orig := os.Stdin
		os.Stdin = r
		defer func() { os.Stdin = orig; r.Close() }()
		fn()
	}
	cases := []struct {
		name  string
		stdin string
		args  []string
	}{
		{"blank-prefixed file", "", []string{"db", "notes", "set", "db1", "--file", bigPath}},
		{"blank-prefixed stdin", padded, []string{"job", "notes", "set", "j1", "--file", "-"}},
		{"whitespace file", "", []string{"deploy", "notes", "set", "d1", "--file", blankPath}},
		{"whitespace arg", "", []string{"deploy", "notes", "set", "d1", "   "}},
	}
	for _, c := range cases {
		withStdin(c.stdin, func() {
			if err := runNotes(t, srv.URL, c.args...); err == nil {
				t.Errorf("%s: expected a usage error", c.name)
			}
		})
	}
	if len(*calls) != 0 {
		t.Errorf("no request expected, got %v", composeCallSigs(*calls))
	}
}
