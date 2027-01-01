# Sweep

Every rule from the redesign, where it was broken, what fixed it and the check that now fails when it breaks again. Paths without a folder are in `packages/ui/src/components`.

The guard suite is `apps/ui-docs/tests/guards`. It opens every docs page and screen at seven widths, in light and dark, and measures each rule below. What it still finds is listed in `known.txt` beside it, and by check in `guard-findings.md`. The list is empty: nothing is allowed through for any rule. Each section names the guards that cover it, and the other specs that do.

## Type

- Round cuts for labels and interface text: Sidebar group labels, NavItem, Tabs, SegmentedControl, Badge, StatusBadge, Button, table headers, menu group labels, Kbd, MetricPanel titles and stat labels.
- Plain cut for reading and data: body, CodeBlock, LogView, table values, ids.
- Sidebar labels such as Platform are round and dimmed again, in orchard and in the docs.
- Both apps ask for Allo before anything else, so a first visit draws in it. A font that comes too late waits for the next page, so nothing moves. Jakarta was never the source of the round text: it came from Allo with the ROND axis.
- Guards: `painted-overflow`, `overlap`.
- Checks: `packages/ui/test/rules.test.ts`, `packages/ui/test/tokens.test.ts`, `a slow Allo is used from the next page on` in `apps/frontend/tests/look/look.spec.ts`.

Roundness of each style, from 0 to 100:

| Style                            | Before | Now |
| -------------------------------- | ------ | --- |
| Titles and headline              | 70     | 85  |
| Body, callout, footnote, caption | 50     | 60  |
| Label, subhead, table heading    | 50     | 100 |
| Section label in the sidebar     | 50     | 100 |
| Button, sidebar item, key        | 85     | 100 |
| Badge                            | 30     | 100 |
| Table values, metrics            | 30     | 60  |
| Small capitals                   | 40     | 60  |
| Ids                              | 10     | 10  |

## Classic light by default

- Library default, docs, orchard for new people, and the script in `app.html` that runs before the first paint. Every other theme can still be picked.
- Muted text is #6a5f60 and not #7a6f70, because #7a6f70 is under 4.5:1 on the background.
- Checks: `packages/ui/test/themes.test.ts`, `apps/frontend/src/lib/theme/drift.test.ts`.

## Opening something moves nothing

- Issues on the Errors tab of the app screen open as a sheet over the page. They used to push the cards below them down.
- Menus, pickers, comboboxes, the account menu and the organization selector are all overlays.
- Orchard's own Errors list still unfolds in place, as it does on main.
- Guards: `offscreen-layer`, `tooltip-anchor`.
- Check: `opening anything on the app … tab moves nothing around it` in `apps/ui-docs/tests/screens.spec.ts` measures every neighbour before and after.

## Character from main

| Screen                | What had gone                                  | Now                                                        |
| --------------------- | ---------------------------------------------- | ---------------------------------------------------------- |
| Deployment            | Header card, pill tabs                         | Both back, tabs start at the left edge of the card         |
| Database              | Header card, pill tabs                         | Both back                                                  |
| Project               | Spotlight header, pill tabs, whole owner names | All back, with four equal figures                          |
| Usage                 | Header card, memory on the Members tab         | Both back                                                  |
| Members               | Header card                                    | Back                                                       |
| Organization settings | Header card                                    | Back                                                       |
| Instance admin        | Header card                                    | Back, and its breadcrumb starts where every other one does |
| Logs                  | Header card                                    | Back                                                       |
| Your apps             | Needs attention card beside the grid           | A strip above the grid, which keeps the grid full width    |
| Job, new job, pod     | Nothing, these had no header card on main      | Unchanged                                                  |

Check: `apps/frontend/tests/look/frame.spec.ts` holds the card corner on nine screens.

## One shell

- Jobs and Databases had different corners because pages set their own container radius. The sidebar, top bar and page now take theirs from the same tokens.
- The organization selector has one inset on its top, left and right, and its corner is the panel corner minus that inset.
- Guards: `concentric-corner`, `below-fold`.
- Check: `every screen keeps one sidebar, one edge and one card corner` in `frame.spec.ts`.

## Radius by role

