# Shell pieces that still differ from main

Main is Orchard's look on `origin/main`. Each piece in `src/components/shell` was compared with the component it came from in `apps/frontend/src/lib/components` on main (`patterns`, `ui`, `setup`, `deployment/FrameworkIcon.svelte` and `MobileTopBar.svelte`). Each line is one visible difference left in place: the piece, what differs (main's value first, then the value now), and why.

`keep N` is a point of the redesign that stays, numbered as in [tokens.md](tokens.md). `fix: reason` is main's value changed by the least that passes a check or fits a token.

Weights are tokens, so a raw 600 or 700 on main is `--weight-semibold` (650) here. It is listed once per piece.

## Frame

- AppFrame: sidebar corner inside the frame (main `--radius-panel` × scale, now `--radius-lg` × scale, equal to the edge); when the frame sits in a rounded box that sets `--screen-radius`, the corner is that radius minus the frame edge, × scale, keep 1
- AppFrame in the docs: the state stages on the app-frame page draw no ring of their own, so the sidebar's ring is the only edge there (it ran 6px from the stage's), keep 2
- AppFrame in the docs: the stage around a full screen and around a shell specimen has the `--radius-sheet` corner (it was `--radius-card`), so the sidebar's `--radius-lg` corner is concentric with it at the frame's 10px edge; the alignment sweep refuses the 2px corner a card-sized stage leaves, and the guard refuses a 10px one inside it. The app itself has no such box and is unchanged, keep 1
- AppFrame: `wideBar` mode with an edge-to-edge sidebar and a 3rem bar (none on main), added since R and kept as behaviour
- AppFrame: under 900px the sidebar opens as a sheet (main hides it), keep 9
- TopBar: scrolled ground (main 72% `--bg-app` with a 20px blur; now the bar is a chrome material only once scrolled: 78% `--bg-raised`, 24px blur, and solid at once, with no fade, with reduced transparency or more contrast). At rest it is no material and has no ground, as on main, keep 8
- TopBar: avatar corner (main `--radius-xs` squircle, now `--radius-tile-sm`), keep 1
- TopBar: name weight (main 600, now 650) and avatar letter (main 700, now 650), fix: no weight token carries 600 or 700
- TopBar: buttons show a focus ring and a soft fill on keyboard focus (main shows nothing), keep 2
- TopBar: a pressed button takes a fill (main fades to 50%), fix: main's faded icon is 2.15:1 on the page
- Breadcrumbs: crumb corner (main 0.375rem squircle, now `--radius-control-sm`), keep 1
- Breadcrumbs: the chevron between crumbs is `--text-faint` at full strength (main at 80%), fix: at 80% it is 2.68:1 on the light page, under the 3:1 an icon needs
- Breadcrumbs: hover ground glides between links (main appears in place), keep 5
- Breadcrumbs: the last crumb is cut in the middle and earlier ones shrink first (main cuts the end), keep 9
- Breadcrumbs: an earlier link is at least 32px (main 28px), so 20px of its name shows beside main's 6px padding, keep 9
- Breadcrumbs: in a container under 7rem only the current crumb shows (main squeezed every crumb), keep 9
- TopBar: the place slot is a size container so a trail in it can collapse (none on main), keep 9
- Page: gutter 1.5rem from 768 to 1279px (main 2rem), keep 9
- Page: title tracking (main -0.013em, now `--track-display` -0.012em), fix: no token carries main's one-off value
- Page: the head wraps at 640px and under (main stacks it), keep 9
- MiddleTruncate: none

## Headers

