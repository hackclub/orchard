# ui-docs

Docs and example screens for `@orchardlabs/ui`, built only from its tokens.

## Run

- `pnpm --filter ui-docs dev --port <port>` (or `PORT=<port>`)
- `pnpm --filter ui-docs build`
- `TESSEL_PORT=<port> TESSEL_SHOTS=<folder> node scripts/look/index.mjs` from the repository root starts the docs and the dashboard on two free ports from `<port>` and saves a screenshot of every page. It uses an installed Chromium when Playwright's own is missing.
- `pnpm --filter ui-docs test:e2e` builds the site, serves it and tests that (port from `UI_DOCS_PORT`, default 5180, or the next free one when another run holds it; set `PW_CHROMIUM_CHANNEL` or `PW_CHROMIUM_PATH` to use an installed Chrome, `UI_DOCS_REUSE_SERVER=1` to test what already runs on the port). Add `--trace retain-on-failure` to keep a trace of each failed test; it is off by default because it makes the run over a minute slower.
- `pnpm --filter ui-docs test:motion` runs the slow motion and spotlight specs, and `test:sweeps` the ones that measure every page. `test:e2e` leaves both out, so that each run stays well under 20 minutes. Run all three for everything. A spec named on the command line, such as `cards`, always runs.
- `e2e/acceptance.spec.ts` opens every page once and measures it at 1440x900 and 390x844, light and dark: nothing scrolls sideways, the edges are the same everywhere, focus shows a ring and a lift, cards lift, materials blur and turn solid, reduced motion moves nothing, text meets WCAG AA, and a component page has all its parts. A new page is in it by itself. Run it alone with `pnpm --filter ui-docs test:e2e acceptance`.
- `tests/guards/` measures every page and screen, and the library filled with worst-case data, for layout bugs: text past its shape, corners that do not line up, cut text, stray outlines, rings, motion, uneven padding and more. `test:e2e` runs it; run it alone with `pnpm --filter ui-docs test:e2e guards`. A failure names the page, width, selector and numbers. Bugs that are already there are lines in `tests/guards/known.txt`, and explained in `packages/ui/research/guard-findings.md`: fix one, then delete its lines. To write both files again, run it twice with `GUARDS_REPORT=<folder>`, a new folder each time, then `node tests/guards/report.ts <folder> <folder>` in `apps/ui-docs`.
- `pnpm --filter ui-docs test:contrast` measures the contrast of every page, state and overlay in light, dark and high contrast, with the same settings. `test:e2e` leaves this scan out. Set `CONTRAST_REPORT=<folder>` to also save every measurement there as JSON.

## What the site borrows

Shared by uiarc.dev, beui.dev, boardui.com, transitions.dev, bencho.dev, libraries.dev, evilcharts.com, affectui.com, kobra.systems and uistacks.dev. Patterns only.

- Shape: laid out like Geist and Cloudscape. Foundations first, then components and screens, on one grid: a 256 sidebar, a 48 top bar over the content, and a 768 column that starts at the page gutter on every page.
- Introduction: the prompt and the install command, a tile for each part, then the rules. `/components` is a gallery of tiles, and its All variations view has every state of every component with a button to copy its code.
- Components: the live example first, with Preview and Code in one frame, then the variants as even tiles, props, keys, and do beside don't.
- Navigation: one sidebar for everything, with search in the top bar. Below 1024 (1280 on a screen page) the sidebar is a sheet that slides in from the left. From 1440 an On this page list sits beside the column.
- Type: a confident heading, one muted line under it, small body text.
- Colour: plain neutral pages, so the components carry the colour. Only the Orchard screens keep Orchard's tint. Light and dark are one click apart.
- Motion: the library's springs. A gallery tile travels into its page, the On this page marker glides, and code takes the preview's place in one frame. Reduced motion keeps only the fades.
- Words (itsbatu.com/skills/ux-writing): name the thing, sentence case, nothing that repeats what is on screen.

## For agents

- `/AGENTS.md` and `/docs/rules.md` serve the guide and the rules from `packages/ui` as plain text. `/rules` shows the same rules as a page.
- Edit the rules in `packages/ui/docs/rules.md`, nowhere else.

## Adding pages

