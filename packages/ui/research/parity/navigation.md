# Navigation, layout and icons: what still differs from main

Reference: `origin/main`, and commit `627b43560` for the pieces the library already held there.
Every row is a visible difference left in place. `keep N` names the decision that holds it.
`fix: reason` is a difference nobody chose, with why it is still here.

- Keep 1: squircle corners, roundness by role, concentric nesting.
- Keep 2: no thin or off-colour outlines, no double borders, focus ring only on keyboard focus.
- Keep 5: indicators move, nothing vanishes, nothing is slow.
- Keep 8: dark mode in every theme.
- Keep 9: layouts for 768 to 1180 and a phone, with priority truncation.

## Sidebar

| What differs                                                                                                                                                                                                                                                                                                                        | Why                                                                                            |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Search field is a pill, main's was an 8px box                                                                                                                                                                                                                                                                                       | keep 1                                                                                         |
| Rows, fold button and account row take the row radius as a squircle                                                                                                                                                                                                                                                                 | keep 1                                                                                         |
| Organisation button corner follows the panel corner less the 8px inset                                                                                                                                                                                                                                                              | keep 1                                                                                         |
| Account avatar is a circle, main's was a rounded square                                                                                                                                                                                                                                                                             | keep 1                                                                                         |
| No 0.5px inset edge on the panel or the search field                                                                                                                                                                                                                                                                                | keep 2                                                                                         |
| The active plate slides between rows and the hover plate glides, with a darker press                                                                                                                                                                                                                                                | keep 5                                                                                         |
| Folding glides: bar width, search height, row width and account height move together                                                                                                                                                                                                                                                | keep 5                                                                                         |
| The plan line takes the full text colour while the organisation button is pressed                                                                                                                                                                                                                                                   | keep 8: faint text on the pressed plate is 4.2:1                                               |
| Icon and label colours come from the chrome material                                                                                                                                                                                                                                                                                | keep 8                                                                                         |
| Hover tint is 7%, main's was 6%. Count chip is 7%, main's was 8%                                                                                                                                                                                                                                                                    | fix: the float tokens carry these, and tokens are not this task's                              |
| An app tile in a row is 20px, main's was 24px. The status dot overhangs its corner by 2px as on main                                                                                                                                                                                                                                | fix: the tile size is AppIcon's, that is the shell pieces task                                 |
| Shortcut is drawn as key caps ("Ctrl K"), main wrote one label                                                                                                                                                                                                                                                                      | fix: Keys belongs to overlays                                                                  |
| Organisation button height is built from the 40px control and a 4px step, the bar token is 48                                                                                                                                                                                                                                       | fix: no token is 44px                                                                          |
| In the app the bar is 252 wide and the rail 68, main's were 256 and 52. On the rail the organisation tile, search, row icons, fold button and avatar sit 8px left of centre and the search and active plates are 52px wide, because SidebarDeck keeps a 92px host while its `--card-pad-sm` padding is now 12px where main had 20px | fix: the host sets both widths, that is the shell task; a host giving a 52px rail centres them |
| In the app the faint section label is rgb(99, 98, 97), darker than muted                                                                                                                                                                                                                                                            | fix: the app theme sets it, that is the theme task                                             |

## NavItem

| What differs                                                                                                                                                                          | Why                                             |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| Row radius is a squircle                                                                                                                                                              | keep 1                                          |
| Focus ring is the shared ring, only on keyboard focus                                                                                                                                 | keep 2                                          |
| Press scales the row by 2% on the press spring                                                                                                                                        | keep 5                                          |
| A count takes the row's text colour while its row is hovered or pressed                                                                                                               | keep 8: muted text on the hover plate is 4.25:1 |
| Rows grow to 44px on touch                                                                                                                                                            | keep 9                                          |
| On touch the rail's account button is 44px tall, main's was 24px; search, account, fold, and the header's back link and folded actions keep main's drawn size under a 44px touch area | keep 9                                          |