- ResourceHeader: corner radius (main `--radius-widget` × 1.25, 27.5px; now `--radius-card` × `--corner-scale`, 19px), keep 1
- ResourceHeader: title weight (main 600, now 650), fix: no weight token carries 600
- ResourceHeader: a long name is cut in the middle (main cuts the end), keep 9
- ResourceHeader: actions wrap when they don't fit (main never wraps), keep 9
- ResourceHeader: at 640px and under a short action sits beside the name when both fit, and wraps under it when they don't (main always gives actions their own row there), keep 9
- ResourceHeader: without an icon the 24px left and 20px bottom inset sits on the inner block (main on the surface; same positions), fix: the alignment sweep wants even padding on a surface
- ResourceHeader: with buttons and no icon the surface carries `data-asymmetric` (main's buttons sit 12px from the top and right, concentric with the corner, while the name starts 24px in and the facts end 20px up), fix: the guard reads main's placement as uneven padding unless the surface says it is meant
- ResourceHeader: an actions or facts block that renders nothing takes no space (main leaves its 12px gap), fix: the guard found 12px of stray space under the name
- ProductHeader: poster radius (main 22.37%, 28.6px; now `--radius-widget` × `--corner-scale`, 31.6px, and 22px on a phone), keep 1
- ProductHeader: poster shadow (main a 0.5px `--rule` ring over two drop shadows, now `--shadow-glass` with no ring), keep 2
- ProductHeader: the poster has a `--bg-raised` ground (main none), fix: without the ring a poster with no picture has no edge in dark, on the page or on a card
- ProductHeader: title tracking (main -0.011em, now `--track-title` -0.012em), fix: no token carries main's one-off value
- ProductHeader hero: avatar has no 0.5px `--border-strong` ring, keep 2
- ProductHeader hero: name tracking (main -0.018em, now `--track-title`), fix: no token carries main's one-off value
- ProductHeader hero: gutter follows `--page-gutter` (main 2rem, 1rem on a phone; equal at 1280 and up), keep 9

## Setup

- SetupCard: corner radius (main 24px, now `--radius-card` × `--corner-scale`, about 19px), keep 1
- SetupCard: no 1px ink ring in the shadow (main `0 0 0 1px rgba(42,35,32,.045)`), keep 2
- SetupCard: padding (main 38.4/35.2/32px, now 40/36/36px), fix: nearest spacing tokens, and the padding guard wants the bottom inset within 2px of the sides under a taller top
- SetupStep: title (main 21px at 600, now `--text-title-2` 20px at 650), fix: no type token at 21px or weight token at 600
- SetupStep: text (main 13.5px on 20.9px, now 14px on 20px) and status line (main 11.5px, now 12px), fix: nearest type tokens
- SetupStep: margins (main 8.8, 27.2 and 30.4px; now 8, 28 and 32px), fix: nearest spacing tokens
- SetupStep: address box (main a 1px `--setup-line` border, 12.5px text, 12.8px side padding, 12px radius; now no border, 13px, 12px, `--radius-field`), keep 2 and keep 1
- SetupStep: focus ring (main crimson at 28%, 3px; now ink at 60%), keep 2
- SetupStep: a long address is cut in the middle with the whole of it in a tooltip (main cuts the end), keep 9
- SetupChecklist: loading (main one 176px block, now a skeleton shaped like the card), fix: the library's skeletons take the shape of what loads
- SetupChecklist: the rows sit 8px from the bottom of the card, as from its sides (main 16px under the last row), fix: the padding guard reads a row 8px from the sides and 16px from the bottom as uneven
- SetupScene: lockup gap (main 11.2px, now 12px), fix: nearest spacing token
- SetupScene: the wordmark waits for its font before it shows (main swaps it in), fix: the swap moved the lockup after it was drawn

## Sign in

- AuthShell: card corner radius (main `(0.75rem + 1.75rem)` × scale, now `--radius-sheet` × `--corner-scale`, and `--radius-card` on a phone), keep 1
- AuthShell: large controls in the card take a radius concentric with it, keep 1
- AuthShell: depth of the card (main a 0.5px `--rule-strong` hairline over `--shadow-floating`, whose first layer is a 1px ring in the glass edge colour; now `--shadow-glass`, the depth token with no ring), keep 2
- AuthShell: headline tracking (main -0.014em, now `--track-display`), fix: no token carries main's one-off value
- AuthShell: the footer link underlines only where a pointer can hover (main on any press), fix: a touch left the underline stuck
- AuthShell: the card morphs on the library's `bounce` spring (main `morph`), keep 5
- AuthShell: optional `title` heading on the card (none on main), added since R and kept as behaviour
- Aura: dark themes lay `--aura-shade` over the gradient (none on main; transparent in light), keep 8
- Aura: the cover fades on `--fade-long` with `--curve-out` (main `700ms ease`), keep 5
- AsciiVine: none

## Project

- ProjectSpotlight: page dots (main 7px dots with no plate, now 8px dots in 24px targets on a dark pill), fix: 3:1 over any picture and a 24px target
- ProjectSpotlight: dots sit on the action row's centre (main 3.5px below it), fix: the alignment sweep
- ProjectSpotlight: ground before the picture loads (main `--bg-active`, now `oklch(0.28 0 0)`), fix: white text is under 4.5:1 on main's ground
- ProjectSpotlight: open and Visit buttons (main 12.5px squircle, now a pill), keep 1
- ProjectSpotlight: panel radius (main `--radius-panel`, now `--radius-card` like every card), keep 1
- ProjectSpotlight: name tracking (main -0.017em and -0.018em, now `--track-display` and `--track-title-1`), fix: tracking is a token
- ProjectSpotlight: veils over pictures (main .5/.22/.32, now .56/.34/.38), fix: text over a picture is under 4.5:1 with main's
- ProjectSpotlight: no hairlines on the byline and app icons (main 0.5px), apps divider (main 0.5px, now 1px), keep 2
- ProjectSpotlight: focus ring (main a 3px shadow, now an outline on keyboard focus), keep 2
- ProjectSpotlight: narrow layouts by container query (none on main), keep 9
- ProjectSpotlight: a spotlight with tools and a banner with several projects carry `data-asymmetric` (main's tools sit 24px from the top and right of a 32px inset, and its banner dots sit 14px from the bottom under centred content), fix: the guard reads main's placement as uneven padding unless the surface says it is meant
- Shelf: pager and See all are library buttons (main its own 28px circles and a pill link), fix: one button component, as the library's rules ask
- Shelf: the pager takes no room when nothing pages, and a shelf with columns works that out from its layout before any script runs (main adds the pager after measuring, so See all moves), fix: nothing shifts while the page loads. At rest with something to page, the hidden pager keeps its room after See all, as on main
- Shelf: a pager button that turns off while focused hands focus to the other one (main loses it), fix: keyboard focus is never lost
- Shelf: no card hairline (main 0.5px) and the focus ring is an outline (main a shadow), keep 2
- Shelf: hover grows from the centre (main from 50% 60%), fix: the library's shared lift grows from the centre
- Shelf: compact art radius (main its own, now the tile token), keep 1
- SpotlightSearch: plate radius (main its own, now the field token), keep 1
- SpotlightSearch: no plate hairline (main 0.5px) and the key has a raised shadow (main a 0.5px inset edge), keep 2
- SpotlightSearch: key padding (main 3px 6px, now 2px 6px), fix: the alignment sweep's 4px grid
- SpotlightSearch: secondary text (main faint, now muted), fix: main's is under 4.5:1
- SpotlightSearch: rows on touch (main 40px, now 44px), keep 9
- SpotlightSearch: the open panel's shadow is main's two layers written out (`0 8px 16px` at 6% and `0 20px 40px` at 10%), fix: no depth token carries them
- ProjectBackdrop: veil (main 0/30/86%, now the 80/86/92% token), fix: text over the picture is under 4.5:1 with main's
- ProjectBackdrop: fade (main 700ms, now 220ms), keep 5

## Tiles and marks

- AppIcon: no hairline edge (main `inset 0 0 0 0.5px` neutral at 12%), keep 2
- AppIcon: corner is the squircle mask at 22.5% of its size (main a 25% radius with `superellipse(1.4)`), keep 1
- AppIcon: grey tile fill (main `--neutral-9`, now `--neutral-solid`), fix: the white glyph is under 4.5:1 on main's
- Monogram: no hairline edge (main `inset 0 0 0 0.5px` of its tone at 18%), keep 2
- Monogram: squircle mask at 22.5% (main 5, 6 and 8px radii), keep 1
- Monogram: small letter (main 10px, now `--text-micro` 11px), fix: no type token carries 10px
- ToneTile: squircle mask at 22.5% of its size (main `--radius-md`), keep 1
- ToneTile: a tone change fades (main instant), keep 5
- RelativeTime: the full time shows in the library tooltip (main the browser's `title`), fix: the browser's tooltip never shows on keyboard focus or touch
- RemoteImg: the fade uses `--fade-color` and stops with reduced motion (main `--dur-fast ease-out`), keep 5
- Swap: content morphs in place and leaves with a fade (main one enter transition); clip margin `--space-2` (main 0.375rem), keep 5
- GitHostMark, FrameworkIcon, IconTile: none

## Tests that changed with the look

- `apps/ui-docs/tests/shell.spec.ts`, "the sidebar and top bar let the page through" and the two "are solid" tests: they pinned the redesign's always-glass top bar. On main the bar has no ground at rest and turns to glass once the page scrolls, so they now scroll first and also check the rest state.
- `packages/ui/test/shell.test.ts`, "counts up to a week, then gives the date": now main's wording (`5m ago`, `3h ago`, `4d ago` up to 29 days, then `Nov 28`).
- `apps/ui-docs/tests/bars.spec.ts`, three top bar tests: they pinned the redesign's floating round bar with 32px circles. They now expect main's square strip from edge to edge, stuck to the top, with 44px buttons and a 20px avatar.
- `apps/frontend/tests/look/acceptance.spec.ts`, "top bar at 390" material tests: the page is scrolled first, because main's bar has no ground until then.
- `apps/ui-docs/tests/shell.spec.ts`, "project spotlight sets the name in main display type": tracking is the type token's, not main's one-off number.
- `apps/ui-docs/tests/icon-buttons.spec.ts`, "every icon button is a circle around a glyph half its size": the smallest glyph share goes from 45% to 43%, because main's top bar buttons are 44px around a 19px glyph.
- `apps/frontend/tests/look/spacing.spec.ts`, "the space around the phone top bar lets touches through": it pinned the redesign's floating bar with a gap on three sides. Main's bar runs from edge to edge at the top, so it now expects the slot to be exactly the bar's size and touches just under it to reach the page.
- `apps/ui-docs/tests/shell.spec.ts`, the breadcrumbs look test: the chevron's opacity is 1, not main's 0.8, which fails the icon contrast check on the light page.
- `packages/ui/test/shell.test.ts`, the top bar test: it pinned a bar that is always chrome. On main the bar has no ground at rest, so it now expects no material at rest and chrome once scrolled.
- `apps/ui-docs/tests/shell.spec.ts`, the setup card padding expectation: the bottom is 36px, not 32px, so the sides and bottom agree for the padding guard.
- `apps/ui-docs/tests/shell.spec.ts`, "the sign in card has the size, padding and depth it has in the app": the depth is `--shadow-glass`, not `--shadow-floating`, whose ring is outside the border token and fails the outline guard.
