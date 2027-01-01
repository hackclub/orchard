package cmd

import (
	"context"
	"maps"
	"net/url"
	"time"

	"github.com/hackclub/orchard/cli/internal/api"
	"github.com/hackclub/orchard/cli/internal/output"
)

func emitJSON(v any) error {
	if fmtFlag() != output.FormatJSON {
		return nil
	}
	return output.JSON(v)
}

func withID(raw any, id string) any {
	switch m := raw.(type) {
	case nil:
		return map[string]any{"id": id}
	case map[string]any:
		out := maps.Clone(m)
		if out == nil {
			out = map[string]any{}
		}
		if str(out["id"]) == "" {
			out["id"] = nullable(id)
		}
		return out
	}
	return raw
}

func emitChange(id string, fields map[string]any) error {
	return emitJSON(withID(fields, id))
}

func emitDeleted(id string) error {
	return emitChange(id, map[string]any{"deleted": true})
}

func emitDeployment(ctx context.Context, cl *api.Client, id string, fields map[string]any) error {
	return emitWithStatus(ctx, cl, deployPath(id), id, fields)
}

func emitDatabase(ctx context.Context, cl *api.Client, id string, fields map[string]any) error {
	return emitWithStatus(ctx, cl, "/databases/"+url.PathEscape(id), id, fields)
}

func emitWithStatus(ctx context.Context, cl *api.Client, path, id string, fields map[string]any) error {
	if fmtFlag() != output.FormatJSON {
		return nil
	}
	out := maps.Clone(fields)
	if out == nil {
		out = map[string]any{}
	}
	if str(out["id"]) == "" {
		out["id"] = id
	}
	if _, ok := out["status"]; !ok {
		out["status"] = nullable(readStatus(ctx, cl, path))
	}
	return output.JSON(out)
}

func readStatus(ctx context.Context, cl *api.Client, path string) string {
	ctx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	var raw map[string]any
	if err := cl.GetJSON(ctx, path, &raw); err != nil {
		return ""
	}
	return str(raw["status"])
}

func pickKeys(raw map[string]any, keys ...string) map[string]any {
	out := map[string]any{}
	for _, k := range keys {
		if v, ok := raw[k]; ok {
			out[k] = v
		}
	}
	return out
}

func waitAndEmitStatus(ctx context.Context, cl *api.Client, raw map[string]any, spec api.WaitSpec, timeout time.Duration) error {
	status, err := runWaitStatus(ctx, cl, spec, timeout)
	if status != "" {
		raw["status"] = status
	}
	if jerr := emitJSON(raw); jerr != nil && err == nil {
		err = jerr
	}
	return err
}
