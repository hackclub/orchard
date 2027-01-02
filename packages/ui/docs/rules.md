# Design rules

The tokens and components meet these rules, in Orchard as in the docs app.

Cite a rule by its ID, for example `R-FOCUS-1`. **[tested]** means `test/rules.test.ts` checks it on the tokens. The other rules are checked in review.

Sources link to the notes in `research/`, where every rule has its original URL. The rules marked Orchard come from its own design guide.

Terms used below:

- **Grounds**: `--bg-app`, `--bg-surface`, `--bg-raised`, `--bg-sunken`, `--bg-hover` and `--bg-active`.
- **Resting grounds**: `--bg-app`, `--bg-surface` and `--bg-raised`.
- **Visible time**: how long a spring takes to stay within 5% of its target. The settle time in `springs.css` is longer, because the tail is too small to see.

## Layout

- **R-LAYOUT-1** Highlights never touch. Where one row can be selected while another is hovered, keep at least 4px between rows. Example: sidebar rows with `gap-1`. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))
- **R-LAYOUT-2** A block shares one text column: every line in it starts at the same x. Status dots and their labels line up down a list. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))
- **R-LAYOUT-3** [tested] Padding is the same on all sides of a card: `--card-pad` 16 for every card, `--card-pad-lg` 24 for dialogs and sheets. It comes from the radius: at least radius x 0.6, on the 4px step. It's never less than the gap between the things inside. A compact `PageLayout` keeps it. ([R-INSET-3](../DESIGN.md))
- **R-LAYOUT-4** A card title sits 12px above its content. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))
- **R-LAYOUT-5** No bordered card inside a bordered card. Nest only raised cards in a sunken tray. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))
- **R-LAYOUT-6** Size to content. A one-line note gets a one-line card. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))
- **R-LAYOUT-7** A fact sits on the thing it describes, never as a loose caption under a toolbar. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))
- **R-LAYOUT-8** In a one-column form every label sits above a full-width control. Label and control share a row only in a settings list. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))
- **R-LAYOUT-9** A group title in a menu or sidebar sits 8px above its first row, twice the 4px between rows, and 24px below the group before it. Example: "Foundations" over "Introduction". ([R-GAP-11](../DESIGN.md))
- **R-LAYOUT-10** Nothing meets or is cut. Two texts, or a text and a control, never overlap or touch, and cut text ends in an ellipsis. `layout.spec.ts` in the docs app checks every component page at 1440, 1024, 768 and 390. ([R-MEASURE-17](../DESIGN.md))
- **R-LAYOUT-11** Nothing moves while a page loads. The layout shift is exactly 0 on a slow line, fonts included. `layout.spec.ts` checks it at 1440 and 390. ([R-STATE-1](../DESIGN.md), [R-STATE-8](../DESIGN.md))

## Emphasis

- **R-EMPHASIS-1** A screen gets one or two semibold things: its title, and anything that is wrong. Section and group titles are semibold but smaller. Names in rows are medium, healthy states regular. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))
- **R-EMPHASIS-2** One primary button per view. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))
- **R-EMPHASIS-3** Color means something. Red is broken, amber is in progress, green is healthy. The accent marks the primary action and the current place. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))
- **R-EMPHASIS-4** Glass is for what floats or stays over content: overlays, the sidebar, the top bar and a label on a picture. Never a card, row or page. ([R-MATERIAL-1 to R-MATERIAL-4](../DESIGN.md)) ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))
- **R-EMPHASIS-5** Show status in words, and put actions for a repeated item on hover and on keyboard focus. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))
- **R-EMPHASIS-6** One thing always looks the same. An app, a database or a job uses one row design everywhere. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))

## Behavior

- **R-BEHAVIOR-1** Every action shows its result. If the change is somewhere else, go there. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))
- **R-BEHAVIOR-2** Everything wrong on a page is in one stack of alerts, and what is not critical can be dismissed. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))
- **R-BEHAVIOR-3** In a chart zero is drawn, and a missing value is a gap. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))
- **R-BEHAVIOR-4** The browser draws none of our controls: no native color, date or range popup, number arrows, select list, checkbox, progress bar, details marker, `title` tooltip, `alert`, `confirm` or `prompt`. Keep the native element inside the component when it helps screen readers. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))
- **R-BEHAVIOR-5** Two things stay with the system. On touch, a date field opens the phone's own picker, which has larger targets and the person's language. Choosing a file opens the system's file window, because a page can't list files. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))
- **R-BEHAVIOR-6** Scrollbars are thin, without arrows, on a clear track. `--scroll-thumb` changes their color, for example on a console. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))

