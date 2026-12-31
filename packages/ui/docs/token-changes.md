# Token changes

What changed in the static tokens to meet [DESIGN.md](../DESIGN.md), and the rule behind each change. Sizes are in pixels at a 16px root. Every older name still works.

## Spacing

| Token                                                   | Before  | Now                                  | Rule             |
| ------------------------------------------------------- | ------- | ------------------------------------ | ---------------- |
| `--space-1` to `--space-16`                             | 4 to 64 | The same ten steps                   | R-GAP-1          |
| `--gap-hint`                                            | None    | 4                                    | R-GAP-7          |
| `--gap-control`, `--gap-control-sm`                     | None    | 8, and 6 in a 28px control           | R-GAP-6          |
| `--gap-label`, `--gap-related`                          | None    | 8                                    | R-GAP-8          |
| `--gap-row`                                             | None    | 12                                   | R-GAP-9          |
| `--gap-touch`                                           | None    | 12                                   | R-GAP-15         |
| `--gap-field`, `--gap-card`                             | None    | 16                                   | R-GAP-10         |
| `--gap-group`                                           | None    | 24                                   | R-GAP-11         |
| `--gap-page-title`                                      | None    | 32                                   | R-GAP-12         |
| `--gap-section`                                         | None    | 48                                   | R-GAP-13         |
| `--gap-page-end`                                        | None    | 64                                   | R-GAP-14         |
| `--control-pad-sm`, `--control-pad`, `--control-pad-lg` | None    | 8, 12 and 16                         | R-MEASURE-2      |
| `--card-pad-sm`, `--card-pad`, `--card-pad-lg`          | None    | 12, 12 and 24, the last 16 below 768 | R-MEASURE-3      |
| `--row-menu`, `--row-table`                             | None    | 36 and 40, both 44 on touch          | R-MEASURE-4      |
| `--row-list`, `--row-list-lg`                           | None    | 48 and 56                            | R-MEASURE-4      |
| `--nav-width`, `--nav-width-collapsed`, `--nav-pad`     | None    | 256, 52 and 8                        | R-MEASURE-5      |
| `--bar-height`                                          | None    | 48                                   | R-MEASURE-6      |
| `--page-gutter`                                         | None    | 16, 24 from 768 and 32 from 1280     | R-MEASURE-7      |
| `--page-narrow`                                         | 704     | 768                                  | R-MEASURE-8      |
| `--measure`                                             | None    | 65ch                                 | R-MEASURE-9      |
| `--float-item-h`                                        | 36      | `--row-menu`, so 44 on touch         | R-MEASURE-4      |
| `--float-item-gap`                                      | 10      | 8                                    | R-GAP-1, R-GAP-6 |

Two of these are off the 4px grid: `--gap-control-sm` and `--float-pad` are 6, as R-GAP-2 allows in small controls and menus. `--control-sm`, `--control-md` and `--control-lg` stay at 28, 32 and 40, R-MEASURE-1.

## Type

| Style      | Before                  | Now                    | Rule                |
| ---------- | ----------------------- | ---------------------- | ------------------- |
| `display`  | 32/40, -0.012em         | 32/40, -0.014em        | R-TEXT-1            |
| `title-1`  | 24/30, -0.01em          | 24/32, -0.011em        | R-TEXT-2            |
| `title-2`  | 20/26, -0.008em         | 20/28, -0.008em        | R-TEXT-3            |
| `title-3`  | 17/22, -0.006em         | 17/24, -0.005em        | R-TEXT-4            |
| `headline` | 15/20, none in Tailwind | 15/20, -0.003em        | R-TEXT-5            |
| `body`     | 14/20                   | 14/20, 0, regular      | R-TEXT-6            |
| `callout`  | 13/18                   | 13/20, 0, regular      | R-TEXT-7            |
| `footnote` | 13/18                   | 12/16, 0, regular      | R-TEXT-8, R-TEXT-11 |
| `caption`  | 12/16                   | The same as `footnote` | R-TEXT-10           |
| `micro`    | 11/16                   | 11/16, +0.01em, medium | R-TEXT-9            |

- Every style has `--text-*`, `--lh-*`, `--track-*` and `--wt-*`, and its Tailwind step sets all four. `text-footnote` is new in Tailwind.
- Weights in the steps follow the scheme, so titles are 20 lighter in dark.
- `--track-body` is 0, and titles track from -0.003em to -0.014em, about half of before, because Allo's optical size already tightens them. `--track-title` is `--track-title-2`.
- Each role has the same four tokens: `button`, `label`, `nav`, `table`, `table-head`, `metric`, `ident`, `badge`, `kbd`. `data-density="compact"` moves them all down one step.

## Corners

