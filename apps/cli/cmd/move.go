package cmd

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"strings"
	"time"

	"github.com/hackclub/orchard/cli/internal/api"
	"github.com/hackclub/orchard/cli/internal/output"
	"github.com/spf13/cobra"
)

func stringSlice(v any) []string {
	list, ok := v.([]any)
	if !ok {
		return nil
	}
	out := make([]string, 0, len(list))
	for _, item := range list {
		if s := str(item); s != "" {
			out = append(out, s)
		}
	}
	return out
}

func nestedName(m map[string]any, key string) string {
	sub, ok := m[key].(map[string]any)
	if !ok {
		return ""
	}
	name := str(sub["name"])
	if slug := str(sub["slug"]); slug != "" && slug != name {
		return fmt.Sprintf("%s (%s)", name, slug)
	}
	return name
}

func renderMovePreview(preview map[string]any) error {
	if fmtFlag() == output.FormatJSON {
		return output.JSON(preview)
	}

	res, _ := preview["resource"].(map[string]any)
	pairs := [][2]string{
		{"resource", fmt.Sprintf("%s (%s)", str(res["name"]), str(res["type"]))},
		{"from", nestedName(preview, "sourceProject")},
		{"to", nestedName(preview, "destinationProject")},
	}
	if srcEnv := nestedName(preview, "sourceEnvironment"); srcEnv != "" {
		pairs = append(pairs, [2]string{"from env", srcEnv})
	}
	if destEnv := nestedName(preview, "destinationEnvironment"); destEnv != "" {
		pairs = append(pairs, [2]string{"to env", destEnv})
	}
	if destDep, ok := preview["destinationDeployment"].(map[string]any); ok {
		target := str(destDep["name"])
		if svc := str(destDep["serviceName"]); svc != "" {
			if port := str(destDep["servicePort"]); port != "" {
				target = fmt.Sprintf("%s (%s:%s)", target, svc, port)
			}
		}
		pairs = append(pairs, [2]string{"target app", target})
	} else if proposed := str(preview["proposedName"]); proposed != "" {
		pairs = append(pairs, [2]string{"name", proposed})
	}
	output.KV(pairs)

	if items := asList(preview["items"]); len(items) > 0 {
		rows := make([][]string, 0, len(items))
		for _, item := range items {
			rows = append(rows, []string{
				pick(item, "kind"),
				pick(item, "label"),
				pick(item, "detail"),
			})
		}
		output.Table([]string{"will move", "item", "detail"}, rows)
	}

	for _, w := range asList(preview["warnings"]) {
		output.Warnf("%s: %s", str(w["title"]), str(w["detail"]))
	}

	for _, b := range stringSlice(preview["blockers"]) {
		output.Errorf("cannot move: %s", b)
	}
	return nil
}

func resolveDestinationArgs(
	ctx context.Context,
	cl *api.Client,
	toProject, toEnv string,
) (string, string, error) {
	proj, err := resolveProject(ctx, cl, toProject)
	if err != nil {
		return "", "", err
	}
	destProjectID := str(proj["id"])
	destEnvID := ""
	if toEnv != "" {
		env, err := resolveEnv(ctx, cl, destProjectID, toEnv)
		if err != nil {
			return "", "", err
		}
		destEnvID = str(env["id"])
	}
	return destProjectID, destEnvID, nil
}

func previewMoveQuery(destProjectID, destEnvID, name string) string {
	q := url.Values{}
	q.Set("destinationProjectId", destProjectID)
	if destEnvID != "" {
		q.Set("destinationEnvironmentId", destEnvID)
	}
	if name != "" {
		q.Set("name", name)
	}
	return "?" + q.Encode()
}

func moveBody(destProjectID, destEnvID, name string) map[string]any {
	body := map[string]any{"destinationProjectId": destProjectID}
	if destEnvID != "" {
		body["destinationEnvironmentId"] = destEnvID
	}
	if name != "" {
		body["name"] = name
	}
	return body
}

func confirmAndCheckBlockers(preview map[string]any, prompt string) error {
	blockers := stringSlice(preview["blockers"])
	if len(blockers) > 0 {
		if fmtFlag() == output.FormatJSON {
			_ = output.JSON(preview)
		} else {
			for _, b := range blockers {
				output.Errorf("cannot move: %s", b)
			}
		}
		return errors.New(strings.Join(blockers, "; "))
	}
	if fmtFlag() != output.FormatJSON {
		for _, w := range asList(preview["warnings"]) {
			output.Warnf("%s: %s", str(w["title"]), str(w["detail"]))
		}
	}
	return output.Confirm(prompt, yesFlag)
}

