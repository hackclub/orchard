# Components that still differ from main

Main is Orchard's look on `origin/main`; for a library component that is its port at commit eb0f16e93, before the redesign. Each line is one visible difference left in place: the component, what differs, and why. Token differences are in [tokens.md](tokens.md) and are not repeated here: corner radii and shape (keep 1), the neutral focus ring (keep 2), status colors (keep 3) and Classic Light as the default theme apply to every component.

`keep N` is a point of the redesign that stays, numbered as in the task:

1. Squircle corners, rounded by role and nested concentrically
2. No off-color outlines or double borders, and a neutral focus ring
3. Vivid status colors and the latency bands
4. Charts that fill their card
5. Motion, with no menu over 200ms
6. Metric panels
7. One shimmer and shape-exact skeletons
8. Dark mode in every theme
9. Layouts from 768 to 1180 and on a phone

`fix: reason` is main's value changed by the least that passes a check.

## Settings

- SettingRow: the gap between a wrapped label and its control is 8px where main's was 16px; seen only when the row wraps, below 1280, keep 9
- SettingRow: code in a hint is 0.92em (`--text-code-inline`) where main's was 0.95em, fix: no token carries 0.95em
- Stepper: capsule with round step buttons, and `shape` draws the same for both values, keep 1
- Stepper: disabled is faint text where main faded it to 0.45, and a step that can't go further isn't faded to 0.6, fix: the contrast sweep (R-COLOR-10) measured main's fade at 1.47:1 and 2.59:1 of 3:1
- Slider: the knob has no 0.5px ring, keep 2
- Slider: the pressed knob grows to 1.12 where main's grew to 1.18, and it follows the pointer on a spring, keep 5
- AmountSlider: no 0.5px rings on the track and thumbs, no 1.5px inset ring on the resting thumb and no 2px error ring on a thumb over its limit, which its stronger shadow and the value's error edge mark, keep 2
- AmountSlider: off is faint text on a grey fill where main faded it to 0.55, fix: R-COLOR-10 measured main's fade at 3.67:1 of 4.5:1
- AmountSlider: a value over its limit has a 1px error edge, fix: R-COLOR-10 measured the field's edge at 1.08:1 of 3:1
- SecretString: no edge, where main drew a 1px `--console-edge` ring, keep 2
- CodeEditor: the edge is `--control-edge` where main's was `--console-edge`, keep 2
- CodeInput: cells have no 0.5px ring, keep 2
- CodeInput: disabled cells use the disabled field's colors where main faded them to 0.5, fix: the contrast gate measured main's fade at 3.13:1 of 4.5:1
- CodeInput: no blinking caret and no pop when a digit lands, keep 5
- ColorField: the swatch has no inset 1px ring, keep 2
- ColorField: the label is weight 650 where main's was 600, fix: a weight is a token (R-TYPE-7)
- ColorField: disabled is faint text and a grey swatch where main faded it to 0.5, fix: R-COLOR-10 measured main's fade at 3.18:1 of 4.5:1
- ColorField: opens the library's color picker where main opened the browser's, behavior added since
- SwatchPicker: the chosen swatch has a grey halo that glides where main drew a 2px accent ring, and swatches have no inset ring, keep 2 and keep 5
- ImageField: the well has no 0.5px ring, keep 2
- AvatarEdit: no 1px ring, keep 2; the veil over the picture is 60% black where main's was 45% of `--neutral-10`, keep 8
- DnsRecord: no 0.5px outer ring, keep 2; stacks its cells in a narrow box, keep 9; has a TTL column, behavior added since
- EnvVarEditor: no 1px ring round the sheet, keep 2; the hovered row is a plate that glides where main filled the row, keep 5; rows are 44px tall on a touch screen, keep 9
- StepRail: the hover plate is inset from the text by 4px where main's was flush, kept fix for content touching a rounded edge
- CheckList: long text gives way by priority, keep 9
- CheckList: the meter is the shared progress ring, which the progress task restores
- SettingsRail: the chosen and hovered fills glide between rows where main's switched, keep 5
- SettingsRail: links are weight 550 and the chosen one and group titles 650, where main drew all three at 600, fix: the contrast audit measured main's chosen fill at 1.21:1 of 3:1 against its neighbors, so the chosen link is also heavier, and a weight is a token (R-TYPE-7)
- SettingsRail, SettingsShell, SettingsColumns: the rail becomes a row of pills when its container is under 44rem, where main switched on the window's width, keep 9
- SettingsShell: padding is 16px on a phone, keep 9
- SettingsShell: its docs page can only show the narrow layout, because the docs stage is 640px wide; the two-column layout is on `/screens/org-settings`
- ThemePicker: the wheel has no inset 1px ring, keep 2; its nodes glide, keep 5

