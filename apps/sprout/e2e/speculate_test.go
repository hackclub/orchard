package e2e

import (
	"archive/tar"
	"strings"
	"testing"

	"github.com/google/go-containerregistry/pkg/name"
	"github.com/google/go-containerregistry/pkg/v1/remote"
)

func retag(t *testing.T, src, dst string) {
	t.Helper()
	s, err := name.ParseReference(src)
	if err != nil {
		t.Fatal(err)
	}
	img, err := remote.Image(s)
	if err != nil {
		t.Fatal(err)
	}
	d, err := name.ParseReference(dst)
	if err != nil {
		t.Fatal(err)
	}
	if err := remote.Write(d, img); err != nil {
		t.Fatal(err)
	}
}

func TestSpeculationTagMoved(t *testing.T) {
	state := newState(t)
	one := pushImage(t, busybox, layerTar(t, []entry{{name: "base", typ: tar.TypeReg, body: "one\n"}}))
	two := pushImage(t, busybox, layerTar(t, []entry{{name: "base", typ: tar.TypeReg, body: "two\n"}}))
	tag := reg + "/base/speculate:latest"
	retag(t, one, tag)
	df := "FROM " + tag + "\nCOPY a /a\nRUN echo base=$(cat /base) && sleep 2 && cat /base /a > /out\n"
	ctx := newContext(t, map[string]string{"Dockerfile": df, "a": "x\n"})
	check := func(r result, want string) {
		t.Helper()
		got, _ := fileIn(t, r.Ref, "/out")
		if got != want {
			t.Fatalf("image has /out %q, want %q\n%s", got, want, tail(r.Out, 3000))
		}
	}
	check(mustBuild(t, state, ctx, "--trusted"), "one\nx\n")
	r := mustBuild(t, state, ctx, "--trusted")
	check(r, "one\nx\n")
	if r.Report["speculated"] != true {
		t.Fatalf("an unchanged rebuild did not speculate: %v", r.Report)
	}
	retag(t, two, tag)
	writeTree(t, ctx, map[string]string{"a": "y\n"})
	r = mustBuild(t, state, ctx, "--trusted")
	check(r, "two\ny\n")
	if r.Report["speculated"] == true {
		t.Fatal("a build whose base tag moved kept its speculative result")
	}
	if strings.Contains(r.Out, "base=one") {
		t.Fatalf("progress from the cancelled speculative solve reached the log:\n%s", tail(r.Out, 3000))
	}
	r = mustBuild(t, state, ctx, "--trusted")
	check(r, "two\ny\n")
	if r.Report["speculated"] != true {
		t.Fatal("the rebuild after a moved tag did not speculate")
	}
	retag(t, one, tag)
	r = mustBuild(t, state, ctx, "--trusted")
	check(r, "one\ny\n")
	writeTree(t, ctx, map[string]string{"Dockerfile": df + "RUN echo changed > /changed\n"})
	r = mustBuild(t, state, ctx, "--trusted")
	check(r, "one\ny\n")
	if c, _ := fileIn(t, r.Ref, "/changed"); c != "changed\n" {
		t.Fatal("a Dockerfile edit was not picked up")
	}
	if r.Report["speculated"] == true {
		t.Fatal("a build with a changed Dockerfile speculated")
	}
}

func TestFrontendMemoWithSyntax(t *testing.T) {
	state := newState(t)
	ctx := newContext(t, map[string]string{"Dockerfile": "# syntax=docker/dockerfile:1\nFROM " + busybox + "\nCOPY a /a\n", "a": "x\n"})
	mustBuild(t, state, ctx, "--trusted")
	r := mustBuild(t, state, ctx, "--trusted")
	if r.Report["frontendMemo"] != true || r.Report["speculated"] != true {
		t.Fatalf("a rebuild with a syntax frontend did not replay the frontend: %v", r.Report)
	}
	writeTree(t, ctx, map[string]string{"a": "y\n"})
	r = mustBuild(t, state, ctx, "--trusted")
	if c, _ := fileIn(t, r.Ref, "/a"); c != "y\n" {
		t.Fatalf("replayed build has /a %q", c)
	}
	if r.Report["frontendMemo"] != true {
		t.Fatal("a source edit invalidated the frontend memo")
	}
}