func movePending(kind string, preview map[string]any) {
	output.Successf(
		"moving %s %s to %s: it keeps running where it is until the new copy is ready",
		kind,
		str(preview["proposedName"]),
		nestedName(preview, "destinationProject"),
	)
}

func deployMoveCmd() *cobra.Command {
	var toProject, toEnv, name string
	var dryRun bool
	c := &cobra.Command{
		Use:   "move <deployment-id>",
		Short: "Move a deployment to another project in the same organization",
		Long: "Move a deployment to another project (or environment) within the same organization.\n\n" +
			"Keeps environment variables (including secrets), resources, health checks,\n" +
			"auto-deploy settings, build source and branch, domains (without a routing gap),\n" +
			"and copies the registry credential its image needs. The old copy keeps running\n" +
			"until the new one is ready. Use --dry-run to inspect everything that will move\n" +
			"and any blockers first.",
		Args: cobra.ExactArgs(1),
		RunE: func(cmd *cobra.Command, args []string) error {
			cl, _, err := client()
			if err != nil {
				return err
			}
			destProjectID, destEnvID, err := resolveDestinationArgs(cmd.Context(), cl, toProject, toEnv)
			if err != nil {
				return err
			}
			base := "/deployments/" + url.PathEscape(args[0]) + "/move"
			var preview map[string]any
			if err := cl.GetJSON(cmd.Context(), base+"/preview"+previewMoveQuery(destProjectID, destEnvID, name), &preview); err != nil {
				return err
			}
			if dryRun {
				return renderMovePreview(preview)
			}
			prompt := fmt.Sprintf("move deployment %s to %s?", str(preview["proposedName"]), nestedName(preview, "destinationProject"))
			if err := confirmAndCheckBlockers(preview, prompt); err != nil {
				return err
			}
			var res map[string]any
			if err := cl.Send(cmd.Context(), http.MethodPost, base, moveBody(destProjectID, destEnvID, name), &res); err != nil {
				return err
			}
			if fmtFlag() == output.FormatJSON {
				return emitDeployment(cmd.Context(), cl, args[0], res)
			}
			if res["pending"] == true {
				movePending("deployment", preview)
				return nil
			}
			output.Successf("moved deployment %s to %s (%s)", pick(res, "name"), pick(res, "projectSlug", "projectId"), pick(res, "namespace"))
			if copied := stringSlice(res["copiedRegistryCredentials"]); len(copied) > 0 {
				output.Successf("copied registry credentials: %s", strings.Join(copied, ", "))
			}
			return nil
		},
	}
	c.Flags().StringVar(&toProject, "to-project", "", "destination project id or slug")
	c.Flags().StringVar(&toEnv, "to-env", "", "destination environment id, name, or slug")
	c.Flags().StringVar(&name, "name", "", "new deployment name in the destination project")
	c.Flags().BoolVar(&dryRun, "dry-run", false, "show what would move and any blockers without moving")
	_ = c.MarkFlagRequired("to-project")
	return c
}

