<script lang="ts">
  import {
    Button,
    ItemLabel,
    List,
    ListRow,
    ProjectBackdrop,
    StatusBadge,
    resourceStatus
  } from '@orchardlabs/ui';
  import type { ComposedPalette } from '@orchardlabs/ui/tokens/generate';
  import type { Scheme, ThemeSpec } from '@orchardlabs/ui/tokens/spec';
  import { paletteVars } from '@orchardlabs/ui/tokens';
  import { activeContrast } from './contrast.svelte';

  let {
    name,
    spec,
    scheme,
    palette
  }: { name: string; spec: ThemeSpec; scheme: Scheme; palette?: ComposedPalette } = $props();

  const vars = $derived(
    Object.entries(paletteVars(spec, scheme, palette, activeContrast()))
      .map(([key, value]) => `${key}: ${value}`)
      .join('; ')
  );
  const apps = [
    { name: 'web', detail: 'main, 2 minutes ago', status: 'running' },
    { name: 'worker', detail: 'main, building', status: 'building' },
    { name: 'mailer', detail: 'Exited with code 1', status: 'failed' }
  ];
</script>

<div
  class="sample"
  data-theme-sample="{name} {scheme}"
  data-scheme={scheme}
  data-pinned={palette ? '' : undefined}
  style={vars}
  role="group"
  aria-label="{name}, {scheme}"
>
  <ProjectBackdrop name="storefront" />
  <div class="screen">
    <div class="head">
      <div class="title">
        <p class="text-title-3">storefront</p>
        <p class="text-callout text-muted">3 apps</p>
      </div>
      <Button size="sm" variant="primary">Deploy</Button>
    </div>
    <List label="Apps">
      {#each apps as app (app.name)}
        <ListRow title={app.name} subtitle={app.detail}>
          {#snippet trailing()}<StatusBadge meta={resourceStatus(app.status)} />{/snippet}
        </ListRow>
      {/each}
    </List>
    <p class="text-callout text-faint">Updated just now</p>
    <div class="menu" data-material="regular" role="presentation">
      <div class="item item--on"><ItemLabel title="Restart" /></div>
      <div class="item"><ItemLabel title="Open logs" /></div>
      <hr />
      <div class="item"><ItemLabel title="Delete" /></div>
    </div>
  </div>
</div>

<style>
  .sample {
    position: relative;
    isolation: isolate;
    overflow: clip;
    min-width: 0;
    border-radius: calc(var(--radius-card) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-app);
    box-shadow: var(--elev-1);
    color: var(--text-default);
  }
  .screen {
    position: relative;
    display: grid;
    gap: var(--gap-card);
    padding: var(--inset-card);
  }
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--gap-related);
  }
  .title {
    min-width: 0;
  }
  .menu {
    justify-self: end;
    width: 11rem;
    margin-top: calc(var(--space-10) * -1);
    margin-bottom: var(--space-2);
    padding: var(--float-pad);
    border: 0;
    border-radius: var(--float-r);
    corner-shape: var(--corner);
    box-shadow: var(--elev-2);
  }
  @media (width < 22.5rem) {
    .menu {
      margin-top: 0;
    }
  }
  .item {
    display: flex;
    align-items: center;
    height: var(--row-menu);
    padding-inline: var(--float-item-px);
    border-radius: var(--float-item-r);
    corner-shape: var(--corner-capsule);
  }
  .item--on {
    background: var(--float-hover);
  }
  hr {
    margin: var(--float-pad) var(--float-item-px);
    border: 0;
    border-top: 1px solid var(--border-default);
  }
</style>
