# @orchardlabs/ui

Orchard's shared UI foundation: design tokens, the Tailwind 4 theme, component contracts and the Svelte 5 components themselves. The frontend and the docs app (`apps/ui-docs`) both build from it.

`src/contracts.ts` holds the prop types components must satisfy. Components live in `src/components/<group>` and are exported from the root:

- `forms`: Button, IconButton, Input, Textarea, Select, SelectTrigger, Checkbox, Switch, Radio, Field, SegmentedControl, ToggleRow, Kbd.
- `content`: Card, Badge, StatusBadge, StatusDot, Alert, EmptyState, Skeleton, Spinner, Avatar, Metric and Progress, plus the status helpers such as `resourceStatus`.
- `navigation`: Tabs, Table, PageHeader, Sidebar and NavItem.
- `overlays`: Menu, Dropdown, Popover, Tooltip, Dialog, ConfirmDialog, Sheet, ToastViewport and CommandPalette.
- `pickers`: Combobox, SearchPicker, MultiSelect, SearchField, CommandMenu, TagInput, LiquidNewButton and AccessMenu.

Each component has a page in the docs app with every state and copyable usage.

[AGENTS.md](AGENTS.md) is the guide to building screens with them: setup, which component to pick, layouts to copy and how to write the words. [SKILL.md](SKILL.md) points agents that load skills to it.

```svelte
<script>
  import { StatusBadge, resourceStatus } from '@orchardlabs/ui';
</script>

<StatusBadge meta={resourceStatus('running')} />
```

`Field` gives the control inside it an id, `aria-describedby`, `aria-invalid` and `aria-required`, so a control in a Field needs none of them. With several controls inside, the first one without its own `label` or `aria-label` gets them, unless the Field's `for` names another by id.

## Overlays

Menu, Dropdown, Popover, Tooltip, Dialog, ConfirmDialog, Sheet, toasts and CommandPalette. Escape closes. Focus cycles inside modals and returns to the opener.

- Toasts: render `<ToastViewport />` once in the root layout, then call `toasts.add({ title: 'Domain added', color: 'success' })` from anywhere. Set lifetimes with `createToastStore({ duration, durations })` and pass that store to the viewport.
- Command palette: the `shortcut` prop sets the keys that open it. It defaults to `mod+k`; `null` turns it off.
- Motion: overlays follow `prefers-reduced-motion`. `configureOverlays({ motionLevel })` connects an app setting instead.
- Pictures: `Aura`, `ProjectBackdrop` and `Shelf` read the colours of a picture. For one on another site, call `configureImages({ proxy: (url) => string })` once with an address on your own site, or serve it with `Access-Control-Allow-Origin`. Without either, `Aura` uses the colours of its `name`.

## Use it

```css
@import 'tailwindcss';
@import '@orchardlabs/ui/tokens.css';
@import '@orchardlabs/ui/theme.css';
```

| Export                         | What it is                                                                    |
| ------------------------------ | ----------------------------------------------------------------------------- |
| `@orchardlabs/ui/tokens.css`   | Plain CSS: fonts, color scales, semantic tokens, springs. No Tailwind needed. |
| `@orchardlabs/ui/theme.css`    | Tailwind 4 `@theme`: text scale, fonts, radius and color utilities.           |
| `@orchardlabs/ui`              | Components and types (`contracts`).                                           |
| `@orchardlabs/ui/components/*` | One component per path.                                                       |
| `@orchardlabs/ui/tokens`       | `applyTheme`, `themeCss`, `DEFAULT_THEME` and friends.                        |
| `@orchardlabs/ui/tokens/*`     | The generator modules (`color`, `scales`, `spec`, `springs`).                 |
| `@orchardlabs/ui/fonts/*`      | Bundled font files.                                                           |

## What the tokens cover

- Color, light and dark: `--neutral-*`, `--accent-*` and the red, amber, green and blue status scales, then semantic tokens on top (`--text-*`, `--surface-*`, `--border-*`, `--accent`, `--link`, status tints).
- Type scale and font weights.
- Spacing.
- Control heights: `--control-sm`, `-md` and `-lg`.
- Radius that grows with size: `--radius-control-sm`, `--radius-control`, `-control-lg`, `-card`, `-panel`, `-widget`, `-sheet` and `-xs` to `-2xl`.
- Elevation.
- Motion: `--spring-*` curves, `--dur-*`, fades, easings. Reduced motion shortens every one of them, through `prefers-reduced-motion` and the `html.motion-reduce` class. Content components also hold still for either one. Set `html.motion-full` only when a person picks full motion in your app: they then move even if the system asks for less. `motion-reduce` and `motion-off` win over it, and it does not lengthen the tokens.
- Focus ring. It has at least 3:1 on every background for any accent.