## Color and contrast

- **R-COLOR-1** [tested] Default, muted, faint and link text has at least 4.5:1 on every ground, in light, dark and high contrast. Default text has 7:1 on the resting grounds. ([R-TONE-1](../DESIGN.md), [R-TONE-2](../DESIGN.md), [R-TONE-3](../DESIGN.md), [Apple](research/apple-hig.md), [Primer](research/github-primer.md), [Carbon](research/ibm-carbon.md))
- **R-COLOR-2** [tested] Status text has at least 4.5:1 on its own tint and on the resting grounds. ([Primer](research/github-primer.md))
- **R-COLOR-3** [tested] Status dots, icons and fills have at least 3:1 on the resting grounds. Amber also sits next to text or an icon. ([Carbon](research/ibm-carbon.md))
- **R-COLOR-4** [tested] White text sits on `--{hue}-solid`, never on `--status-*-solid`, and has at least 4.5:1. ([Primer](research/github-primer.md))
- **R-COLOR-5** [tested] With high contrast on, `--border-default` and `--border-strong` have at least 3:1 on every ground. `html.contrast-high` and `prefers-contrast: more` give the same colors, and `forced-colors` hands them to the system. ([R-TONE-5](../DESIGN.md), [Apple](research/apple-hig.md), [Carbon](research/ibm-carbon.md))
- **R-COLOR-6** Color never carries a state alone. Example: a red dot has "Failed" beside it. ([Vercel](research/vercel-web-interface-guidelines.md), [Apple](research/apple-hig.md))
- **R-COLOR-7** [tested] Neutral text steps get stronger in order: 8 faint, 9 muted, 10 default. ([Geist](research/vercel-geist.md))
- **R-COLOR-8** Use a token for its named purpose only. Example: a border token is never a text color. ([Apple](research/apple-hig.md))
- **R-COLOR-9** [tested] With high contrast on, faint text has at least 4.5:1 on every ground and is never weaker than with it off, in themes with pinned colors too. Muted text has 7:1 in the default theme. ([R-TONE-2](../DESIGN.md), [R-TONE-3](../DESIGN.md), [Apple](research/apple-hig.md))
- **R-COLOR-10** Text has at least 4.5:1, and icons, status dots, focus rings and field edges 3:1, on what is drawn around them, in every variant and state, light and dark. Disabled text is `--text-faint`, never `opacity`, except in a form control: a disabled button dims to 0.4 and a loading one to 0.75, a disabled field, select or segmented control to 0.5, one disabled segment to 0.4 and a disabled toggle row to 0.6. In high contrast these are flat with `--text-faint` too. `contrast.spec.ts` in the docs app measures it. ([R-TONE-14](../DESIGN.md))
- **R-COLOR-11** An area with its own theme sets `data-scheme` and nothing else, and an overlay takes the theme of the place it opened in. ([R-TONE-21](../DESIGN.md), [R-TONE-15](../DESIGN.md))
- **R-COLOR-12** [tested] An unchecked box or radio and the focus ring have at least 3:1 on every ground. A switch has a flat track, and has that 3:1 edge in high contrast. A selected row has a fill and a heavier title, and a ring only in high contrast. A field or button at rest has a fill and no dark stroke. ([R-TONE-5](../DESIGN.md))

## Focus

