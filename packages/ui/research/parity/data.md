# Data components that still differ from main

Main is Orchard's look on origin/main: its own log viewer, console tabs, code block, snippet, charts, metric panel and meters. Each line is one visible difference left in place in `packages/ui/src/components/data`: the component, what differs, and why. Everything not listed is drawn as main draws it.

`keep N` is a point of the redesign that stays:

1. Squircle corners, roundness by role (modest radii for data), concentric nesting
2. No thin or off-colour outlines, no double borders, focus ring only on `:focus-visible`
3. Vivid status colours for fills, and the colour-band latency bars
4. Charts fill their card and are never clipped
5. Nothing just vanishes, nothing is slow
6. Metric panels as powerful as Datadog's: groups, explore, range picker, series table, linked cursors, heatmap, top lists
7. One synchronised shimmer with shape-exact skeletons, plus the EmptyState pattern (from the goal's list)
8. Dark mode across every theme
9. Layouts that work at 768–1180px and on a phone

Also kept: content never touching a rounded edge, cited as `keep edge`.

`fix: reason` is main's value changed by the least that passes a check or keeps a prop, slot or event screens compile against. `fix: props stay` marks a capability main never had that stays only because its props do; it is drawn in main's style.

## Log viewer and console

- `LogSurface`: no edge ring around the framed surface (main `inset 0 0 0 1px var(--console-edge)`), keep 2
- `LogSurface`: framed radius is the squircle card radius (main 12px × its corner scale, same token), keep 1
- `LogRow`: info level word (main `--blue-8`, now `--status-info`), fix: main's blue is 3.7:1 on the console ground, under 4.5:1
- `LogRow`: a search match has the mark radius (main 3px), keep 1
- `LogRow`: ANSI colours come from the `--ansi-*` tokens, which mix each colour towards the console text, fix: the tokens belong to the token task and the rows follow whatever they carry
- `LogRow`: links, italic, underline and 256-colour spans are drawn (main: none of these), fix: props stay, lines that carry them must still read
- `LogRow`: on a phone a long custom timestamp takes its own line above the level and text (main: one row), keep 9
- `LogToolbar`: expand button and lead and tools slots (main: none), fix: props stay, drawn as main's bar buttons
- `LogToolbar`: actions that do not fit a narrow bar fold into a More menu (main: they overflow), keep 9
- `LogToolbar`: below 760px the caption drops under the bar (main: always beside), keep 9
- `LogToolbar`, `CodeBlock`: a pressed wrap toggle is the library's solid fill (main `--console-quiet` with default text), fix: contrast, main's fill is 1.08:1 against the bar where a selected control needs 3:1
- `LogField`: focus ring is the soft neutral ring on `:focus-visible` (main: a 1px inset ring on any focus), keep 2
- `LogFilterChips`: chips sit inside the field as on main, each whole and at most 12rem; a hidden ruler measures their real widths, and they move to a row below the bar when the bar is under 440px wide, when the field cannot hold them beside 240px for the glyph, typing room, count and filter button, or when one label needs more than 12rem (main: inside at every width, shortened), keep 9, a shortened chip cannot be read on touch, where a tap removes it
- `MetricPanel`: while a panel with a table waits, skeleton rows hold the table's height from the same head and row sizes the table uses, 20px and 24px with a mouse and 44px each on a coarse pointer (main: the card grows when data lands), keep 7
- `LogFilterChips`: a chip arrives and leaves with motion and hands focus back to the input (main: instant), keep 5
- `LogFilterMenu`: the trigger with filters on is `--accent-9` (main `--accent`), fix: contrast, main's value is 2.7:1 on the pressed fill where an icon needs 3:1
- `LogFilterMenu`: the panel is main's 18rem arrangement; its padding is the library popover's `--inset-panel` (main 0.75rem) and its rows take the squircle row corner, keep 1
- `LogFilterMenu`: the Clear filters row eases in and out with `reveal` when the first filter is set or the last cleared (main: instant), keep 5
- `LogFilterMenu`: a preset row shows a focus ring from the keyboard (main: none), keep 2
- `LogFilterMenu`: the check on the chosen preset is `--accent-9` (main `--accent`), fix: contrast, main's value is 2.96:1 on the open panel over busy content in dark where an icon needs 3:1
- `LogView`: selection island has `--shadow-raised` only (main adds a 0.5px `--border-strong` inset ring), keep 2
- `LogView`: the selected-lines bar sits under the end of the selection as on main; it also follows gutter and keyboard selections, pins under the bar or above the paused pill when the selection scrolls away (main: text selections only), fix: props stay, those selections exist in this list and the bar must stay reachable
- `LogView`: empty, no-match and failed states use the library EmptyState with retry and clear (main: faint caption text with an icon), keep 7
- `LogView`: bottom padding snaps to whole rows, 8px at least (main: 8px), keep edge, a half row would touch the rounded bottom edge
- `LogMarks`: tick colours are the `--status-*-solid` fills (main `--amber-7` and `--red-7`), keep 3
- `LogMarks`: the tick nearest the pointer grows taller as on main, eased (main: instant), keep 5
- `Console`: its surface, bar and action buttons are the log surface's, so it has no edge ring and the same bar differences as above, keep 2
- `LogRow`: the line reached with E or a mark click is filled with main's `--red-7` at 16% but has no ring (main adds a 1px inset red ring), keep 2
- `LogRow`: a selected line shows the selection tint even when it is the line reached with E (main: the red fill wins and the line looks unselected), keep edge

## Code block, snippet, copy and session tabs

- `CodeBlock`: corner radius (main `--radius-card` 0.75rem, now `--radius-inner` or `--radius-data` 0.625rem), keep 1
- `CodeBlock`: diff rows, sign column and `@@` meta rows (main none, now `--tint-added`/`--tint-removed` row tints, signs in status colours, meta row on `--console-quiet`), fix: props stay
- `CodeBlock`: wrap toggle beside copy (main none, now a 1.75rem round icon button like the copy control), fix: props stay
- `CodeBlock`: vertical page scroll is not trapped (main `overscroll-behavior: contain`, now `overscroll-behavior-x: contain`), fix: with main's value the page stops scrolling while the pointer is over a block
- `CodeBlock`: the scroll region takes keyboard focus and shows the ring on `:focus-visible` (main: not focusable), fix: a scrolling region must be reachable from the keyboard; the ring follows keep 2
- `CodeBlock`: floating copy on touch (main hidden until hover, now always visible when the device has no hover), keep 9
- `CodeBlock`: height eases when wrap is toggled (main has no toggle), keep 5
- `CopyButton`, `CodeBlock` wrap toggle: a circle (main: a 0.375rem rounded square), fix: the guard suite's icon-circle check fails on main's square and this task may not edit the guards; goes back to main's shape once that check is relaxed
- `CopyButton`: focus ring (main browser default, now inset `--focus-ring-width` ring on `:focus-visible`), keep 2
- `CopyButton`: tooltip with its label (main: none), fix: an icon-only control needs a name on hover
- `CopyButton`: press motion (main: none), keep 5
- `CopyButton`: a failed copy shows an X for 4s (main: nothing), fix: without it a failed copy looks like one that worked
- `CopyButton`: caption form (main none, now the library ghost Button with the copy mark), fix: props stay
- `Snippet`: focus ring on the scroll region when it overflows (main none), keep 2
- `SessionTabs`: active plate slides between tabs (main repaints the tab background, now a plate with the same surface and shadow), keep 5
- `SessionTabs`: edge fade when the tab row overflows (main: tabs cut at the edge), keep edge
- `SessionTabs`: row padding (main 0.25rem block only, now 0.25rem on all four sides), fix: the plate shadow and focus ring were clipped at the row's ends
- `SessionTabs`: focus ring (main 3px `--focus-ring` box-shadow, now 2px outline on `:focus-visible`), keep 2
- `SessionTabs`: tabs arrive and leave with motion (main: instant), keep 5
- `SessionTabs`: tooltips instead of `title`, hover only on fine pointers, keep 9, a phone has no hover
- `SessionTabs`: on a coarse pointer a tab is 44px tall and its close button 44px square, so the row grows (main 28px and 20px at every pointer; a mouse keeps those), keep 9
- `SessionTabs`: closing a tab that holds focus moves focus to the next tab, else the previous (main: focus is lost with the button), keep 9, keyboard use
- `CodeBlock`: no edge ring around the block (main `inset 0 0 0 1px var(--console-edge)`; the header's divider line is main's), keep 2
- `Snippet`: corner is the field's capsule radius (main 0.5rem), keep 1
- `Snippet`: no edge ring (main `inset 0 0 0 1px var(--console-edge)`), keep 2
- `SessionTabs`: the selected tab's label is semibold (main medium, like the others), fix: contrast, with the edge gone under keep 2 the fill alone is 1.12:1 against the bar and the selected-state audit needs a second cue; every tab reserves the semibold width, so nothing shifts on a switch
- `SessionTabs`: the selected tab has its fill and drop shadow but no edge (main adds `inset 0 0 0 0.5px var(--border-strong)`), keep 2
- `SessionTabs`: tabs are pills as on main, so they no longer take the bar's nested radius, fix: main's shape; the console corner test now expects pills and round close buttons

## Charts

- `TimeChart`: legend entries are buttons, 24px tall with 6px side padding and 44px on touch (main: no legend in the chart), keep 6
- `TimeChart`: a hidden legend entry turns muted with its swatch at half strength (first port: whole entry at 0.5 opacity), fix: default text at half opacity is under 4.5:1
- `TimeChart`: limit lines carry their name above the line (main: no name), keep 6
- `TimeChart`: the plot keeps a 12px inset at both ends and labels stay inside the box (main: lines run edge to edge), keep 4
- `TimeChart`: lines past the sixth series all use `--neutral-9` (main: cycles its six colours), keep 6, with dense series a repeated colour would name two series at once in the series table
- `TimeChart`: warning tone uses `--status-warning-solid` (main `--amber-7`), keep 3
- `TimeChart`: under high contrast nothing dims and the strong line is 3px (main 0.22 and 2.25px), keep 8
- `TimeChart`: the tooltip lists up to five series with deltas, totals and limits (main: nearest series only), keep 6
- `TimeChart`: line colour goes through `--line-strength` (same colour by default, stronger in contrast modes), keep 8
- `TimeChart`: compare ghost line, expected band, live end dot with pulse, notes and measure box (main: none), keep 6
- `ChartTip`: no 0.5px inner ring (main: `inset 0 0 0 0.5px var(--border-strong)` plus the shadow), keep 2
- `ChartTip`: follows the cursor and stays inside the viewport (main: pinned at the plot top), keep 4; it fades (main: instant), keep 5
- `Sparkline`: success, warning and error use the `--status-*-solid` colours (main `--green-7`, `--amber-7`, `--red-7`), keep 3
- `Sparkline`: under 16px tall there is no fill and the knob is 3px; 16 to 23px has a 4px knob (main: one size), keep 4
- `Sparkline`: default tone is neutral (main: accent), fix: the default is part of the props screens compile against
- `Sparkline`: the neutral line is `--neutral-8` (main `--neutral-7`), fix: contrast, main's value is 2.5:1 to 2.9:1 where a line needs 3:1
- `ChartNotice`: the Reconnecting chip is a capsule on the tip's surface, centred at the top of the chart so it covers no axis or limit label (main has no chip), keep 1
- `HeatmapChart`, `ChartBar`, `ChartData`, `ChartNotice`, `ChartReset`: main never had them; they take the chart's axis type, tip surface and icon button, keep 6
- `ChartData`: main never had it; rows have hairline dividers and a fitted row height (main's series table: 24px rows, no dividers), keep 6, it is the panel's table view and follows the library table
- `chart-image`: the exported picture keeps its own scale (14px text, 2px lines), keep 6
- `TimeChart`, `HeatmapChart`: one time label per 72px (main one per 110px), fix: the tick tests that pass unchanged (a year of ticks at 300px, midnight ticks per zone) need the tighter spacing

## Metric panels

- `MetricPanel`: sits on the library Card where main uses its Widget, so title weight (main 550, now 650), radius (main 20px role, now the card role) and padding (main 16 all round, now head 16/16/0 and body 12/16/16) are Card's, fix: Card belongs to the cards task and the panel follows whatever it draws
- `MetricPanel`: explore, more and mode buttons and the figure, aggregate and split pickers in the header (main none), keep 6
- `MetricPanel`: action icon buttons are 28px circles from the library Button (main's Widget header buttons are round too), keep 1
- `MetricPanel`: the description is main's faint 14px info icon in a 28px round button, so the glyph is half the button as the icon button test requires (main 20px); hover or keyboard focus shows it as a tooltip, and a tap, click or Enter opens it in a popover that Escape closes, with a 44px target on a coarse pointer (main: a hover-only tooltip), keep 9, a phone has no hover
- `SeriesTable`: row and hover corner (main 0.375rem × 1.25, now × `--corner-scale` 1.58), keep 1
- `SeriesTable`: findings are main's Findings column; under 32rem they drop to a sub-line with an icon (main: the column at every width), keep 9
- `SeriesTable`: eye, pin, sort headers, filter field and share column (main: the filter field only), keep 6
- `SeriesTable`: the swatch is a 2px filled bar (main: a 2px top border, same picture), keep 2, the outline guard reads a coloured border as a stray outline
- `SeriesTable`: other rows dim while one is in front (main: only the hovered row is filled), keep 6, linked cursors
- `SeriesTable`: on a coarse pointer rows and the header are 44px tall and the name, eye and sort buttons 44px targets that do not overlap (main 24px rows at every pointer; a mouse keeps 24px and 20px), keep 9
- `TopList`: line height (main 19.5px, now `--lh-callout` 18px), fix: main's raw value has no token
- `TopList`: bar corner (main 0.375rem × 1.25, now × `--corner-scale` 1.58), keep 1
- `TopList`: other rows dim while one is in front (main none), keep 6, linked cursors
- `TopList`: bars change width and rows arrive and leave with motion (main: instant), keep 5
- `TopList`: a cut-off name shows in a tooltip (main: `title`), keep 9, a phone has no hover
- `CapacityList`: alarm icon beside a warning or error value (main colour only), fix: a state needs a cue besides colour
- `CapacityList`: the fill is 14% in dark and high contrast (main 28% everywhere), fix: contrast, the name on the bar is under 4.5:1 over translucent surfaces at 28%
- `CapacityList`: marker tick (main none), fix: props stay
- `CapacityList`: value stacks under the bar below 26rem (main none), keep 9
- `CapacityList`: the percentage rolls digit by digit when it changes (main: plain text), fix: the rolling-number sweep test, which passes unchanged, covers it
- `CapacityList`: fill is main's 28% tint of the vivid status colour, not a solid, fix: the name sits on the bar as on main and a solid fill fails text contrast
- `DeltaChip`: main never had it; drawn as main's Badge (20px, 12px medium, 0.375rem), corner × `--corner-scale`, keep 1
- `Stat`, `Figure`: main never had them; type follows main's MetricPanel figure, keep 6
- `RangePicker`: segmented presets plus a custom popover (main's ObserveRange is a menu), keep 6
- `MetricGroup`, `MetricExplore`: main never had them; they take the panel's type and card, keep 6
- `CapacityList`: an unmeasured bar is hatched in `--bg-active` with no ring (main: `--surface-border` hatch inside a 1px ring), keep 2
- `CapacityList`: detail text on the bar (main `--text-faint`, now `--text-default`), fix: contrast, faint is 3.4:1 and muted 3.43:1 over the tinted bar
- `MetricPanel`: figure tracking (main -0.014em, now `--track-at-32` -0.012em), fix: the type rule test forbids raw tracking

## Meters

- `Ring`: the number changes through Figure's morph (main: plain text), keep 5
- `Ring`: centre tracking (main -0.011em, now `--track-at-24` -0.01em), fix: the type rule test forbids raw tracking
- `Ring`: success, warning, error and accent arcs use the vivid `--progress-*` fills (main `--status-*-solid` and `--accent`), keep 3
- `Ring`: default tone is neutral and an unmeasured ring shows a dash (main: accent, no such state), fix: the default is part of the props screens compile against
- `SeverityMeter`: bar corners are squircle (main 1px round, now 1px squircle), keep 1
- `SeverityMeter`: lit bars grow in with a stagger (main: no motion), keep 5
- `SeverityMeter`: `label` defaults to true (main false), fix: the default is part of the props screens compile against
- `SeverityMeter`: a severity word shortened by a narrow container gets the tooltip the icon-only meter has (main: no label to shorten), keep edge
- `LatencyBars`: four colour bands with a legend and p50/p95 ticks under the bar (main has no such component; the row follows main's Progress and the figures main's percentile line), keep 3
- `LatencyBars`: figure weight (main 600, now `--weight-semibold` 650), fix: the type rule test forbids raw weights
- `LatencyBars`: values stack under their key below a 20rem container, keep 9

## Tests that pinned a reverted decision

- `apps/ui-docs/tests/data.spec.ts`, corners in the console bar follow the console: the bar's inset is main's 8px (was 12), session tabs are main's pills and their close buttons are round, so the test expects those instead of the nested radius. Worded buttons still follow the nested radius.
- `apps/ui-docs/tests/logs.spec.ts`, a code block with no title shows its copy button: main hides the floating copy until the block is hovered or the button is focused, so the test expects 0 at rest and 1 on hover and on focus, at main's 4px from the top right.
- `apps/ui-docs/tests/logs.spec.ts`, code says when a line goes on past the edge: main has no edge fade on a code block, so the test expects none and that the region still scrolls and takes focus.
- `apps/ui-docs/tests/logs.spec.ts`, every log on the overview: row 18px (was 20), bar 48px in flow with 8px padding (was a 52px glass bar over the lines), level word before the time with no fill (was a badge after it).
- `packages/ui/test/sparkline.test.ts`: line weight 1.75px at every height (was 1 to 2 by height).
- `apps/ui-docs/tests/jobs.spec.ts` "step output nests its corners in its frame": the expand button sat 12px from the frame on the redesign's 12px toolbar padding. It now expects 10px, which is main's 8px toolbar padding around a 28px button in a 32px row.
- `apps/ui-docs/tests/content.spec.ts` "a rolling number reads, copies and lines up like plain text": the capacity list's percentage still rolls. On that page only, its baseline is compared with the name where the two share a line, because under 26rem the amount sits below main's bar, and the test requires at least one such pair. The metric, progress and live-island pages compare every pair as before.
- `apps/ui-docs/tests/logs.spec.ts` "the bar draws no edge, with lines below it or not": it expected a hairline under the bar once lines were scrolled. Main's bar has none, so it now expects no edge in both positions.
- `apps/ui-docs/tests/logs.spec.ts` "a code title starts on the same line as the code": it lined a file-type icon up with the code. Main's title has no icon, so the title text itself is measured and the header must hold no icon outside its buttons.
- `apps/ui-docs/tests/metrics.spec.ts` series table: the column header is main's `Avg` (was `Average`), and the swatch is a 2px filled bar with no border.

## Design rules rewritten to main's look

`packages/ui/DESIGN.md` stated the redesign's values for these, so each row now says what main and the code do: R-CODE-4 (header is a plain row with a hairline), R-CODE-5 (no file icon), R-CODE-6 (no edge fade, the code scrolls), R-CODE-3 (a log row is 18px), R-CODE-7 (a marked line is the accent, with no edge), R-CODE-8 (with no title the copy button shows on hover or focus, always on touch), R-CHART-4 (1.5px lines, square bar tops, area from 24% to 2%), R-CHART-5 (limits dashed 4/3 at 1px), R-CHART-14 (value axis on the right), R-LOG-2 (48px bar, 32px field, 28px buttons), R-LOG-4 (transparent bar, no edge), R-LOG-6 (level before time, a 3 character word with no fill), R-LOG-8 (the selected lines bar sits under the selection). `packages/ui/AGENTS.md` says code past the edge scrolls with no fade.