## Jobs

- JobCard: lifts on hover with the shared motion where main moved it up under a hover shadow, keep 5
- JobCard: folds to two rows when its container is under 40rem, where main folded under 33rem or an 860px window, keep 9
- JobCard: folded, the run strip has its own row at the left with the status under it and Run at the right, where main's folded card kept the strip at the top right beside the name, keep 9
- JobCard: the project shows only with 6rem of room beside the name, and goes whole otherwise, keep 9
- JobCard: Run and the menu button are the library's 28px buttons where main's were 30px; the buttons task restores them
- ScheduleBadge: no tinted 1px border, keep 2; a capsule, keep 1
- RunHistoryStrip: bars have squircle corners, keep 1
- RunHistoryStrip: a linked bar's target with a mouse is 10px wide and 24px tall, tiling edge to edge, so main's 6px bars and 4px gap stay and all 10 runs show; on a touch screen linked bars sit 44px apart, fix: each bar is a target of 24px tall with a mouse and 44px with a finger
- RunHistoryStrip: on a touch screen a linked strip shows 5 runs when its container is under 60rem and 3 under 44rem, and, with any pointer, an unlinked strip outside a job card shows 3 when its container is under 28rem (a job card always shows all ten), keep 9; the older runs are left out there, not scrolled to, because ten 44px targets are 434px wide, wider than a phone's card, and a sideways scroll inside a card that is itself a link is easy to trigger by mistake
- RunHistoryStrip: a muted bar is `--border-strong` and an empty slot `--fill-medium`, keep 8: main's colors can't be seen in dark
- StepRing: no 1px outline, and a pending step is a filled disc, keep 2
- StepDots: a pending dot is filled where main's was outlined, keep 2
- StepPipeline: the tab and the cards have no border; the 1px edge is a neutral ring in the shadow, there in every state and never tinted, where main tinted the border on failed and running, keep 2
- StepPipeline: the wire is drawn as a 2px dashed gradient where main's was a border, keep 2
- StepPipeline: a waiting or skipped step keeps its edge, loses its drop shadow and mutes its name where main faded it to 0.55, fix: the contrast audit measured main's fade at 3.5:1 and 2.4:1 of 4.5:1
- StepPipeline: card gap 12 (main 10.4), wire 20 long (18.4), tab padding 4/8/4 (3.5/9.6/4.5), tab and wire inset 16 (14.4), output indent 40 (38.4), fix: spacing tokens only (R-SPACE-1)
- StepPipeline: the summary hides under 16rem and the output loses its indent under 26rem, keep 9
- StepList: cards, the code chip and the kind tiles have no 1px border, and "Add step" is a ghost button where main's was a dashed box, keep 2
- StepList: the open card keeps the neutral edge under the shared lifted shadow, where main tinted the border purple under a deeper shadow, fix: a shadow is a token with a dark value (R-ELEVATION-1)
- StepList: row padding 12 and height 44 (main 10.4 and 40.8), side inset 12 (13.6), gaps 8 (9.6), actions gap 4 (2.4), body padding 16/12/16 (16/13.6/17.6), chip padding 0/4 (1.6/5.6), fix: spacing tokens only (R-SPACE-1)
- StepList: move and delete are the library's 28px icon buttons where main's were 26px; the buttons task restores them
- StepList: the summary shows only with 12rem of room, then the language chip goes, and the name keeps the line; the summary also hides under 26rem, the number, kind and code under 18rem, and the toggle is 44px on a touch screen, keep 9
- StepLogs: the library's log surface with its filter and toolbar, titled "Output", where main drew a bordered box, behavior added since
- EnvRows: the field edge is `--control-edge`, with no hover fill, and "Add variable" is a ghost button, keep 2
- ScriptEditor: the field edge is `--control-edge`, keep 2
- PipelineArt: shapes are filled where main outlined them with a 1px border, keep 2
- Every label main set at 600 or 700 (names, tabs, labels, badge, live duration, step numbers): `--weight-semibold`, 650 in light and 630 in dark, fix: a weight is a token (R-TYPE-7) and no 600 or bold token exists
- ScheduleBadge: long text stays on one line and ends in an ellipsis with a tooltip, where main wrapped, fix: a wrapped pill puts the icon inside the curve (R-INSET-1)
- ScheduleBadge: icon gap 4 (main 5.6), fix: spacing tokens only (R-SPACE-1)
- JobCard: title gap 8 (main 9.6), main column gap 4 (5.6), fix: spacing tokens only (R-SPACE-1)
- JobCard: the project and schedule badge sit above the card's link, so a click on them does not open the job, fix: their tooltips could not open under the link
- JobForm: section side padding 24 (main 25.6), head gap 4 (2.4), head margin 16 (17.6), fix: spacing tokens only (R-SPACE-1)
- StepEditor: gap 16 (main 14.4), label margin 8 (7.2), fix: spacing tokens only (R-SPACE-1)
- EnvRows: input padding 8/12 (main 10/14), fix: spacing tokens only (R-SPACE-1)
- ScriptEditor: gap 8 (main 9.6), textarea padding 12/16 (13.6/16), chip margin 12 (11.2), fix: spacing tokens only (R-SPACE-1)
- ScheduleField: preview gap 4/8 (main 4/7.2), top margin 12 (10.4), fix: spacing tokens only (R-SPACE-1)
- PipelineArt: connector 16 (main 17.6), tab 48x12 (51.2x13.6), tab inset 12 (12.8), card gap 8 (9.6), fix: spacing tokens only (R-SPACE-1)
- StepLogs: title gap 8 (main 6.4), fix: spacing tokens only (R-SPACE-1)

