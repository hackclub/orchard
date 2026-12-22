package cmd

import (
	"encoding/json"
	"io"
	"net/http"
	"strings"
	"testing"
)

func moveBaseRoutes() map[string]func(w http.ResponseWriter, r *http.Request) {
	return map[string]func(w http.ResponseWriter, r *http.Request){
		"GET /projects/slug/the-game": reply(`{"id":"proj-dest","name":"The Game","slug":"the-game"}`),
		"GET /projects/proj-dest/environments": reply(`[
			{"id":"env-prod","name":"production","slug":"production"},
			{"id":"env-staging","name":"staging","slug":"staging"}
		]`),
	}
}

func mergeMoveRoutes(extra map[string]func(w http.ResponseWriter, r *http.Request)) map[string]func(w http.ResponseWriter, r *http.Request) {
	out := moveBaseRoutes()
	for k, v := range extra {
		out[k] = v
	}
	return out
}

func TestDeployMoveDryRunAndExecuteJSON(t *testing.T) {
	previewJSON := `{
		"resource":{"id":"dep-1","name":"web","type":"deployment"},
		"sourceProject":{"id":"proj-src","name":"Platform","slug":"theplatform"},
		"destinationProject":{"id":"proj-dest","name":"The Game","slug":"the-game"},
		"destinationEnvironment":{"id":"env-staging","name":"staging","slug":"staging","namespace":"ns-dest"},
		"proposedName":"web-api",
		"blockers":[],
		"warnings":[],
		"items":[{"kind":"domain","label":"platform.hackclub.com"}]
	}`
	f, srv := newDBFake(t, mergeMoveRoutes(map[string]func(w http.ResponseWriter, r *http.Request){
		"GET /deployments/dep-1/move/preview": reply(previewJSON),
		"GET /deployments/dep-1":              reply(`{"id":"dep-1","status":"running"}`),
		"POST /deployments/dep-1/move":        reply(`{"id":"dep-1","name":"web-api","projectId":"proj-dest","projectSlug":"the-game","namespace":"ns-dest","copiedRegistryCredentials":["dhi.io"]}`),
	}))

	out, err := runDBStdout(t, srv.URL, "deploy", "move", "dep-1", "--to-project", "the-game", "--to-env", "staging", "--name", "web-api", "--dry-run", "-o", "json")
	if err != nil {
		t.Fatalf("deploy move --dry-run failed: %v", err)
	}
	var parsed map[string]any
	if err := json.Unmarshal([]byte(out), &parsed); err != nil {
		t.Fatalf("invalid json from dry-run: %v\n%s", err, out)
	}
	if f.count("POST", "/deployments/dep-1/move") != 0 {
		t.Fatalf("dry-run must not POST")
	}
	rec := f.find("GET", "/deployments/dep-1/move/preview")
	if rec == nil || !strings.Contains(rec.query, "destinationProjectId=proj-dest") || !strings.Contains(rec.query, "destinationEnvironmentId=env-staging") {
		t.Fatalf("unexpected preview query: %+v", rec)
	}

	out, err = runDBStdout(t, srv.URL, "deploy", "move", "dep-1", "--to-project", "the-game", "--to-env", "staging", "--name", "web-api", "--yes", "-o", "json")
	if err != nil {
		t.Fatalf("deploy move failed: %v", err)
	}
	var moved map[string]any
	if err := json.Unmarshal([]byte(out), &moved); err != nil {
		t.Fatalf("invalid json from deploy move: %v\n%s", err, out)
	}
	if moved["projectId"] != "proj-dest" || moved["status"] != "running" {
		t.Fatalf("expected a running deployment in proj-dest, got %v", moved)
	}
	post := f.find("POST", "/deployments/dep-1/move")
	if post == nil || post.body["destinationProjectId"] != "proj-dest" || post.body["destinationEnvironmentId"] != "env-staging" || post.body["name"] != "web-api" {
		t.Fatalf("unexpected POST body: %+v", post)
	}
}

func TestDeployMoveStopsOnBlocker(t *testing.T) {
	f, srv := newDBFake(t, mergeMoveRoutes(map[string]func(w http.ResponseWriter, r *http.Request){
		"GET /deployments/dep-1/move/preview": reply(`{
			"resource":{"id":"dep-1","name":"web","type":"deployment"},
			"destinationProject":{"id":"proj-dest","name":"The Game","slug":"the-game"},
			"proposedName":"web",
			"blockers":["This app has a persistent volume"]
		}`),
	}))

	err := runDB(t, srv.URL, "deploy", "move", "dep-1", "--to-project", "the-game", "--yes")
	if err == nil || !strings.Contains(err.Error(), "persistent volume") {
		t.Fatalf("expected persistent volume error, got %v", err)
	}
	if f.count("POST", "/deployments/dep-1/move") != 0 {
		t.Fatalf("must not POST when blockers exist")
	}
}

