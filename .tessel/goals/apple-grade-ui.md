# Apple-grade redesign of the UI library, docs and orchard

## Scope

Decided by the person on 2026-12-27. This replaces "orchard must look exactly the same".

- The library (`packages/ui`), the docs site (`apps/ui-docs`) and orchard (`apps/frontend`) all move to the new look.
- Orchard's behaviour and features must not change.
- Orchard's look-drift tests are expected to change. Baselines are updated deliberately, never dropped.
- Everything lands on `feat/ui-library`.

## Why

The person opened the redesigned docs site, found misalignment and poor UI practice, and set Apple TV and iOS as the bar.

## Top priorities

These come before any other visual effect, in this order. Each is documented with numbers in `packages/ui/DESIGN.md`.

1. Animation. Everything moves with springs and nothing pops. States, size and position animate. Lists insert and remove with motion.
2. How elements interact. Siblings respond when one is hovered, focused or pressed. Sheets and popovers grow out of what opened them. Shared elements carry across views.
3. Curvature. Corners are continuous, nested radii are concentric (inner = outer minus padding), and the radius scales with size.
4. Spacing. A strict rhythm, consistent gaps per relationship and exact optical alignment.

## Also wanted

- tvOS focus: lift with scale, a soft shadow, parallax or a specular highlight, and a clear ring for keyboard users.
- Materials: thin, regular, thick and chrome, on the sidebar, top bar, sheets, popovers, menus, command palette and toasts. They turn solid under reduced transparency or high contrast.
- One 4pt grid.
- Apple text styles.
- Elevation levels.
- Semantic colour for light, dark and high contrast.
- iOS grouped lists and inset cards.
- A docs site with a material sidebar, a sticky top bar and a content column of fixed measure. Every component page has a live example, variants, a props table and do/don't.

## Research

`packages/ui/DESIGN.md` is written from:

- the Apple Human Interface Guidelines, in full
- the Vercel Web Interface Guidelines
- eleven reference sites: uiarc.dev, transitions.dev, beui.dev, boardui.com, bencho.dev, libraries.dev, evilcharts.com, affectui.com, kobra.systems, itsbatu.com/skills/ux-writing and uistacks.dev
- the emilkowalski skills, copied into `packages/ui/skills`

## Acceptance

- In the docs and orchard at 1440x900 and 390x844, light and dark, nothing clips, overflows or misaligns, and edges sit on the 4pt grid.
- Tabbing shows a ring with a lift on each interactive element. Hovering a card lifts it.
- The sidebar, top bar, menus, dialogs and command palette are translucent with blur, and turn solid under `prefers-reduced-transparency` or high contrast.
- No scale or parallax runs under `prefers-reduced-motion`.
- All text meets WCAG AA on its material, proven by an automated check.
- Every orchard screen still does what it did on main, and the frontend tests pass.
- `DESIGN.md` and `AGENTS.md` describe the rules well enough that an agent builds screens that follow them.

## Where it runs

Linux only.
