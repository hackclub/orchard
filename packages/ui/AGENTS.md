# Building with @orchardlabs/ui

Everything you need to build a screen that looks and reads like Orchard: setup, tokens, which component to pick, layouts to copy, and how to write the words. Read [docs/rules.md](docs/rules.md) too, before you draw anything: it holds every design rule, and rule IDs such as `R-WRITE-2` point to it. Which component to use when, and how to put them together, is in [docs/patterns.md](docs/patterns.md): read it before you lay out a screen. The curves and what each one moves are in [docs/motion.md](docs/motion.md). Prop types are in [src/contracts.ts](src/contracts.ts). Both ship with the package, under `node_modules/@orchardlabs/ui/`.

1. [Setup](#setup)
2. [Skills to read](#skills-to-read)
3. [The four priorities](#the-four-priorities)
4. [Tokens](#tokens)
5. [Pick a component](#pick-a-component)
6. [Components](#components)
7. [Layouts](#layouts)
8. [Writing](#writing)
9. [Do and don't](#do-and-dont)
10. [Before you finish](#before-you-finish)

## Setup

Needs Svelte 5 with runes, Tailwind 4 and Vite. The package ships Svelte and TypeScript source, so your app compiles it.

No app yet? This makes a SvelteKit one with TypeScript, without asking anything:

```sh
pnpm dlx sv create my-app --template minimal --types ts --no-add-ons --install pnpm
cd my-app
```

pnpm 11 stops an install when a dependency has a build script you haven't allowed, as `esbuild` does wherever it's installed. The command above allows that one in `pnpm-workspace.yaml`; in an app made another way, add it before you install:

```yaml
allowBuilds:
  esbuild: true
```

Install it, with `@lucide/svelte` for icons. Inside the Orchard repository the version is `workspace:*`; elsewhere run `pnpm --filter @orchardlabs/ui pack` there and give the path to the packed file, as in `pnpm add ./orchardlabs-ui-0.0.0.tgz`.

```sh
pnpm add @orchardlabs/ui @lucide/svelte@1.96.0
pnpm add -D tailwindcss @tailwindcss/vite
```

`vite.config.ts`. Keep any adapter or options the file already passes to `sveltekit()`. Without `exclude` the dev server stops on the package's TypeScript, and without `include` every page loads thousands of icon files.

```ts
import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [tailwindcss(), sveltekit()],
  optimizeDeps: {
    exclude: ['@orchardlabs/ui'],
    include: ['@orchardlabs/ui > @lucide/svelte', '@orchardlabs/ui > melt/builders']
  }
});
```

`src/app.css`, complete. The order of the imports matters.

```css
@import 'tailwindcss';
@import '@orchardlabs/ui/tokens.css';
@import '@orchardlabs/ui/theme.css';

@custom-variant dark (&:where(.dark, .dark *));

:root {
  color-scheme: light;
}

:root.dark {
  color-scheme: dark;
}

body {
  background-color: var(--bg-app);
  color: var(--text-default);
  font-family: var(--font-sans);
  font-size: var(--text-body);
  line-height: 1.5;
  -webkit-font-smoothing: antialiased;
}

:focus-visible {
  outline: var(--focus-ring-width) solid var(--focus-ring-color);
  outline-offset: var(--focus-ring-offset);
}
```

Dark mode is the `dark` class on `<html>`. Set it in the `<head>` of `src/app.html`, before `%sveltekit.head%`, so the page never flashes. No stored value, or a browser that blocks storage, means it follows the system; [Light, dark or system](#light-dark-or-system) is the control for it.

```html
<script>
  {
    const system = matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      let scheme;
      try {
        scheme = localStorage.getItem('scheme');
      } catch {
        scheme = null;
      }
      const dark = scheme ? scheme === 'dark' : system.matches;
      document.documentElement.classList.toggle('dark', dark);
    };
    apply();
    system.addEventListener('change', apply);
  }
</script>
```

Import `app.css` and render `<ToastViewport />` once in the root layout. [App shell](#app-shell) is a complete one.

### Theme

A project overrides four things, and every other token follows from them: the accent (hue 0 to 360, vividness 0 to 1), the tint of the neutrals (0 to 1), the radius scale and the fonts. Leave them alone to look like Orchard.

```ts
import { applyTheme } from '@orchardlabs/ui/tokens';

const root = document.documentElement;
const scheme = root.classList.contains('dark') ? 'dark' : 'light';

applyTheme(
  root,
  {
    accent: { hue: 250, vividness: 0.7 },
    radiusScale: 1.25,
    fonts: { sans: "'Inter', sans-serif" }
  },
  scheme
);
```

Areas with `data-scheme` get the same theme in their own scheme. Call it again when the scheme changes. `applyTheme(root, null, scheme)` goes back to the default.

## Skills to read

- Before designing: [apple-design](skills/apple-design/SKILL.md) and [ui-research](skills/ui-research/SKILL.md).
- Before animating: [emil-design-eng](skills/emil-design-eng/SKILL.md), [choreograph](skills/choreograph/SKILL.md), [animation-vocabulary](skills/animation-vocabulary/SKILL.md) and [gestures](skills/gestures/SKILL.md).
- After building: [improve-animations](skills/improve-animations/SKILL.md), [break-ui](skills/break-ui/SKILL.md) and [fix-layout-shift](skills/fix-layout-shift/SKILL.md).

## The four priorities

Work in this order: animation, interaction, curvature, spacing (DESIGN.md, part 1). The components do all four. When you draw something of your own, use the kit from `@orchardlabs/ui`. [docs/motion.md](docs/motion.md) says how each piece behaves.

```svelte
<script lang="ts">
  import { arrive, depart, group, lift, reflow, shared } from '@orchardlabs/ui';

  let { projects }: { projects: { id: string; name: string; href: string }[] } = $props();
</script>

<ul
  class="grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-(--gap-card)"
  {@attach group('dim')}
  {@attach reflow()}
>
  {#each projects as project (project.id)}
    <li in:arrive out:depart>
      <a
        href={project.href}
        class="block rounded-card border border-edge bg-surface p-(--card-pad) shadow-(--elev-1)"
        {@attach lift('card')}
      >
        <span {@attach shared(`title:${project.name}`)}>{project.name}</span>
      </a>
    </li>
  {/each}
</ul>
```

| To                               | Do this                                                                                                                                                                                                                                                                                          |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **1. Animation**                 | Nothing pops in or out, and nothing plays on first render                                                                                                                                                                                                                                        |
| Make a list animate              | Key the `{#each}`, put `in:arrive out:depart` on each row and `{@attach reflow()}` on the list. `stagger` once, for a group that arrives as a scene                                                                                                                                              |
| Let a person throw an item away  | `{@attach swipe({ sides: () => ['left'], ondismiss })}` with `out:depart={{ toward: 'left' }}`, and a button that does the same                                                                                                                                                                  |
| Grow an overlay from its trigger | Use `Menu`, `Popover`, `Dialog` or `Sheet`. Your own panel takes `{@attach grow({ open: () => open, trigger: () => button, kind: 'popover' })}`                                                                                                                                                  |
| Change what one place shows      | `{@attach morph(() => status)}`. A box that has to fit its new content takes `resize`, a line that opens in place takes `transition:reveal`                                                                                                                                                      |
| Move a selection                 | One mark with `{@attach indicator(() => items[value])}`. `Tabs`, `SegmentedControl` and `Sidebar` have it                                                                                                                                                                                        |
| Carry something to the next page | `onNavigate(carryShared)` once in the root layout. `Card`, `Page`, `ResourceHeader` and a plain `Table` cell carry the name by themselves. In a `cell` snippet or a row of your own, put `{@attach shared('title:Autumn menu')}` on the name, as `title:` and the page's title. At most 3 travel |
| **2. Interaction**               | Everything answers the pointer, the keyboard and a press                                                                                                                                                                                                                                         |
| Lift what is one target          | `lift('card')`, or `tile`, `row`, `control` or `text`. A card with several targets stays still, its rows lift                                                                                                                                                                                    |
| Press what doesn't lift          | `press('control')`, or `press('tint')` for a menu row and for what opens an overlay                                                                                                                                                                                                              |
| Make siblings respond            | `group('dim')` on 2 to 12 cards, `group('plate')` on a sidebar or toolbar, `group('part')` on a stack of avatars                                                                                                                                                                                 |
| Show focus                       | `lift` and `press` bring the ring. Focus is ring and lift together; ring and highlight in a menu, sidebar or toolbar; ring alone on a field (R-FOCUS-6)                                                                                                                                          |
| **3. Curvature**                 | Controls are capsules, icon tiles are squircles, containers have modest corners, and a nested surface is the outer radius minus the gap                                                                                                                                                          |
| Nest corners                     | `concentric` on the parent with `--concentric-gap`, `rounded-inner` on the child. `Card` does it for what is inside                                                                                                                                                                              |
| **4. Spacing**                   | Every distance is a named gap, never `gap-3`                                                                                                                                                                                                                                                     |
| Pick a gap                       | Ask what the two things are to each other: `--gap-related` 8, `--gap-field` 16, `--gap-group` 24, `--gap-section` 48                                                                                                                                                                             |

### Materials

What floats is a material, and what lies on the page is solid (`bg-surface`). `Sidebar` and `TopBar` have theirs already. The overlays draw main's own surfaces instead: menus and popovers on `--material-glass-bg` (they keep `data-material="regular"` only for its readable text colours), dialogs, sheets, toasts and the command palette solid on `--bg-raised`. For your own, put `data-material` on the surface and use `var(--material-text)` and `var(--material-text-muted)` inside. [docs/materials.md](docs/materials.md) has the rest.

| Material  | Goes on                                                          |
| --------- | ---------------------------------------------------------------- |
| `thin`    | A label or control over one large picture                        |
| `regular` | A chip or island of your own floating over content               |
| `thick`   | A drawer or large panel of your own over the page                |
| `chrome`  | Sidebar and top bar, with `data-material-edge="bottom"` on a bar |

### Restraint

- Body text is 14px, controls are 32px, and most of the screen is neutral.
- One accent. It marks the primary button and nothing else that competes with it.
- Space separates first, then a hairline, then a card (R-SPACE-4). A card holds one thing people act on.
- The title is at the top left and the main action at the top right, in line with the content below. A phone puts the action under the title.
- No gradients, no icon in a tinted circle, no emoji, no line of small text above a title.

## Tokens

Use the utilities. Reach for `var(--…)` only where Tailwind has no name for it, such as `max-w-(--page-default)`.

| Need                    | Utilities                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Text size               | `text-display` 32, `text-title-1` 24, `text-title-2` 20, `text-title-3` 17, `text-headline` 15, `text-body` 14, `text-callout` 13, `text-subhead` 13 medium, `text-footnote` 12, `text-micro` 11                                                                                                                                                                                                                                                                                                                                |
| Text color              | `text-fg`, `text-muted` for secondary, `text-faint` for the least important, `text-link`                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Weight and face         | `font-normal`, `font-medium`, `font-semibold`; `font-mono` for addresses, code and ids                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Dense view              | `data-density="compact"` on its box: every text step inside goes down one (R-TYPE-9)                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Id in a sentence or row | `style="font-feature-settings: var(--font-features-ident)"`: tells I, l, 1, O and 0 apart without mono (R-TYPE-10)                                                                                                                                                                                                                                                                                                                                                                                                              |
| Background              | `bg-app` page, `bg-surface` card, `bg-raised` floating, `bg-sunken` well, `bg-hover`, `bg-active`                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Line                    | `border-edge`, `divide-edge`, `border-edge-strong`                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Status                  | `text-success`, `text-warning`, `text-error`, `text-info` and `bg-success-soft` and so on. Prefer StatusBadge, Badge or Alert.                                                                                                                                                                                                                                                                                                                                                                                                  |
| Radius                  | By role. Pill: `rounded-control`. Card: `rounded-card` 12. Table, list, code: `rounded-data` 10. Form field: `rounded-field` 10. Menu, popover, palette: `rounded-panel` 14. Dialog, sheet: `rounded-sheet` 20. Highlighted row: `rounded-row` 6. Icon button and person: circle. App, project and organization icon: `rounded-tile`. Full-width region: none. Up to 8px from a parent's edge, put `concentric` on the parent with `--concentric-radius` and `--concentric-gap`, and `rounded-inner` on the child (R-RADIUS-2). |
| Space                   | Name the relationship: `gap-(--gap-related)` 8 between controls, `gap-(--gap-field)` 16 between fields, `gap-(--gap-group)` 24 between groups, `gap-(--gap-section)` 48 between sections, `p-(--card-pad)` 12 in a card (R-SPACE-1, R-SPACE-5).                                                                                                                                                                                                                                                                                 |
| Shadow                  | `shadow-(--elev-1)` at rest, `shadow-(--elev-2)` lifted, `shadow-(--elev-3)` floating, `shadow-(--elev-4)` for a dialog (R-ELEVATION-1). No `--depth-*` in your own markup: surfaces, fields and buttons are flat (R-ELEVATION-3)                                                                                                                                                                                                                                                                                               |
| Page width              | `max-w-(--page-narrow)` 768px for forms and reading, `max-w-(--page-default)` 1024px, `max-w-(--page-wide)` 1344px. `page-measure` centers a page on the 4px grid, as wide as `--page-w` says. An app screen sets none of these: `PageLayout` does                                                                                                                                                                                                                                                                              |
| Control height          | `h-(--control-sm)` 28, `h-(--control-md)` 32, `h-(--control-lg)` 40                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Motion                  | `duration-(--dur-fast)` 140ms, `duration-(--dur-base)` 220ms. Both shorten by themselves under reduced motion (R-REDUCED-1).                                                                                                                                                                                                                                                                                                                                                                                                    |

Every token has a light and a dark value, so you never write `dark:` for color. Numbers that change or line up use `tabular-nums` (R-TYPE-5).

## Pick a component

| Situation                                                                  | Use                                                                                                                                           |
| -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| A short task that needs an answer before going on, like creating one thing | **Dialog**                                                                                                                                    |
| Details of a row, or a longer form, while the page stays in view           | **Sheet**                                                                                                                                     |
| A small filter or extra detail beside the control that opened it           | **Popover**                                                                                                                                   |
| Something that can't be undone                                             | **ConfirmDialog**, with `confirmText` if it takes a lot with it (R-DIALOG-1)                                                                  |
| Something that can be undone                                               | Do it at once, then a toast with Undo                                                                                                         |
| The state of a running thing: app, build, database                         | **StatusBadge**, with a dot and a word                                                                                                        |
| The same state where there's no room for the word                          | **StatusDot** with `label` or `tooltip`                                                                                                       |
| A fixed fact, like a plan, a role or "Beta"                                | **Badge**                                                                                                                                     |
| Different content under one title                                          | **Tabs**                                                                                                                                      |
| The same content, shown or filtered another way                            | **SegmentedControl**, for 2 to 5 short options. Good for light, dark and system too.                                                          |
| Actions on one item                                                        | **Menu**, opened by a button                                                                                                                  |
| Everything in the app, by keyboard                                         | **CommandPalette**, opened by `mod+k`                                                                                                         |
| The frame around every page                                                | **AppFrame** with a **Sidebar**, and a **PageLayout** inside for an app screen. **Page** is for a docs or reading page                        |
| Numbers over time                                                          | **MetricPanel**, with a title and controls; **TimeChart** in a **Card** when the page has its own; **Sparkline** inside a row or a **Metric** |
| Several charts of one app                                                  | **MetricGroup** around them, so time, zoom and comparison move together                                                                       |
| One number and how it moved                                                | **Stat**; **DeltaChip** when only the change matters                                                                                          |
| How a measure is spread, such as fast and slow requests                    | **HeatmapChart**                                                                                                                              |
| Shares of a whole, biggest first                                           | **TopList**; **CapacityList** when each has a limit, like a budget                                                                            |
| How slow each route is, typical to worst                                   | **LatencyBars**                                                                                                                               |
| The title row of an app screen, with `back`, `status` and `actions`        | **PageHeader**, in the `header` of a **PageLayout**                                                                                           |
| A list or a table under a title                                            | **Section**. **SectionTitle** is only the heading, for a group inside a form or panel                                                         |
| Several numbers about one thing                                            | **StatGroup**: one leads, at most two support it, each with a meter or a line                                                                 |
| Cards side by side                                                         | **Grid** with **GridCell**, in one of the splits 12, 8+4, 6+6, 4+4+4 or 5+7                                                                   |
| The top of an app, database or job                                         | **ResourceHeader**                                                                                                                            |
| A sign in or welcome page                                                  | **AuthShell**                                                                                                                                 |
| A picture for an app or a project                                          | **AppIcon**; **Monogram** for a letter, **Avatar** for a person                                                                               |
| Choosing one value in a form                                               | **Radio** for 2 to 5 that need comparing, otherwise **Dropdown**                                                                              |
| Choosing one value from more than about 10                                 | **SearchPicker**, or **Combobox** where typing comes first                                                                                    |
| Choosing several from 8 or more                                            | **MultiSelect**                                                                                                                               |
| Typing several short values, like addresses or codes                       | **TagInput**                                                                                                                                  |
| Filtering what is already on the page                                      | **SearchField**                                                                                                                               |
| What someone can open, with a way to take it back                          | **AccessMenu**                                                                                                                                |
| A setting that applies at once                                             | **ToggleRow**, or **Switch** without a hint                                                                                                   |
| A choice saved with the rest of a form                                     | **Checkbox**                                                                                                                                  |
| Something the person must know, in the page                                | **Alert**                                                                                                                                     |
| Something that just happened                                               | `toasts.add`                                                                                                                                  |
| Comparing things across the same columns                                   | **Table**                                                                                                                                     |
| Rows that open and also have a checkbox or a menu                          | **Table** with `onRowClick`; see [Rows you tick and open](#rows-you-tick-and-open)                                                            |
| Rows with a name, a line of detail and up to 2 controls                    | **ListRow** in a **List**, a card of its own; `inset={false}` in `<Card title flush>`                                                         |
| Waiting for content / for one action / for something that takes over 3s    | **Skeleton** / `loading` on the **Button** / **Progress** (R-LOAD-2, R-LOAD-4)                                                                |

## Components

Everything is a named import from `@orchardlabs/ui`. `value`, `checked` and `open` can be bound. A prop in **bold** is required.

**Icons**

| Component                 | Main props                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Icon`                    | **`icon`** from `@lucide/svelte`; `text` is the style of the words beside it, micro to hero, and sets the size and stroke; leave it out to follow the text around it. `weight` regular, medium, semibold or display when the words are heavier or lighter than their style; `inline` inside a sentence; `aria-label` when it stands alone. An icon with no words beside it, in a tile or open space, takes `box`, the px size of that space, instead of `text`. Inside `ToneTile` and the `icon` of `EmptyState` give neither: they size it. `size` in px only for a mark drawn to fit a shape. |
| `GithubMark`, `SlackMark` | Give them to `Icon` or to any `icon` prop. Lucide has no brand marks.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |

Lucide is the only icon set, and `pnpm lint` fails on any other. An `icon` prop takes the icon itself, not an `Icon`. Color comes from the text around it.

```svelte
<script lang="ts">
  import { Icon } from '@orchardlabs/ui';
  import Database from '@lucide/svelte/icons/database';
</script>

<p class="flex items-center gap-2"><Icon icon={Database} text="body" /> orders</p>
```

**Forms**

| Component          | Main props                                                                                                                                                                                                                                                                                                                                                                    |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Button`           | `variant` primary, secondary (default), tinted, ghost, danger; `size` sm, md, lg; `href`; `type="submit"`; `loading`; `icon`                                                                                                                                                                                                                                                  |
| `IconButton`       | **`icon`**, **`label`**. The label is also the tooltip, so when it holds a long name add a short `tooltip`: `label="Actions for {name}" tooltip="Actions"`.                                                                                                                                                                                                                   |
| `Field`            | `label`, `hint`, `error`, `required`, `messageAlign`. In a stacked field the hint and error line up with the text in the input on their own; `messageAlign="edge"` keeps them at the left. Wires the id and ARIA of the control inside, so the control needs no label of its own. `group` names a set of checkboxes.                                                          |
| `Input`            | `value`, `type` (`date` and `datetime-local` open our calendar with a mouse or trackpad; a touch device keeps its own date picker, which is made for fingers; `number` gets our arrows), `suffix`, `mono`, `icon`, `element` to focus it. Outside a Field, give it `label`.                                                                                                   |
| `FilePicker`       | **`trigger`** snippet, which gets `open`; `onfiles`, `accept`, `multiple`, `directory`, `aria-label`                                                                                                                                                                                                                                                                          |
| `Textarea`         | `value`, `rows`, `autoGrow`, `maxlength`, `counter`                                                                                                                                                                                                                                                                                                                           |
| `Dropdown`         | `value`, **`options`** of `{ value, label, description? }`, `placeholder`, `size` sm, md, lg. Use `list="control"` to give the list the size and corners of the button. Outside a Field, give it `ariaLabel`. `Select` with `options` opens the same list; with `<option>` inside it opens the same styled list; `SelectTrigger` is the button alone, for a menu of your own. |
| `Checkbox`         | `checked`, `label`, `hint`, `indeterminate`, `align`. Use `align="start"` when the label wraps. Put it in a `wrap-anywhere` parent when people write the label.                                                                                                                                                                                                               |
| `ToggleRow`        | `checked`, **`label`**, `hint`, `onchange` (gets no value; `checked` has already changed). Stack several with `gap-(--gap-field)`. `Switch` is the bare control.                                                                                                                                                                                                              |
| `Radio`            | **`options`** of `{ value, label, description? }`, `value`, **`label`** (read aloud, not shown), `variant` list or cards                                                                                                                                                                                                                                                      |
| `SegmentedControl` | **`options`** of `{ value, label }`, **`value`**, **`label`** (read aloud, not shown, so give it a heading or a Card title), `truncate`, `focusRing`                                                                                                                                                                                                                          |
| `Kbd`              | `keys`                                                                                                                                                                                                                                                                                                                                                                        |

**Pickers**

| Component         | Main props                                                                                                                                                                                                          |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SearchField`     | `value`, `placeholder`, `shortcut` such as `/` or `⌘K`, `size` sm or md, `loading`                                                                                                                                  |
| `SearchPicker`    | `value`, **`options`** of `{ value, label, description? }`, `label`, `searchPlaceholder`, `loading`, `searching`, `creatable`, `empty`, `footer`. For results from a server, bind `query` and set `filter={false}`. |
| `MultiSelect`     | `values`, **`options`**, `label`, `clearable`, `summary` for the text on the button, `labels` to name values whose options haven't loaded; a bottom `Sheet` below 768px; the rest as in `SearchPicker`              |
| `Combobox`        | `value`, `query`, **`options`**, `label`, `creatable`, `oncreate`, `empty`, `size` md or lg                                                                                                                         |
| `TagInput`        | `values`, **`label`**, `spaces` when a value can hold them, `normalize`, `validate` (returns what is wrong, or null), `error`                                                                                       |
| `AccessMenu`      | **`items`** of `{ id, name, role?, href? }`, **`label`** (read aloud), **`summary`** for the button, `onrevoke`, `revoking` (the id being revoked), `loading`. Search shows from 8 items.                           |
| `CommandMenu`     | **`groups`** of `{ label, items }`, `query`, `onselect`, `onclose`, `loading`. The panel on its own; `CommandPalette` is the one that opens over the page.                                                          |
| `LiquidNewButton` | **`items`** of `{ id, label, description?, icon }`, `label`, `onSelect`, `onIntent` to load ahead. Line it up with the right edge of the page: the menu opens to the left.                                          |

**Content**

| Component                  | Main props                                                                                                                                                                                                                                                                                   |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Card`                     | `title`, `description`, `actions` (Buttons with `size="sm"`), `footer` (lines its buttons up on the right; a Card with one needs something in its body, so put the text there and not in `description`), `padding` none, sm, md, lg, `tone="danger"`, `href` or `onclick` for the whole card |
| `StatusBadge`, `StatusDot` | **`meta`** from `resourceStatus('running')` or `statusMeta('success', 'Paid')`, whose first argument is success, warning, error, info, neutral or progress                                                                                                                                   |
| `Badge`                    | `tone`                                                                                                                                                                                                                                                                                       |
| `Alert`                    | `tone` error, warning, info, success; `title`; `actions`; `dismissible`                                                                                                                                                                                                                      |
| `EmptyState`               | **`title`**, `description`, `icon`, `kind` (`empty`, `filtered`, `error`), `size` (`sm` in cards, tables and menus), `onretry`, `onclear`, `clearLabel`, and one Button as its child                                                                                                         |
| `Divider`                  | `label`, a word in the middle such as "or"                                                                                                                                                                                                                                                   |
| `Skeleton`, `Spinner`      | The real component with sample data as its child, or `width`, `height`, `rounded`; `size`, `label`                                                                                                                                                                                           |
| `Avatar`                   | `user` with `name`, `email`, `imageUrl`; `size`                                                                                                                                                                                                                                              |
| `Metric`                   | **`label`**, **`value`**, `unit`, `detail`, `tone`                                                                                                                                                                                                                                           |
| `Progress`                 | `value` (null while unknown), `max`, `label`, `detail`, `tone`. `tone` is `neutral` unless it says something: `error` only for failed or over the limit. `working` adds a sheen, `marker` a tick.                                                                                            |
| `ProgressTrack`            | `value` from 0 to 1 (null while unknown), `tone`, `shape`, `working`, `marker`. The one track and fill behind every bar and ring. Use `Progress`, `LoadingBar` or `CapacityList` first.                                                                                                      |
| `NumberRoll`               | `value`, `label`. A live number whose changed digits cross-fade in place. It reads and copies as plain text.                                                                                                                                                                                 |

**Charts and code**

| Component                     | Main props                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `TimeChart`                   | **`series`** of `{ id, label, points: { x, y }[], tone?, dashed? }`, **`from`**, **`to`**, **`label`**, **`format`**, `display` lines, areas, bars, stacked, stackedAreas; `height`, `thresholds`, `events`, `expected`, `compare`, `ranges`, `zoomable`, `live`, `source`, `status`. `x` is a time in milliseconds; one point per day at local midnight shows dates without times. A `y` of null is a gap. Above 3,000 drawn points it paints on a canvas by itself. |
| `MetricPanel`                 | `TimeChart` in a Card with a switch for the kind of chart, a table of totals and a full-size view: **`title`**, **`series`**, **`from`**, **`to`**, **`format`**, `mode`, `modes`, `aggregate`, `split` by a tag, `share`, `better`, `headline`, `sum`, `exports`, `link`, `source`, `onnote`. In a `MetricGroup` leave `from` and `to` out.                                                                                                                          |
| `MetricGroup`                 | Panels that share one time: `from`, `to` (left out, the time its charts cover), `label`, `source`, `range`, `onrange`, `compare`, `events`, `live`, `paused`, `columns`, `toolbar`                                                                                                                                                                                                                                                                                    |
| `Stat`                        | **`label`**, **`points`**, **`format`**, `aggregate`, `previous` with `offset` in ms when either may start late, `better`, `thresholds`, `chart` area, line, bar, none                                                                                                                                                                                                                                                                                                |
| `HeatmapChart`                | **`cells`** from `heatCells(samples, { from, to, … })`, **`label`**, **`format`**, `quantiles`, `onselect` for a dragged box, `events`                                                                                                                                                                                                                                                                                                                                |
| `SeriesTable`                 | **`rows`** of `{ id, label, color, value, avg, min, max }`, **`format`**, **`label`**, `sortable`. `MetricPanel` has one built in.                                                                                                                                                                                                                                                                                                                                    |
| `ChartData`                   | The numbers behind a chart as a table: **`series`**, **`from`**, **`to`**, **`format`**, **`label`**                                                                                                                                                                                                                                                                                                                                                                  |
| `RangePicker`                 | `value`, `options`, `onchange`, `oncustom`. `MetricGroup` has one built in.                                                                                                                                                                                                                                                                                                                                                                                           |
| `DeltaChip`                   | **`value`**, **`previous`**, `format`, `better` up, down, neither                                                                                                                                                                                                                                                                                                                                                                                                     |
| `ActivityMeter`               | `value` from 0 to 1, `tone`. A tiny circle beside the words of a running step.                                                                                                                                                                                                                                                                                                                                                                                        |
| `Sparkline`                   | **`values`**, `variant` area, line, bar, winloss; `tone`, `height`, `label`, `markers`, `band`, `previous`, `delta`, `live`, `interactive` with `formatIndex`. Goes in the `chart` snippet of a `Metric`.                                                                                                                                                                                                                                                             |
| `LatencyBars`                 | **`items`** of `{ id, label, p50, p90, p95, max }` in ms, **`label`**, `format`. One bar per route on a shared scale.                                                                                                                                                                                                                                                                                                                                                 |
| `TopList`                     | **`items`** of `{ id, label, value }`, **`format`**, **`label`**. Bars, biggest first.                                                                                                                                                                                                                                                                                                                                                                                |
| `CapacityList`                | **`items`** of `{ id, label, detail?, value, max }`, **`format`**, **`label`**, `warning` and `error` as shares of the limit, and `marker` for a tick at one share                                                                                                                                                                                                                                                                                                    |
| `Ring`                        | **`value`**, `max`, `size`, `tone`, `label`, `detail`. One share of a whole.                                                                                                                                                                                                                                                                                                                                                                                          |
| `SeverityMeter`               | **`severity`** critical, high, medium, low; `quiet` for one that is dealt with                                                                                                                                                                                                                                                                                                                                                                                        |
| `CodeBlock`, `CommandSnippet` | **`code`**, `title`, `language`, `syntax`, `lineNumbers`, `highlight`, `diff`, `wrap`, `wrapToggle`, `maxHeight`. Lines past the edge fade, never cut. For a file name or a flag in a sentence use the `code-chip` class; **`command`**                                                                                                                                                                                                                               |

**Lists**

| Component                         | Main props                                                                                                                                                                                                                                                                                                                                                       |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ItemLabel`                       | **`title`**, `detail`, `leading`, `wrap`, `done`. A name in a table cell, with a line under it or room to wrap.                                                                                                                                                                                                                                                  |
| `List`, `ListRow`                 | `inset`, `label`; **`title`**, `subtitle`, `href` or `onclick`, `trailing`, `flush`, `selected`, snippets `leading` and `actions`                                                                                                                                                                                                                                |
| `ItemRow`, `ItemCard`, `ItemLine` | **`name`**, **`icon`**, **`status`**, `href`, `detail`, `meta`, `actions`, `menu`. A running thing as a row, a card or one line.                                                                                                                                                                                                                                 |
| `ItemGroup`, `ItemTile`           | **`name`**, **`icon`**, `details`, `expanded`, `layout`, with the items as children; **`icon`**, `image`, `status`                                                                                                                                                                                                                                               |
| `SectionTitle`                    | **`title`**, `count`, `actions`. A heading over things that have no Card around them.                                                                                                                                                                                                                                                                            |
| `Widget`                          | `title`, `meta`. A Card for a wall of small charts.                                                                                                                                                                                                                                                                                                              |
| `PageLayout`                      | `header`, `width` grid or form, `density` to override the app's choice (`data-layout-density="compact"` on `<html>`), `flush`, `fill` to reach the bottom of the window (a log). The column every app screen starts with: 1344 at most, the page gutter, 16 under the title row and 24 between groups.                                                           |
| `Section`                         | **`title`**, `count`, `detail`, `actions`, `level`. An open group for a list or a table: a title row of 28, then its content. No box.                                                                                                                                                                                                                            |
| `Grid`, `GridCell`                | `align`; on the cell `span` 3 to 12, `md`, `sm`, `rows`, `fill`. 12 columns with 16 between, by the width of its own box: 6 columns under 720, one under 480.                                                                                                                                                                                                    |
| `StatGroup`                       | **`label`**, **`value`**, `unit`, `detail`, `tone`, `size` hero or lead, `items` (at most two, each with a `meter` or a `trend`, never the lead again), `meter` (0 to 1, a bar under the lead), `chart`, `chartHeight`, `status` ready, loading, error or stale, `onretry`, `asOf`, `missing`, `warnAt`, `errorAt`. One leading value and muted supporting ones. |
| `Disclosure`                      | **`title`**, `note`, `open`                                                                                                                                                                                                                                                                                                                                      |
| `HoverActions`                    | `actions` of `{ label, icon, onclick }`, `menu`. Shows on hover and focus.                                                                                                                                                                                                                                                                                       |

**Navigation**

| Component     | Main props                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PageHeader`  | **`title`** (an h1, so never inside a `Page` with one), `description`, `status`, `back`, `actions`. Actions fold into a menu when it's narrow; `collapse={false}` keeps a single button in view, and `collapse="wrap"` moves the actions to their own row under the header on a phone, for a page whose main action must stay in view.                                                                                                                                                                                                                                        |
| `Sidebar`     | **`org`** `{ name }`, `user` `{ name }` or `{ handle }` (shown after an @; leave it out in an app without accounts), `sections` of `{ label?, items: { label, href, icon, active, count }[] }`, `onSearch`, `searchShortcut`, `orgMenu`, `userMenu`, `collapsed`, `variant` (`drawer` for a phone menu: raised, no fold button). Give every item an icon.                                                                                                                                                                                                                     |
| `NavItem`     | **`label`**, `href` or `onclick`, `icon`, `active`, `count`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `Tabs`        | **`tabs`** of `{ id, label, count? }`, `value`, `label`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `Table`       | **`columns`** of `{ id, label, width, align, numeric, sortable, from }`, where `from` (sm 480px, md 640px, lg 832px) is how wide the table must be to show it, **`rows`**, `cell` snippet, `rowKey`, `rowLabel`, `onRowClick` or `rowHref`, `actions`, `loading` with `loadingRows`, `empty`, `label`. It draws its own frame: don't put it in a Card. Under a Card title, use `<Card title flush>` with `inset={false}` on the Table.                                                                                                                                        |
| `CellFacts`   | **`children`**, `facts` (short strings, or `{ text, date, until }`; `date` draws a relative time after the text, and empty ones are skipped), `until` (`md` by default: the `from` of the columns the facts and `more` stand in for), `indent` to line up under the text beside an avatar, `more` snippet for a control. Put it in the first cell of a `Table` whose columns have `from`, one fact per column. When a column has another `from` than the rest, give its fact that `until`, so it shows exactly while its column is hidden.                                    |
| `Console`     | **`tabs`** of `{ id, label, icon?, closable?, bell? }`, `value`, `actions`, `notice` snippet, `height`, `expanded`, `animating`, `onclose(id)`. `animating` can be bound: it stays true until an expand or collapse has settled, so hold a terminal's refit until then. The frame of live output: put a `LogViewer` or a terminal inside. The viewer's search and buttons join the console's one bar. `actions` are `{ id, label, icon?, value?, items?, named?, pressed?, onclick? }` and move to the More menu when the bar is narrow; `tools` is a snippet that never does |
| `SessionTabs` | **`items`**, as the `tabs` of `Console`, **`label`**, `value`, `onselect(id)`, `onclose(id)`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |

**Settings**

| Component                    | Main props                                                                                                                                                                                                        |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SettingsShell`              | **`groups`**, **`activeId`**, **`header`** and **`children`** snippets, `trail`, `footer`, `label`. A whole settings page: header, rail and the open section.                                                     |
| `SettingsColumns`            | **`rail`** and **`children`** snippets, `wide`. The rail beside the open section; the rail becomes a row of pills when its own width is under 44rem                                                               |
| `SettingsRail`               | **`groups`** of `{ label, items: { id, label, href }[] }`, **`activeId`**, `label`, `onselect(id)` to switch in the page; return false to follow the link                                                         |
| `SettingsList`               | Its children are `SettingRow` and `ToggleRow`, split by lines; `label`                                                                                                                                            |
| `SettingRow`                 | **`label`**, `hint`, `for` (the id of the control), `wide` for text inputs, `stack`                                                                                                                               |
| `FieldGrid`                  | `ratio` even or golden. Two Fields side by side.                                                                                                                                                                  |
| `FormActions`                | Its children are the buttons, main one last; `hint`                                                                                                                                                               |
| `Stepper`                    | `value`, `min`, `max`, `step`, `suffix`, `size` sm, md; `shape` rounded, capsule; `label` outside a Field                                                                                                         |
| `Slider`                     | `value`, `min`, `max`, `step`, **`label`**, `ticks`, `showValue`, `track` for a colored track                                                                                                                     |
| `AmountSlider`               | **`label`**, `value` (null uses `fallback`), **`stops`**, **`format`**, **`parse`**, `limit`, `usage`, `recommended`, `marks`, `fitMarks` for long labels in a narrow column                                      |
| `SecretInput`                | `value`, `placeholder`, `size`. Typing a secret; masked until shown.                                                                                                                                              |
| `SecretString`               | **`masked`**, **`resolve`** (fetches the secret when someone shows or copies it), `label`. Never put the secret in `masked`.                                                                                      |
| `CodeInput`                  | `value`, `length`, `error`, `oncomplete`                                                                                                                                                                          |
| `CodeEditor`                 | `value`, **`label`**, `syntax`, `readonly`, `minHeight`, `onsave`                                                                                                                                                 |
| `ColorField`, `SwatchPicker` | **`value`**, **`label`**, `onchange`; SwatchPicker takes **`options`** of `{ value, label, fill }`                                                                                                                |
| `ColorPicker`                | `value`, **`label`**, `alpha`, `against` with a hex or `var(--token)` to show the contrast, `swatches`, `recentKey`, `inline`, `onchange`. `ColorField` puts it beside the name and hex, and takes `against` too. |
| `ThemePicker`                | `mode`, `presetId`, `spec`, `scheme`; `onmode`, `onpreset`, `onpreview`, `onspec`. The whole theme form, with the color wheel                                                                                     |
| `ImageField`                 | `value`, **`upload`** (returns the address), `shape` square, wide; `unavailable`                                                                                                                                  |
| `AvatarEdit`                 | **`label`**, **`onchange`**, `busy`, `editable`, `removable`, `onremove`, and an Avatar as its child                                                                                                              |
| `EnvVarEditor`               | `rows` of `{ key, value, secret }`, `secrets`, `stored`, `issues`, `mode` grid, raw                                                                                                                               |
| `DnsRecord`                  | **`records`** of `{ type, name, value, ttl?, proxied? }`                                                                                                                                                          |
| `ParamField`                 | **`param`** of `{ name, displayName, type }`, `value`, `error` from `paramProblem(param, value)`                                                                                                                  |
| `CheckList`                  | **`items`** of `{ id, label, meta, value?, ratio?, href? }`, `label`                                                                                                                                              |
| `StepRail`                   | **`steps`** of `{ id, label, status, durationMs?, detail? }`, `onselect`                                                                                                                                          |

**Shell**

| Component                             | Main props                                                                                                                                                                                                |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AppFrame`                            | `sidebar` snippet, `path` of the open page, `collapsed`, **`open`** (bind it: below 900px it slides the sidebar in from the left), `backdrop`, `topbar(scrolled)` for phones. The page scrolls inside it. |
| `TopBar`                              | **`org`**, **`onMenu`**, `onSearch`, `scrolled`. The phone bar in an `AppFrame`                                                                                                                           |
| `Page`                                | **`title`** (the h1), `description`, `width` narrow, default, wide; snippets `eyebrow` for `Breadcrumbs`, `meta` for a state and facts, `actions`, `aside`, `footer`                                      |
| `ResourceHeader`                      | **`title`**; snippets `leading`, `badges`, `actions`, `facts`                                                                                                                                             |
| `ProductHeader`                       | **`title`**, `layout` poster or hero, `icon`, `eyebrow`, `description`, `meta`, `actions`                                                                                                                 |
| `Breadcrumbs`                         | **`crumbs`** of `{ label, href?, icon? }`; the last one is this page                                                                                                                                      |
| `SpotlightSearch`                     | **`items`**, the same ones `CommandPalette` takes; `placeholder`, `shortcut`, `onSelect`                                                                                                                  |
| `ProjectSpotlight`, `ProjectBackdrop` | **`items`** with name, status and apps, `variant` spotlight or banner; **`name`** and `image` for the art alone                                                                                           |
| `Shelf`                               | **`title`**, **`items`**, `columns`, `seeAllHref`, `compact`, `plain`                                                                                                                                     |
| `AuthShell`                           | `title` (the h1 on the card), `headline`, `wordmark` and `footer` snippets, `brand`, `landed`. The form inside is yours.                                                                                  |
| `SetupScene`, `SetupCard`             | `word`, `instant`; **`total`** and **`index`** for the dots                                                                                                                                               |
| `SetupStep`                           | **`title`**, `text`, `status`, `address`, `fields`, `busy`; snippets `result`, `actions`, `note`. In a `SetupCard`                                                                                        |
| `SetupChecklist`                      | **`items`** of `{ id, title, done, href?, detail?, severity? }`, `loading`                                                                                                                                |
| `AppIcon`                             | **`name`** (picks the colour), `kind`, `icon`, `size`                                                                                                                                                     |
| `FrameworkIcon`                       | **`framework`** such as `sveltekit` or `dockerfile`, `size`. Goes beside the name.                                                                                                                        |
| `GitHostMark`                         | **`host`** github, gitlab, codeberg, gitea, bitbucket, generic; `size`. Goes beside the name; `gitHostOf` picks it                                                                                        |
| `Monogram`, `ToneTile`, `IconTile`    | **`name`**; `tone`, `solid` and an icon inside; `src` with a `fallback` snippet                                                                                                                           |
| `RemoteImg`                           | **`src`**, `alt`, `eager`, `onerror`. Fades in, and goes away when it fails.                                                                                                                              |
| `Aura`, `AsciiVine`                   | `src` or `name`; `seed`, `bloom`. Art only, one to a page. A picture from another site needs `configureImages({ proxy })`.                                                                                |
| `Swap`                                | **`key`**. Changes its content with the height following.                                                                                                                                                 |
| `RelativeTime`, `MiddleTruncate`      | **`date`**; **`text`** and `tail`                                                                                                                                                                         |

**Overlays**

| Component                           | Main props                                                                                                                                                                                                                                                                                               |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Dialog`, `Sheet`                   | `open`, `title`, `description`, `size`, `footer`; `side` on Sheet. Put `data-focus-first` on the field a Dialog starts in                                                                                                                                                                                |
| `ConfirmDialog`                     | `open`, **`title`**, `description`, `confirmLabel`, `onconfirm`; `confirmText` is a name to type first, so leave it out when the thing has none                                                                                                                                                          |
| `Menu`, `MenuItem`, `MenuSeparator` | **`trigger`** snippet, `label`; on items `onclick`, `icon`, `danger`, `shortcut`                                                                                                                                                                                                                         |
| `Popover`                           | **`trigger`** snippet, `label`; its children get `{ close }`                                                                                                                                                                                                                                             |
| `DialogIntro`                       | **`title`**, `description`, `icon`, `tone`. A picture and a title at the top of a Dialog that has no `title`.                                                                                                                                                                                            |
| `MenuHeader`, `MenuLabel`           | **`title`**, `subtitle`, `media` at the top of a Menu; a name over a group of items                                                                                                                                                                                                                      |
| `Tooltip`                           | **`text`**. Buttons and most controls take a `tooltip` prop instead.                                                                                                                                                                                                                                     |
| `tip`                               | Never write `title=`: `<span {@attach tip(name)}>` shows the same text in our tooltip. It takes the text or a function that returns it. Text that is already on the element shows only when it is cut off. On an empty link over a row, pass `{ visible: () => span }`, the element that shows the text. |
| `toasts`, `ToastViewport`           | `toasts.add({ title, color, description?, action? })`, with `color` success, error, warning, info or loading; `toasts.promise(work, { loading, success, error })`. Three show at once, and errors stay until dismissed.                                                                                  |
| `CommandPalette`                    | `actions` of `{ id, label, icon, run }`, `items`, `placeholder`, `recentKey`, `answers`, `loading`, `error` with `onretry` when something failed to load                                                                                                                                                 |

**Activity**

| Component                   | Main props                                                                                                                                                                                                                                                                                                                                   |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Notifier`                  | **`activities`** of `{ id, title, status, phase?, progress?, message?, phases?, startedAt? }`, where `status` is running, success or error; `recent` of `{ id, title, tone, at }`; `open`, `onopen`, `ondismiss`. A pill at the top of the page that opens into the list. Use it for work that is still going, and a toast for what is over. |
| `LiveIsland`                | **`activities`** as above, `hold`, `open`, `announce`, `onopen`, `ondismiss`. A dark pill that shows one activity at a time. Open, the others stack under it and scroll within the window. Pick this or `Notifier`, never both.                                                                                                              |
| `AlertStack`                | **`alerts`** of `{ id, tone, title, hint?, actions?, dismissible? }`, `label`, `open`, `ondismiss`. One line for every problem on a page.                                                                                                                                                                                                    |
| `NeedsAttention`            | **`items`** of `{ id, title, reason, href, icon }`, `title`, `arriving`, `compact` (one strip of linked names with `actions`)                                                                                                                                                                                                                |
| `RecentBuilds`              | **`builds`** of `{ id, title, message, status, at, href, phases? }`, `title`, `meta`, `limit`                                                                                                                                                                                                                                                |
| `ActivityRow`               | **`tile`** snippet, **`title`**, `meta`, `time`, `tone`, `actions`, `pinned`. Goes in an `ActivityGroup`, which takes a `label` such as a day.                                                                                                                                                                                               |
| `ActionRow`                 | **`label`**, `hint`, and the button as its child                                                                                                                                                                                                                                                                                             |
| `IslandPill`, `IslandSheet` | **`label`**, `tone` ok, warn, bad; **`onclick`** and `element` on the pill; **`onclose`** and `origin` on the sheet, which covers its nearest positioned parent                                                                                                                                                                              |
| `Dock`                      | **`items`** of `{ id, label, hint?, icon, tone, href? }`, **`label`**, `columns`, `busy`, `onselect`                                                                                                                                                                                                                                         |
| `FeatureHero`               | **`items`** of `{ id, title, eyebrow?, description?, image?, href? }`, `action`, `interval`, `onselect`                                                                                                                                                                                                                                      |
| `LoadingBar`                | `value` (null while unknown), `label`, `detail`, `tone`, `delay`. With a value the label is what is measured ("Usage this week"); "Loading …" is only for `null`. `detail` counts what is done, like "3 of 7 days", and is hidden while `value` is null                                                                                      |
| `AvatarStack`               | **`people`** of `{ name, user?, seed? }`, `size`, `max`, `label`                                                                                                                                                                                                                                                                             |

**Jobs**

| Component         | Main props                                                                                                                                                                                                                                 |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `JobCard`         | **`job`** of `{ name, projectName?, scheduleCron, enabled, lastRun?, recentRuns? }`, **`href`**, `next`, `editHref`, `runHref`, `starting`, `onrun`, `ontogglepause`, `ondelete`. Offer undo on delete.                                    |
| `JobForm`         | `name`, `description`, `scheduleCron`, `concurrencyPolicy` and `steps`, all bindable; `deployments` of `{ id, name }`, `lead`. Start a step with `emptyStepDraft(type)` and check them with `draftError(steps)` before saving.             |
| `ScheduleField`   | `scheduleCron`, bindable, null for manual only. `validateCron` and `describeCron` do the same outside the field.                                                                                                                           |
| `ScheduleBadge`   | **`scheduleCron`**, `timeZone`, `enabled`. Says the cron in words.                                                                                                                                                                         |
| `RunHistoryStrip` | **`runs`** of `{ id, number, status }`, newest first; `href(run)`, `slots`                                                                                                                                                                 |
| `StepPipeline`    | **`steps`** of `{ stepOrder, name, type, summary?, runStep? }`, `expandable`, `expanded`, `detail` snippet                                                                                                                                 |
| `StepDots`        | **`steps`** of `{ name, status }`. For a row of a table of runs.                                                                                                                                                                           |
| `StepLogs`        | **`text`** (null while it loads), `running`, `truncated`, `loading`, `onrefresh`, `height`, `filename`, `formatTime`, `formatText`. Output of one step, drawn like `LogViewer`; colors in the text are kept. Use `LogViewer` for app logs. |
| `LiveDuration`    | **`startedAt`**, `finishedAt`. Counts up until it is finished.                                                                                                                                                                             |
| `PipelineArt`     | None. The icon of the empty jobs list.                                                                                                                                                                                                     |

Focus, Escape, arrow keys and returning focus are built in. Spread the `trigger` props onto the button that opens a Menu or Popover:

```svelte
<script lang="ts">
  import { Button, Menu, MenuItem, MenuSeparator, toasts } from '@orchardlabs/ui';

  let deleting = $state(false);
</script>

<Menu label="App actions">
  {#snippet trigger(props)}<Button {...props}>More</Button>{/snippet}
  <MenuItem onclick={() => toasts.add({ title: 'App restarted', color: 'success' })}>
    Restart
  </MenuItem>
  <MenuSeparator />
  <MenuItem danger onclick={() => (deleting = true)}>Delete app</MenuItem>
</Menu>
```

## Layouts

Copy one, then change the content. All of them work from 320px up. `Page` puts `--gap-group` (24px) between what is inside it; put `--gap-section` (48px) between sections with their own titles.

### App shell

`src/routes/+layout.svelte`. A 256px sidebar from 900px; below that, a 48px bar whose menu button sets `open`, and `AppFrame` slides the same sidebar in from the left. `Page` puts the content on the same grid: 16px from the edge on a phone, 24px from 768px, 32px from 1280px, and every edge on a multiple of 4. Keep the `<svelte:head>` your layout already has. Every route then renders one `Page`, which brings the title, the width and the padding. `path` puts a new page at its top and the Back button where it was.

```svelte
<script lang="ts">
  import '../app.css';
  import { page } from '$app/state';
  import { AppFrame, Sidebar, ToastViewport, TopBar } from '@orchardlabs/ui';
  import Boxes from '@lucide/svelte/icons/boxes';
  import Settings from '@lucide/svelte/icons/settings';

  let { children } = $props();
  let collapsed = $state(false);
  let menuOpen = $state(false);

  const org = { name: 'Riverside Kitchen' };
  const links = [
    { label: 'Apps', href: '/', icon: Boxes },
    { label: 'Settings', href: '/settings', icon: Settings }
  ];
  const items = $derived(
    links.map((link) => ({ ...link, active: page.url.pathname === link.href }))
  );
</script>

<AppFrame {collapsed} path={page.url.pathname} bind:open={menuOpen}>
  {#snippet sidebar()}
    <Sidebar {org} user={{ name: 'Marlowe' }} sections={[{ items }]} bind:collapsed />
  {/snippet}
  {#snippet topbar(scrolled)}
    <TopBar {org} {scrolled} onMenu={() => (menuOpen = true)} />
  {/snippet}
  {@render children()}
</AppFrame>

<ToastViewport />
```

### List and detail

A table whose rows open a Sheet. `from` drops a column while the table is narrow, so a phone keeps the ones that matter and finds the rest in the Sheet. Once a thing has tabs of its own, give it a page and use `rowHref` instead.

```svelte
<script lang="ts">
  import {
    Button,
    EmptyState,
    ItemLabel,
    Page,
    SearchField,
    SegmentedControl,
    Sheet,
    StatusBadge,
    Table,
    resourceStatus
  } from '@orchardlabs/ui';

  type App = { name: string; status: string; requests: number };

  const apps: App[] = [
    { name: 'menu-planner', status: 'running', requests: 48210 },
    { name: 'volunteer-rota', status: 'crashing', requests: 0 }
  ];

  const failing = ['crashing', 'unhealthy', 'failed'];

  let query = $state('');
  let filter = $state('all');
  let opened = $state<App>();
  let open = $state(false);

  const search = $derived(query.trim());
  const shown = $derived(
    apps.filter(
      (app) =>
        app.name.toLowerCase().includes(search.toLowerCase()) &&
        (filter === 'all' ||
          (filter === 'failing' ? failing.includes(app.status) : app.status === filter))
    )
  );
  const nothing = $derived.by(() => {
    if (search && filter !== 'all') {
      return {
        title: `No apps match “${search}” with this status`,
        hint: 'Try another name or status.',
        action: 'Clear search and filter'
      };
    }
    if (search) {
      return {
        title: `No apps match “${search}”`,
        hint: 'Try another name.',
        action: 'Clear search'
      };
    }
    return {
      title: 'No apps with this status',
      hint: 'Try another status.',
      action: 'Show all apps'
    };
  });
  const columns = [
    { id: 'name', label: 'App', width: 'minmax(0, 1fr)', sortable: true },
    { id: 'status', label: 'Status', width: '8rem' },
    {
      id: 'requests',
      label: 'Requests',
      width: '8rem',
      numeric: true,
      sortable: true,
      from: 'sm' as const
    }
  ];
</script>

<Page title="Your apps">
  {#snippet actions()}<Button variant="primary">Create app</Button>{/snippet}
  <div class="flex min-w-0 flex-col gap-(--gap-row)">
    <div class="flex flex-wrap items-center gap-(--gap-related)">
      <div class="min-w-48 flex-1">
        <SearchField label="Search apps" placeholder="menu-planner" bind:value={query} />
      </div>
      <SegmentedControl
        label="Filter by status"
        options={[
          { value: 'all', label: 'All' },
          { value: 'running', label: 'Running' },
          { value: 'failing', label: 'Failing' }
        ]}
        bind:value={filter}
      />
    </div>
    <Table
      label="Apps"
      {columns}
      rows={shown}
      rowKey={(app) => app.name}
      rowLabel={(app) => app.name}
      onRowClick={(app) => {
        opened = app;
        open = true;
      }}
    >
      {#snippet cell(app, column)}
        {#if column.id === 'name'}
          <ItemLabel title={app.name} wrap />
        {:else if column.id === 'status'}
          <StatusBadge variant="plain" meta={resourceStatus(app.status)} />
        {:else}
          {app.requests.toLocaleString('en')}
        {/if}
      {/snippet}
      {#snippet empty()}
        <EmptyState title={nothing.title} description={nothing.hint}>
          <Button
            onclick={() => {
              query = '';
              filter = 'all';
            }}
          >
            {nothing.action}
          </Button>
        </EmptyState>
      {/snippet}
    </Table>
  </div>
</Page>

<Sheet bind:open title={opened?.name} description="Requests since midnight">
  <p class="text-title-1 tabular-nums">{opened?.requests.toLocaleString('en')}</p>
  {#snippet footer()}<Button onclick={() => (open = false)}>Close</Button>{/snippet}
</Sheet>
```

### Rows you tick and open

A click anywhere opens the row; the checkbox and the menu keep their own clicks. A finished item is muted and struck through, so it reads as done without the tick. A date field gives `2026-03-06`; add `T00:00` before parsing it, or it shows a day early west of UTC.

```svelte
<script lang="ts">
  import {
    Button,
    Checkbox,
    Field,
    IconButton,
    Input,
    ItemLabel,
    Menu,
    MenuItem,
    Sheet,
    Table,
    toasts
  } from '@orchardlabs/ui';
  import Ellipsis from '@lucide/svelte/icons/ellipsis';

  type Task = { id: number; title: string; due: string; done: boolean };

  let tasks = $state<Task[]>([
    { id: 1, title: 'Order flour and yeast for Saturday', due: '2026-03-06', done: false },
    { id: 2, title: 'Send the rota to the volunteers', due: '', done: true }
  ]);
  let draft = $state({ id: 0, title: '', due: '' });
  let open = $state(false);
  let tried = $state(false);
  let titleInput = $state<HTMLInputElement | null>(null);

  const titleError = $derived(tried && !draft.title.trim() ? 'Use at least one character.' : null);

  const day = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' });
  const columns = [
    { id: 'done', label: 'Done', width: '4rem' },
    { id: 'title', label: 'Task', width: 'minmax(0, 1fr)' }
  ];

  function edit({ id, title, due }: Task) {
    draft = { id, title, due };
    tried = false;
    open = true;
  }

  function remove(task: Task) {
    const at = tasks.findIndex((other) => other.id === task.id);
    tasks = tasks.filter((other) => other.id !== task.id);
    toasts.add({
      title: 'Task deleted',
      color: 'success',
      action: {
        label: 'Undo',
        onClick: () => {
          if (!tasks.some((other) => other.id === task.id)) tasks.splice(at, 0, task);
        }
      }
    });
  }

  function save(event: SubmitEvent) {
    event.preventDefault();
    if (!open) return;
    tried = true;
    if (titleError) return titleInput?.focus();
    const edited = { ...draft, title: draft.title.trim() };
    tasks = tasks.map((task) => (task.id === edited.id ? { ...task, ...edited } : task));
    open = false;
  }
</script>

<Table
  label="Tasks"
  {columns}
  rows={tasks}
  rowKey={(task) => task.id}
  rowLabel={(task) => `Edit ${task.title}`}
  onRowClick={edit}
  actionsLabel="Actions"
>
  {#snippet cell(task, column)}
    {#if column.id === 'done'}
      <Checkbox bind:checked={task.done} aria-label="{task.title} is done" />
    {:else}
      <ItemLabel
        title={task.title}
        detail={task.due && `Due ${day.format(new Date(`${task.due}T00:00`))}`}
        done={task.done}
        wrap
      />
    {/if}
  {/snippet}
  {#snippet actions(task)}
    <Menu label="Actions for {task.title}" placement="bottom-end">
      {#snippet trigger(props)}
        <IconButton
          {...props}
          icon={Ellipsis}
          variant="ghost"
          size="sm"
          label="Actions for {task.title}"
          tooltip="Actions"
        />
      {/snippet}
      <MenuItem onclick={() => edit(task)}>Edit task</MenuItem>
      <MenuItem danger onclick={() => remove(task)}>Delete task</MenuItem>
    </Menu>
  {/snippet}
</Table>

<Sheet bind:open title="Edit task">
  <form id="edit-task" class="flex flex-col gap-(--gap-field)" novalidate onsubmit={save}>
    <Field label="Task" error={titleError}>
      <Input bind:value={draft.title} bind:element={titleInput} />
    </Field>
    <Field label="Due"><Input type="date" bind:value={draft.due} /></Field>
  </form>
  {#snippet footer()}
    <Button onclick={() => (open = false)}>Cancel</Button>
    <Button type="submit" form="edit-task" variant="primary">Save changes</Button>
  {/snippet}
</Sheet>
```

### Settings

One column, one card per group. Fields save with their card's button at the bottom right; toggles apply at once and have no button. What can't be undone goes last.

```svelte
<script lang="ts">
  import {
    Button,
    Card,
    ConfirmDialog,
    Dropdown,
    Field,
    Input,
    Page,
    ToggleRow,
    toasts
  } from '@orchardlabs/ui';

  let saved = $state({ name: 'Riverside Kitchen', region: 'helsinki' });
  let draft = $state({ name: 'Riverside Kitchen', region: 'helsinki' });
  let nameInput = $state<HTMLInputElement | null>(null);
  let failed = $state(true);
  let weekly = $state(false);
  let deleting = $state(false);

  const nameError = $derived(draft.name.trim() ? null : 'Use at least one character.');
  const changed = $derived(draft.name !== saved.name || draft.region !== saved.region);

  function save(event: SubmitEvent) {
    event.preventDefault();
    if (nameError) return nameInput?.focus();
    saved = { ...draft };
    toasts.add({ title: 'Workspace saved', color: 'success' });
  }
</script>

<Page title="Settings" width="narrow">
  <form novalidate onsubmit={save}>
    <Card title="Workspace">
      <div class="flex flex-col gap-(--gap-field)">
        <Field label="Name" error={nameError}>
          <Input bind:value={draft.name} bind:element={nameInput} />
        </Field>
        <Field label="Region" hint="New apps start here">
          <Dropdown
            bind:value={draft.region}
            options={[
              { value: 'helsinki', label: 'Helsinki' },
              { value: 'ashburn', label: 'Ashburn' }
            ]}
          />
        </Field>
      </div>
      {#snippet footer()}
        <Button type="submit" variant="primary" disabled={!changed}>Save changes</Button>
      {/snippet}
    </Card>
  </form>

  <Card title="Email">
    <div class="flex flex-col gap-(--gap-field)">
      <ToggleRow label="Failed deploys" hint="Sent once per commit" bind:checked={failed} />
      <ToggleRow label="Weekly summary" hint="Traffic and cost, on Mondays" bind:checked={weekly} />
    </div>
  </Card>

  <Card tone="danger" title="Delete workspace">
    <p class="text-callout text-muted">Deletes 2 apps and their data. This can't be undone.</p>
    {#snippet footer()}
      <Button variant="danger" onclick={() => (deleting = true)}>Delete workspace</Button>
    {/snippet}
  </Card>
</Page>

<ConfirmDialog
  bind:open={deleting}
  title="Delete {saved.name}"
  description="Both apps go offline right away."
  confirmLabel="Delete workspace"
  confirmText={saved.name}
  onconfirm={() => toasts.add({ title: 'Workspace deleted', color: 'success' })}
/>
```

### Light, dark or system

Works with the `<head>` script from [Setup](#setup), which follows the system on every page. If the browser blocks storage, the choice still applies until the page reloads.

```svelte
<script lang="ts">
  import { onMount } from 'svelte';
  import { Card, SegmentedControl } from '@orchardlabs/ui';

  let scheme = $state('system');

  function pick(value: string) {
    scheme = value;
    try {
      if (value === 'system') localStorage.removeItem('scheme');
      else localStorage.setItem('scheme', value);
    } catch {}
    const system = matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.classList.toggle(
      'dark',
      value === 'system' ? system : value === 'dark'
    );
  }

  onMount(() => {
    try {
      scheme = localStorage.getItem('scheme') ?? 'system';
    } catch {
      scheme = 'system';
    }
  });
</script>

<Card title="Theme">
  <SegmentedControl
    label="Theme"
    options={[
      { value: 'light', label: 'Light' },
      { value: 'dark', label: 'Dark' },
      { value: 'system', label: 'System' }
    ]}
    value={scheme}
    onchange={pick}
  />
</Card>
```

### Dashboard

One value leads with its chart in 8 columns, a second group of one value and two meters supports it in 4, then the list people came for. The rules are Composition in [DESIGN.md](DESIGN.md): one grid, one hero, a meter or a line for a number, a `Card` for one unit and an open `Section` for a list. A control that changes the whole page, such as its period, sits in the title row.

```svelte
<script lang="ts">
  import {
    Button,
    Card,
    Dropdown,
    Grid,
    GridCell,
    List,
    ListRow,
    PageHeader,
    PageLayout,
    Section,
    StatGroup,
    StatusBadge,
    TimeChart,
    resourceStatus
  } from '@orchardlabs/ui';

  let period = $state('march');

  const days = [310, 420, 390, 0, 510, 480, 620].map((y, i) => ({
    x: new Date(2026, 2, i + 1).getTime(),
    y
  }));
  const usage = [
    { label: 'Memory', value: '3.1', unit: 'of 4 GB', meter: 0.78 },
    { label: 'Storage', value: '318', unit: 'of 500 GB', meter: 0.64 }
  ];
  const deploys = [
    { app: 'menu-planner', status: 'running', when: '3 min ago' },
    { app: 'volunteer-rota', status: 'failed', when: '1 hour ago' }
  ];
</script>

<PageLayout>
  {#snippet header()}
    <PageHeader title="Overview">
      {#snippet actions()}
        <div class="w-40">
          <Dropdown
            ariaLabel="Month"
            options={[
              { value: 'march', label: 'March 2026' },
              { value: 'february', label: 'February 2026' }
            ]}
            bind:value={period}
          />
        </div>
      {/snippet}
    </PageHeader>
  {/snippet}

  <Grid>
    <GridCell span={8} sm={6} fill>
      <Card>
        <StatGroup label="Requests" value="1,276,747" size="hero" detail="Since midnight">
          {#snippet chart()}
            <TimeChart
              label="Requests by day"
              series={[{ id: 'requests', label: 'Requests', tone: 'neutral', points: days }]}
              from={days[0].x}
              to={days[days.length - 1].x}
              format={(value) => value.toLocaleString('en')}
            />
          {/snippet}
        </StatGroup>
      </Card>
    </GridCell>
    <GridCell span={4} sm={6} fill>
      <Card><StatGroup label="CPU" value="0.4" unit="of 2 cores" items={usage} /></Card>
    </GridCell>
  </Grid>

  <Section title="Latest deploys">
    {#snippet actions()}<Button size="sm" variant="ghost" href="/deploys">All deploys</Button
      >{/snippet}
    <List label="Latest deploys">
      {#each deploys as deploy (deploy.app)}
        <ListRow title={deploy.app} subtitle={deploy.when}>
          {#snippet trailing()}
            <StatusBadge variant="plain" meta={resourceStatus(deploy.status)} />
          {/snippet}
        </ListRow>
      {/each}
    </List>
  </Section>
</PageLayout>
```

### Metrics

One `MetricGroup` for the page. It holds the period, the comparison and the zoom, so no panel has its own. Put the panels people read together in one row, at most six to a group. Ask for twice the period while `compare` is set: panels draw the earlier half as the dotted line.

```svelte
<script lang="ts">
  import { MetricGroup, MetricPanel, compareOffset } from '@orchardlabs/ui';

  let { load } = $props();

  const now = Date.now();
  let range = $state<string | null>('6h');
  let compare = $state<string | null>(null);
  let time = $state.raw({ from: now - 6 * 3_600_000, to: now });

  const back = $derived(compare ? compareOffset(compare, time.to - time.from) : 0);
  const data = $derived(load(time.from - back, time.to));
  const percent = (value: number) => `${value.toFixed(1)}%`;
</script>

<MetricGroup
  label="Storefront"
  {...time}
  bind:range
  bind:compare
  events={data.deploys}
  onrange={(from, to) => (time = { from, to })}
>
  <MetricPanel
    title="CPU"
    series={data.cpu}
    format={percent}
    aggregate="avg"
    better="down"
    thresholds={[{ value: 80, tone: 'warning', label: 'Busy, 80%' }]}
  />
  <MetricPanel
    title="Requests"
    series={data.requests}
    format={(value) => Math.round(value).toLocaleString('en')}
    mode="stackedAreas"
    aggregate="sum"
    split="route"
    better="up"
    sum
  />
</MetricGroup>
```

Give the group a `source` that names what its data is about, such as the service, filter or query: `source={service}`. While a live group is zoomed or paused it holds what it shows, and a new `source` drops that at once in every chart and `Stat` inside. Change `source` together with the data it names, so while the new numbers load keep the old `source`: `source={data.service}` with the service your answer came with, not the one just picked. Series that come or go, or a failed answer with none, keep what is held; ids that are all new count as another source. A `HeatmapChart` has no ids and its `label` can change freely, so only `source` tells it. The same ids with another service don't. A `MetricPanel` or `TimeChart` on its own takes `source` too.

Say which way is good with `better`; without it a change is grey. Pass a gap as `null`, never as 0. While numbers load give `status="loading"`, and `status="reconnecting"` when a live chart stops getting new ones; `reconnecting` on a `MetricGroup` says it on every chart.

People save or copy a panel as CSV or as an image; `exports` picks which, `link` adds Copy link, and `onexport` takes over saving. Give `HeatmapChart` cells from `heatCells`, or pass `bounds` and `step` when empty cells are missing.

### Form

One column, label above, help below, buttons at the bottom right. Check on submit, then show the error under its field and focus it (R-ERROR-3, R-ERROR-4). In a Dialog the submit button sits in the footer and names the form by id. A Dialog or a Sheet can still be clicked while it closes, so the handler returns when `open` is already false; otherwise a double click submits twice.

```svelte
<script lang="ts">
  import { Button, Dialog, Field, Input, Textarea, toasts } from '@orchardlabs/ui';

  let open = $state(false);
  let name = $state('');
  let about = $state('');
  let tried = $state(false);
  let nameInput = $state<HTMLInputElement | null>(null);

  const nameError = $derived.by(() => {
    if (!tried) return null;
    if (!/^[a-z][a-z0-9-]*$/.test(name)) {
      return 'Start with a letter, then use lowercase letters, numbers and hyphens.';
    }
    if (name.length > 63) return 'Use at most 63 characters.';
    return name.endsWith('-') ? 'End with a letter or a number.' : null;
  });

  function start() {
    name = '';
    about = '';
    tried = false;
    open = true;
  }

  function create(event: SubmitEvent) {
    event.preventDefault();
    if (!open) return;
    tried = true;
    if (nameError) return nameInput?.focus();
    open = false;
    toasts.add({ title: 'App created', color: 'success' });
  }
</script>

<Button variant="primary" onclick={start}>Create app</Button>

<Dialog bind:open title="Create app">
  <form id="create-app" class="flex flex-col gap-(--gap-field)" novalidate onsubmit={create}>
    <Field label="Name" hint="Its address starts with this" error={nameError}>
      <Input
        bind:value={name}
        bind:element={nameInput}
        placeholder="menu-planner"
        autocomplete="off"
      />
    </Field>
    <Field label="Description">
      <Textarea bind:value={about} rows={3} maxlength={160} counter />
    </Field>
  </form>
  {#snippet footer()}
    <Button onclick={() => (open = false)}>Cancel</Button>
    <Button type="submit" form="create-app" variant="primary">Create app</Button>
  {/snippet}
</Dialog>
```

### Loading, empty and error

Every screen that loads something has all four states, in the same place, with the header always in view. While it's empty, the button in the empty state is the primary one, so the header leaves its own out. A skeleton has the shape of what replaces it (R-LOAD-3).

```svelte
<script lang="ts">
  import { Button, Card, EmptyState, Page, Skeleton } from '@orchardlabs/ui';

  let {
    view = 'filled',
    names = [],
    retry,
    create
  }: {
    view?: 'loading' | 'error' | 'filled';
    names?: string[];
    retry: () => void;
    create: () => void;
  } = $props();

  const SAMPLE = ['orders-primary', 'sessions', 'orders-replica'];
</script>

{#snippet list(items: string[])}
  <Card>
    <ul class="divide-y divide-edge">
      {#each items as name (name)}
        <li class="py-3 text-body font-medium wrap-anywhere first:pt-0 last:pb-0">{name}</li>
      {/each}
    </ul>
  </Card>
{/snippet}

<Page title="Databases">
  {#if view === 'error'}
    <Card>
      <EmptyState
        kind="error"
        title="Couldn't load databases"
        description="The server took longer than 10 seconds to answer."
        onretry={retry}
      />
    </Card>
  {:else if view === 'loading'}
    <Skeleton>{@render list(SAMPLE)}</Skeleton>
  {:else if names.length === 0}
    <Card>
      <EmptyState title="No databases yet" description="Create one to connect it to your apps.">
        <Button variant="primary" onclick={create}>Create database</Button>
      </EmptyState>
    </Card>
  {:else}
    {@render list(names)}
  {/if}
</Page>
```

`Table` does this for you: pass `loading` and `loadingRows` with no rows, and an `empty` snippet. Data that lives in `localStorage` isn't there on the server: start in the loading state and read it in `onMount`. Hide what can't work after an error, such as the search and the create button.

### Undo instead of asking

Undo puts back only what was removed. Restoring a copy of the whole list would also throw away everything that changed since.

```svelte
<script lang="ts">
  import { Button, toasts } from '@orchardlabs/ui';

  let members = $state(['Ada Okafor', 'Sam Reyes']);

  function remove(name: string) {
    const at = members.indexOf(name);
    members = members.filter((other) => other !== name);
    toasts.add({
      title: 'Member removed',
      color: 'success',
      action: {
        label: 'Undo',
        onClick: () => {
          if (!members.includes(name)) members.splice(at, 0, name);
        }
      }
    });
  }
</script>

<ul class="divide-y divide-edge">
  {#each members as name (name)}
    <li class="flex items-center justify-between gap-(--gap-field) py-2">
      <span class="text-body">{name}</span>
      <Button size="sm" variant="ghost" aria-label="Remove {name}" onclick={() => remove(name)}>
        Remove
      </Button>
    </li>
  {/each}
</ul>
```

## Writing

Write the words the person needs, then stop. If a sentence repeats the title, delete it.

| Where        | Rule                                                                                 | Write                                                 | Not                            |
| ------------ | ------------------------------------------------------------------------------------ | ----------------------------------------------------- | ------------------------------ |
| Everywhere   | Sentence case (R-WRITE-1)                                                            | Add domain                                            | Add Domain                     |
| Button       | A verb and its object, at most 4 words (R-WRITE-2)                                   | Create app                                            | Submit, OK, Yes                |
| Title        | A statement of at most 48 characters, never a question (R-WRITE-4)                   | Delete menu-planner                                   | Are you sure?                  |
| Error        | What happened, then how to fix it, at most 2 sentences (R-ERROR-1)                   | The build ran out of memory. Raise the limit to 2 GB. | Oops! Something went wrong     |
| Field error  | What is needed (R-ERROR-3)                                                           | Use lowercase letters, numbers and hyphens.           | Invalid name                   |
| Empty state  | A title of at most 6 words, at most 1 sentence, one button (R-EMPTY-1)               | No apps yet                                           | Nothing to see here            |
| Empty search | Quote what was typed and offer Clear search (R-EMPTY-2)                              | No apps match “blog”                                  | No results                     |
| Toast        | The thing, then what happened, at most 64 characters (R-TOAST-1)                     | Domain added                                          | Success! Your domain was added |
| Label        | A noun of at most 4 words. Help goes in `hint`.                                      | Name                                                  | Please enter a name            |
| Placeholder  | An example value, never the label (R-WRITE-6)                                        | menu-planner                                          | Enter app name                 |
| Link         | Names where it goes                                                                  | Build log                                             | Click here                     |
| Confirmation | The title and the button share the verb, and the text says what is lost (R-DIALOG-2) | Every app goes offline and no backup is kept.         | This action is irreversible    |

- No "please", "sorry", "oops" or "successfully" (R-WRITE-3). No exclamation marks, no emoji.
- Say "you", not "we", and never blame the person.
- One thing has one name on every screen. Delete ends the thing; remove only takes it out of a list (R-WRITE-5).
- Leave names people wrote themselves out of toasts: they don't fit in 64 characters. Write "Task deleted".
- Give every page a `<title>` with its heading first.
- Use numerals and real plurals: "1 app", "3 apps", never "app(s)".
- Leave labels room to grow by a third, for translations (R-WRITE-7).

## Do and don't

| Do                                                                       | Don't                                                    |
| ------------------------------------------------------------------------ | -------------------------------------------------------- |
| One primary button per view                                              | A primary button on every row or card                    |
| Put a word or an icon beside every status color (R-COLOR-6)              | A bare red dot                                           |
| Use a token for what its name says (R-COLOR-8)                           | Hex values, `text-gray-500`, `bg-white`                  |
| Give buttons in a row the same size, 8px apart (R-SIZE-3, R-SPACE-2)     | A small button beside a medium one                       |
| Name every icon button with `label`                                      | An icon alone that people must guess                     |
| Use the component's props                                                | Restyling a component with `class` or your own `<style>` |
| Keep a busy button's label and set `loading` (R-LOAD-5)                  | Swapping the label for "Loading…"                        |
| Let long names wrap with `min-w-0` and `wrap-anywhere`                   | Fixed widths that cut a name off                         |
| Keep the header still while content loads                                | A spinner in the middle of an empty page                 |
| Put a list in one Card with hairlines                                    | A card for every row, or a card inside a card            |
| Use `Input`, `Checkbox`, `Slider`, `ColorPicker`, `FilePicker` and `tip` | A raw `<select>`, `<input type="color">` or `title=`     |
| Remove at once and offer Undo (R-TOAST-2)                                | A dialog before every small step                         |

## Before you finish

1. Look at every screen in light and dark, at 1280px and at 375px. Nothing scrolls sideways and nothing is cut off.
2. Tab through it. Every control has a name, shows the ring (R-FOCUS-1) and lifts or lights up (R-FOCUS-6).
3. See each state: loading, empty, error, filled, and with a very long name.
4. Read every word aloud against [Writing](#writing).