- **R-FOCUS-1** [tested] The ring is 2px wide at a 2px offset, on fields too, in solid `--focus-ring-color`. ([R-TV-1](../DESIGN.md), [Geist](research/vercel-geist.md))
- **R-FOCUS-2** [tested] The ring has at least 3:1 on every ground, in light and dark, for any accent hue, and under 5:1 on the page, a card and a raised panel, so it stays a soft grey. High contrast raises it past 7:1. ([Primer](research/github-primer.md), [Carbon](research/ibm-carbon.md))
- **R-FOCUS-3** Where a parent clips or scrolls, draw the ring 2px inside. Example: `outline-offset: -2px` on sidebar rows. ([UI Arc](research/uiarc.md), [AffectUI](research/affectui.md))
- **R-FOCUS-4** Show the ring on `:focus-visible`. Never remove an outline without a replacement. ([Vercel](research/vercel-web-interface-guidelines.md), [Primer](research/github-primer.md))
- **R-FOCUS-5** An overlay keeps focus inside while open and returns it to its trigger on close. ([Vercel](research/vercel-web-interface-guidelines.md))
- **R-FOCUS-6** Focus answers like hover, with the ring on top. A button, card, tile, link or list row shows the ring and lifts. An item in a menu, sidebar, tab bar, segmented control or toolbar, and a button inside a field, shows the ring and a highlight. A field shows the ring alone, or opens its panel. Example: tab to an app card and it rises 2px with its ring. ([R-TV-2](../DESIGN.md), [R-LIFT-6](../DESIGN.md), [R-LIFT-14](../DESIGN.md))

## Hit targets and size

- **R-SIZE-1** [tested] Controls are 28, 32 or 40px high: `--control-sm`, `--control-md`, `--control-lg`. The default is 32. A large `Input`, `Textarea` or `Select` is 36. Side padding is 8, 12 or 16: `--control-pad-sm`, `--control-pad`, `--control-pad-lg`. ([R-MEASURE-1](../DESIGN.md), [R-MEASURE-2](../DESIGN.md), [Primer](research/github-primer.md), [Carbon](research/ibm-carbon.md))
- **R-SIZE-2** The hit area is at least 24 by 24px with a mouse and 44 by 44px on touch. Pad smaller controls out invisibly. ([Vercel](research/vercel-web-interface-guidelines.md), [Primer](research/github-primer.md))
- **R-SIZE-3** Buttons in one group have the same height. Mark the main one by style, not size. ([Carbon](research/ibm-carbon.md), [Apple](research/apple-hig.md))
- **R-SIZE-4** Field text is at least 16px on phones, so iOS doesn't zoom. ([Vercel](research/vercel-web-interface-guidelines.md))
- **R-SIZE-5** A control keeps its width when its state changes. Example: "Save" and its spinner take the same space. ([Bencho](research/bencho.md))

## Type

- **R-TYPE-1** [tested] Use the named steps only: 56, 32, 24, 20, 17, 15, 14, 13, 12 and 11px. Body is 14, footnote is 13 and caption is 12. 56 is for the one heading on a landing page. ([R-TEXT-1](../DESIGN.md), [R-TEXT-8](../DESIGN.md), [Carbon](research/ibm-carbon.md), [Geist](research/vercel-geist.md))
- **R-TYPE-2** [tested] Nothing is smaller than 11px. ([Apple](research/apple-hig.md))
- **R-TYPE-3** [tested] Line height is 1.27 to 1.55 times the size up to 15px, and 1.18 to 1.42 times above that. ([R-TEXT-1](../DESIGN.md), [R-TEXT-9](../DESIGN.md), [Material](research/material-3.md), [Carbon](research/ibm-carbon.md))
- **R-TYPE-4** [tested] The Tailwind text utilities and the `--text-*` and `--lh-*` tokens hold the same sizes and line heights. A style also sets its tracking, `--track-*`, and weight, `--wt-*`. ([R-TEXT-1](../DESIGN.md))
- **R-TYPE-5** Numbers that change or are compared use `tabular-nums`. ([Vercel](research/vercel-web-interface-guidelines.md))
- **R-TYPE-6** Long text wraps at 65 characters: `--measure`. ([R-MEASURE-9](../DESIGN.md))
- **R-TYPE-7** [tested] A size, weight or tracking is a token, never a number. ([R-TEXT-17](../DESIGN.md), [Typography](../research/typography.md))
- **R-TYPE-8** [tested] Tracking tightens as a title grows, and no step is spaced wider than the font draws it. ([R-TEXT-16](../DESIGN.md), [Apple](research/apple-hig.md))
- **R-TYPE-9** [tested] A dense view sets `data-density="compact"`, which moves each step down one and keeps the 11px floor. ([R-TEXT-18](../DESIGN.md), [Typography](../research/typography.md))
- **R-TYPE-10** Ids use Allo with `--font-features-ident`. Code uses JetBrains Mono. ([R-TEXT-20](../DESIGN.md), [Typography](../research/typography.md))

