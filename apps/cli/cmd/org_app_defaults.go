package cmd

import (
	"errors"
	"net/http"
	"net/url"

	"github.com/hackclub/orchard/cli/internal/output"
	"github.com/spf13/cobra"
)

func orgAppDefaultsCmd() *cobra.Command {
	c := &cobra.Command{
		Use:   "app-defaults",
		Short: "Manage the CPU and memory new apps start with in the scoped organization",
		Long: `Manage the CPU and memory new apps start with in the scoped organization.

An app created without its own CPU or memory gets these. Apps that already exist
keep what they have, and so do databases, compose stacks and templates, which
set their own sizes. Changing them needs organization owner or admin access.`,
	}
	c.AddCommand(orgAppDefaultsGetCmd(), orgAppDefaultsSetCmd())
	return c
}

func orgAppDefaultsRender(orgID string, org map[string]any) error {
	cpu, memory := org["newAppCpuMilli"], deployNormalizeMem(org["newAppMemoryBytes"])
	if fmtFlag() == output.FormatJSON {
		return emitChange(orgID, map[string]any{"newAppCpuMilli": cpu, "newAppMemoryBytes": memory})
	}
	pairs := [][2]string{{"cpu", "(not set)"}, {"memory", "(not set)"}}
	if cpu != nil {
		pairs[0][1] = quotaCPU(cpu)
	}
	switch m := memory.(type) {
	case int64:
		pairs[1][1] = quotaMem(float64(m))
	case float64:
		pairs[1][1] = quotaMem(m)
	}
	output.KV(pairs)
	return nil
}

func orgAppDefaultsGetCmd() *cobra.Command {
	return &cobra.Command{
		Use:   "get",
		Short: "Show the CPU and memory new apps start with",
		Args:  cobra.NoArgs,
		RunE: func(cmd *cobra.Command, args []string) error {
			cl, cfg, err := client()
			if err != nil {
				return err
			}
			orgID, err := requireOrg(cmd.Context(), cl, cfg)
			if err != nil {
				return err
			}
			var org map[string]any
			if err := cl.GetJSON(cmd.Context(), "/organizations/"+url.PathEscape(orgID), &org); err != nil {
				return err
			}
			return orgAppDefaultsRender(orgID, org)
		},
	}
}

func orgAppDefaultsSetCmd() *cobra.Command {
	var cpu int
	var memory string
	c := &cobra.Command{
		Use:     "set",
		Short:   "Change the CPU and memory new apps start with (0 clears)",
		Example: "  orchard org app-defaults set --memory 1Gi --cpu 500",
		Args:    cobra.NoArgs,
		RunE: func(cmd *cobra.Command, args []string) error {
			body := map[string]any{}
			if cmd.Flags().Changed("cpu") {
				body["newAppCpuMilli"] = cpu
				if cpu == 0 {
					body["newAppCpuMilli"] = nil
				}
			}
			if cmd.Flags().Changed("memory") {
				if memory == "" || memory == "0" {
					body["newAppMemoryBytes"] = nil
				} else {
					b, err := dbParseMemory(memory)
					if err != nil {
						return err
					}
					body["newAppMemoryBytes"] = b
				}
			}
			if len(body) == 0 {
				return errors.New("pass --cpu and/or --memory")
			}
			cl, cfg, err := client()
			if err != nil {
				return err
			}
			orgID, err := requireOrg(cmd.Context(), cl, cfg)
			if err != nil {
				return err
			}
			var org map[string]any
			if err := cl.Send(cmd.Context(), http.MethodPatch, "/organizations/"+url.PathEscape(orgID), body, &org); err != nil {
				return err
			}
			output.Successf("updated the defaults for new apps; existing apps keep their size")
			return orgAppDefaultsRender(orgID, org)
		},
	}
	c.Flags().IntVar(&cpu, "cpu", 0, "CPU in millicores, e.g. 500 (0 clears)")
	c.Flags().StringVar(&memory, "memory", "", `memory in bytes or with unit, e.g. "1Gi" (0 clears)`)
	return c
}
