package cmd

import (
	"errors"
	"net/http"
	"strings"
	"time"

	"github.com/hackclub/orchard/cli/internal/api"
	"github.com/hackclub/orchard/cli/internal/output"
	"github.com/spf13/cobra"
)

func importCmd() *cobra.Command {
	var name string
	var port int
	var wait *bool
	var timeout *time.Duration
	c := &cobra.Command{
		Use:     "import <owner/repo[#branch] | url>",
		GroupID: groupCore,
		Short:   "Import a GitHub repo and deploy it",
		Long: "Creates a project named after the repo, detects how to build it (Dockerfile\n" +
			"or automatic), starts the first build, and attaches a protected URL.\n" +
			"A public repo needs no GitHub App. Auto-deploy comes on when the App covers\n" +
			"the repo. The organization comes from --org or the saved context.",
		Args: cobra.ExactArgs(1),
		RunE: func(cmd *cobra.Command, args []string) error {
			cl, cfg, err := client()
			if err != nil {
				return err
			}
			orgID, err := requireOrg(cmd.Context(), cl, cfg)
			if err != nil {
				return err
			}

			repo, branch, _ := strings.Cut(args[0], "#")
			if repo == "" {
				return errors.New("expected owner/repo[#branch] or a repository URL")
			}
			body := map[string]any{"organizationId": orgID, "repoUrl": repo}
			if branch != "" {
				body["branch"] = branch
			}
			overrides := map[string]any{}
			if name != "" {
				overrides["name"] = name
			}
			if port > 0 {
				overrides["port"] = port
			}
			if len(overrides) > 0 {
				body["overrides"] = overrides
			}

			var raw map[string]any
			if err := cl.Send(cmd.Context(), http.MethodPost, "/projects/import", body, &raw); err != nil {
				return err
			}

			output.Successf("imported %s as project %s", repo, str(raw["projectSlug"]))
			if fw := str(raw["framework"]); fw != "" {
				output.Warnf("detected %s (%s build)", fw, str(raw["buildType"]))
			}
			if u := str(raw["url"]); u != "" {
				output.Successf("will be live at %s (visible to your organization until made public)", u)
			}
			id := str(raw["deploymentId"])
			if enabled, known := raw["autoDeployEnabled"].(bool); known && !enabled {
				output.Warnf("auto-deploy is off because the GitHub App doesn't cover this repo; rebuild with `orchard deploy rebuild %s`", id)
			}
			if !*wait || id == "" {
				return emitJSON(withID(raw, id))
			}
			r, werr := waitRollout(cmd.Context(), cl, id, api.RolloutPin{}, *timeout, deployWaitBuild(id))
			if fmtFlag() == output.FormatJSON {
				merged := withID(raw, id).(map[string]any)
				if err := output.JSON(mergeRollout(cmd.Context(), cl, merged, r)); err != nil && werr == nil {
					werr = err
				}
			}
			if werr != nil {
				return werr
			}
			printDeployFollowUp(cmd.Context(), cl, cfg.APIURL, id, r)
			return nil
		},
	}
	c.Flags().StringVar(&name, "name", "", "override the project/deployment name (default: repo name)")
	c.Flags().IntVar(&port, "port", 0, "override the detected port")
	wait, timeout = addWaitFlags(c)
	return c
}
