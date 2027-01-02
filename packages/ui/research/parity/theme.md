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

## Contrast that main's colours bring

Main's Classic Light text colours are below 4.5:1 on main itself, and they are back with main's values.

| What                                                              | Main                                   | Now                                         | Why                                                                                                         |
| ----------------------------------------------------------------- | -------------------------------------- | ------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Faint text `#81807f` on white                                     | 3.9:1                                  | 3.9:1                                       | fix: main's value; the readable-text checks accept it only when it is painted no darker than main paints it |
| Success `#12b886` and warning `#e8820c` as text on white          | 2.5:1 and 2.8:1                        | the same                                    | fix: main's values, accepted the same way                                                                   |
| Muted text `#7a6f70` on a control fill `#e7e6e4`                  | 3.9:1                                  | 3.9:1, 3.2:1 under the library's press wash | fix: main's value on the library's control fill                                                             |
| Faint text floor in `mapping.test.ts` and `scales.test.ts`, light | none                                   | 3:1                                         | fix: follows main's faint colour                                                                            |
| Light high contrast borders and muted text                        | `#9a7c7e` and `#645254` on every theme | the same                                    | fix: the values main's high contrast theme gives, kept as asked                                             |

`tests/look/main-text.ts` names the five colours and the darkest ground each may sit on. Anything else, or any of them on a darker ground, still fails.

## Theme values, dark

| What                                                                          | Main        | Now                 | Why    |
| ----------------------------------------------------------------------------- | ----------- | ------------------- | ------ |
| Every dark value of every theme, palette and gradient, high contrast included | main's dark | the redesign's dark | keep 8 |

## app.css globals

Main's 600 weight and its 0.01em and 0.02em tracking are back as `--weight-strong`, `--track-slight` and `--track-open`, defined in `app.css`. `.btn`, `.btn-primary`, `.card` and `.badge` have main's text size, weight, tracking, line height and shadows; the rows below are what is left.

| What                               | Main                                              | Now                                                         | Why                                                                                |
| ---------------------------------- | ------------------------------------------------- | ----------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `.btn` padding and height          | `px-4 py-2.5`, 37.5px tall                        | `px-4`, no vertical padding, `--control-md` (32px) at least | fix: the design check refuses off-grid padding, and the library's buttons are 32px |
| `.btn` corners                     | `rounded-lg`, 8px                                 | `--radius-control` capsule                                  | keep 1                                                                             |
| `.btn` focus ring                  | 2px accent ring, 2px away                         | neutral outline on `:focus-visible`                         | keep 2                                                                             |
| `.btn` pressed                     | `.btn-primary` settles back, others unchanged     | every button dims and shrinks a little                      | fix: press feedback is shared with the library's buttons, another task             |
| `.btn-secondary` fill and border   | `--control-bg` with a 1px `--surface-border`      | 8% of `--neutral-10`, no border, 12% on hover               | keep 2                                                                             |
| `.btn-danger` fill                 | `--error-text-color` darkened 10%, plain on hover | `--red-solid`, `--red-solid-hover` on hover                 | keep 3                                                                             |
| `.btn-sm` padding and height       | `px-3 py-1.5`, 27px tall                          | `px-3`, `--control-sm` (28px) at least                      | fix: off-grid padding refused                                                      |
| `.btn-sm` corners                  | `rounded-md`, 6px                                 | `--radius-control-sm` capsule                               | keep 1                                                                             |
| `.input` padding and height        | `px-3.5 py-2.5`, 42px tall                        | `px-3 py-1`, `--control-md` (32px) at least                 | fix: off-grid padding refused, and the library's fields are 32px                   |
| `.input` border colour             | `--surface-border`                                | `--control-edge`                                            | fix: the edge the library's fields use, another task                               |
| `.input` and `.ui-select` focus    | accent border with a 3px tinted glow              | transparent border, one neutral outline                     | keep 2                                                                             |
| `.input` corners                   | `rounded-lg`, 8px                                 | `--radius-field` squircle                                   | keep 1                                                                             |
| `.card` reach                      | every `.card`                                     | only inside a graft; screens use the library's Card         | fix: cards are the library's, another task                                         |
| `.badge` padding                   | `px-2.5 py-1` (10px, 4px)                         | `px-2 py-1` (8px, 4px)                                      | fix: off-grid padding refused                                                      |
| `.badge` corners                   | `rounded-full`                                    | `--radius-mark`                                             | keep 1                                                                             |
| Copy button and variable row tools | rounded square, `0.375rem`                        | the same, as a squircle                                     | keep 1                                                                             |
| Card corners, control corners      | plain radius                                      | squircle, by role                                           | keep 1                                                                             |
| Skeleton and shimmer rules         | several                                           | one shimmer                                                 | keep 7                                                                             |
| Menu and popover entrance          | fade                                              | grows from the trigger                                      | keep 5                                                                             |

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
