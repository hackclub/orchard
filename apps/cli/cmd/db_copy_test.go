package cmd

import (
	"encoding/json"
	"io"
	"net/http"
	"os"
	"reflect"
	"strings"
	"testing"

	"github.com/hackclub/orchard/cli/internal/exitcode"
)

func dbStdout(t *testing.T, fn func() error) (string, error) {
	t.Helper()
	rd, wr, err := os.Pipe()
	if err != nil {
		t.Fatal(err)
	}
	old := os.Stdout
	os.Stdout = wr
	runErr := fn()
	os.Stdout = old
	wr.Close()
	out, _ := io.ReadAll(rd)
	return string(out), runErr
}

func TestDBCopySendsEveryOption(t *testing.T) {
	f, srv := newDBFake(t, map[string]func(http.ResponseWriter, *http.Request){
		"POST /databases/t1/copy":      reply(`{"id":"op1","kind":"copy","status":"pending","phase":"queued"}`),
		"GET /database-operations/op1": reply(`{"id":"op1","kind":"copy","status":"succeeded","phase":"done"}`),
	})
	out, err := dbStdout(t, func() error {
		return runDB(t, srv.URL, "db", "copy", "s1", "t1", "--exclude-table-data", "solid_queue_*",
			"--exclude-table-data", "a,b", "--replace", "--verify-counts", "-y", "-o", "json")
	})
	if err != nil {
		t.Fatalf("db copy: %v", err)
	}
	want := map[string]any{
		"sourceDatabaseId": "s1",
		"excludeTableData": []any{"solid_queue_*", "a,b"},
		"verifyCounts":     true,
		"replace":          true,
	}
	if got := f.find("POST", "/databases/t1/copy").body; !reflect.DeepEqual(got, want) {
		t.Errorf("body = %v, want %v", got, want)
	}
	var op map[string]any
	if err := json.Unmarshal([]byte(out), &op); err != nil || op["status"] != "succeeded" {
		t.Errorf("stdout is not one JSON document: %v\n%s", err, out)
	}
}

func TestDBCopyExitsNonZeroOnCountMismatch(t *testing.T) {
	_, srv := newDBFake(t, map[string]func(http.ResponseWriter, *http.Request){
		"POST /databases/t1/copy":      reply(`{"id":"op1","kind":"copy","status":"pending"}`),
		"GET /database-operations/op1": reply(`{"id":"op1","kind":"copy","status":"failed","error":"row counts differ in public.users"}`),
	})
	_, err := dbStdout(t, func() error {
		return runDB(t, srv.URL, "db", "copy", "s1", "t1", "--verify-counts", "-o", "json")
	})
	if err == nil || exitcode.FromError(err) == 0 || !strings.Contains(err.Error(), "public.users") {
		t.Errorf("err = %v, want a failure naming public.users", err)
	}
}

func TestDBCopyReadsURLFromStdinAndNeverEchoesIt(t *testing.T) {
	f, srv := newDBFake(t, map[string]func(http.ResponseWriter, *http.Request){
		"POST /databases/t1/copy": reply(`{"id":"op1","kind":"copy","status":"pending"}`),
	})
	const source = "postgres://u:fake-password@db.example.com/app"
	out, err := dbStdout(t, func() error {
		root := dbTestRoot(t, srv.URL)
		root.SetIn(strings.NewReader(source + "\n"))
		root.SetArgs([]string{"db", "copy", "-", "t1", "-o", "json"})
		return root.Execute()
	})
	if err != nil {
		t.Fatalf("db copy: %v", err)
	}
	if got := f.find("POST", "/databases/t1/copy").body["sourceUrl"]; got != source {
		t.Errorf("sourceUrl = %v", got)
	}
	if strings.Contains(out, "fake-password") {
		t.Error("stdout holds the password")
	}
}

func TestDBDestructiveCopiesNeedConfirmation(t *testing.T) {
	f, srv := newDBFake(t, nil)
	for _, args := range [][]string{
		{"db", "copy", "s1", "t1", "--replace"},
		{"db", "reset", "t1"},
		{"db", "copy", "mysql://x", "t1"},
	} {
		if err := runDB(t, srv.URL, args...); exitcode.FromError(err) != exitcode.Usage {
			t.Errorf("%v: err = %v, want a usage exit", args, err)
		}
	}
	if len(f.calls) != 0 {
		t.Errorf("sent %v without confirmation", f.calls)
	}
}

func TestDBResetWaitsByDefault(t *testing.T) {
	f, srv := newDBFake(t, map[string]func(http.ResponseWriter, *http.Request){
		"POST /databases/t1/reset":     reply(`{"id":"op1","kind":"reset","status":"pending"}`),
		"GET /database-operations/op1": reply(`{"id":"op1","kind":"reset","status":"succeeded","result":{"checkpointId":"cp1"}}`),
	})
	out, err := dbStdout(t, func() error { return runDB(t, srv.URL, "db", "reset", "t1", "-y", "-o", "table") })
	if err != nil {
		t.Fatalf("db reset: %v", err)
	}
	if f.count("GET", "/database-operations/op1") != 1 {
		t.Error("db reset didn't wait")
	}
	if !strings.Contains(out, "db checkpoint restore cp1") {
		t.Errorf("no way back in the output:\n%s", out)
	}
}