- Component pages: `src/routes/components/<group>/<name>/+page.svelte`, group one of `forms`, `overlays`, `content`, `navigation`, `data`, `lists`, `pickers`.
- The home page shows the `State`s of every component page, so a new state appears there by itself.
- `Preview.svelte` beside the page is its first example. Its source is what Code shows and copies, so write it as someone would use it.
- `Motion.svelte` beside the page is what the preview shows instead when one state isn't enough to see the component move. It takes `turn`, which goes up by one on each press of Replay, and starts out looking like `Preview.svelte`. Without it, Replay flips the first switch, tab or menu in the preview, or mounts the preview again so its own entrance plays. `src/lib/replay.ts` lists the pages that need a particular button, and `src/lib/still.ts` the few pieces with no motion of their own, which only fade in.
- Any other capitalised file there is a further example, titled by its file name.
- `src/routes/components/forms/pseudo.ts`: `{@attach show('hover' | 'focus', selector)}` on a wrapper holds a control in its real hover or focus look, for the state grid.
- Screens: `src/routes/screens/<name>/<Name>.svelte` is the page, a copy of the Orchard screen made only from `@orchardlabs/ui`, and `+page.svelte` beside it puts it in `ScreenPage`. Add it to `screens` in `src/lib/nav.ts`. Pages inside the app share `screens/Shell.svelte`. Pictures are in `static/screens`.
- The component nav, search and home grid are built from these paths in `src/lib/nav.ts`; the title is the folder name in sentence case. Nothing shared needs editing.

## Layout helpers (`$lib`)

- `Page`: `title`, `actions?` beside it, and the column. A `Block` with a `title` inside it joins the On this page list.
- `Frame`: a card around a live example. With `code` it gets the Preview and Code switch and a copy button. The switch is built here because the library's `SegmentedControl` is a radio group, and this needs plain buttons that tests find by name (Show code, Sizes) and that point at the code they open.
- `Tiles`: the gallery's tiles.
- `ComponentDoc`: `title`, `props` (`{ name, type, default?, description }[]`), `keys?` (`{ keys, action }[]`), `guide` (what to do, what not to do) with `good` and `bad` snippets, and the states as children. It draws the examples itself.
- `StateGrid` with `State` children: `columns` 1, 2 or 3. `State` takes `label`, `align` (`center`, `start`, `fill`) and `ground` (`surface`, `app`).
- `Panel`: a floating surface drawn in place, for showing a dialog or menu without opening it.
- `CopyButton`: `text` and `label`. The icon turns into a check in place.
- `MotionPicker`: Full, Reduced or Off in the top bar. `src/lib/motion.svelte.ts` sets the same `motion-reduce`, `motion-off` and `motion-full` classes as Orchard, and follows the system until someone picks.
- `DocsNav`, `DocsBar`, `NavSheet` and `Toc`: the site's frame, used once in `src/routes/+layout.svelte` and `Page`. The library has no list of a page's sections, so that one is built here. The sidebar and the crumbs are the library's.
- `ScreenPage`: the row above a screen, with its state (filled, loading, empty, error), its code and full screen. It hands the screen `view` and `retry`.

## Tests

The shell, home, search and page layout specs are in `e2e/`, each component group's in `tests/<group>.spec.ts`. They import `test` from `e2e/helpers.ts`. A test runs once, wide and light, unless it is given one of these after its title:

- `everyMode`: narrow and wide, light and dark. For anything that measures: layout, overflow, contrast, focus rings. `expectNoOverflow` and `expectAllFocusable` fail without it.
- `bothWidths`: narrow and wide, for behaviour that changes with the width. `isNarrow(page)` needs this or `everyMode`.
- `bothThemes`: light and dark, for behaviour that changes with the theme.

Take `warmPage` rather than `page`: it is kept between tests, with storage, permissions and size put back, and is much faster. It starts each test at that test's `viewport`. Take `page` for a test that installs a clock, routes requests, adds init scripts or emulates media, since those would outlive it, and for one whose `test.use` sets other context options such as `hasTouch`, `isMobile` or `colorScheme`, since `warmPage` cannot apply them.

Helpers:

- `expectAllFocusable(page, scope?)`
- `expectFocusTrap(page, { opener, dialog })`
- `expectNoOverflow(page, scope?)`, skip intentional clipping with `data-allow-clip`
- `gotoDocs(page, path)`, `setScheme(page, scheme)`

## Not tried yet

Everything here ran in Chromium on Linux.

- Safari and Firefox: how they draw `backdrop-filter`, `corner-shape` and view transitions.
- Real touch devices.
