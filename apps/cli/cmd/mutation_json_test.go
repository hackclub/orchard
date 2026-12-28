package cmd

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"testing"

	"github.com/spf13/cobra"
)

type mutationCase struct {
	args   string
	id     string
	status bool
}

const (
	noID     = "-"
	anyValue = "*"
)

var mutationCases = map[string]mutationCase{
	"alert create":                {args: "--org o1 --metric cpu --threshold 80", id: "new1"},
	"alert delete":                {args: "r1 --org o1", id: "r1"},
	"alert update":                {args: "r1 --org o1 --threshold 90", id: "r1"},
	"auth session revoke":         {args: "s1", id: "s1"},
	"auth session revoke-all":     {id: noID},
	"auth token create":           {args: "--name ci", id: "new1"},
	"auth token revoke":           {args: "t1", id: "t1"},
	"claude import":               {args: "--dir CLAUDE", id: noID},
	"claude remove":               {args: "skill/web", id: anyValue},
	"compose auto-deploy disable": {args: "c1", id: "c1", status: true},
	"compose auto-deploy enable":  {args: "c1", id: "c1", status: true},
	"compose delete":              {args: "c1", id: "c1"},
	"compose deploy":              {args: "--project p1 --name web --github acme/web", id: "new1"},
	"compose move":                {args: "c1 --to-project p2", id: "c1", status: true},
	"compose redeploy":            {args: "c1", id: "c1", status: true},
	"db backup create":            {args: "d1", id: "new1"},
	"db backup restore":           {args: "d1", id: "new1"},
	"db backup-schedule clear":    {args: "d1", id: "d1", status: true},
	"db backup-schedule set":      {args: "d1 --daily", id: "d1", status: true},
	"db checkpoint create":        {args: "d1", id: "new1"},
	"db checkpoint restore":       {args: "cp1", id: "new1"},
	"db checkpoint restore-group": {args: "g1", id: noID},
	"db checkpoint rm":            {args: "cp1", id: "cp1"},
	"db create":                   {args: "--project p1 --name main", id: "new1", status: true},
	"db delete":                   {args: "d1", id: "d1"},
	"db extension install":        {args: "d1 vector", id: "d1", status: true},
	"db extension uninstall":      {args: "d1 vector", id: "d1", status: true},
	"db fork":                     {args: "d1", id: "new1"},
	"db move":                     {args: "d1 --to-project p2", id: "new1", status: true},
	"db notes set":                {args: "d1 hello", id: "d1"},
	"db ops cancel":               {args: "op1", id: "op1"},
	"db ops undo":                 {args: "op1", id: "new1"},
	"db pooler set":               {args: "d1 --enabled on", id: "d1", status: true},
	"db protect":                  {args: "d1 --deletion on", id: "d1", status: true},
	"db public disable":           {args: "d1", id: "d1", status: true},
	"db public enable":            {args: "d1", id: "d1", status: true},
	"db replication set":          {args: "d1 --mode async", id: "d1", status: true},
	"db resources set":            {args: "d1 --cpu 500", id: "d1", status: true},
	"db rotate-password":          {args: "d1", id: "d1", status: true},
	"db settings set":             {args: "d1 work_mem=8MB", id: "d1", status: true},
	"db storage expand":           {args: "d1 --size 5Gi", id: "d1", status: true},
	"db test-backup run":          {args: "d1", id: "new1"},
	"db trash restore":            {args: "x1", id: "new1"},
	"db update":                   {args: "d1", id: "d1", status: true},
	"db upgrade":                  {args: "d1 --to 18", id: "new1"},
	"db user create":              {args: "d1 reader", id: "d1", status: true},
	"db user rm":                  {args: "d1 reader", id: "d1", status: true},
	"deploy auto-deploy disable":  {args: "a1", id: "a1", status: true},
	"deploy auto-deploy enable":   {args: "a1 --branch main", id: "a1", status: true},
	"deploy bindings add":         {args: "a1 --database main", id: "a1"},
	"deploy bindings remove":      {args: "a1 main", id: "a1", status: true},
	"deploy build-config set":     {args: "a1 --build-cmd make", id: "a1", status: true},
	"deploy build-root set":       {args: "a1 on", id: "a1", status: true},
	"deploy cancel":               {args: "a1", id: "a1", status: true},
	"deploy create":               {args: "--project p1 --name web --image nginx", id: "new1", status: true},
	"deploy delete":               {args: "a1", id: "a1"},
	"deploy devices set":          {args: "a1 --device nvidia.com/gpu=1", id: "a1", status: true},
	"deploy env copy":             {args: "a1 a2", id: "a2", status: true},
	"deploy env set":              {args: "a1 KEY=value", id: "a1", status: true},
	"deploy env unset":            {args: "a1 KEY", id: "a1", status: true},
	"deploy health-check set":     {args: "a1 --enabled --path /up", id: "a1", status: true},
	"deploy icon set":             {args: "a1 FILE.png", id: "a1", status: true},
	"deploy image set":            {args: "a1 nginx:2", id: "a1", status: true},
	"deploy image-update apply":   {args: "a1", id: "a1", status: true},
	"deploy image-update auto":    {args: "a1 on", id: "a1", status: true},
	"deploy image-update check":   {args: "a1", id: "a1", status: true},
	"deploy move":                 {args: "a1 --to-project p2", id: "a1", status: true},
	"deploy notes set":            {args: "a1 hello", id: "a1"},
	"deploy pull-policy set":      {args: "a1 --policy always", id: "a1", status: true},
	"deploy rebuild":              {args: "a1", id: "a1", status: true},
	"deploy resources set":        {args: "a1 --cpu 500", id: "a1", status: true},
	"deploy restart":              {args: "a1", id: "a1", status: true},
	"deploy rollback":             {args: "a1", id: "a1", status: true},
	"deploy scale":                {args: "a1 2", id: "a1", status: true},
	"deploy source set":           {args: "a1 --branch main", id: "a1", status: true},
	"deploy start":                {args: "a1", id: "a1", status: true},
	"deploy stop":                 {args: "a1", id: "a1", status: true},
	"deploy strategy set":         {args: "a1 --type recreate", id: "a1", status: true},
	"deploy volumes set":          {args: "a1 --volume /data=1Gi", id: "a1", status: true},
	"deploy webhook-token create": {args: "a1", id: "new1"},
	"deploy webhook-token delete": {args: "a1 w1", id: "w1"},
	"domain create":               {args: "--deployment a1 --host app.example.com", id: "new1"},
	"domain delete":               {args: "i1 --project p1", id: "i1"},
	"domain move":                 {args: "i1 --to-deployment a2", id: "i1"},
	"domain protection set":       {args: "i1 --project p1 --mode none", id: "i1"},
	"domain update":               {args: "i1 --project p1 --host b.example.com", id: "i1"},
	"env create":                  {args: "--project p1 --name staging", id: "new1"},
	"env delete":                  {args: "e1 --project p1", id: "e1"},
	"env set-default":             {args: "e1 --project p1", id: "e1"},
	"env vars set":                {args: "KEY=value --project p1 --env e1", id: "e1"},
	"env vars unset":              {args: "KEY --project p1 --env e1", id: "e1"},
	"git add":                     {args: "--provider gitlab --name forge --token fake", id: "new1"},
	"git remove":                  {args: "main", id: anyValue},
	"github unlink":               {id: noID},
	"import":                      {args: "acme/web --org o1", id: "a1"},
	"invitation accept":           {args: "inv1", id: "inv1"},
	"invitation accept-all":       {id: noID},
	"invitation decline":          {args: "inv1", id: "inv1"},
	"job create":                  {args: "--project p1 --name nightly --steps STEPS.json", id: "new1"},
	"job delete":                  {args: "j1", id: "j1"},
	"job move":                    {args: "j1 --to-project p2", id: "j1"},
	"job notes set":               {args: "j1 hello", id: "j1"},
	"job pause":                   {args: "j1", id: "j1"},
	"job resume":                  {args: "j1", id: "j1"},
	"job run":                     {args: "j1", id: "new1", status: true},
	"job steps set":               {args: "j1 --file STEPS.json", id: "j1"},
	"job update":                  {args: "j1 --name nightly", id: "j1"},
	"job-run cancel":              {args: "run1", id: "run1", status: true},
	"member enable":               {args: "m1 --org o1", id: "m1"},
	"member invite":               {args: "a@example.com --org o1", id: "new1"},
	"member invites cancel":       {args: "inv1 --org o1", id: "inv1"},
	"member invites resend":       {args: "inv1 --org o1", id: "inv1"},
	"member remove":               {args: "m1 --org o1", id: "m1"},
	"member set-role":             {args: "m1 member --org o1", id: "m1"},
	"notify channel create":       {args: "--org o1 --type slack --name ops --url https://hooks.example.com/x --events deploy.failed", id: "new1"},
	"notify channel delete":       {args: "n1 --org o1", id: "n1"},
	"notify channel test":         {args: "n1 --org o1", id: "n1"},
	"notify channel update":       {args: "n1 --org o1 --name ops", id: "n1"},
	"org app-defaults set":        {args: "--org o1 --cpu 500", id: "o1"},
	"org avatar delete":           {args: "o1", id: "o1"},
	"org avatar set":              {args: "o1 FILE.png", id: "o1"},
	"org backup-settings set":     {args: "--org o1 --endpoint https://s3.example.com", id: "o1"},
	"org registry remove":         {args: "c1 --org o1", id: "c1"},
	"org registry set":            {args: "ghcr.io --org o1 --username u --password-stdin", id: "new1"},
	"org update":                  {args: "o1 --name Acme", id: "o1"},
	"pod delete":                  {args: "web-1 -n ns1", id: "web-1"},
	"project background set":      {args: "FILE.png --project p1", id: "p1"},
	"project create":              {args: "--org o1 --name web", id: "new1"},
	"project delete":              {args: "p1", id: "p1"},
	"project icon set":            {args: "p1 FILE.png", id: "p1"},
	"project invitation revoke":   {args: "inv1 --project p1", id: "inv1"},
	"project member add":          {args: "a@example.com --project p1", id: "new1"},
	"project member remove":       {args: "m1 --project p1", id: "m1"},
	"project member set-role":     {args: "m1 viewer --project p1", id: "m1"},
	"project registry remove":     {args: "c1 --project p1", id: "c1"},
	"project registry set":        {args: "ghcr.io --project p1 --username u --password-stdin", id: "new1"},
	"project transfer accept":     {args: "t1", id: "t1"},
	"project transfer cancel":     {args: "--project p1", id: "p1"},
	"project transfer decline":    {args: "t1", id: "t1"},
	"project transfer request":    {args: "a@example.com --project p1", id: "p1"},
	"project update":              {args: "p1 --name web", id: "p1"},
	"sandbox create":              {args: "box --org o1", id: "new1", status: true},
	"sandbox credentials clear":   {args: "--claude", id: noID},
	"sandbox credentials set":     {args: "--claude fake", id: noID},
	"sandbox delete":              {args: "main", id: anyValue},
	"sandbox fork":                {args: "main", id: "new1", status: true},
	"sandbox link add":            {args: "main p1", id: anyValue},
	"sandbox link remove":         {args: "main p1", id: anyValue},
	"sandbox repo add":            {args: "main https://github.com/acme/web", id: anyValue},
	"sandbox repo icon":           {args: "main web github", id: anyValue},
	"sandbox retry":               {args: "main", id: anyValue},
	"sandbox session archive":     {args: "main main", id: anyValue},
	"sandbox session create":      {args: "main web", id: "new1"},
	"sandbox session preview":     {args: "main main --project p1", id: anyValue},
	"sandbox session prompt":      {args: "main main hello", id: anyValue},
	"sandbox share create":        {args: "main", id: "new1"},
	"sandbox share revoke":        {args: "main l1", id: "l1"},
	"sandbox start":               {args: "main", id: anyValue, status: true},
	"sandbox stop":                {args: "main", id: anyValue, status: true},
	"sandbox update":              {args: "main --name box", id: anyValue},
	"service create":              {args: "--deployment a1 --port 80 --name main", id: "svc1"},
	"service delete":              {args: "svc1 --deployment a1", id: "svc1"},
	"service exposure set":        {args: "svc1 public --deployment a1", id: "svc1"},
	"service port public disable": {args: "svc1 port1 --deployment a1", id: "port1"},
	"service port public enable":  {args: "svc1 port1 --deployment a1", id: "port1"},
	"service port public release": {args: "svc1 port1 --deployment a1", id: "port1"},
	"service update":              {args: "svc1 --deployment a1 --port 81", id: "svc1"},
	"ssh-identity add":            {args: "laptop --key FILE.pub", id: "new1"},
	"ssh-identity import-github":  {id: noID},
	"ssh-identity remove":         {args: "main", id: anyValue},
	"status-page create":          {args: "--org o1 --title Status", id: "new1"},
	"status-page delete":          {args: "sp1 --org o1", id: "sp1"},
	"status-page update":          {args: "sp1 --org o1 --title Status", id: "sp1"},
	"tailscale expose":            {args: "a1", id: "a1", status: true},
	"tailscale link":              {args: "--auth-key tskey-auth-fake", id: noID},
	"tailscale unexpose":          {args: "a1", id: "a1", status: true},
	"tailscale unlink":            {id: noID},
	"template admin create":       {args: "--file STEPS.json", id: "new1"},
	"template admin delete":       {args: "tpl1", id: "tpl1"},
	"template admin update":       {args: "tpl1 --file STEPS.json", id: "tpl1"},
	"template deploy":             {args: "tpl1 --project p1", id: "new1"},
	"template instance delete":    {args: "ti1", id: "ti1"},
	"up":                          {args: "APP --project p1 --name main --detach", id: anyValue, status: true},
	"user avatar delete":          {id: noID},
	"user avatar set":             {args: "FILE.png", id: noID},
	"user profile update":         {args: "--first-name Ada", id: "new1"},
	"webhook deploy":              {args: "tok", id: "a1"},
}

