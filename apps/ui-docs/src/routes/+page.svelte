<script lang="ts">
  import { Button } from '@orchardlabs/ui';
  import CopyButton from '$lib/CopyButton.svelte';
  import { componentGroups } from '$lib/nav';
  import { previewOf } from '$lib/previews';

  const install = 'pnpm add @orchardlabs/ui --workspace';
</script>

<svelte:head><title>Orchard UI</title></svelte:head>

<div class="grid grid-cols-1 justify-items-center pt-8 pb-16 text-center md:pt-16 md:pb-24">
  <h1 class="text-hero text-fg">Orchard UI</h1>
  <p class="mt-3 text-title-3 font-normal text-muted">
    Svelte 5 components and tokens for Orchard.
  </p>
  <div class="mt-8 flex max-w-full flex-wrap items-center justify-center gap-3">
    <div
      class="flex h-10 max-w-full items-center gap-2 rounded-control-lg border border-edge bg-surface pr-1.5 pl-4"
    >
      <code
        class="install min-w-0 overflow-x-auto rounded-floor font-mono text-callout whitespace-nowrap text-fg"
        >{install}</code
      >
      <span class="flex shrink-0">
        <CopyButton text={install} label="Copy install command" />
      </span>
    </div>
    <Button size="lg" href="/tokens">View tokens</Button>
  </div>
</div>

<div class="grid gap-14">
  {#each componentGroups as group (group.id)}
    <section aria-labelledby="{group.id}-heading">
      <h2 id="{group.id}-heading" class="flex items-baseline gap-2 text-title-2 text-fg">
        {group.title}
        <span class="text-body font-normal text-muted tabular-nums">{group.items.length}</span>
      </h2>
      <ul class="mt-5 grid grid-cols-1 gap-x-4 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
        {#each group.items as item (item.href)}
          {@const Preview = previewOf(item.href)}
          <li class="tile relative grid min-w-0 gap-3">
            <div
              class="canvas grid h-54 grid-cols-1 grid-rows-[minmax(0,1fr)] place-items-center overflow-hidden rounded-card border border-edge bg-surface p-5 [:where(&)>*]:max-w-full [:where(&)>*]:min-w-0"
              inert
              aria-hidden="true"
            >
              {#if Preview}<Preview />{/if}
            </div>
            <a
              href={item.href}
              class="justify-self-start text-body font-medium text-fg no-underline after:absolute after:inset-0 after:rounded-card"
            >
              {item.title}
            </a>
          </li>
        {/each}
      </ul>
    </section>
  {/each}
</div>

<style>
  .install {
    scrollbar-width: none;
  }
  .canvas {
    transition:
      border-color var(--dur-fast) var(--ease-out),
      box-shadow var(--dur-fast) var(--ease-out);
  }
  .tile:hover .canvas {
    border-color: var(--border-strong);
    box-shadow: var(--elev-2);
  }
  a:focus-visible {
    outline: none;
  }
  a:focus-visible::after {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
</style>
