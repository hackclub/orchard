package cmd

import (
	"strings"

	"github.com/hackclub/orchard/cli/internal/exitcode"
	"github.com/hackclub/orchard/cli/internal/output"
	"github.com/spf13/cobra"
)

func deployEnvCheckCmd() *cobra.Command {
	var live bool
	c := &cobra.Command{
		Use:   "check <id>",
		Short: "Check that the running pods have every configured variable, by name",
		Long: "check compares the variable names configured in Orchard with the names in the\n" +
			"spec of each running pod. It never reads or prints a value, so it can't tell\n" +
			"that a value is out of date. Variables Orchard adds itself are listed apart and\n" +
			"don't count as a difference. Variables built into the image aren't visible.\n\n" +
			"Exits with code 11 when the names differ or no pod has started.",
		Args: cobra.ExactArgs(1),
		RunE: func(cmd *cobra.Command, args []string) error {
			cl, _, err := client()
			if err != nil {
				return err
			}
			path := deployPath(args[0], "env", "check")
			if live {
				path += "?live=1"
			}
			var report map[string]any
			if err := cl.GetJSON(cmd.Context(), path, &report); err != nil {
				return err
			}
			if fmtFlag() == output.FormatJSON {
				if err := output.JSON(report); err != nil {
					return err
				}
			} else {
				renderDeployEnvCheck(report)
			}
			if str(report["state"]) != "match" {
				return exitcode.ErrChecksFailed
			}
			return nil
		},
	}
	c.Flags().BoolVar(&live, "live", false, "read the pods from the cluster instead of Orchard's copy of its state")
	return c
}

func renderDeployEnvCheck(report map[string]any) {
	pairs := [][2]string{{"state", strings.ReplaceAll(str(report["state"]), "_", " ")}}
	for _, row := range [][2]string{
		{"missing from pods", "missing"},
		{"not configured", "unexpected"},
		{"added by Orchard", "injected"},
		{"build only", "buildOnly"},
		{"other sources", "otherSources"},
	} {
		if names := joinStrings(report[row[1]]); names != "" {
			pairs = append(pairs, [2]string{row[0], names})
		}
	}
	output.KV(pairs)
	rows := [][]string{}
	for _, pod := range asList(report["pods"]) {
		rows = append(rows, []string{pick(pod, "name"), joinStrings(pod["missing"]), joinStrings(pod["unexpected"])})
	}
	for _, pod := range asList(report["notStarted"]) {
		reason := pick(pod, "reason")
		if reason == "" {
			reason = "waiting"
		}
		rows = append(rows, []string{pick(pod, "name"), output.Dim("not started: " + reason), ""})
	}
	if len(rows) > 0 {
		output.Table([]string{"pod", "missing", "not configured"}, rows)
	}
}
