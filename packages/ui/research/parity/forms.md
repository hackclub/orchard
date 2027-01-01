# Forms: differences from main left in place

Reference: `origin/main` and commit `627b43560` (R). Everything not listed here measures the same as R.

| Component                   | What differs from main                                                                         | Why                                                                  |
| --------------------------- | ---------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Button                      | Text buttons are pills (radius from `--radius-control`), main had 10px corners                 | keep 1                                                               |
| Button                      | Focus shows a soft neutral ring from the keyboard only, main had an accent ring with a halo    | keep 2                                                               |
| Button                      | `media` has no 0.5px hairline                                                                  | keep 2                                                               |
| Button                      | Disabled is 60% opacity, main 40%                                                              | fix: disabled labels must stay at 2:1 in the contrast audit          |
| Button                      | Tinted and danger labels turn to the text colour while pressed                                 | fix: the pressed fill leaves the tone label under 4.5:1              |
| IconButton                  | Small is an 8px square corner, main 9px                                                        | fix: corners come from the radius tokens, none is 9px                |
| IconButton                  | Corners are squircles; a circle only with `shape="capsule"`, as on main                        | keep 1                                                               |
| Input, Textarea             | Resting edge is 1px of `--control-edge`, main a 0.5px hairline at 6%                           | keep 2, and fix: a field needs 1.3:1 against its surface             |
| Input, Textarea             | Focus swaps the edge for the neutral ring, main an accent edge with a halo                     | keep 2                                                               |
| Input, Textarea             | Error edge is `--status-error`, main `--red-6`                                                 | keep 3                                                               |
| Textarea                    | Counter is the muted text colour, main faint                                                   | fix: 4.5:1 for text                                                  |
| Field                       | Hints and errors start under the text of a field and of a select, main flush with the label    | fix: one left edge per field, pinned by the forms spec               |
| Kbd                         | 6px side padding and a `--shadow-raised` edge, main 4px and an inset border with a bottom line | fix: the letter touched the curve; keep 2 for the single edge        |
| Select, SelectTrigger       | The library trigger stays where main had a native select, drawn like main at rest              | task: the library control stays                                      |
| SelectTrigger               | Small and large pad 6/8 and 10/12, R 7/8 and 9/11                                              | fix: paddings sit on the 4px grid (main had one select size)         |
| SelectTrigger, NativeSelect | Keyboard focus drops the raised edge and shows the ring alone, also with an error              | keep 2                                                               |
| SelectTrigger               | Placeholder and prefix turn to the text colour while pressed                                   | fix: muted text on the pressed fill is under 4.5:1                   |
| SegmentedControl            | Thumb has no 0.5px ring                                                                        | keep 2                                                               |
| SegmentedControl            | Selected option is semibold, main medium; icons-only selection is a dark thumb                 | fix: the selection must read at 3:1 or by weight                     |
| SegmentedControl            | Disabled is 60% opacity, main 50% and 40%                                                      | fix: 2:1 for disabled labels                                         |
| SegmentedControl            | Track and thumb are squircles by role                                                          | keep 1                                                               |
| Checkbox, Radio             | Resting edge is the 1.5px `--ring-open`, main 1px of `--neutral-6`                             | keep 2, and fix: a mark needs a 3:1 edge                             |
| Checkbox, Radio             | Checked fill is `--accent-solid` without the 0.5px inner edge, main `--accent` with one        | keep 2 and keep 3                                                    |
| Radio                       | Cards show a sliding tinted selection, main an accent ring                                     | keep 2 and keep 5                                                    |
| Switch, ToggleRow           | Off track is `--control-well` with the `--depth-well` inner shade, main flat `--neutral-5`     | fix: the track needs a 3:1 edge; the white two-shadow knob is main's |
| Switch                      | On track is the vivid success green                                                            | keep 3                                                               |
| FilePicker                  | Same as Button                                                                                 | keep 1, keep 2                                                       |

## Expectations changed to main's

- `apps/ui-docs/tests/forms.spec.ts`: large fields are 36px beside 40px buttons (was one 40px height); icon buttons no longer hang outside a row (was an overhang of more than 4px).
- `apps/ui-docs/tests/icon-buttons.spec.ts`, `apps/frontend/tests/look/icon-buttons.spec.ts`: icon buttons are squares with 8, 10 and 12px corners, circles only as capsules (was every icon button a circle). Segment options are not icon buttons.
- `apps/ui-docs/tests/guards`: `icon-circle` fails a hover fill that is off centre, not square or past its button (was any fill that is not round).
- `apps/ui-docs/tests/logs.spec.ts`: the log toolbar holds pills and square icon buttons (was one radius).
- `packages/ui/src/reticle/measure.ts`: 13px is an allowed padding, main's button padding from `--control-pad`.

## Left for their owners

- `StepList` at 320px shows 7 characters of a long step name beside three square icon buttons (`stub-truncation`).
- The guard suite reports findings on the base commit that do not come from forms: focus rings beside `--shadow-raised` edges on cards, swatches and panels, and the docs header.
