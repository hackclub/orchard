# Theme and fonts: what still differs from main

Orchard's own layer (font choices, theme mapping, `app.css` globals, orchard-only wrappers) against `origin/main`.
Each row ends with `keep N` (an item of the redesign's keep list) or `fix: reason` (still owed, and why it isn't done here).

Keep list: 1 squircle corners, 2 no thin or off-colour outlines and a neutral focus ring, 3 vivid status fills, 5 menus grow from their trigger, 7 one shimmer and shaped skeletons, 8 dark mode across every theme, 9 layouts at tablet and phone widths.

## Fonts

| What                                          | Main                                         | Now                                                                                                 | Why                                                                                                                                                                   |
| --------------------------------------------- | -------------------------------------------- | --------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Where the font files live                     | `apps/frontend/src/lib/assets/fonts`         | `packages/ui/src/tokens/fonts`, the same 25 files byte for byte (pinned by hash in `fonts.test.ts`) | fix: the library's `@font-face` rules load them from there, so a copy in the app would be fetched twice and the preload would miss; moving them is the library's call |
| Plus Jakarta Sans tracking names              | `--text-display--letter-spacing` and friends | `--track-at-32`, `-24`, `-20`, `-17` with main's values                                             | fix: the library's type styles read the `--track-at-*` names, so these are the names that take effect                                                                 |
| Extra `Orchard Logotype` faces in `fonts.css` | none                                         | two faces                                                                                           | fix: library file, used by the wordmark                                                                                                                               |

## Theme values, light

Every preset and every old light theme was compared variable by variable with the values recorded at `627b43560`: 1045 equal.

| What                                                               | Main                       | Now                                                                                                                   | Why                                                                                                                                                                  |
| ------------------------------------------------------------------ | -------------------------- | --------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Default theme                                                      | Orchard gradient           | Classic Light                                                                                                         | keep (Classic Light is the default)                                                                                                                                  |
| Classic Light status fills (`--red/amber/green-6`, `-7`, `-solid`) | softer                     | vivid                                                                                                                 | keep 3                                                                                                                                                               |
| Status solids and `-fill` on every theme                           | generated from the palette | vivid                                                                                                                 | keep 3                                                                                                                                                               |
| `--status-neutral-solid`                                           | `#9c9191`                  | `var(--neutral-solid)`                                                                                                | keep 3                                                                                                                                                               |
| Focus ring                                                         | accent                     | neutral, on `:focus-visible` only                                                                                     | keep 2                                                                                                                                                               |
| Sidebar, menu and dialog tint in light                             | `--glass-bg` 40% white     | the library's material strength for the theme (78% regular and chrome, 92% thick), not raised for main's lighter text | fix: the materials belong to the library; main's muted, faint and status text colours are named in `tests/look/main-text.ts` so the readable-text checks accept them |

## Theme values, dark

| What                                                                          | Main        | Now                 | Why    |
| ----------------------------------------------------------------------------- | ----------- | ------------------- | ------ |
| Every dark value of every theme, palette and gradient, high contrast included | main's dark | the redesign's dark | keep 8 |

## app.css globals

Main's 600 weight and its 0.01em and 0.02em tracking are back as `--weight-strong`, `--track-slight` and `--track-open`, defined in `app.css`.

| What                               | Main                       | Now                              | Why                                            |
| ---------------------------------- | -------------------------- | -------------------------------- | ---------------------------------------------- |
| `.btn` height                      | 37.5px from `py-2.5`       | 32px from `--control-md`         | fix: the design check refuses off-grid padding |
| `.btn-sm` padding                  | `px-2.5 py-1.5`            | `px-3`, `--control-sm` tall      | fix: off-grid padding refused                  |
| `.btn-secondary` border            | 1px `--surface-border`     | none                             | keep 2                                         |
| `.input` padding                   | `px-3.5 py-2.5`            | `px-3 py-1`, `--control-md` tall | fix: off-grid padding refused                  |
| `.badge` padding and tracking      | `px-2.5`, `0.02em`         | `px-2`, none                     | fix: off-grid padding and raw lengths refused  |
| Copy button and variable row tools | rounded square, `0.375rem` | the same, as a squircle          | keep 1                                         |
| Card corners, control corners      | plain radius               | squircle, by role                | keep 1                                         |
| Skeleton and shimmer rules         | several                    | one shimmer                      | keep 7                                         |
| Menu and popover entrance          | fade                       | grows from the trigger           | keep 5                                         |

## Computed type on screens

Read by the look test `text is set in the type main sets it in`; these are the gaps it lists as `NOT_YET_MAIN`.

| What                                               | Main                                | Now                                                                                                                 | Why                                                                     |
| -------------------------------------------------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Dashboard heading                                  | 32px, line 38px                     | 24px, line 30px                                                                                                     | fix: set by the screen, another task                                    |
| Deployment, admin and settings page heading weight | 600                                 | 650                                                                                                                 | fix: set by the screen, another task                                    |
| Current tab label weight                           | 550                                 | 650                                                                                                                 | fix: set by the library's Tabs, another task                            |
| Tab label line height                              | 21px                                | 20px                                                                                                                | fix: set by the library's Tabs, another task                            |
| Sidebar organisation and account buttons           | 16px, round 85                      | 13px weight 550, round 50                                                                                           | fix: set by the sidebar, another task                                   |
| Sidebar section label ("Platform")                 | line 18px, `--text-faint` `#81807f` | line 16px from `--lh-section`, `--nav-label` under the chrome material (half `--text-muted`, half `--text-default`) | fix: set by the library's Sidebar and its material tokens, another task |