func TestDbMoveWaitJSON(t *testing.T) {
	polls := 0
	_, srv := newDBFake(t, mergeMoveRoutes(map[string]func(w http.ResponseWriter, r *http.Request){
		"GET /databases/db-1/move/preview": reply(`{
			"resource":{"id":"db-1","name":"appdb","type":"database"},
			"destinationProject":{"id":"proj-dest","name":"The Game","slug":"the-game"},
			"proposedName":"appdb",
			"blockers":[],
			"warnings":[]
		}`),
		"POST /databases/db-1/move": reply(`{"id":"op-move-1","kind":"move","status":"pending","phase":"queued"}`),
		"GET /database-operations/op-move-1": func(w http.ResponseWriter, r *http.Request) {
			polls++
			if polls == 1 {
				io.WriteString(w, `{"id":"op-move-1","kind":"move","status":"running","phase":"recovering"}`)
				return
			}
			io.WriteString(w, `{"id":"op-move-1","kind":"move","status":"succeeded","phase":"done","result":{"host":"db-new-rw.ns-dest.svc.cluster.local","updatedDeployments":[{"id":"dep-1","name":"web"}],"staleDeployments":[]}}`)
		},
	}))

	out, err := runDBStdout(t, srv.URL, "db", "move", "db-1", "--to-project", "the-game", "--yes", "--wait", "--timeout", "5s", "-o", "json")
	if err != nil {
		t.Fatalf("db move --wait failed: %v", err)
	}
	var op map[string]any
	if err := json.Unmarshal([]byte(out), &op); err != nil {
		t.Fatalf("invalid json from db move: %v\n%s", err, out)
	}
	if op["status"] != "succeeded" {
		t.Fatalf("expected succeeded operation, got %v", op["status"])
	}
}

func TestDomainMoveDryRunAndExecuteJSON(t *testing.T) {
	f, srv := newDBFake(t, map[string]func(w http.ResponseWriter, r *http.Request){
		"GET /ingresses/ing-1/move/preview": reply(`{
			"resource":{"id":"ing-1","name":"app.hackclub.com","type":"ingress"},
			"sourceProject":{"id":"proj-src","name":"Platform","slug":"theplatform"},
			"destinationProject":{"id":"proj-dest","name":"The Game","slug":"the-game"},
			"destinationDeployment":{"id":"dep-2","name":"new-web","serviceName":"new-web","servicePort":4000},
			"proposedName":"app.hackclub.com",
			"blockers":[],
			"warnings":[]
		}`),
		"POST /ingresses/ing-1/move": reply(`{"id":"ing-1","host":"app.hackclub.com","deploymentId":"dep-2","projectId":"proj-dest","servicePort":4000,"url":"https://app.hackclub.com"}`),
	})

	out, err := runDBStdout(t, srv.URL, "domain", "move", "ing-1", "--to-deployment", "dep-2", "--service-port", "4000", "--yes", "-o", "json")
	if err != nil {
		t.Fatalf("domain move failed: %v", err)
	}
	var moved map[string]any
	if err := json.Unmarshal([]byte(out), &moved); err != nil {
		t.Fatalf("invalid json from domain move: %v\n%s", err, out)
	}
	if moved["deploymentId"] != "dep-2" {
		t.Fatalf("expected deploymentId dep-2, got %v", moved["deploymentId"])
	}
	post := f.find("POST", "/ingresses/ing-1/move")
	if post == nil || post.body["destinationDeploymentId"] != "dep-2" || post.body["servicePort"] != float64(4000) {
		t.Fatalf("unexpected POST body: %+v", post)
	}
}

func TestJobAndComposeMoveJSON(t *testing.T) {
	_, srv := newDBFake(t, mergeMoveRoutes(map[string]func(w http.ResponseWriter, r *http.Request){
		"GET /jobs/job-1/move/preview":          reply(`{"resource":{"id":"job-1","name":"nightly","type":"job"},"destinationProject":{"id":"proj-dest","name":"The Game","slug":"the-game"},"proposedName":"nightly","blockers":[]}`),
		"POST /jobs/job-1/move":                 reply(`{"id":"job-1","name":"nightly","projectId":"proj-dest","projectSlug":"the-game"}`),
		"GET /compose-stacks/st-1/move/preview": reply(`{"resource":{"id":"st-1","name":"stack","type":"compose_stack"},"destinationProject":{"id":"proj-dest","name":"The Game","slug":"the-game"},"proposedName":"stack","blockers":[]}`),
		"GET /compose-stacks/st-1":              reply(`{"id":"st-1","status":"active"}`),
		"POST /compose-stacks/st-1/move":        reply(`{"id":"st-1","name":"stack","projectId":"proj-dest","projectSlug":"the-game","movedDeployments":2}`),
	}))

	jobOut, err := runDBStdout(t, srv.URL, "job", "move", "job-1", "--to-project", "the-game", "--yes", "-o", "json")
	if err != nil {
		t.Fatalf("job move failed: %v", err)
	}
	var jobRes map[string]any
	if err := json.Unmarshal([]byte(jobOut), &jobRes); err != nil || jobRes["projectId"] != "proj-dest" {
		t.Fatalf("unexpected job move json: %v %s", err, jobOut)
	}

	compOut, err := runDBStdout(t, srv.URL, "compose", "move", "st-1", "--to-project", "the-game", "--yes", "-o", "json")
	if err != nil {
		t.Fatalf("compose move failed: %v", err)
	}
	var compRes map[string]any
	if err := json.Unmarshal([]byte(compOut), &compRes); err != nil || compRes["projectId"] != "proj-dest" || compRes["status"] != "active" {
		t.Fatalf("unexpected compose move json: %v %s", err, compOut)
	}
}