## Spacing and density

- **R-SPACE-1** [tested] Gaps and padding are one of ten steps: 4, 8, 12, 16, 20, 24, 32, 40, 48 and 64px, as `--space-1` to `--space-16`. Inside a segmented control and around rings 2px is allowed, inside menus, small controls and between a label and its field 6px. A button is padded 10, 13 or 18px by its size, and a notice 14px. ([R-GAP-1](../DESIGN.md), [R-GAP-2](../DESIGN.md), [Geist](research/vercel-geist.md), [Primer](research/github-primer.md))
- **R-SPACE-2** Controls sit 8px apart, and at least 12px apart on touch. ([Primer](research/github-primer.md))
- **R-SPACE-3** [tested] A row is 36px high in menus and sidebars, 44 in tables, 52 in lists and 56 with two lines or a control: `--row-menu`, `--row-table`, `--row-list`, `--row-list-lg`. A compact `PageLayout` lowers them to 32, 32, 36 and 48 (R-COMPOSE-27). On touch it's 44 or more. ([R-MEASURE-4](../DESIGN.md))
- **R-SPACE-4** Separate groups with space first, then a hairline, then a card. Settings and details go straight to a grouped card. ([R-GROUPED-1](../DESIGN.md), [Apple](research/apple-hig.md))
- **R-SPACE-5** [tested] One relationship has one gap, so name it instead of choosing a number: `--gap-control` 8 from icon to label, `--gap-control-sm` 6 in a small control, `--gap-touch` 12 between controls on touch, `--gap-hint` 4 from field to hint, `--gap-label` 6 from label to field, `--gap-related` 8 between buttons, `--gap-row` 12 from leading icon to text, `--gap-field` 16, `--gap-card` 16, `--gap-group` 24, `--gap-page-title` 32, `--gap-section` 48 and `--gap-page-end` 64. ([R-GAP-3](../DESIGN.md), [R-GAP-6](../DESIGN.md), [R-GAP-14](../DESIGN.md))
- **R-SPACE-6** [tested] The page is inset by `--page-gutter`: 16px, 24 from 768 and 32 from 1280. The sidebar is `--nav-width` 256, or `--nav-width-collapsed` 52, with `--nav-pad` 8. The top bar is `--bar-height` 48. ([R-MEASURE-5](../DESIGN.md), [R-MEASURE-6](../DESIGN.md), [R-MEASURE-7](../DESIGN.md))

## Radius

- **R-RADIUS-1** [tested] The role gives the radius. Controls are pills: mark 8 and 12, control 14, 20 and 22. Containers are modest: row 6, field and data 10, card and strip 12, panel 14, sheet 20px. An icon tile is a squircle with 0.225 times its size: 5, 6 or 10. ([R-CURVE-1](../DESIGN.md), [R-CURVE-9](../DESIGN.md), [Geist](research/vercel-geist.md), [Material](research/material-3.md))
- **R-RADIUS-2** Closer to its parent's corner than the parent's radius, a surface has the outer radius minus the inset, at least 6, and never more than its parent. A control stays a capsule. Give the parent the class `concentric` with `--concentric-radius` and `--concentric-gap`, and the child reads `--radius-inner`, or `rounded-inner`. Further in, it keeps the radius of its own size. Example: a menu of 14 with 6px padding has rows of 8. ([R-CURVE-10](../DESIGN.md), [R-CURVE-11](../DESIGN.md), [R-CURVE-14](../DESIGN.md))
- **R-RADIUS-3** [tested] A control's radius is at least half its height, so its ends are fully round: buttons, selects, switchers, search, tags, key caps, tracks. Thumbs, dots, radios and a person's avatar are circles, and so is an icon button that is a capsule or sits in a control group. Only an icon tile, any other icon button, a checkbox, a form field and code are not. ([R-CURVE-15](../DESIGN.md))
- **R-RADIUS-4** [tested] A surface is a squircle, `superellipse(1.8)`. Write `border-radius: calc(var(--radius-card) * var(--corner-scale))` with `corner-shape: var(--corner)`, or use `rounded-card`, which does both. A capsule or circle is `round`: write `border-radius: var(--radius-control)` with `corner-shape: var(--corner-capsule)`, or use `rounded-control`. Every `--radius-*` token has such a class. An icon tile adds `mask: var(--squircle)`, so every browser draws it. Without `corner-shape` every other corner is plain and round, at the same size. ([R-CURVE-12](../DESIGN.md), [R-CURVE-13](../DESIGN.md))
- **R-RADIUS-5** [tested] The same kind at the same height has the same radius, unless R-RADIUS-2 applies. A 16px mark has 8, a 20 to 24px mark 12, a checkbox 5, a 28px control 14, a 32 to 40px control 20 and a 44px control 22. A segmented control or tab bar of 28, 32 or 40px has 14, 18 or 22, an icon button of 28, 32 or 40px has 8, 10 or 12, a small field or full-width select has 8, and a strip of 44 to 46px, such as a one-line alert, has 12. ([R-CURVE-1](../DESIGN.md), [R-CURVE-5](../DESIGN.md), [R-CURVE-19](../DESIGN.md), [R-CURVE-20](../DESIGN.md))

