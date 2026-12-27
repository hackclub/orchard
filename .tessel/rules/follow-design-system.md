# Follow the design system

Screens in `apps/frontend` and `packages/graft-ui` are built from `@orchardlabs/ui`.

- Read `packages/ui/AGENTS.md` for components, tokens and layouts, and `packages/ui/docs/rules.md` for the rules. `apps/frontend/DESIGN.md` covers what is specific to Orchard and wins where they differ.
- Import from `@orchardlabs/ui`. Don't add a hex color, a legacy token or class, a raw form control, or a custom property the library doesn't have.
- Run `pnpm --filter frontend check:design`. Never raise `apps/frontend/design-baseline.json`.
- Orchard looks exactly as it does on main. `pnpm --filter frontend test:look` proves it.
