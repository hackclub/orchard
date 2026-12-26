# ui-docs

Docs and example screens for `@orchardlabs/ui`, built only from its tokens.

## Run

- `pnpm --filter ui-docs dev --port <port>` (or `PORT=<port>`)
- `pnpm --filter ui-docs build`
- `pnpm --filter ui-docs test:e2e` (port from `UI_DOCS_PORT`, default 5180; set `PW_CHROMIUM_CHANNEL` or `PW_CHROMIUM_PATH` to use an installed Chrome)

## Adding pages

- Component pages: `src/routes/components/<group>/<name>/+page.svelte`, group one of `forms`, `overlays`, `content`, `navigation`.
- `src/routes/components/forms/pseudo.ts`: `{@attach show('hover' | 'focus', selector)}` holds a control in its real hover or focus look, for the state grid.
- Example screens: `src/routes/examples/<name>/+page.svelte`.
- The nav is built from these paths with `import.meta.glob` in `src/lib/nav.ts`; the title is the folder name in sentence case. Nothing shared needs editing.

## Layout helpers (`$lib`)

- `ComponentDoc`: props `title`, `description?`, `usage?` (code with a Copy button), `props?` (`{ name, type, default?, description }[]`), and children for the live demo.
- `StateGrid` with `State` children (`label` plus content): a labelled grid showing every state.

## Tests

The shell's spec is in `e2e/`, each component group's in `tests/<group>.spec.ts`. They run in narrow and wide, light and dark, and share `e2e/helpers.ts`:

- `expectAllFocusable(page, scope?)`
- `expectFocusTrap(page, { opener, dialog })`
- `expectNoOverflow(page, scope?)`, skip intentional clipping with `data-allow-clip`
- `gotoDocs(page, path)`, `setScheme(page, scheme)`