## Elevation

- **R-ELEVATION-1** Height is one of five levels: `--elev-0` for the page, `--elev-1` for a card at rest, `--elev-2` for a lifted card, `--elev-3` for what floats and `--elev-4` for dialogs and sheets. Each is ringed by one hairline in the border color over black shadows, and nothing is lit from above, except a checked `Checkbox` or a picked `Radio`, which keeps a faint top highlight in its accent. ([R-ELEV-1](../DESIGN.md), [R-ELEV-5](../DESIGN.md))
- **R-ELEVATION-2** A thing rises one level at a time. Example: a hovered card goes from 1 to 2. ([R-ELEV-7](../DESIGN.md))
- **R-ELEVATION-3** Surfaces and fields are flat. A `Button` keeps the small shadow of its variant, a checked `Checkbox` and a picked `Radio` the edge of their mark, and the thumb of a `SegmentedControl` and the knob of a `Switch` their two soft shadows. Apart from those, only a small physical control has depth, from `--depth-*`: `Switch`, `Slider`, `SegmentedControl`, `Tabs`, `Stepper` and `ParamField`. Never write a shadow of your own anywhere else. ([R-DEPTH-1](../DESIGN.md), [R-DEPTH-5](../DESIGN.md))

## Motion

- **R-MOTION-1** [tested] Press, hover and fades take at most 160ms. Tokens: `press`, `--dur-fast`, `--fade-in`, `--fade-out`. ([Carbon](research/ibm-carbon.md), [beUI](research/beui.md))
- **R-MOTION-2** [tested] Menus, popovers, tooltips and small moves take 120 to 250ms. Tokens: `settle`, `track`, `pop`, `snap`, `lift`, `bounce`, `morph`, `glide`, `--dur-base`. ([beUI](research/beui.md), [Geist](research/vercel-geist.md))
- **R-MOTION-3** [tested] Panels and dialogs take 180 to 320ms. Tokens: `sheet`, scaled by the distance it travels, and `--fade-long`. ([Geist](research/vercel-geist.md), [Transitions.dev](research/transitions-dev.md))
- **R-MOTION-4** [tested] Nothing takes more than 500ms, a full-screen move included. Token: `cinematic`. ([Primer](research/github-primer.md))
- **R-MOTION-5** [tested] Leaving is faster than entering. ([Material](research/material-3.md), [UI Arc](research/uiarc.md))
- **R-MOTION-6** [tested] Springs overshoot by at most 3%. Only `bouncy` goes further, up to 5%, and never shows state. Exits start from rest without overshoot. ([UI Arc](research/uiarc.md), [AffectUI](research/affectui.md))
- **R-MOTION-7** Longer moves take longer, but not in proportion. Example: pass the distance to `pace` from `@orchardlabs/ui/motion`. It adds at most a quarter. ([Material](research/material-3.md), [Carbon](research/ibm-carbon.md))
- **R-MOTION-8** Animate `transform` and `opacity`. Never use `transition: all`. ([Vercel](research/vercel-web-interface-guidelines.md))
- **R-MOTION-9** New input interrupts motion, and nothing waits for an animation to end. ([Apple](research/apple-hig.md), [Vercel](research/vercel-web-interface-guidelines.md))
- **R-MOTION-10** Name a curve from [motion.md](motion.md). Never write a raw duration, `cubic-bezier`, stiffness or damping for something people interact with. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))
- **R-MOTION-11** Move what the person caused: something opens, leaves, reorders, resizes or is pressed. What the server caused moves too, but waits while someone presses, points at or focuses that list. Logs and live chart points change at once. ([R-MOVE-10](../DESIGN.md), [R-INSTANT-5](../DESIGN.md)) ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))
- **R-MOTION-12** Typing, live search results, focus rings and values that change under repeated input never animate. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))
- **R-MOTION-13** Every entrance has an exit. Something that leaves goes somewhere: a row slips into the gap its neighbours close, a toast slides back to its edge. Nothing vanishes and nothing jumps. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))
- **R-MOTION-14** A menu, dropdown or popover opens from the side it is attached to, a menu on `snap` and a popover on `bounce`, and closes back toward it. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))
- **R-MOTION-15** The highlight inside an open menu is instant. The selection in tabs and segmented controls glides. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))
- **R-MOTION-16** When content swaps, old and new cross-fade in place with a 3px blur, and the container settles to its new size on `morph`. The live island and its phase bar are the exception: the old leaves before the new arrives, so two states never show at once. ([R-MOVE-7](../DESIGN.md)) ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))
- **R-MOTION-17** [tested] A press scales a control to 0.96, a row to 0.98 and a card to 0.98. A `Checkbox` and a `Radio` press to 0.9. A popover trigger and a menu row only change tint. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))
- **R-MOTION-18** The first render is still. Only an arrival screen, like sign in, staggers its parts in. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))