func dbMoveCmd() *cobra.Command {
	var toProject, toEnv, name string
	var dryRun, wait bool
	var timeout time.Duration
	c := &cobra.Command{
		Use:   "move <database-id>",
		Short: "Move a database to another project in the same organization",
		Long: "Move a database to another project (or environment) within the same organization.\n\n" +
			"The database is read-only while it is copied, and the old copy is kept, stopped,\n" +
			"for 24 hours. Keeps extensions and storage size. Updates DATABASE_URL on every\n" +
			"bound deployment to the new direct host and reports any deployments whose\n" +
			"hardcoded environment variables still point at the old host. Use --dry-run to\n" +
			"preview or --wait to follow the move operation until cutover completes.",
		Args: cobra.ExactArgs(1),
		RunE: func(cmd *cobra.Command, args []string) error {
			cl, _, err := client()
			if err != nil {
				return err
			}
			destProjectID, destEnvID, err := resolveDestinationArgs(cmd.Context(), cl, toProject, toEnv)
			if err != nil {
				return err
			}
			base := "/databases/" + url.PathEscape(args[0]) + "/move"
			var preview map[string]any
			if err := cl.GetJSON(cmd.Context(), base+"/preview"+previewMoveQuery(destProjectID, destEnvID, name), &preview); err != nil {
				return err
			}
			if dryRun {
				return renderMovePreview(preview)
			}
			prompt := fmt.Sprintf("move database %s to %s?", str(preview["proposedName"]), nestedName(preview, "destinationProject"))
			if err := confirmAndCheckBlockers(preview, prompt); err != nil {
				return err
			}
			var op map[string]any
			if err := cl.Send(cmd.Context(), http.MethodPost, base, moveBody(destProjectID, destEnvID, name), &op); err != nil {
				return err
			}
			opID := str(op["id"])
			status := str(op["status"])
			var waitErr error
			if wait && opID != "" && status != "succeeded" {
				var final map[string]any
				if final, waitErr = dbWaitOperation(cmd.Context(), cl, opID, timeout); final != nil {
					op = final
				}
			}
			if fmtFlag() == output.FormatJSON {
				if jerr := output.JSON(op); jerr != nil {
					return jerr
				}
				return waitErr
			}
			if waitErr != nil {
				dbRenderOperation(op)
				return waitErr
			}
			if str(op["status"]) == "succeeded" {
				output.Successf("moved database to %s", nestedName(preview, "destinationProject"))
				if result, ok := op["result"].(map[string]any); ok {
					if host := str(result["host"]); host != "" {
						output.KV([][2]string{{"new host", host}})
					}
					if updated := asList(result["updatedDeployments"]); len(updated) > 0 {
						names := make([]string, 0, len(updated))
						for _, d := range updated {
							names = append(names, str(d["name"]))
						}
						output.Successf("updated DATABASE_URL on bound apps: %s", strings.Join(names, ", "))
					}
					for _, stale := range asList(result["staleDeployments"]) {
						keys := stringSlice(stale["envKeys"])
						output.Warnf(
							"%s (%s) still points at the old host in %s",
							str(stale["name"]),
							str(stale["projectName"]),
							strings.Join(keys, ", "),
						)
					}
				}
			} else {
				output.Successf("database move started (operation %s, status %s)", opID, str(op["status"]))
				if !wait {
					fmt.Fprintf(cmd.ErrOrStderr(), "run `orchard db ops get %s --wait` to follow progress\n", opID)
				}
			}
			return nil
		},
	}
	c.Flags().StringVar(&toProject, "to-project", "", "destination project id or slug")
	c.Flags().StringVar(&toEnv, "to-env", "", "destination environment id, name, or slug")
	c.Flags().StringVar(&name, "name", "", "new database name in the destination project")
	c.Flags().BoolVar(&dryRun, "dry-run", false, "show what would move and any blockers without moving")
	c.Flags().BoolVar(&wait, "wait", false, "wait for the database move to finish")
	c.Flags().DurationVar(&timeout, "timeout", 30*time.Minute, "how long --wait polls before giving up")
	_ = c.MarkFlagRequired("to-project")
	return c
}

func jobMoveCmd() *cobra.Command {
	var toProject, name string
	var dryRun bool
	c := &cobra.Command{
		Use:   "move <job-id>",
		Short: "Move a scheduled job to another project in the same organization",
		Long: "Move a scheduled job to another project within the same organization.\n\n" +
			"Recreates its CronJob in the destination namespace and removes it from the\n" +
			"source namespace. Use --dry-run to preview what would move and any blockers.",
		Args: cobra.ExactArgs(1),
		RunE: func(cmd *cobra.Command, args []string) error {
			cl, _, err := client()
			if err != nil {
				return err
			}
			destProjectID, _, err := resolveDestinationArgs(cmd.Context(), cl, toProject, "")
			if err != nil {
				return err
			}
			base := jobPath(args[0], "move")
			var preview map[string]any
			if err := cl.GetJSON(cmd.Context(), base+"/preview"+previewMoveQuery(destProjectID, "", name), &preview); err != nil {
				return err
			}
			if dryRun {
				return renderMovePreview(preview)
			}
			prompt := fmt.Sprintf("move job %s to %s?", str(preview["proposedName"]), nestedName(preview, "destinationProject"))
			if err := confirmAndCheckBlockers(preview, prompt); err != nil {
				return err
			}
			var res map[string]any
			if err := cl.Send(cmd.Context(), http.MethodPost, base, moveBody(destProjectID, "", name), &res); err != nil {
				return err
			}
			if fmtFlag() == output.FormatJSON {
				return output.JSON(withID(res, args[0]))
			}
			output.Successf("moved job %s to %s", pick(res, "name"), pick(res, "projectSlug", "projectId"))
			return nil
		},
	}
	c.Flags().StringVar(&toProject, "to-project", "", "destination project id or slug")
	c.Flags().StringVar(&name, "name", "", "new job name in the destination project")
	c.Flags().BoolVar(&dryRun, "dry-run", false, "show what would move and any blockers without moving")
	_ = c.MarkFlagRequired("to-project")
	return c
}