| Role                              | Radius            |
| --------------------------------- | ----------------- |
| Button, chip, search, tabs        | Pill              |
| Icon button                       | Circle            |
| Row, menu item, highlight         | 6                 |
| Table, list, code, chart, console | 10                |
| Form field                        | 10                |
| Card, strip                       | 12                |
| Menu, popover, palette, panel     | 14                |
| Dialog, sheet                     | 20                |
| App, project, organization icon   | 0.225 of its size |

- Changed: Card, StatGroup, MetricPanel, ChartData, CodeBlock, Snippet, LogSurface, Table, List, ItemGroup, ItemCard, Radio cards, Textarea, Input, ColorArea, ColorField, EnvVarEditor, StepList, Dialog, Sheet, Popover, Menu, CommandMenu, LiquidNewButton, and the matching orchard styles in `app.css`, `home-page.css` and `deployment-page.css`.
- A nested corner is the outer one minus its inset.
- Guards: `concentric-corner`, `curve-clearance`.
- Checks: `packages/ui/test/radius.test.ts`, `cards share one radius` and `corners, tiles, padding, insets` in `apps/ui-docs/tests/alignment.spec.ts`, on every page.

## Squircles

- The corner was `superellipse(1.25)`, which reads as a plain arc. It is now `superellipse(1.8)` with the radius times 1.58.
- Icons use a mask, so Chromium, Firefox and WebKit draw the same shape: AppIcon, Monogram, ToneTile, ItemTile, ActivityMark, Avatar for organizations, Dock, Sidebar, orchard's ResourceTile, NewResourceModal, UpdatesModal, AlertRules, Anomalies, InvitationWelcome, DatabaseProvisioning, templates, workspaces and sign in. People stay circles.
- Against Apple's icon path the shape differs by less than 0.6% of its area at 32, 48 and 96 px in all three browsers.
- The mask had cut the status dot off the corner of ResourceTile. The dot is now outside the mask.
- Guard: `curve-clearance`.
- Checks: `apps/frontend/src/lib/design/raw-styles.test.ts` for a radius without its corner shape, and `is cut by` in `frame.spec.ts` and `apps/ui-docs/tests/layout.spec.ts`. `corners.spec.ts` compares the icon shape with Apple's path and the corners of cards and buttons. It runs in Chromium with the other specs, and in WebKit and Firefox with `pnpm --filter ui-docs test:corners`, after `npx playwright install webkit firefox`.

## No thin outlines

- Gone from: AlertStack notes, Alert, danger Card, ChartTip, CodeBlock, LogSurface, Snippet, Sparkline marks, media Button, menus, popovers, CommandMenu, avatars, environment dots, theme samples, StepPipeline, and the orchard env rows, provider icons, appearance chips and file drop cue.
- The floating sidebar lost its ring and has a soft shadow. Flush against the page it keeps one divider.
- Kept: focus rings, the edge of a glass panel, one edge on a form field, dividers in `--border-default`, and edges in high contrast and forced colors.
- Guards: `stray-outline`, `double-edge`.
- Check: `packages/ui/test/outlines.test.ts`.

## One edge per field

- Input, Textarea, SelectTrigger, Combobox, TagInput, SearchField, DatePicker, CodeInput, CodeEditor, EnvRows, ScriptEditor and ColorField had a border and a ring at once. The ring now takes the place of the edge.
- A focused checkbox, radio, select, slider, stepper or color field trades its edge for the ring too.
- Guard: `double-edge`.
- Check: `apps/ui-docs/tests/forms.spec.ts`.

## Highlight by fill, ring for the keyboard

- Selected rows, tabs, chips and toggles are a fill. The title of a chosen row is heavier too. The ring appears on `:focus-visible` only, in a soft grey between 3:1 and 5:1 that high contrast raises past 7:1. Plain `:focus` is used for two things: to drop the browser's outline, and to fill the menu row in use.
- The pressed line numbers and wrap buttons of orchard's LogViewer were 1.1:1 against their bar. They now use the same filled state as every toggle.
- Lists have one highlight that springs between rows and leaves with the pointer. Hover styles apply only to a device that hovers.
- Guards: `pointer-ring`, `keyboard-ring`, `double-highlight`.
- Checks: `packages/ui/audit/contrast.ts` in both apps, `one highlight sits on the row in use` in `lists.spec.ts`.

## Icon buttons