## Reduced motion

- **R-REDUCED-1** [tested] Every duration token has a reduced value, under both `prefers-reduced-motion` and `html.motion-reduce`. ([Vercel](research/vercel-web-interface-guidelines.md))
- **R-REDUCED-2** [tested] A reduced duration is at most 150ms and never longer than the full one. ([UI Arc](research/uiarc.md))
- **R-REDUCED-3** [tested] Reduced springs use a plain ease with no overshoot. ([beUI](research/beui.md))
- **R-REDUCED-4** Movement becomes a short fade, and the end state is the same. ([Apple](research/apple-hig.md), [Material](research/material-3.md))
- **R-REDUCED-5** Decorative loops stop. Spinners and progress keep moving, so the page doesn't look frozen. ([Primer](research/github-primer.md))

## Loading

- **R-LOAD-1** A spinner or skeleton appears after 300ms and then stays at least 500ms. ([Vercel](research/vercel-web-interface-guidelines.md))
- **R-LOAD-2** Past 3 seconds, show real progress. Past 10, let people leave while it runs. ([Primer](research/github-primer.md))
- **R-LOAD-3** A skeleton has the size and shape of the final content, so nothing shifts. ([Vercel](research/vercel-web-interface-guidelines.md), [Geist](research/vercel-geist.md))
- **R-LOAD-4** Only content gets a skeleton. Buttons, fields, menus and toasts don't. ([Carbon](research/ibm-carbon.md))
- **R-LOAD-5** A busy button keeps its label and focus, shows a spinner and sets `aria-busy`. ([Vercel](research/vercel-web-interface-guidelines.md), [UI Arc](research/uiarc.md))
- **R-LOAD-6** Every placeholder on a page shares one shimmer, in one color and one phase.

## Empty states

- **R-EMPTY-1** An empty state has a title of at most 6 words, at most 1 sentence and one primary action. Example: "No databases yet", "Create a database to connect it to your apps.", "Create database". ([itsbatu](research/itsbatu-ux-writing.md), [Primer](research/github-primer.md))
- **R-EMPTY-2** An empty search quotes what was typed and offers to clear it. Example: "No apps match "blog"" with "Clear search". ([itsbatu](research/itsbatu-ux-writing.md), [Geist](research/vercel-geist.md))

