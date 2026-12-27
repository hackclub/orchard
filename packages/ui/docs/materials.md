# Materials

The rules and numbers are in [DESIGN.md](../DESIGN.md#materials). Put `data-material` on the surface, such as `<div data-material="regular">`.

| Material  | Goes on                                                   | Muted text                                |
| --------- | --------------------------------------------------------- | ----------------------------------------- |
| `thin`    | A label or control over one picture shown large           | Same as default                           |
| `regular` | Menus, dropdowns, popovers, tooltips, the palette, toasts | Half way to default                       |
| `thick`   | Dialogs, sheets                                           | `--text-muted`, half way on a hovered row |
| `chrome`  | Sidebar, top bar                                          | Half way to default                       |

- Inside a material, use `var(--material-text)` and `var(--material-text-muted)`. On a hovered or pressed row in `thick`, use `var(--material-regular-text-muted)`.
- `chrome` draws its edge on the inline end, for a sidebar. Add `data-material-edge="bottom"` for a top bar.
- The border is the edge. `--elev-3` and `--elev-4` draw one too, so leave out their first layer.
- What opens from a dialog or sheet is solid `--bg-raised`, with no material.
- With reduced transparency, high contrast or forced colors, or without `backdrop-filter`, every material is solid `--bg-raised` with no blur.