- Every icon-only button is a square with a circle behind it and a glyph about half its size: 12 in 24, 14 in 28, 16 in 32, 18 in 36, 20 in 40 and 44.
- Moved to it: Notifier, PageHeader, AvatarEdit, TopBar, ToggleButton, ChartTip, StepList, SeriesTable, Sidebar fold, TagInput, and the orchard pages for templates, members, settings, deployments and admin.
- Guard: `icon-circle`.
- Check: `every icon button is a circle around a glyph half its size` in `icon-buttons.spec.ts`, on every docs page.
- Orchard has its own: `icon buttons are circles` in `apps/frontend/tests/look/icon-buttons.spec.ts` walks its screens with a mouse and with touch. It found the scroll buttons of Tabs, which were not round at 44px. They are now.
- The sidebar fold button was an ellipse on touch. It is a 36px circle with a 44px target.

## Rows, lists and dividers

- Hover has real side padding and moves nothing. Name, chips and status share a baseline.
- Dividers start with the text, end inside the card and stay while a row is hovered: List, ItemGroup, Table, SettingsList, SeriesTable, pods, jobs and backups.
- Tables have quiet sort headers and no second frame inside a card.
- Jobs: the name keeps its room before the history bars, missing runs draw nothing, and the tooltip belongs to its own row.
- Padding in a card is the same on every side, also when it ends with a list.
- Guards: `uneven-padding`, `dead-space`, `hover-shift`, `tooltip-anchor`.
- Checks: `separators start with the text and stay put` and `rows follow the corners of their card` in `lists.spec.ts`, `what opens keeps its content off the curve` in `alignment.spec.ts`.

## Bars, meters and charts

- The label has the whole row, with the bar under it in the same tint: TopList, CapacityList, SeverityMeter, ActivityMeter, ProgressTrack.
- Fills are vivid and have their own tokens, apart from text. Warning starts at 80%, error at the limit: processor and memory use share `limitTone` in `apps/frontend/src/lib/utils/limit-tone.ts`, on the deployment, its metrics and the usage page. Disk, build cache and database health warn earlier on purpose, because a full disk stops writes. Each has 3:1 against its track and card in every theme, which is why the light ones are a little darker than the hex values asked for.
- Charts fill their card, and their tooltip stays on the screen.
- Normal use is blue, like a build in the activity pill on main. It was a dark grey.
- Latency by route is one track per route on a shared scale. The p50 and p95 marks print their value and share one label when they would touch.
- A dot in progress is one colored arc. The faint ring behind it is gone.
- Guards: `dead-space`, `painted-overflow`.
- Checks: `packages/ui/test/contrast.test.ts`, `apps/ui-docs/tests/bars.spec.ts`, `apps/ui-docs/tests/metrics.spec.ts`.

## Narrow widths

- Cards, the live island, settings and the sidebar answer to their own width.
- Settings has a 208 px column, and a row of pills when its own space is under 704 px.
- When a line is too narrow, the less important text leaves it whole and the name keeps its room: the member table, log bar, live island, build list, step list, series table, capacity list and item rows. A name is never cut to a few letters.
- Guards: `stub-truncation`, `overlap`, `edge-inset`.
- Checks: `member names and invitation emails show in full` at 768, 900, 1024 and 1180 in `apps/frontend/tests/look/members.spec.ts`, `a card holds its content at 240, 320 and 375`, and `nothing meets or is cut on a full screen` at 320, 375, 768, 900, 1024 and 1180, both in `layout.spec.ts`.

## Motion

| Spring    | Before | Now |
| --------- | ------ | --- |
| snap      | 400    | 192 |
| pop       | 483    | 258 |
| settle    | 367    | 233 |
| glide     | 483    | 275 |
| press     | 242    | 117 |
| track     | 342    | 200 |
| lift      | 467    | 200 |
| sheet     | 583    | 317 |
| bouncy    | 642    | 283 |
| morph     | 525    | 300 |
| bounce    | 608    | 183 |
| cinematic | 1058   | 308 |
| smooth    | 525    | 300 |
| expand    | 708    | 292 |

Times are in ms, until the move reads as finished. Menus grow from what opened them, also when they have to open upwards. Guards: `motion-speed`, `motion-origin`, `long-motion`. Checks: `packages/ui/test/rules.test.ts`, `apps/ui-docs/tests/motion.spec.ts`, `apps/ui-docs/tests/pickers.spec.ts`.

## Not decided

The corners of the command palette and of menus can be compared live on their docs pages. The defaults stay at 14 until one is picked.
