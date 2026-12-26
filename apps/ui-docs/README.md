# ui-docs

Docs and example screens for `@orchardlabs/ui`, built only from its tokens.

## Run

- `pnpm --filter ui-docs dev --port <port>` (or `PORT=<port>`)
- `pnpm --filter ui-docs build`
- `TESSEL_PORT=<port> TESSEL_SHOTS=<folder> node scripts/look/index.mjs` from the repository root starts the docs and the dashboard on two free ports from `<port>` and saves a screenshot of every page. It uses an installed Chromium when Playwright's own is missing.
- `pnpm --filter ui-docs test:e2e` (port from `UI_DOCS_PORT`, default 5180; set `PW_CHROMIUM_CHANNEL` or `PW_CHROMIUM_PATH` to use an installed Chrome)

## What the site borrows

Shared by uiarc.dev, beui.dev, boardui.com, transitions.dev, bencho.dev, libraries.dev, evilcharts.com, affectui.com, kobra.systems and uistacks.dev. Patterns only.

- Home: the name in large, tight type, one short line, the install command with a copy button, then live previews that open each page.
- Components: one preview per large, quiet canvas with room around it. Code sits behind a Preview/Code switch and always has a copy button.
- Navigation: a slim grouped sidebar on the page's own background, search with its key hint at the top, a header that stays put and gains a hairline on scroll.
- Type: a confident heading, one muted line under it, small body text.
- Colour: near-white and near-black chrome with no tint, so the components carry the colour. Light and dark are one click apart.
- Motion: short hover and enter transitions only, off with reduced motion.
- Words (itsbatu.com/skills/ux-writing): name the thing, sentence case, nothing that repeats what is on screen.

## Adding pages

- Component pages: `src/routes/components/<group>/<name>/+page.svelte`, group one of `forms`, `overlays`, `content`, `navigation`.
- `Preview.svelte` beside the page is its first example and its tile on the home page. Its source is what Code shows and copies, so write it as someone would use it.
- Any other capitalised file there is a further example, titled by its file name. `Tile.svelte` is not an example; it replaces the preview on the home page when the real one is too large or needs a click.
- `src/routes/components/forms/pseudo.ts`: `{@attach show('hover' | 'focus', selector)}` on a wrapper holds a control in its real hover or focus look, for the state grid.
- Example screens: `src/routes/examples/<name>/+page.svelte`.
- The nav, search and home grid are built from these paths in `src/lib/nav.ts`; the title is the folder name in sentence case. Nothing shared needs editing.

## Layout helpers (`$lib`)

- `ComponentDoc`: `title`, `description`, `props` (`{ name, type, default?, description }[]`), `keys?` (`{ keys, action }[]`), `guide` (what to do, what not to do) with `good` and `bad` snippets, and the states as children. It draws the examples itself.
- `StateGrid` with `State` children: `columns` 1, 2 or 3. `State` takes `label`, `align` (`center`, `start`, `fill`) and `ground` (`surface`, `app`).
- `Panel`: a floating surface drawn in place, for showing a dialog or menu without opening it.
- `CopyButton`: `text` and `label`.

## Tests

The shell, home, search and page layout specs are in `e2e/`, each component group's in `tests/<group>.spec.ts`. They run in narrow and wide, light and dark, and share `e2e/helpers.ts`:

- `expectAllFocusable(page, scope?)`
- `expectFocusTrap(page, { opener, dialog })`
- `expectNoOverflow(page, scope?)`, skip intentional clipping with `data-allow-clip`
- `gotoDocs(page, path)`, `setScheme(page, scheme)`
