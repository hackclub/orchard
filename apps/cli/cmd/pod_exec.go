package cmd

import (
	"context"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"strings"

	"github.com/hackclub/orchard/cli/internal/api"
	"github.com/hackclub/orchard/cli/internal/exitcode"
	"github.com/hackclub/orchard/cli/internal/output"
	"github.com/spf13/cobra"
)

func podExecCmd() *cobra.Command {
	var container, deployment string
	c := &cobra.Command{
		Use:   "exec (<name> | --deployment <id>) -- <cmd...>",
		Short: "Run a one-shot command in a pod (like kubectl exec)",
		Long: "Run one command in a pod and print its output.\n\n" +
			"With --deployment, the command runs in the newest ready pod of the deployment's\n" +
			"current release. If that release has no ready pod, nothing runs and the error says why.\n\n" +
			"The exit code is the command's own exit code. It is 125 when there is none: the\n" +
			"command could not start, or the sandbox lost its result. When the result is lost the\n" +
			"command may have run, and orchard never runs it again by itself. In JSON output,\n" +
			"outcome is \"exited\", \"not_started\" or \"unknown\", and exitCode is null without a code.\n\n" +
			"Needs edit access to the project and an API token with the 'exec' scope. To check that\n" +
			"an app answers over HTTP, use `orchard deploy curl`, which needs no tools in the image.",
		Example: "  orchard pod exec web-7c9f-abcde -- env\n" +
			"  orchard pod exec --deployment <id> -- bin/rails db:migrate:status",
		RunE: func(cmd *cobra.Command, args []string) error {
			pod, command, err := podExecArgs(args, cmd.ArgsLenAtDash(), deployment)
			if err != nil {
				return err
			}
			ns := cmd.Flag("namespace").Value.String()
			if deployment != "" && ns != "" {
				return &exitcode.UsageError{Err: errors.New("--deployment already sets the namespace; drop --namespace")}
			}
			cl, cfg, err := client()
			if err != nil {
				return err
			}
			if deployment != "" {
				pod, ns, err = deploymentExecPod(cmd.Context(), cl, deployment)
			} else {
				ns, err = podNamespace(cmd.Context(), cl, cfg, ns)
			}
			if err != nil {
				return err
			}
			body := map[string]any{"namespace": ns, "command": command}
			if container != "" {
				body["container"] = container
			}
			var res map[string]any
			if err := cl.Send(cmd.Context(), http.MethodPost, "/pods/"+url.PathEscape(pod)+"/exec", body, &res); err != nil {
				var apiErr *api.APIError
				if errors.As(err, &apiErr) && apiErr.Status == http.StatusForbidden {
					return fmt.Errorf("exec denied: this needs an API token with the 'exec' scope: %w", err)
				}
				if errors.Is(err, context.DeadlineExceeded) {
					return fmt.Errorf("no answer from the command in pod %s in time, and it may still be running: %w", pod, err)
				}
				return err
			}
			return podExecResult(pod, res)
		},
	}
	addNamespaceFlag(c)
	c.Flags().StringVarP(&container, "container", "c", "", "container name (default: the pod's first container)")
	c.Flags().StringVar(&deployment, "deployment", "", "run in a ready pod of this deployment's current release (id)")
	return c
}

func podExecArgs(args []string, dash int, deployment string) (pod string, command []string, err error) {
	if deployment != "" {
		if dash != 0 || len(args) == 0 {
			return "", nil, &exitcode.UsageError{Err: errors.New("usage: orchard pod exec --deployment <id> -- <cmd...>")}
		}
		return "", args, nil
	}
	if dash == -1 {
		dash = 1
	}
	if dash != 1 || len(args) < 2 {
		return "", nil, &exitcode.UsageError{Err: errors.New("usage: orchard pod exec <name> -- <cmd...>, or orchard pod exec --deployment <id> -- <cmd...>")}
	}
	return args[0], args[1:], nil
}

func deploymentExecPod(ctx context.Context, cl *api.Client, id string) (pod, namespace string, err error) {
	var dep map[string]any
	if err := cl.GetJSON(ctx, deployPath(id), &dep); err != nil {
		return "", "", err
	}
	name := pick(dep, "name")
	if stopped, _ := dep["stopped"].(bool); stopped {
		return "", "", fmt.Errorf("deployment %s is stopped, so it has no pods; start it with `orchard deploy start %s`", name, id)
	}
	rollout, _ := dep["rollout"].(map[string]any)
	revision := str(rollout["currentRevision"])
	if revision == "" {
		return "", "", fmt.Errorf("deployment %s has no release in the cluster yet; check `orchard deploy status %s`", name, id)
	}
	newest, older := "", 0
	waiting := []string{}
	for _, p := range asList(dep["pods"]) {
		status := pick(p, "status")
		if str(p["revision"]) != revision {
			if status == "ready" {
				older++
			}
			continue
		}
		if status != "ready" {
			waiting = append(waiting, pick(p, "name")+" is "+status)
			continue
		}
		if created := str(p["createdAt"]); pod == "" || created > newest {
			pod, newest = pick(p, "name"), created
		}
	}
	if pod != "" {
		return pod, pick(dep, "namespace"), nil
	}
	reason := "it has no pods"
	if len(waiting) > 0 {
		reason = strings.Join(waiting, ", ")
	}
	if older > 0 {
		reason += fmt.Sprintf("; %d ready pod(s) still run an older release", older)
	}
	return "", "", fmt.Errorf("no ready pod in the current release of %s: %s; check `orchard deploy status %s`", name, reason, id)
}

func podExecResult(pod string, res map[string]any) error {
	exitCode, hasCode := res["exitCode"].(float64)
	success, _ := res["success"].(bool)
	reason := str(res["error"])
	if fmtFlag() == output.FormatJSON {
		if res == nil {
			res = map[string]any{}
		}
		res["pod"] = pod
		if err := output.JSON(res); err != nil {
			return err
		}
	} else {
		where := "pod " + pod
		if container := str(res["container"]); container != "" {
			where += ", container " + container
		}
		output.Warnf("%s", where)
		printStream(os.Stdout, str(res["stdout"]))
		printStream(os.Stderr, str(res["stderr"]))
	}
	switch {
	case success:
		return nil
	case hasCode:
		return &exitcode.CommandError{Code: int(exitCode), Err: fmt.Errorf("command failed in pod %s with exit code %d", pod, int(exitCode))}
	case str(res["outcome"]) == "":
		return fmt.Errorf("command failed in pod %s", pod)
	case str(res["outcome"]) == "not_started":
		return &exitcode.CommandError{Code: exitcode.NoResult, Err: fmt.Errorf("the command did not start in pod %s: %s", pod, reason)}
	}
	return &exitcode.CommandError{Code: exitcode.NoResult, Err: fmt.Errorf("no result from the command in pod %s, and it may have run: %s", pod, reason)}
}

func printStream(w io.Writer, text string) {
	if text == "" {
		return
	}
	output.Fprint(w, text)
	if !strings.HasSuffix(text, "\n") {
		output.Fprintln(w)
	}
}
