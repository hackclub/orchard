# Token changes

What `refined.css` and `refined: true` change to meet [the rules](rules.md), and why. **Before** is Orchard's value and the default. **After** applies only when a project turns the refined look on. Contrast is measured on the default theme over all six grounds.

## Color

| Token                                   | Before                                                             | After                                                                                      | Rule      |
| --------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------ | --------- |
| `--neutral-8`, `--text-faint`           | 3.12 to 3.93:1 light, 3.34 to 4.30:1 dark                          | 4.54 to 5.72:1 light, 4.51 to 5.82:1 dark                                                  | R-COLOR-1 |
| `--neutral-9`, `--text-muted`, dark     | 5.12 to 6.60:1                                                     | 5.65 to 7.29:1, so it stays stronger than faint                                            | R-COLOR-7 |
| `--neutral-7` and `--neutral-8`, dark   | 8 was weaker than 7                                                | 8 is stronger than 7                                                                       | R-COLOR-7 |
| `--neutral-7`, `--status-neutral-solid` | 2.68 to 2.97:1 on resting grounds in light                         | 3.01 to 3.34:1; the theme engine now keeps it at 3:1 or more                               | R-COLOR-3 |
| `--border-strong` with high contrast    | `--neutral-7`, 2.36 to 2.97:1 in light                             | `--neutral-8`, 4.54:1 or more                                                              | R-COLOR-5 |
| `--text-faint` with high contrast       | `--neutral-9`, 3.18 to 4.00:1 in Cream and 3.88 to 4.84:1 in Light | 70% `--neutral-8` with `--neutral-10`, 5.86 to 7.36:1 in Cream and 6.51 to 8.12:1 in Light | R-COLOR-9 |

The accent, the other status colors, the backgrounds and the default borders are the same as before.

The older "Cream" and "Light" themes pin their muted text, and the engine never changes a pinned color. Faint text is stronger than muted there:

| Theme | Faint on the page | Muted on the page | Faint on all six grounds | Muted on all six grounds |
| ----- | ----------------- | ----------------- | ------------------------ | ------------------------ |
| Cream | 5.23:1            | 3.68:1            | 4.53 to 5.69:1           | 3.18 to 4.00:1           |
| Light | 5.27:1            | 4.45:1            | 4.59 to 5.73:1           | 3.88 to 4.84:1           |

## Focus ring

| Token                | Before                                | After                                   | Rule      |
| -------------------- | ------------------------------------- | --------------------------------------- | --------- |
| `--focus-ring`       | `--accent-7` at 24%, about 1.4:1      | `--accent-9` at 80%, 3:1 or more        | R-FOCUS-2 |
| `--focus-ring-color` | `--accent-7`, under 3:1 for some hues | `--accent-9`, 3:1 or more for every hue | R-FOCUS-2 |

Width and offset stay at 2px.

## Type

| Token                          | Before                | After                 | Rule     |
| ------------------------------ | --------------------- | --------------------- | -------- |
| `--lh-display`, `text-display` | 38px, 1.19 times 32px | 40px, 1.25 times 32px | R-TYPE-3 |
| `--lh-micro`, `text-micro`     | 14px, 1.27 times 11px | 16px, 1.45 times 11px | R-TYPE-3 |

The sizes are the same as before.

## Controls and radius

| Token                                          | Before | After                 | Rule                   |
| ---------------------------------------------- | ------ | --------------------- | ---------------------- |
| `--control-sm`, `--control-md`, `--control-lg` | None   | 28, 32 and 40px       | R-SIZE-1               |
| `--radius-control-sm`, `--radius-control-lg`   | None   | 8 and 12px, around 10 | R-RADIUS-1, R-RADIUS-3 |

One control radius served every height, so small buttons looked rounder than large ones. The existing radii are the same as before.

## Motion

| Token                       | Before                                    | After                                        | Rule                     |
| --------------------------- | ----------------------------------------- | -------------------------------------------- | ------------------------ |
| `--fade-in`, `--fade-out`   | 90ms and 110ms, so leaving was slower     | 110ms and 90ms                               | R-MOTION-5               |
| `--spring-*-exit`           | 0.8 of the enter response                 | 0.65 of it; `glide` leaves in 342ms, not 408 | R-MOTION-5               |
| Springs with reduced motion | 260ms, longer than `press` at full motion | 150ms                                        | R-REDUCED-2              |
| Fades with reduced motion   | Full length                               | 90ms                                         | R-REDUCED-1              |
| `--dur-*` with the class    | Full length under `html.motion-reduce`    | 0.01ms, as with the system setting           | R-REDUCED-1              |
| `--font-wave-stride`        | 40ms with reduced motion                  | 0ms                                          | R-REDUCED-1, R-REDUCED-4 |

The enter springs are the same as before.

## Not covered by these tokens

- Text fields in the frontend draw their own faint focus halo and don't read `--focus-ring`. Their 1px accent edge is what marks focus.
- `setup-step.css` in the frontend sets its own `--focus-ring`.
- The frontend's JavaScript motion helpers have their own reduced duration of 260ms, which breaks R-REDUCED-2.
- No component uses `--control-*`, `--radius-control-sm` or `--radius-control-lg` yet.
