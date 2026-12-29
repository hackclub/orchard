# Follow the design system

Screens in `apps/frontend` and `packages/graft-ui` are built from `@orchardlabs/ui`.

- Read `packages/ui/AGENTS.md` for components, tokens and layouts, and `packages/ui/docs/rules.md` for the rules. `apps/frontend/DESIGN.md` covers what only Orchard has.
- Import from `@orchardlabs/ui`. Don't add a hex color, a legacy token or class, a raw form control, or a custom property the library doesn't have.
- Run `pnpm --filter frontend check:design`. Never raise `apps/frontend/design-baseline.json`.
- The library is the source of Orchard's look. Anything Orchard draws lives in `packages/ui`, shows on `apps/ui-docs`, and Orchard imports it from there. Change a look only in the library, on purpose, so every screen gets it.
- Orchard follows `packages/ui/DESIGN.md`, on every screen and in every state.
- `apps/frontend/tests/look/baseline` holds the look last accepted, and `pnpm --filter frontend test:look` fails when a screen moves away from it. When a look changes on purpose, record it with `pnpm --filter frontend look:accept`, look through every picture that changed, and commit them with the change. Never record to get past a failure you can't explain.
- `apps/frontend/tests/look/acceptance.spec.ts` holds the rules a picture can't: nothing wider than the window, the 4pt grid, a ring and a lift on focus, blurred chrome that turns solid, no movement with reduced motion, and readable text. Fix the screen when it fails, not the test.