## Tabs

| What differs                                                                                                            | Why                                    |
| ----------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| Pill, toolbar and card are capsules with a thumb that nests in them. Main: 999px pill, 8 and 6px toolbar, 12 and 8 card | keep 1                                 |
| Underline and accent tabs have a small squircle radius for hover and focus                                              | keep 1                                 |
| Pill thumb has no 0.5px ring                                                                                            | keep 2                                 |
| Toolbar active tab has one ring from its shadow, main drew a border and a ring                                          | keep 2                                 |
| One shared ring on keyboard focus                                                                                       | keep 2                                 |
| Pill and card thumbs gain a 1px edge in high contrast                                                                   | keep 8: the thumb alone is 1.3:1 there |
| The thumb and the line slide, and hover is one plate that glides                                                        | keep 5                                 |
| Colour fades use the fade tokens, main used a fixed 120ms ease                                                          | keep 5                                 |
| Overflow arrows and edge fades when tabs do not fit                                                                     | keep 9                                 |
| 44px targets on touch                                                                                                   | keep 9                                 |
| Accent, card and toolbar labels and badges are 650, main's were 600                                                     | fix: no weight token is 600            |
| Toolbar strip and hover use `--bg-surface` and `--bg-hover`, main used app-only colours (#efdddf on hover)              | fix: no library token carries them     |

## PageHeader

| What differs                                                               | Why                                                                                    |
| -------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Title is 650 with -0.006em tracking, main's was 700 with -0.01em           | fix: the title-3 tokens carry these, no token is 700                                   |
| In the app the dashboard title is 17px, main's was 32px                    | fix: main drew it with Page, the dashboard now uses PageHeader, that is the shell task |
| A long title is cut in the middle with the full text on hover              | keep 9                                                                                 |
| Actions fold behind one button when they do not fit, or wrap               | keep 9                                                                                 |
| The folded menu opens and closes with motion                               | keep 5                                                                                 |
| The folded menu is a flat raised panel, Menu and Popover are on a material | fix: overlays owns which one wins                                                      |
| Back link has a 6px radius for its focus ring                              | keep 1, keep 2                                                                         |
| No bottom margin of its own, the app adds main's 24px                      | fix: spacing between blocks is the host's                                              |

## Table and CellFacts

| What differs                                                                   | Why                         |
| ------------------------------------------------------------------------------ | --------------------------- |
| Frame, row and sort button radii are squircles                                 | keep 1                      |
| Focus rings are the shared ring                                                | keep 2                      |
| Hover is one plate that glides between rows                                    | keep 5                      |
| Selected row keeps its edge mark                                               | keep 8                      |
| Sort arrow always shows on touch, and header cells are 44px there              | keep 9                      |
| Columns drop by priority when narrow, CellFacts folds them under the first one | keep 9                      |
| Rows being refreshed are dimmed, loading rows show placeholders                | fix: main had neither state |

## PageLayout, Section, StatGroup, Grid

| What differs                                                                                                             | Why                                                                           |
| ------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| PageLayout follows main's dashboards (1600 wide, 24 around, 20 between). Main's `Page` screens had 32 sides and 64 below | fix: main had three containers for one component, those screens set their own |
| Below 1280 the page keeps its narrow padding and gaps                                                                    | keep 9                                                                        |
| `width="form"`, `density` and `fill` have no counterpart on main                                                         | fix: behaviour added since                                                    |
| Section title is centred in its 28px row, main trimmed the text box                                                      | fix: under a pixel, not measured against a running main                       |
| StatGroup hero size, item rows, meter, loading, error and stale states                                                   | fix: behaviour added since                                                    |
| Grid is twelve columns with breakpoints, main used per-page splits                                                       | keep 9                                                                        |

## Icon, StatusMark, HintBubble, Turn

| Component  | What differs                               | Why    |
| ---------- | ------------------------------------------ | ------ |
| Icon       | Nothing. Stroke is 2 unless a caller asks  |        |
| StatusMark | Badge radius is a squircle                 | keep 1 |
| StatusMark | Dot takes its tone from the material under | keep 8 |
| HintBubble | Radius is a squircle                       | keep 1 |
| HintBubble | Fades and moves in                         | keep 5 |
| Turn       | Nothing                                    |        |

## Expectations changed to main's

- `packages/ui/audit/contrast.ts`, the selected check. Every selected tab and row is still measured against a neighbour. Three of main's marks are below 3:1 in normal contrast, and the redesign passed only because a semibold label made the check skip them. Each now has its own floor, just under what main measures: a pill, toolbar or card thumb 1.1 (main 1.11 to 1.43), a sidebar plate or active row 1.08 (main 1.09 to 1.34), a filled selected table row 1.25 (main 1.28 to 1.3). The floor applies only when the mark is drawn over the selected item: a thumb that is missing, hidden or over another tab is held to 3:1. Underline and accent tabs, and everything in high contrast, stay at 3:1. In high contrast an item inside a scaled demo is not measured, because its 1px edge is smeared there. `apps/ui-docs/tests/navigation.spec.ts` has a test for each of these cases.
- `apps/ui-docs/tests/icon-buttons.spec.ts`: the same for the docs. The sidebar fold button is a 36px square with a nav row's corner around a 16px glyph, as on main, and every other icon button is still a circle.
- `apps/frontend/tests/look/icon-buttons.spec.ts`: the sidebar fold button is expected to have a nav row's corner, not to be a circle.
- `apps/frontend/tests/look/baseline/shell-colours.generated.json`: recorded again for the sidebar's new declarations. No picture was recorded.
- `packages/ui/test/layout.test.ts`: the page stops at 97rem plus gutters, and a wide page has 24 around and 20 between.
- `apps/ui-docs/tests/navigation.spec.ts`: a sticky table header has no material, it is the surface at 92% with `blur(12px) saturate(1.4)`. A long table's rows are 44px.

- `apps/ui-docs/src/lib/DocsNav.svelte`: the docs bar is 48px since the token change, so the docs sidebar sets a 4px top inset to keep its 44px head level with the bar. The alignment sweep is unchanged.
- `packages/ui/src/reticle/measure.ts`, the padding sweep: 5px joins the paddings allowed off the 4px grid, for the underline count chip that pads 5px on main. The 7px status dot passes the sweeps unchanged.

- `packages/ui/src/components/shell/AppFrame.svelte`: sets `--sidebar-bar` to the bar height, so the sidebar's top area still ends on the line of the 48px top bar while its organisation button stays 44px. `tests/shell.spec.ts` is unchanged.

- `apps/ui-docs/e2e/acceptance.ts`, the text rule: main's dimmed sidebar label and plan line, and the labels on main's glass pill, are measured at 4.5:1 on the page really under them. They are no longer also measured as if a black or a white page were under the translucent bar, where main's colours give 3.6:1. All other text on a material keeps that check.
- `apps/ui-docs/src/lib/DocsNav.svelte`: the docs sidebar's heading pads 20px over and 4px under its 18px line, so it still sits 24px under the group above and 8px over its rows. `e2e/alignment.spec.ts` is unchanged.
- `apps/frontend/tests/look/typing.spec.ts`: the dashboard heading's not-yet-main size is 17px on a 22px line, not 24 on 30. The dashboard now draws its title with PageHeader, which is back at main's 17px; main drew that title with Page at 32px, so reaching 32 is the dashboard page's change, in the shell task.
- `apps/frontend/src/lib/components/ui/LogViewer.svelte`, outside this task: the Filters check mark takes `--tinted-text` instead of `--accent`, so on the popover's material it is the softened accent and holds 3:1 in dark. The contrast check is unchanged.
