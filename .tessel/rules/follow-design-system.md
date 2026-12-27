# Follow the design system

Screens in `apps/frontend` and `packages/graft-ui` are built from `@orchardlabs/ui`.

- Read `packages/ui/AGENTS.md` for components, tokens and layouts, and `packages/ui/docs/rules.md` for the rules. `apps/frontend/DESIGN.md` covers what is specific to Orchard and wins where they differ.
- Import from `@orchardlabs/ui`. Don't add a hex color, a legacy token or class, a raw form control, or a custom property the library doesn't have.
- Run `pnpm --filter frontend check:design`. Never raise `apps/frontend/design-baseline.json`.
- The library is the source of Orchard's look. Anything Orchard draws lives in `packages/ui`, shows on `apps/ui-docs`, and Orchard imports it from there. Change a look only in the library, on purpose, so every screen gets it.
- Orchard follows `packages/ui/DESIGN.md`, and its behaviour stays as on main. `pnpm --filter frontend test:look` proves the behaviour.
- `LOOK_DRIFT=off` in `.tessel/settings.toml` pauses the comparisons against `apps/frontend/tests/look/baseline` while the look changes. The task "Check every orchard screen and re-record its look" records the baselines again and removes the switch from both commands. Until then, don't change or delete a baseline.
