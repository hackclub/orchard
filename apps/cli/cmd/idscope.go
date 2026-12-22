package cmd

import (
	"context"
	"fmt"
	"net/url"
	"strings"

	"github.com/hackclub/orchard/cli/internal/api"
	"github.com/hackclub/orchard/cli/internal/config"
	"github.com/hackclub/orchard/cli/internal/exitcode"
	"github.com/spf13/cobra"
)

type idKind struct{ name, path string }

var (
	deploymentID = idKind{"deployment", "/deployments/"}
	databaseID   = idKind{"database", "/databases/"}
	domainID     = idKind{"domain", "/ingresses/"}
)

type idOwner struct{ projectID, projectName, orgID, envID string }

func ownerOf(ctx context.Context, cl *api.Client, kind idKind, id string) (idOwner, error) {
	var m map[string]any
	if err := cl.GetJSON(ctx, kind.path+url.PathEscape(id), &m); err != nil {
		return idOwner{}, err
	}
	project, _ := m["project"].(map[string]any)
	o := idOwner{
		projectID:   pick(m, "projectId"),
		projectName: pick(project, "slug", "name"),
		orgID:       pick(project, "organizationId"),
		envID:       pick(m, "environmentId"),
	}
	if o.projectID == "" {
		o.projectID = pick(project, "id")
	}
	if o.orgID == "" && o.projectID != "" {
		p, err := resolveProject(ctx, cl, o.projectID)
		if err != nil {
			return idOwner{}, err
		}
		o.projectName, o.orgID = pick(p, "slug", "name"), str(p["organizationId"])
	}
	if o.projectName == "" {
		o.projectName = o.projectID
	}
	return o, nil
}

func idArg(cmd *cobra.Command, args []string) (idKind, string) {
	if f := cmd.Flags().Lookup("deployment"); f != nil && f.Value.String() != "" {
		return deploymentID, f.Value.String()
	}
	use := strings.Fields(cmd.Use)
	if len(use) < 2 || len(args) == 0 {
		return idKind{}, ""
	}
	switch strings.Trim(use[1], "<>[]") {
	case "deploymentId", "deployment-id":
		return deploymentID, args[0]
	case "dbId", "database-id":
		return databaseID, args[0]
	case "domain-id":
		return domainID, args[0]
	case "id":
		group := cmd
		for group.HasParent() && group.Parent().HasParent() {
			group = group.Parent()
		}
		switch group.Name() {
		case "deploy":
			return deploymentID, args[0]
		case "db":
			return databaseID, args[0]
		case "top":
			if db, _ := cmd.Flags().GetBool("db"); db {
				return databaseID, args[0]
			}
			return deploymentID, args[0]
		}
	}
	return idKind{}, ""
}

func checkIDScope(cmd *cobra.Command, args []string) error {
	if projectFlag == "" && orgFlag == "" {
		return nil
	}
	kind, id := idArg(cmd, args)
	if id == "" {
		return nil
	}
	cl, _, err := client()
	if err != nil {
		return err
	}
	owner, err := ownerOf(cmd.Context(), cl, kind, id)
	if err != nil {
		return err
	}
	if projectFlag != "" {
		p, err := resolveProject(cmd.Context(), cl, projectFlag)
		if err != nil {
			return err
		}
		if str(p["id"]) != owner.projectID {
			return &exitcode.UsageError{Err: fmt.Errorf("%s %s is in project %s, not --project %s", kind.name, id, owner.projectName, projectFlag)}
		}
	}
	if orgFlag != "" {
		o, err := resolveOrg(cmd.Context(), cl, orgFlag)
		if err != nil {
			return err
		}
		if str(o["id"]) != owner.orgID {
			return &exitcode.UsageError{Err: fmt.Errorf("%s %s is in project %s, which isn't in --org %s", kind.name, id, owner.projectName, orgFlag)}
		}
	}
	return nil
}

func orgForDeployment(ctx context.Context, cl *api.Client, cfg *config.Config, deployment string) (string, error) {
	if deployment == "" {
		return requireOrg(ctx, cl, cfg)
	}
	owner, err := ownerOf(ctx, cl, deploymentID, deployment)
	return owner.orgID, err
}

func projectForDeployment(ctx context.Context, cl *api.Client, cfg *config.Config, deployment string) (string, error) {
	if deployment == "" {
		return requireProject(ctx, cl, cfg)
	}
	owner, err := ownerOf(ctx, cl, deploymentID, deployment)
	return owner.projectID, err
}

func envForDeployment(ctx context.Context, cl *api.Client, deployment, explicit string) (map[string]any, error) {
	owner, err := ownerOf(ctx, cl, deploymentID, deployment)
	if err != nil {
		return nil, err
	}
	for _, v := range []string{explicit, envFlag, owner.envID} {
		if v != "" {
			return resolveEnv(ctx, cl, owner.projectID, v)
		}
	}
	return nil, fmt.Errorf("deployment %s has no environment: pass one by name", deployment)
}