func composeMoveCmd() *cobra.Command {
	var toProject, toEnv, name string
	var dryRun bool
	c := &cobra.Command{
		Use:   "move <stack-id>",
		Short: "Move a compose stack and its deployments to another project",
		Long: "Move a compose stack together with all of its child deployments to another\n" +
			"project (or environment) within the same organization. Use --dry-run to preview.",
		Args: cobra.ExactArgs(1),
		RunE: func(cmd *cobra.Command, args []string) error {
			cl, _, err := client()
			if err != nil {
				return err
			}
			destProjectID, destEnvID, err := resolveDestinationArgs(cmd.Context(), cl, toProject, toEnv)
			if err != nil {
				return err
			}
			base := composeStackPath(args[0], "move")
			var preview map[string]any
			if err := cl.GetJSON(cmd.Context(), base+"/preview"+previewMoveQuery(destProjectID, destEnvID, name), &preview); err != nil {
				return err
			}
			if dryRun {
				return renderMovePreview(preview)
			}
			prompt := fmt.Sprintf("move compose stack %s to %s?", str(preview["proposedName"]), nestedName(preview, "destinationProject"))
			if err := confirmAndCheckBlockers(preview, prompt); err != nil {
				return err
			}
			var res map[string]any
			if err := cl.Send(cmd.Context(), http.MethodPost, base, moveBody(destProjectID, destEnvID, name), &res); err != nil {
				return err
			}
			if fmtFlag() == output.FormatJSON {
				return emitWithStatus(cmd.Context(), cl, composeStackPath(args[0]), args[0], res)
			}
			if res["pending"] == true {
				movePending("compose stack", preview)
				return nil
			}
			output.Successf("moved compose stack %s to %s (%s deployments)", pick(res, "name"), pick(res, "projectSlug", "projectId"), pick(res, "movedDeployments"))
			return nil
		},
	}
	c.Flags().StringVar(&toProject, "to-project", "", "destination project id or slug")
	c.Flags().StringVar(&toEnv, "to-env", "", "destination environment id, name, or slug")
	c.Flags().StringVar(&name, "name", "", "new compose stack name in the destination project")
	c.Flags().BoolVar(&dryRun, "dry-run", false, "show what would move and any blockers without moving")
	_ = c.MarkFlagRequired("to-project")
	return c
}

func domainMoveCmd() *cobra.Command {
	var toDeployment, serviceID string
	var servicePort int
	var dryRun bool
	c := &cobra.Command{
		Use:   "move <domain-id>",
		Short: "Move a domain atomically to another deployment",
		Long: "Move a domain to another deployment within the same organization with no\n" +
			"routing gap. Preserves TLS certificates and access protection. Use --dry-run\n" +
			"to preview the cutover and any blockers.",
		Args: cobra.ExactArgs(1),
		RunE: func(cmd *cobra.Command, args []string) error {
			cl, _, err := client()
			if err != nil {
				return err
			}
			base := "/ingresses/" + url.PathEscape(args[0]) + "/move"
			q := url.Values{}
			q.Set("destinationDeploymentId", toDeployment)
			if serviceID != "" {
				q.Set("serviceId", serviceID)
			}
			if cmd.Flags().Changed("service-port") {
				q.Set("servicePort", fmt.Sprintf("%d", servicePort))
			}
			var preview map[string]any
			if err := cl.GetJSON(cmd.Context(), base+"/preview?"+q.Encode(), &preview); err != nil {
				return err
			}
			if dryRun {
				return renderMovePreview(preview)
			}
			prompt := fmt.Sprintf("move domain %s to %s?", str(preview["proposedName"]), nestedName(preview, "destinationDeployment"))
			if err := confirmAndCheckBlockers(preview, prompt); err != nil {
				return err
			}
			body := map[string]any{"destinationDeploymentId": toDeployment}
			if serviceID != "" {
				body["serviceId"] = serviceID
			}
			if cmd.Flags().Changed("service-port") {
				body["servicePort"] = servicePort
			}
			var res map[string]any
			if err := cl.Send(cmd.Context(), http.MethodPost, base, body, &res); err != nil {
				return err
			}
			if fmtFlag() == output.FormatJSON {
				return output.JSON(withID(res, args[0]))
			}
			output.Successf("moved domain %s to deployment %s", pick(res, "host"), pick(res, "deploymentId"))
			return nil
		},
	}
	c.Flags().StringVar(&toDeployment, "to-deployment", "", "destination deployment id")
	c.Flags().StringVar(&serviceID, "service", "", "destination service id (defaults to primary service)")
	c.Flags().IntVar(&servicePort, "service-port", 0, "destination service port (defaults to service's primary port)")
	c.Flags().BoolVar(&dryRun, "dry-run", false, "show what would move and any blockers without moving")
	_ = c.MarkFlagRequired("to-deployment")
	return c
}