| Token                               | Before                  | Now                                                                                                                                       | Rule                                           |
| ----------------------------------- | ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| `--radius-*`                        | 5 to 28                 | Capsules: mark 8 and 12, control 14, 20 and 22, switch 14, 18 and 22, strip 23. Surfaces: panel 24, card 28, sheet 36. Tiles 7, 10 and 16 | R-CURVE-1 to R-CURVE-9, R-CURVE-19, R-CURVE-20 |
| `--radius-check`                    | None                    | 5, for the checkbox alone, up to 5.6 at any `radiusScale`                                                                                 | R-CURVE-21                                     |
| `--corner`                          | `superellipse(2)` x 1.6 | `superellipse(1.25)` x 1.16, for surfaces                                                                                                 | R-CURVE-12                                     |
| `--corner-capsule`                  | None                    | `round`, for controls, thumbs and dots. No corner scale                                                                                   | R-CURVE-15                                     |
| `rounded-*`                         | Squircle for 8 tokens   | One for every radius token, capsule or surface                                                                                            | R-CURVE-12, R-CURVE-15                         |
| `--corner` in a `data-scheme` frame | Round                   | As on the page                                                                                                                            | R-CURVE-12                                     |
| `--radius-inner`, `rounded-inner`   | None                    | max(6, outer - gap), set by `.concentric`                                                                                                 | R-CURVE-10                                     |
| `--control-edge`                    | 3:1 outline             | A hairline of ink at 11%. The 3:1 is in `--control-well` and `--mark-ring`                                                                | R-TONE-5                                       |
| `--depth-*`                         | None                    | Raised, recessed, well, knob and sheen, for the small controls in the list                                                                | R-DEPTH-1 to R-DEPTH-5                         |
| `--inset-*`                         | None                    | strip 16, panel 16, card 20, sheet 24, from the radius                                                                                    | R-INSET-1 to R-INSET-4                         |

`--radius-floor` stops at 8 at any `radiusScale`, so it stays the smallest radius of a surface.

A parent has the class `concentric` and sets `--concentric-radius` and `--concentric-gap`. A child draws `calc(var(--radius-inner) * var(--corner-scale))`. The subtraction comes first and the scale last, R-CURVE-14. A surface that is both a child and a parent sets its own `--concentric-radius` from a token, not from `--radius-inner`. Neither property inherits. A gap of 0 or none gives the outer radius, and no radius means `--radius-card`.

## Elevation

| Token                           | Before, light                        | Now, light                                       | Rule     |
| ------------------------------- | ------------------------------------ | ------------------------------------------------ | -------- |
| `--elev-0`                      | None                                 | No shadow                                        | R-ELEV-1 |
| `--elev-1`, `--shadow-raised`   | Edge, 0 1 2 at 4%                    | Edge, 0 1 2 at 3%                                | R-ELEV-2 |
| `--elev-2`, `--shadow-lifted`   | Edge, 0 1 2 at 4%, 0 4 12 at 4%      | Edge, 0 0 4 at 4%, 0 0 20 at 9%                  | R-ELEV-3 |
| `--elev-3`, `--shadow-floating` | Edge, 0 4 12 at 6%, 0 12 32 at 8%    | Edge, 0 2 4 at 4%, 0 8 16 at 6%, 0 16 40 at 8%   | R-ELEV-4 |
| `--elev-4`, `--shadow-overlay`  | Edge, 0 12 24 at 10%, 0 32 64 at 14% | Edge, 0 4 8 at 4%, 0 16 32 at 8%, 0 32 72 at 14% | R-ELEV-5 |

The dark alphas are in DESIGN.md. `--elev-ring` is the hairline of every level: `--hairline` wide, 1px or 0.5px on a 2x screen, in `--elev-edge`.

## Color

| Token                                  | Before                       | Now                                                   | Rule                  |
| -------------------------------------- | ---------------------------- | ----------------------------------------------------- | --------------------- |
| `--border-default`, high contrast      | `--neutral-6`, 1.6:1 or more | Half `--neutral-7`, half `--neutral-8`, 3.4:1 or more | R-TONE-5              |
| `--elev-edge`, high contrast           | None                         | `--border-strong`                                     | R-TONE-5              |
| `prefers-contrast: more`               | No effect                    | The same colors as `html.contrast-high`               | R-TONE-1, R-TONE-2    |
| `forced-colors: active`                | No effect                    | System colors                                         | R-COLOR-5 in rules.md |
| High contrast in a `data-scheme` frame | No effect                    | The same as on the page                               | R-TONE-12             |

Light text, grounds and status colors are the same as before. The dark ones come from `darkLevels` (R-THEME-1 to R-THEME-6). Both meet R-TONE-1 to R-TONE-3. The focus ring tokens stay 2px wide at a 2px offset, R-TV-1.

Left for the component tasks:

- `forced-colors` removes `box-shadow`. Menu, popover, sheet and the unchecked checkbox draw their edge as a shadow, so they still need a real border or outline there.
- `Input` and `SelectTrigger` still draw their older glow, not the 2px ring of R-FOCUS-1.

## Contrast on every surface

| Token                                                | Before                                | Now                                                 | Rule                |
| ---------------------------------------------------- | ------------------------------------- | --------------------------------------------------- | ------------------- |
| `--control-edge`, `--mark-edge`                      | None                                  | Ink at 60%, and a 1 px ring of it                   | R-TONE-5, R-TONE-16 |
| `--tinted-text`, `--danger-text`                     | `--accent-9` and `--red-9` everywhere | Half way to the text color on a material            | R-MATERIAL-5        |
| `--opacity-disabled`                                 | A different value in each component   | 60%, on marks only. Disabled text is `--text-faint` | R-TONE-17           |
| `--status-warning-solid`, light                      | `--amber-7`, 1.8:1                    | 74% `--amber-9`, 3:1 or more                        | R-TONE-13           |
| `--text-*` and `--status-*` in `data-material`       | The page's                            | The tone for that material                          | R-MATERIAL-5        |
| `--status-*-mark`, `--progress-*` in `data-material` | The page's                            | At least 3:1 over any backdrop                      | R-MATERIAL-16       |
| Scales in `data-scheme`                              | The page's                            | Those of the area's scheme                          | R-TONE-21           |