## Activity

- ActivityRow: a chosen row's title is weight 650, where main marked it with the row tint alone, fix: the contrast audit measured main's tint at 1.14:1 of 3:1 against its neighbors
- ActivityRow: the chosen row has an edge in high contrast only, keep 2
- ActivityRow: the status dot is the shared 12px dot, which the content task restores
- ActivityRow, NeedsAttention, RecentBuilds: rows are padded 8px with a matching negative margin, so the hover tint has a rounded inset, keep 1
- ActivityMark: squircle tiles, keep 1
- ActivityMark: the 36px mark's corner is 22.5% of its side (8px) where main's was 6px, keep 1
- ActivityMeter, Notifier, LoadingBar: the ring and bar are the shared progress track, which the progress task restores
- AlertStack, FeatureHero, Dock, Slider, AmountSlider: shadows are mixed from `--scrim`, which stays black in dark, where main mixed them from ink (`--neutral-10`), which turned them into a light glow in dark, keep 8
- AlertStack: no 0.5px tinted line round each alert, keep 2
- AlertStack: the count uses the vivid status colors, keep 3
- AvatarStack: the "+N" count has 8px of padding each side, so "+4" is wider than main's 24px circle and a long count grows, kept fix for content touching a rounded edge
- Dock: the art card has the 1px card edge where main drew a 0.5px inset line, keep 2
- Dock: the glyph's shadow is a drop shadow under the squircle, softer than main's, keep 1
- Dock: a tile lifts to 1.015 on hover and presses to 0.98, keep 5
- Dock: a tile that has to wait is grey where main faded it to 0.5, fix: R-COLOR-10 measured main's fade at 3.18:1 and 2.1:1 of 4.5:1
- FeatureHero: no 0.5px ring on the poster, keep 2
- FeatureHero: the title's line height is 38px and its tracking -0.012em where main's were 40px and -0.014em; they come from `--lh-display` and `--track-display`, which the tokens task owns
- RecentBuilds: messages in the short list share one column and the time column is at least 56px, where main sized each row alone, keep 9
- Notifier: row corners nest in the panel's, keep 1
- Notifier: the row's action buttons are circles; the icon button sweep pins them and isn't this task's to change
- Notifier: a failed pill shows its title and clock and leaves the reason for the open sheet, where main cut the reason to a few letters ("Build ran out …"), keep 9
- Notifier: in a box under 330px with two more activities beside it, the phase gives way to the name and the clock, keep 9
- Notifier: in a window of 480px or less the gaps and the sheet's padding are 8px where main's were 10px and 12px, so a long title keeps its room, keep 9