var readOnlyCommands = commandNames(`
alert_list alert_metrics alert_status api api_describe api_search audit_list auth_login auth_logout
auth_session_list auth_status auth_token_list claude_list commands compose_get compose_list console
context_clear context_current context_list context_remove context_rename context_show context_use
db_activity db_backup_list db_backup-schedule_get db_checkpoint_group db_checkpoint_list db_connection
db_diagnose db_extension_list db_get db_killed_list db_killed_logs db_list db_logs db_metrics db_notes_get db_ops_get
db_ops_list db_pooler_get db_psql db_recovery db_replication_get db_security db_settings_get
db_test-backup_list db_trash_list db_user_list db_versions deploy_auto-deploy_status
deploy_curl
deploy_bindings_list deploy_bindings_options deploy_env_check deploy_env_get deploy_get deploy_github-deployments
deploy_history deploy_image-update_status deploy_killed_list deploy_killed_logs deploy_list deploy_logs
deploy_metrics deploy_notes_get deploy_pods deploy_releases deploy_resources_get deploy_status deploy_volumes_get
deploy_webhook-token_list doctor domain_get domain_list domain_protection_get domain_validate-dns env_get
env_list env_pull env_vars_get events_tail exit-codes git_branches git_detect git_list git_repos
git_webhook github_branches github_contents github_dockerfile-info github_dockerfiles github_install
github_installations github_link github_repos github_status invitation_list job_get job_list job_notes_get job_runs
job-run_get job-run_logs licenses link logs member_invites_list member_list notify_channel_list
notify_deliveries observe_activity observe_capabilities observe_errors observe_http observe_logs
observe_overview observe_runtime open org_app-defaults_get org_backup-settings_get org_get org_list org_registry_list overview
pod_exec pod_get pod_list pod_logs pod_shell project_get project_list project_member_list
project_registry_list project_sync project_transfer_list quota_me quota_members quota_projects quota_show
sandbox_agentd sandbox_bridge sandbox_chat sandbox_conversations sandbox_credentials_status sandbox_diff
sandbox_get sandbox_link_list sandbox_list sandbox_proxy sandbox_repo_list sandbox_session_list
sandbox_session_transcript sandbox_share_list sandbox_ssh sandbox_ssh-config sandbox_usage service_list
ssh-identity_list status-page_list status-page_options status-page_show tailscale_get tailscale_status
template_get template_instance_get template_instance_list template_list top ui unlink use user_profile version
`)

