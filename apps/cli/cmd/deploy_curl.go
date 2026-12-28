package cmd

import (
	"encoding/base64"
	"errors"
	"fmt"
	"net/http"
	"os"
	"sort"
	"strings"

	"github.com/hackclub/orchard/cli/internal/api"
	"github.com/hackclub/orchard/cli/internal/output"
	"github.com/spf13/cobra"
)

type appResponse struct {
	Status       int                 `json:"status"`
	StatusText   string              `json:"statusText"`
	Headers      map[string][]string `json:"headers"`
	Body         string              `json:"body"`
	BodyEncoding string              `json:"bodyEncoding"`
	Truncated    bool                `json:"truncated"`
}

func deployCurlCmd() *cobra.Command {
	var host, method string
	c := &cobra.Command{
		Use:   "curl <id> <path>",
		Short: "Send an HTTP request to a deployment from inside the cluster",
		Long: "Send one HTTP request to a deployment's own service from inside the cluster and\n" +
			"print the status, headers and body. It works when the app's URL is behind\n" +
			"organization sign-in, when it has no URL, and when its image has no shell or curl.\n\n" +
			"The target is always the first TCP port of the deployment's service. --host only\n" +
			"sets the Host header. Redirects are printed, not followed. The app has 20 seconds\n" +
			"to answer, and the body is cut at 1 MiB (\"truncated\" in JSON).\n\n" +
			"The exit code is 0 for any HTTP answer, including 4xx and 5xx, as with curl. To\n" +
			"fail on an error status, check .status in the JSON output. The exit code is 7 when\n" +
			"the app does not answer.\n\n" +
			"In JSON output, header names are lowercase and each header is a list of values.\n" +
			"bodyEncoding is \"utf8\", or \"base64\" when the body is not valid UTF-8.\n\n" +
			"Needs edit access to the project and an API token with the 'exec' scope.",
		Example: "  orchard deploy curl <id> /up\n" +
			"  orchard deploy curl <id> /api/users --host app.example.com -X POST\n" +
			"  orchard deploy curl <id> /up -o json | jq -e '.status < 400'",
		Args: cobra.ExactArgs(2),
		RunE: func(cmd *cobra.Command, args []string) error {
			cl, _, err := client()
			if err != nil {
				return err
			}
			body := map[string]any{"path": args[1], "method": strings.ToUpper(method)}
			if host != "" {
				body["host"] = host
			}
			if fmtFlag() == output.FormatJSON {
				var raw map[string]any
				if err := cl.Send(cmd.Context(), http.MethodPost, deployPath(args[0], "request"), body, &raw); err != nil {
					return execScopeHint("deploy curl", err)
				}
				return output.JSON(raw)
			}
			var res appResponse
			if err := cl.Send(cmd.Context(), http.MethodPost, deployPath(args[0], "request"), body, &res); err != nil {
				return execScopeHint("deploy curl", err)
			}
			return printAppResponse(res)
		},
	}
	c.Flags().StringVar(&host, "host", "", "Host header to send (default: the service's in-cluster address)")
	c.Flags().StringVarP(&method, "method", "X", http.MethodGet, "HTTP method: GET, HEAD, POST, PUT, PATCH, DELETE or OPTIONS")
	return c
}

func execScopeHint(action string, err error) error {
	var apiErr *api.APIError
	if errors.As(err, &apiErr) && apiErr.Status == http.StatusForbidden {
		return fmt.Errorf("%s denied: this needs edit access to the project and an API token with the 'exec' scope: %w", action, err)
	}
	return err
}

func printAppResponse(res appResponse) error {
	output.Println(output.SanitizeLine(strings.TrimSpace(fmt.Sprintf("HTTP %d %s", res.Status, res.StatusText))))
	names := make([]string, 0, len(res.Headers))
	for name := range res.Headers {
		names = append(names, name)
	}
	sort.Strings(names)
	for _, name := range names {
		for _, value := range res.Headers[name] {
			output.Println(output.SanitizeLine(name + ": " + value))
		}
	}
	output.Println()
	if res.BodyEncoding == "base64" {
		raw, err := base64.StdEncoding.DecodeString(res.Body)
		if err != nil {
			return fmt.Errorf("decode the response body: %w", err)
		}
		output.Warnf("the body is %d bytes of binary data; use -o json to get it as base64", len(raw))
	} else if res.Body != "" {
		printStream(os.Stdout, res.Body)
	}
	if res.Truncated {
		output.Warnf("the response was cut short: it was larger than 1 MiB or took longer than 20 seconds")
	}
	return nil
}
