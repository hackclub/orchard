package cmd

import (
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"

	"github.com/hackclub/orchard/cli/internal/exitcode"
	"github.com/hackclub/orchard/cli/internal/output"
	"github.com/spf13/cobra"
)

const dbNoUndo = "If it has no backup storage, this can't be undone."

func isPostgresURL(v string) bool {
	return strings.HasPrefix(v, "postgres://") || strings.HasPrefix(v, "postgresql://")
}

func dbCopySource(arg string, stdin io.Reader) (key, value string, err error) {
	if arg == "-" {
		data, err := io.ReadAll(stdin)
		if err != nil {
			return "", "", err
		}
		arg = strings.TrimSpace(string(data))
		if !isPostgresURL(arg) {
			return "", "", &exitcode.UsageError{Err: errors.New("stdin has to hold a postgres:// URL")}
		}
	}
	if isPostgresURL(arg) {
		return "sourceUrl", arg, nil
	}
	if strings.Contains(arg, "://") {
		return "", "", &exitcode.UsageError{Err: errors.New("the source has to be a postgres:// URL or a database id")}
	}
	return "sourceDatabaseId", arg, nil
}

func dbCopyCmd() *cobra.Command {
	var (
		exclude []string
		verify  bool
		replace bool
		wait    *bool
		timeout *time.Duration
	)
	c := &cobra.Command{
		Use:   "copy <source> <target-dbid>",
		Short: "Copy data into an existing database from another one or from a postgres:// URL",
		Long: `Copy the schema and data of a source into an existing Orchard database.

The source is the id of another Orchard database or a postgres:// URL. Pass - to read the
URL from stdin, which keeps its password out of your shell history. Copying from an Orchard
database needs edit access to both. The copy runs inside the cluster and never needs public
access. Both databases must be on the same cluster.

The restore is one transaction: until it commits, the target keeps its old data, and a copy
that fails changes none of it. Extensions the source uses are installed on the target first.

--exclude-table-data creates matching tables but leaves them empty. Repeat it for several
patterns. A pattern is table or schema.table, * and ? are wildcards, and a pattern without a
schema matches tables in every schema. Quote patterns so your shell doesn't expand them.

--verify-counts compares the row count of every copied table afterwards, waits for the
result, and exits 1 naming the tables that differ. Tables whose data was excluded are left
out. Writes to the source during the copy cause differences, so stop the apps that write to
it first.

--replace deletes everything in the target as part of the same transaction. When the
database has backup storage, Orchard first takes a checkpoint and waits up to 5 minutes for
it to reach that storage. It deletes nothing if that fails, or if there is no completed
backup to restore from. Without backup storage the delete can't be undone. It is refused
while deletion protection is on.`,
		Example: `  orchard db copy <source-dbid> <target-dbid> --verify-counts
  orchard db copy - <target-dbid> --exclude-table-data 'solid_queue_*' --wait < url.txt
  orchard db copy <source-dbid> <target-dbid> --replace --verify-counts --timeout 1h -y`,
		Args: cobra.ExactArgs(2),
		RunE: func(cmd *cobra.Command, args []string) error {
			key, source, err := dbCopySource(args[0], cmd.InOrStdin())
			if err != nil {
				return err
			}
			if replace {
				if err := output.Confirm(fmt.Sprintf("copy into database %s: this DELETES everything in it first. %s", args[1], dbNoUndo), yesFlag); err != nil {
					return err
				}
			}
			cl, _, err := client()
			if err != nil {
				return err
			}
			body := map[string]any{key: source}
			if len(exclude) > 0 {
				body["excludeTableData"] = exclude
			}
			if verify {
				body["verifyCounts"] = true
			}
			if replace {
				body["replace"] = true
			}
			var op map[string]any
			if err := cl.Send(cmd.Context(), http.MethodPost, "/databases/"+url.PathEscape(args[1])+"/copy", body, &op); err != nil {
				return err
			}
			return dbFinishOperation(cmd.Context(), cl, op, "copy", *wait || verify, *timeout)
		},
	}
	c.Flags().StringArrayVar(&exclude, "exclude-table-data", nil, "leave tables matching this pattern empty (repeatable)")
	c.Flags().BoolVar(&verify, "verify-counts", false, "compare row counts afterwards and exit 1 if they differ (implies --wait)")
	c.Flags().BoolVar(&replace, "replace", false, "delete everything in the target first")
	wait, timeout = addWaitFlags(c)
	return c
}

func dbResetCmd() *cobra.Command {
	var (
		wait    bool
		timeout time.Duration
	)
	c := &cobra.Command{
		Use:   "reset <id>",
		Short: "Delete everything in a database but keep the database itself",
		Long: `Delete every table, view, function, type and schema the database's role owns. The
database, its password, settings, backups and extensions stay.

When the database has backup storage, Orchard first takes a checkpoint and waits up to 5
minutes for it to reach that storage, so you can go back with
` + "`orchard db checkpoint restore <checkpointId>`" + `. It deletes nothing if that fails, or if there
is no completed backup to restore from. Without backup storage the delete can't be undone.

It is refused while deletion protection is on. Stop the apps that use the database first: the reset fails if it can't lock the tables.`,
		Args: cobra.ExactArgs(1),
		RunE: func(cmd *cobra.Command, args []string) error {
			if err := output.Confirm(fmt.Sprintf("reset database %s: this DELETES everything in it. %s", args[0], dbNoUndo), yesFlag); err != nil {
				return err
			}
			cl, _, err := client()
			if err != nil {
				return err
			}
			var op map[string]any
			if err := cl.Send(cmd.Context(), http.MethodPost, "/databases/"+url.PathEscape(args[0])+"/reset", nil, &op); err != nil {
				return err
			}
			return dbFinishOperation(cmd.Context(), cl, op, "reset", wait, timeout)
		},
	}
	c.Flags().BoolVar(&wait, "wait", true, "wait for the reset to finish; --wait=false returns at once")
	c.Flags().DurationVar(&timeout, "timeout", 20*time.Minute, "give up waiting after this long (exit 8)")
	return c
}

func dbCheckpointLine(op, result map[string]any) string {
	kind := pick(op, "kind")
	request, _ := op["request"].(map[string]any)
	replaced, _ := request["replace"].(bool)
	if kind != "reset" && !(kind == "copy" && replaced) {
		return ""
	}
	if id := pick(result, "checkpointId"); id != "" {
		return id + " (go back with `orchard db checkpoint restore " + id + "`)"
	}
	if pick(op, "status") != "succeeded" {
		return ""
	}
	return "none taken, so this can't be undone from a checkpoint"
}