func commandNames(list string) []string {
	names := strings.Fields(list)
	for i, n := range names {
		names[i] = strings.ReplaceAll(n, "_", " ")
	}
	return names
}

func TestEveryCommandIsClassified(t *testing.T) {
	known := map[string]bool{}
	for _, name := range readOnlyCommands {
		known[name] = true
	}
	for name := range mutationCases {
		if known[name] {
			t.Errorf("%q is listed as both a mutation and a read", name)
		}
		known[name] = true
	}
	seen := map[string]bool{}
	var walk func(c *cobra.Command)
	walk = func(c *cobra.Command) {
		for _, sub := range c.Commands() {
			if sub.Runnable() {
				name := commandFullName(sub)
				seen[name] = true
				if !known[name] {
					t.Errorf("%q is new: add it to mutationCases if it changes something, or to readOnlyCommands", name)
				}
			}
			walk(sub)
		}
	}
	walk(rootCmd())
	for name := range known {
		if !seen[name] {
			t.Errorf("%q is classified but no longer exists", name)
		}
	}
}

func mutationServer(t *testing.T, response string) *httptest.Server {
	t.Helper()
	item := func(id, name string) map[string]any {
		return map[string]any{
			"id": id, "name": name, "slug": name, "kind": "skill", "status": "running", "namespace": "ns1",
			"projectId": "p1", "organizationId": "o1", "deploymentId": "a1", "host": "a.example.com",
			"key": "KEY", "value": "v", "resourceType": "database", "resourceId": id,
		}
	}
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet {
			io.WriteString(w, response)
			return
		}
		if strings.HasSuffix(r.URL.Path, "/instance") || strings.HasSuffix(r.URL.Path, "/config") {
			io.WriteString(w, `{"greenhouse":true,"grafts":["greenhouse"]}`)
			return
		}
		id := r.URL.Path[strings.LastIndex(r.URL.Path, "/")+1:]
		list := []any{item("main-id", "main"), item("web-id", "web"), item("e1", "e1"), item("i1", "i1")}
		got := item(id, id)
		for _, k := range []string{"data", "sandboxes", "sessions", "repos", "links", "identities", "databases", "apps", "ingresses", "entries", "envVars"} {
			got[k] = list
		}
		got["parameters"] = map[string]any{}
		got["services"] = []any{map[string]any{"id": "svc1", "port": 80, "targetPort": 3000, "protocol": "TCP"}}
		_ = json.NewEncoder(w).Encode(got)
	}))
	t.Cleanup(srv.Close)
	return srv
}

