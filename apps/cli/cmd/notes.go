package cmd

import (
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"strings"
	"unicode/utf8"

	"github.com/hackclub/orchard/cli/internal/exitcode"
	"github.com/hackclub/orchard/cli/internal/output"
	"github.com/spf13/cobra"
)

const notesMax = 20000

type notesTarget struct {
	noun string
	path func(id string, rest ...string) string
}

func notesCmd(t notesTarget) *cobra.Command {
	c := &cobra.Command{
		Use:   "notes",
		Short: fmt.Sprintf("Read or replace the notes on a %s", t.noun),
		Long: fmt.Sprintf(`Free-text notes on a %s: how it is deployed, who owns it, quirks,
runbooks, anything people or agents working on it should know.`, t.noun),
	}
	c.AddCommand(notesGetCmd(t), notesSetCmd(t))
	return c
}

func notesGetCmd(t notesTarget) *cobra.Command {
	return &cobra.Command{
		Use:   "get <id>",
		Short: fmt.Sprintf("Print the notes on a %s", t.noun),
		Args:  cobra.ExactArgs(1),
		RunE: func(cmd *cobra.Command, args []string) error {
			cl, _, err := client()
			if err != nil {
				return err
			}
			var raw map[string]any
			if err := cl.GetJSON(cmd.Context(), t.path(args[0]), &raw); err != nil {
				return err
			}
			notes, _ := raw["notes"].(string)
			if fmtFlag() == output.FormatJSON {
				var v any
				if notes != "" {
					v = notes
				}
				return output.JSON(map[string]any{"id": raw["id"], "notes": v})
			}
			if notes == "" {
				fmt.Fprintln(os.Stderr, output.Dim("no notes"))
				return nil
			}
			fmt.Println(output.Sanitize(notes))
			return nil
		},
	}
}

func readNotes(args []string, file string, clear bool) (string, error) {
	sources := 0
	if len(args) > 1 {
		sources++
	}
	if file != "" {
		sources++
	}
	if clear {
		sources++
	}
	if sources != 1 {
		return "", &exitcode.UsageError{Err: errors.New("pass the notes as an argument, --file, or --clear")}
	}
	var text string
	switch {
	case clear:
		return "", nil
	case file != "":
		var r io.Reader = os.Stdin
		if file != "-" {
			f, err := os.Open(file)
			if err != nil {
				return "", err
			}
			defer f.Close()
			r = f
		}
		b, err := io.ReadAll(io.LimitReader(r, notesMax*4+1))
		if err != nil {
			return "", err
		}
		if len(b) > notesMax*4 {
			return "", &exitcode.UsageError{Err: fmt.Errorf("notes are limited to %d characters", notesMax)}
		}
		text = string(b)
	default:
		text = args[1]
	}
	if strings.TrimSpace(text) == "" {
		return "", &exitcode.UsageError{Err: errors.New("notes are empty; use --clear to remove them")}
	}
	if utf8.RuneCountInString(strings.TrimSpace(text)) > notesMax {
		return "", &exitcode.UsageError{Err: fmt.Errorf("notes are limited to %d characters", notesMax)}
	}
	return text, nil
}

func notesSetCmd(t notesTarget) *cobra.Command {
	var (
		file  string
		clear bool
	)
	c := &cobra.Command{
		Use:   "set <id> [text]",
		Short: fmt.Sprintf("Replace the notes on a %s", t.noun),
		Long: fmt.Sprintf(`Replace the notes on a %s with new text.

The text replaces what is there, so read it with "notes get" first to append.
Leading and trailing whitespace is trimmed, and the limit is %d characters.`, t.noun, notesMax),
		Example: fmt.Sprintf(`  orchard %[1]s notes set <id> "Behind Cloudflare, deploys from main"
  orchard %[1]s notes set <id> --file NOTES.md
  cat NOTES.md | orchard %[1]s notes set <id> --file -
  orchard %[1]s notes set <id> --clear`, notesCommandName(t.noun)),
		Args: cobra.RangeArgs(1, 2),
		RunE: func(cmd *cobra.Command, args []string) error {
			notes, err := readNotes(args, file, clear)
			if err != nil {
				return err
			}
			cl, _, err := client()
			if err != nil {
				return err
			}
			var raw map[string]any
			if err := cl.Send(cmd.Context(), http.MethodPatch, t.path(args[0], "notes"), map[string]any{"notes": notes}, &raw); err != nil {
				return err
			}
			if fmtFlag() == output.FormatJSON {
				return output.JSON(map[string]any{"id": raw["id"], "notes": raw["notes"]})
			}
			if clear {
				output.Successf("cleared the notes on %s", args[0])
			} else {
				output.Successf("saved the notes on %s", args[0])
			}
			return nil
		},
	}
	c.Flags().StringVar(&file, "file", "", "read the notes from a file, or - for stdin")
	c.Flags().BoolVar(&clear, "clear", false, "remove the notes")
	return c
}

func notesCommandName(noun string) string {
	switch noun {
	case "deployment":
		return "deploy"
	case "database":
		return "db"
	default:
		return noun
	}
}

func dbPath(id string, rest ...string) string {
	p := "/databases/" + url.PathEscape(id)
	if len(rest) > 0 {
		p += "/" + strings.Join(rest, "/")
	}
	return p
}