- ActionRow: the action wraps under the label when both don't fit, as on main; the two-column docs examples (about 265px each) wrap where main's wider examples (about 300px) kept one line, and the single preview matches
- AvatarStack: avatars are circles where main's were rounded squares; the shape comes from the shared Avatar, which another task restores
- FeatureHero: the poster follows the card's width as on main, so it is smaller in the docs (about 104px against 130px at 1280) only because the docs frame is narrower

## Live island

- LiveIsland: the open card's corners are 12px where main's were 22px, and Open, Cancel and Dismiss are capsules where main's had 8px corners, keep 1
- LiveIsland: the focus ring on the card's buttons is `--island-muted`, fix: the contrast audit measured the ring at 1.73:1 of 3:1 on the island in light high contrast
- LiveIsland: grows to 1.02 on hover where main's grew to 1.04, keep 5
- LiveIsland: a change of phase or outcome cross-fades part by part where main faded the whole row, and the sign in the open card glides beside its word, keep 5
- LiveIsland: under 320px the open card puts its state under the name, keep 9
- LiveIsland: in the open card the state stops at 60% of the row, so a long name keeps its room and a long phase gives way, where main let the state take its full width, keep 9
- LiveIsland: the cards stacked under an open island have 12px side padding where the open card has main's 14px, keep 9
- LiveIsland: a long name and a long phase share the pill by priority, where main let the phase shrink to nothing, keep 9
- LiveIsland: more than two activities show a "+N" count and fan out as cards under the open one, behavior added since
- PhaseBar: while running it fills as far as the progress over a faint track, where main filled the whole width, behavior added since
- PhaseBar: the running part has a moving sheen where main's pulsed, keep 5
- IslandPill: a capsule where main's was an 18px squircle, keep 1; no 0.5px inset line, keep 2
- IslandSheet: 12px corners where main's were 20px, keep 1; no 0.5px inset line, keep 2

## Test expectations changed to main's

- `apps/ui-docs/tests/island.spec.ts`, "the open island never shows two states at once": the phase bar's first part starts at the track's edge and rests level with it (0, was the redesign's 2px inset); with no inset left inside the track, a part may run up to one 2px gap past the track's end while it moves, so the test now allows 2px (was 0.05px) and checks that the track clips it
- `apps/ui-docs/tests/activity.spec.ts`, "activity rows share one height" is now "an activity row is 56 tall with a second line and 44 without"
- `apps/ui-docs/tests/settings.spec.ts`, "Rows in a settings card share columns and nest their corners" (now "… and sit flush in the card") and "Lines in a settings card start with the text and stay on hover": rows are flush with the list and the line is main's inset shadow
- `apps/ui-docs/tests/cards.spec.ts`, "job cards say their status by the name" (now "job cards put one status badge over the time, inside the inset"): the badge sits 4px above the time in the right column, as on main (was 8px right of the name)
- `apps/ui-docs/src/routes/screens/database/Database.svelte`: Usage keeps its own height and Health is a fill widget, since main's shorter check rows left spare height that two self-sizing widgets fought over (guard: uneven-padding at 1024)
- `apps/ui-docs/tests/jobs.spec.ts`, "a linked run is easy to hit with a mouse": the target is 10px wide and 24px tall with a pitch of 10 (was 24 both ways), so main's bar spacing and all 10 runs stay
- `packages/ui/test/jobs.test.ts`, waiting and skipped pipeline cards: the shadow is the 1px edge (was `none`)