[docs/rules.md](docs/rules.md) has the design rules the tokens and components follow, each with an ID to cite, and `docs/research/` has the sources.

There is one look, and Orchard, the docs app and every other project that installs the package get it. Grafts keep the copies in `packages/graft-ui/kept`, so an existing graft keeps its look. Change it here: `pnpm --filter frontend test:look` then shows what moved in Orchard, and `pnpm --filter frontend look:accept` records the new look.

## Theme contract

A project overrides four things. Every other token is derived from them.

| Override                                              | Token                                                                                                                                       | Default              |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| Accent: hue (0-360) and vividness (0-1)               | `--accent-*`, and the neutrals, which are tinted by the accent hue                                                                          | 20, 0.864            |
| Tint: how much of the accent the neutrals carry (0-1) | `--neutral-*`; 0 is plain grey                                                                                                              | 1                    |
| Radius scale                                          | `--radius-scale`, a multiplier on every radius. The mark radii stop at 5.5px and 7px, and the floor at 5px, so a checkbox never turns round | 1                    |
| Font families                                         | `--font-sans`, `--font-mono`                                                                                                                | Allo, JetBrains Mono |

Red, amber, green and blue status hues stay fixed.

`data-scheme="light"` or `data-scheme="dark"` on any element shows that part of the page in one scheme. Give it `themeVars(resolveTheme(overrides), scheme)` as inline style so the colour scales switch too.

Generate a stylesheet for a project:

```sh
pnpm --filter @orchardlabs/ui gen:tokens --out theme-overrides.css \
  --accent-hue 250 --accent-vividness 0.7 --tint 0 --radius-scale 1.25 \
  --font-sans "'Inter', sans-serif"
```

Or apply it at runtime:

```ts
import { applyTheme } from '@orchardlabs/ui/tokens';

applyTheme(document.documentElement, { accent: { hue: 250 }, radiusScale: 1.25 }, 'light');
applyTheme(document.documentElement, null, 'light');
```

To change the default for everything, edit `DEFAULT_ACCENT` in `src/tokens/spec.ts`, the one place both the stylesheet and the frontend's runtime theme read from, and run `pnpm --filter @orchardlabs/ui gen:tokens`, which rewrites `scales.css` and `springs.css`.

## Checks

`pnpm --filter @orchardlabs/ui test` runs vitest. It checks that every color token resolves in light and dark, that text and background pairs meet WCAG AA, that radius grows with size, and that an accent override changes every accent-derived token and nothing else. `test/rules.test.ts` checks the rules marked **[tested]** in `docs/rules.md`. `test/content.test.ts` renders the content components on the server and checks the status mapping, fallbacks and ARIA values. `test/forms.test.ts` renders each form control and checks its names, states and Field wiring. `test/agents.test.ts` compiles every sample in `AGENTS.md`. `test/native.test.ts` checks the scan behind `packages/ui/scripts/check-native.mjs`, which `pnpm lint` runs: it fails on a raw browser control or a `title` tooltip in this package, the docs app or Orchard. Its `WRAPPERS` lists the components that may hold one. `apps/ui-docs/tests/native.spec.ts` looks for controls the browser still draws on every docs page. Keyboard and layout checks run in the docs app: `pnpm --filter ui-docs test:e2e`.

Status solids (`--status-*-solid`) carry only white icons, checked at 3:1. The success solid in light mode is 3.72:1. White text goes on `--{hue}-solid`, checked at 4.5:1.

To see every component, run the docs site: [apps/ui-docs](../../apps/ui-docs/README.md) says how to start it, test it and take its screenshots.

A date `Input` opens our calendar with a mouse or trackpad. A touch device keeps its own date picker on purpose: it is made for fingers and people already know it.

## Not tried yet

Everything here ran in Chromium on Linux.

- Safari and Firefox: how they draw `backdrop-filter`, `corner-shape` and view transitions. Without `backdrop-filter` a material is solid, and without `corner-shape` a corner is round.
- Safari, iOS and Firefox: `ColorPicker`, the calendar in `Input` and the scrollbars.
- Real touch devices: phones and tablets were sizes of a desktop window, with touch emulated.
