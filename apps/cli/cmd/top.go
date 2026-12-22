package cmd

import (
	"errors"

	"github.com/hackclub/orchard/cli/internal/output"
	"github.com/hackclub/orchard/cli/internal/tui"
	"github.com/spf13/cobra"
)

func topCmd() *cobra.Command {
	var db, once bool
	c := &cobra.Command{
		Use:     "top <id>",
		GroupID: groupCore,
		Short:   "Live pods, resources and traffic for one app, or one database with --db",
		Args:    cobra.ExactArgs(1),
		RunE: func(cmd *cobra.Command, args []string) error {
			cl, _, err := client()
			if err != nil {
				return err
			}
			if once || !output.IsTTY() {
				if !once && !output.IsTTY() {
					return errors.New("top requires an interactive terminal; pass --once for a single snapshot")
				}
				text, err := tui.RenderTopOnce(cl, args[0], db, 120, 30)
				if err != nil {
					return err
				}
				output.Println(output.SanitizeStyled(text))
				return nil
			}
			kind := deploymentID
			if db {
				kind = databaseID
			}
			owner, err := ownerOf(cmd.Context(), cl, kind, args[0])
			if err != nil {
				return err
			}
			return tui.RunTop(cl, args[0], db, owner.orgID)
		},
	}
	c.Flags().BoolVar(&db, "db", false, "the id is a database")
	c.Flags().BoolVar(&once, "once", false, "print one snapshot and exit")
	return c
}
