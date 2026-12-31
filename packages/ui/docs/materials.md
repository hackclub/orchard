# Materials

The rules and numbers are in [DESIGN.md](../DESIGN.md#materials). Put `data-material` on the surface, such as `<div data-material="regular">`.

| Material  | Goes on                                                   | Muted text                                |
| --------- | --------------------------------------------------------- | ----------------------------------------- |
| `thin`    | A label or control over one picture shown large           | Same as default                           |
| `regular` | Menus, dropdowns, popovers, tooltips, the palette, toasts | Half way to default                       |
| `thick`   | Dialogs, sheets                                           | `--text-muted`, half way on a hovered row |
| `chrome`  | Sidebar, top bar                                          | Half way to default                       |

- Inside a material, use `var(--material-text)` and `var(--material-text-muted)`. On a hovered or pressed row in `thick`, use `var(--material-regular-text-muted)`.
- On `regular` and `chrome`, and on a hovered or pressed row in `thick`, faint, link and status text is mixed half way: `color-mix(in oklab, var(--status-error) 50%, var(--text-default))`, with the matching token swapped in. On `thin`, use only `var(--material-text)`.
- Dots and icons use the mark tone, such as `--status-success-mark`, never `--status-success-solid`. On a hovered or pressed row they are mixed the same way.
- `applyTheme`, `themeVars` and `themeCss` raise the tint for a theme that needs it. With `generateScales` alone, add `materialVars(scales, scheme)` from `@orchardlabs/ui/tokens/materials`.
- `chrome` draws its edge on the inline end, for a sidebar. Add `data-material-edge="bottom"` for a top bar.
- The border is the edge. `--elev-3` and `--elev-4` draw one too, so leave out their first layer.
- What opens from a dialog or sheet is solid `--bg-raised`, with no material.
- With reduced transparency, high contrast or forced colors, or without `backdrop-filter`, every material is solid with no blur: `--bg-raised`, or `--bg-surface` for `thick` and `chrome` in dark.

## Text on a material

On `thin`, `regular` and `chrome`, `data-material` also sets the text, link and status tokens. On `thick` the usual ones already hold, so a component keeps using `--text-muted` or `--status-error` and gets the tone computed for the surface it is on. Don't put `data-material` and `data-scheme` on the same element: the theme goes on the parent.
