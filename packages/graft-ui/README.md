# @orchardlabs/graft-ui

Orchard's UI components and design tokens, packaged for graft screens. A graft is an extension for [Orchard](https://github.com/hackclub/orchard), a self-hosted PaaS on Kubernetes. Use this package to make a graft's UI match the rest of Orchard.

The package has Svelte 5 components such as `Button`, `SectionCard`, `Field`, `Input`, `Select`, `Modal`, `Alert`, and `EmptyState`.

## Install

```sh
pnpm add @orchardlabs/graft-ui
```

The package needs `svelte` 5. To define the graft's UI and call its API, you also need [`@orchardlabs/graft-sdk`](https://www.npmjs.com/package/@orchardlabs/graft-sdk).

## Usage

Import components from the package root:

```svelte
<script lang="ts">
  import type { HostApi } from '@orchardlabs/graft-sdk/client';
  import { Button, SectionCard } from '@orchardlabs/graft-ui';

  let { host }: { host: HostApi } = $props();
  const user = host.stores.user;
  let reply = $state<string | null>(null);

  async function ping() {
    const res = await host.api<{ graft: string; version: string }>('/hello');
    reply = `${res.graft} ${res.version} says hi`;
  }
</script>

<SectionCard title="Hello from a graft">
  <p>Signed in as {$user?.name}.</p>
  <Button variant="primary" onclick={ping}>Ping the server</Button>
  {#if reply}<p>{reply}</p>{/if}
</SectionCard>
```

You can also import a single component by its path, such as `@orchardlabs/graft-ui/components/ui/StatusDot.svelte`.

Orchard sets theme colors, fonts, and spacing as CSS variables on the page, so the components follow the instance's theme. You can use the same variables, such as `var(--text-muted)` and `var(--bg-surface)`, in your own styles.

A graft bundles its copy of the kit. A graft built against an older version keeps that version's components until you rebuild it.

## Documentation

- [Add UI](https://docs.orchard.hackclub.com/grafts/build/ui/)
- [Get started](https://docs.orchard.hackclub.com/grafts/build/quickstart/)

## License

`@orchardlabs/graft-ui` is licensed under AGPL-3.0-only. A graft that imports `@orchardlabs/graft-ui` must be released under a license compatible with AGPL-3.0-only, and the AGPL's source-sharing terms apply to it. To use another license, build the graft's UI with `@orchardlabs/graft-sdk` and your own components. `@orchardlabs/graft-sdk` is MIT licensed, so a graft that only imports it can use any license.

## Development

In the Orchard repository, `src/` is generated and is not checked in. Existing grafts must keep the look, behavior and props they have, so each file comes from one of three places:

- `MenuHeader`, `MenuSeparator` and the status helpers are the same in `@orchardlabs/ui` (`packages/ui`), so they re-export it.
- `kept/` has the components that Orchard has since changed, as grafts use them.
- Everything else is copied from `apps/frontend/src/lib`. Where such a file imports a component from `@orchardlabs/ui` that `kept/` has too, the copy uses the one in `kept/`.

To refresh `src/`, run:

```sh
pnpm --filter @orchardlabs/graft-ui sync
```

The sync also runs on `prepare`. To re-export another component, first make sure the library's version renders the same. Then remove its file from `kept/`, add it to `OWNED` in `scripts/sync.mjs` and to `exports` in `package.json`, and add the version it replaces to `test/today/`.

`@orchardlabs/ui` is not on npm, so it is a dev dependency and `prepack` puts the parts the kit uses in the published package, under `src/library`.

The kit also brings its own styles, in `styles/`. Orchard's page takes its colors and shared classes from `@orchardlabs/ui`, which can change, so the kit holds the values that grafts have today:

- `tokens.css` and `springs.css` have the variables that differ from the library's.
- `neutrals.css` works out today's grays from the page's colors, so a graft follows the theme but keeps the contrast it was designed with. `scales.css` has the same grays as fixed values, for `tokens.css` in the published package.
- `shared.css` has the rules for `.ui-menu`, `.ui-popover`, `.ui-modal` and `.ui-dropdown`.

Kit 1.1.0 has no styles of its own. Grafts built with it take classes such as `.ui-field`, `.alert-title` and `.section-card-head` from `apps/frontend/src/app.css`, so keep those rules even though Orchard doesn't use them. `test/sync.test.mjs` lists them. The `.card` rule only applies inside the `data-graft` element that Orchard mounts a graft in.

The sync marks the outer elements of every component with `data-graft-ui` and limits these styles to them and to Orchard's `.graft-screen`. They never apply to Orchard's own screens. The components add them to the page when a graft loads.

To check that every import in `grafts/` still resolves and that the kit is unchanged, run:

```sh
pnpm --filter @orchardlabs/graft-ui test
```