func writeMutationFixtures(t *testing.T) string {
	t.Helper()
	dir := t.TempDir()
	for name, body := range map[string]string{
		"FILE.png":         "png",
		"FILE.pub":         "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIE fake",
		"STEPS.json":       `[{"name":"a","type":"script","script":"true"}]`,
		"APP/Dockerfile":   "FROM scratch\n",
		"CLAUDE/CLAUDE.md": "hi",
	} {
		path := filepath.Join(dir, name)
		if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(path, []byte(body), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	return dir
}

func TestMutationsPrintOneJSONDocument(t *testing.T) {
	names := make([]string, 0, len(mutationCases))
	for name := range mutationCases {
		names = append(names, name)
	}
	sort.Strings(names)
	for _, name := range names {
		tc := mutationCases[name]
		responses := map[string]string{"object": `{"success":true}`, "empty": ""}
		if tc.id == "new1" || tc.id == "svc1" {
			responses = map[string]string{"object": `{"id":"new1","status":"pending","services":[{"id":"svc1","name":"main"}]}`}
		}
		switch name {
		case "import", "webhook deploy":
			responses = map[string]string{"object": `{"deploymentId":"a1"}`}
		case "notify channel test":
			delete(responses, "empty")
		}
		for kind, response := range responses {
			t.Run(name+"/"+kind, func(t *testing.T) {
				srv := mutationServer(t, response)
				root := deployTestRoot(t, srv.URL)
				t.Chdir(writeMutationFixtures(t))
				if strings.Contains(tc.args, "--password-stdin") {
					stdinFrom(t, "fake\n")
				}
				root.SetArgs(append(append(strings.Fields(name), strings.Fields(tc.args)...), "--yes", "-o", "json"))
				root.SetOut(io.Discard)
				root.SetErr(io.Discard)
				var err error
				out := captureStdout(t, func() { err = root.ExecuteContext(context.Background()) })
				if err != nil {
					t.Fatalf("%s: %v", name, err)
				}
				var doc any
				if jerr := json.Unmarshal([]byte(out), &doc); jerr != nil {
					t.Fatalf("stdout is not one JSON document: %v\n%q", jerr, out)
				}
				if tc.id == noID {
					return
				}
				got, _ := doc.(map[string]any)
				id := str(got["id"])
				if id == "" || (tc.id != anyValue && id != tc.id) {
					t.Errorf("id = %q, want %q in %s", id, tc.id, out)
				}
				if tc.status && str(got["status"]) == "" {
					t.Errorf("no status in %s", out)
				}
			})
		}
	}
}

func stdinFrom(t *testing.T, text string) {
	t.Helper()
	r, w, err := os.Pipe()
	if err != nil {
		t.Fatal(err)
	}
	io.WriteString(w, text)
	w.Close()
	old := os.Stdin
	os.Stdin = r
	t.Cleanup(func() { os.Stdin = old; r.Close() })
}
