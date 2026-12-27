# Motion

The rules are in [rules.md](rules.md#motion). These are the curves and where each one goes.

## Curves

Each curve is a spring: its response in seconds, and its damping, where 1 has no overshoot. In CSS a curve is `var(--spring-snap)` with `var(--spring-snap-duration)`, and its exit is `var(--spring-snap-exit)` with `var(--spring-snap-exit-duration)`. Fades use `--fade-in`, `--fade-out` and `--fade-long` with `--curve-out` or `--curve-in`.

| Name        | Response | Damping | Use for                                                          |
| ----------- | -------- | ------- | ---------------------------------------------------------------- |
| `snap`      | 0.22     | 0.88    | Anything that opens or expands: menus, popovers, panels, folders |
| `pop`       | 0.24     | 0.78    | Things that appear: rows, hover actions, badges                  |
| `settle`    | 0.17     | 1       | Closing, exits and collapses                                     |
| `glide`     | 0.28     | 0.92    | Sliding indicators, hover lift, height and position              |
| `press`     | 0.12     | 1       | Press feedback                                                   |
| `morph`     | 0.3      | 0.8     | Shapes that change: toasts and liquid buttons                    |
| `bouncy`    | 0.32     | 0.6     | Rare one-off celebrations                                        |
| `cinematic` | 0.7      | 0.86    | Full-screen moves seen once                                      |

## What moves

| Interaction                                                | Motion                                                                                      |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Menu, dropdown, popover, search picker, combobox           | `snap` in from the side it opened on, `snap` out toward it                                  |
| Modal                                                      | the shell fades on `settle` (no rise, no scale), content swaps in, backdrop fades with it   |
| Sheet                                                      | `snap` in, `settle` out, backdrop fades with it                                             |
| Highlight inside an open menu or listbox                   | instant, it follows pointer and keys and a spring would trail them                          |
| Selection moving (segmented control, tabs)                 | the indicator moves on `glide` to the new item, labels recolour                             |
| Content swap (tab panel, segmented content, source switch) | old content leaves at once, new rises in on `glide`, the container morphs height on `glide` |
| Row the user adds (env var, port, volume, member)          | space opens on `glide`, content arrives on `pop` 50ms behind it                             |
| Row the user removes                                       | content fades on `settle`, space closes on `settle` 50ms behind it                          |
| Disclosure, collapsible section                            | height on `glide`, chevron rotates on `snap`, collapsed body is inert                       |
| Card or panel resizing after a user action                 | height `glide`                                                                              |
| Validation error                                           | text instant; its line opens and closes like a row; hint to error swaps in place            |
| Press on buttons, segments, steppers, checkboxes, cards    | `press` scale: 0.96 controls, 0.98 rows, 0.99 cards                                         |
| Press on popover triggers, disclosure summary, menu rows   | tint only. The popover measures its trigger, and menu rows close on release                 |
| Switch, checkbox, radio                                    | the thumb moves on `glide`, the mark appears on `pop`                                       |
| Toast                                                      | `morph`                                                                                     |
| Status, build steps, pods, rows arriving from the cluster  | instant, then a short fading trail                                                          |
| Typing: filtering a list, search results, live validation  | instant. Rows never stagger per keystroke and the panel resizes without a spring            |
| Focus ring                                                 | instant                                                                                     |
| Repeated input (stepper clicks, arrow keys through tabs)   | the value is instant, only the indicator moves                                              |
| Spinner in a trigger or button                             | instant swap with the chevron or label                                                      |
| Skeleton to content                                        | the skeleton fades in late so fast loads never show it; content replaces it instantly       |
| First render of anything                                   | still; only arrival screens stagger in                                                      |
