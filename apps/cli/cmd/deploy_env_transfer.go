package cmd

import (
	"net/http"
	"strings"

	"github.com/hackclub/orchard/cli/internal/output"
	"github.com/spf13/cobra"
)

func deployEnvCopyCmd() *cobra.Command {
	var overwrite bool
	c := &cobra.Command{
		Use:   "copy <from-id> <to-id>",
		Short: "Copy environment variables to another deployment, secrets included (pods restart)",
		Long: "Copies a deployment's environment variables to another one on the server. Values\n" +
			"never reach this machine: only key names are printed. Secrets stay secret.\n\n" +
			"Keys the target already has are left alone; --overwrite replaces them. A\n" +
			"${{shared.KEY}} or ${{resource.name.field}} reference is copied as a reference. A key is\n" +
			"skipped when it references a resource the target isn't connected to.\n\n" +
			"Only organization owners and admins can copy from a deployment, and they need\n" +
			"edit access to the target. An API token needs the exec scope. The copy is\n" +
			"recorded in the audit log.",
		Example: "  orchard deploy env copy <from-id> <to-id>\n" +
			"  orchard deploy env copy <from-id> <to-id> --overwrite",
		Args: cobra.ExactArgs(2),
		RunE: func(cmd *cobra.Command, args []string) error {
			cl, _, err := client()
			if err != nil {
				return err
			}
			body := map[string]any{"sourceDeploymentId": args[0]}
			if overwrite {
				body["overwrite"] = true
			}
			var raw map[string]any
			if err := cl.Send(cmd.Context(), http.MethodPost, deployPath(args[1], "env", "copy"), body, &raw); err != nil {
				return err
			}
			added, overwritten := envKeyNames(raw["added"]), envKeyNames(raw["overwritten"])
			if len(added)+len(overwritten) == 0 {
				output.Warnf("nothing was copied to %s", args[1])
			} else {
				output.Successf("copied %d env var(s) to %s (pods restart)", len(added)+len(overwritten), args[1])
			}
			if keys := envKeyNames(raw["skippedExisting"]); len(keys) > 0 {
				output.Warnf("already set on the target, left alone (--overwrite replaces them): %s", strings.Join(keys, ", "))
			}
			if keys := envKeyNames(raw["skippedUnconnected"]); len(keys) > 0 {
				output.Warnf("not copied, they reference a resource the target isn't connected to: %s", strings.Join(keys, ", "))
			}
			if keys := envKeyNames(raw["missingShared"]); len(keys) > 0 {
				output.Warnf("copied, but they reference a shared variable the target's environment doesn't have: %s", strings.Join(keys, ", "))
			}
			if fmtFlag() == output.FormatJSON {
				return emitDeployment(cmd.Context(), cl, args[1], raw)
			}
			rows := [][]string{}
			for _, k := range added {
				rows = append(rows, []string{k, "added"})
			}
			for _, k := range overwritten {
				rows = append(rows, []string{k, "overwritten"})
			}
			if len(rows) > 0 {
				output.Table([]string{"key", "result"}, rows)
			}
			return nil
		},
	}
	c.Flags().BoolVar(&overwrite, "overwrite", false, "replace keys the target already has")
	return c
}

func envKeyNames(v any) []string {
	list, _ := v.([]any)
	names := make([]string, 0, len(list))
	for _, item := range list {
		names = append(names, str(item))
	}
	return names
}