## Errors

- **R-ERROR-1** An error says what happened, then how to fix it, in at most 2 sentences and 140 characters. Example: "The build ran out of memory. Raise the limit to 2 GB and deploy again." ([itsbatu](research/itsbatu-ux-writing.md), [Geist](research/vercel-geist.md))
- **R-ERROR-2** Codes and raw output go on a quieter line below that can be copied, never in the message. ([itsbatu](research/itsbatu-ux-writing.md), [Geist](research/vercel-geist.md))
- **R-ERROR-3** A field error sits under its field and states what is needed. Example: "Use lowercase letters, numbers and hyphens." ([Vercel](research/vercel-web-interface-guidelines.md), [itsbatu](research/itsbatu-ux-writing.md))
- **R-ERROR-4** An error stays until it's fixed or dismissed. Failed submits focus the first bad field. ([Apple](research/apple-hig.md), [Vercel](research/vercel-web-interface-guidelines.md))

## Dialogs and toasts

- **R-DIALOG-1** Ask only before something that can't be undone. Anything else happens at once and offers Undo. ([itsbatu](research/itsbatu-ux-writing.md), [Apple](research/apple-hig.md))
- **R-DIALOG-2** The title names the action and the item, and the button repeats its verb. Example: "Delete blog-api" with "Delete app". ([Geist](research/vercel-geist.md), [itsbatu](research/itsbatu-ux-writing.md))
- **R-DIALOG-3** A destructive dialog focuses Cancel first, and Escape cancels. ([Geist](research/vercel-geist.md), [Apple](research/apple-hig.md))
- **R-TOAST-1** A toast is one sentence of at most 64 characters: the thing, then what happened. Example: "Domain added". ([itsbatu](research/itsbatu-ux-writing.md), [Geist](research/vercel-geist.md))
- **R-TOAST-2** Undo stays at least 5 seconds and waits while hovered or focused. ([Geist](research/vercel-geist.md), [UI Stacks](research/uistacks.md))

## Writing

- **R-WRITE-1** Use sentence case everywhere; only proper names keep capitals. Example: "Add domain", not "Add Domain". ([Carbon](research/ibm-carbon.md), [Primer](research/github-primer.md))
- **R-WRITE-2** A button is a verb and its object, in at most 4 words and 24 characters. Example: "Create app", not "Submit". Cancel, Close, Done, Next and Back can stand alone. ([itsbatu](research/itsbatu-ux-writing.md), [Geist](research/vercel-geist.md))
- **R-WRITE-3** No "please", "sorry", "oops" or "successfully". ([Carbon](research/ibm-carbon.md), [Geist](research/vercel-geist.md))
- **R-WRITE-4** A title is never a question. Example: "Delete app", not "Are you sure?". ([Geist](research/vercel-geist.md), [itsbatu](research/itsbatu-ux-writing.md))
- **R-WRITE-5** One thing has one name everywhere. Delete is permanent; remove only takes something out of a list. ([itsbatu](research/itsbatu-ux-writing.md))
- **R-WRITE-6** A placeholder is an example value, never the label. ([Vercel](research/vercel-web-interface-guidelines.md), [itsbatu](research/itsbatu-ux-writing.md))
- **R-WRITE-7** Leave room for labels to grow by 35%, so translations don't get cut. ([itsbatu](research/itsbatu-ux-writing.md))
- **R-WRITE-8** No text that says what people already know. Keep a subtitle, hint or caption only if someone would do something different after reading it. Example: "Sidebar" needs no "Moves between the main places in an app" under it. ([Orchard](https://github.com/hackclub/orchard/blob/main/apps/frontend/DESIGN.md))

## Component docs

- **R-DOCS-1** Every component page has the same sections in the same order. ([UI Arc](research/uiarc.md))
- **R-DOCS-2** Interactive components list their keys in a table. ([UI Stacks](research/uistacks.md))
- **R-DOCS-3** Motion demos have a replay control and plain content. ([Transitions.dev](research/transitions-dev.md))
- **R-DOCS-4** Token pages show the light and dark values side by side. ([BoardUI](research/boardui.md))
