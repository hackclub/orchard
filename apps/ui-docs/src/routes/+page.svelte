<script lang="ts">
  import { page } from '$app/state';
  import { Card } from '@orchardlabs/ui';
  import CopyButton from '$lib/CopyButton.svelte';
  import { componentGroups } from '$lib/nav';
  import Screens from '$lib/orchard/Screens.svelte';
  import { pageOf } from '$lib/pages';
  import { useSheet } from '$lib/sheet';

  useSheet();

  const install = 'pnpm add @orchardlabs/ui --workspace';
  const prompt = $derived(
    `Build this with @orchardlabs/ui. First read ${page.url.origin}/AGENTS.md and ${page.url.origin}/docs/rules.md, and follow every rule.`
  );
  const files = [
    { label: 'Guide', href: '/AGENTS.md' },
    { label: 'Rules', href: '/docs/rules.md' }
  ];
</script>

<svelte:head><title>Orchard UI</title></svelte:head>

<h1 class="text-display text-fg">Orchard UI</h1>

<div class="mt-6">
  <Card padding="none">
    <dl>
      <div class="fact">
        <dt>Install</dt>
        <dd class="min-w-0"><code class="command block font-mono">{install}</code></dd>
        <CopyButton text={install} label="Copy install command" size="md" />
      </div>
      <div class="fact">
        <dt>Prompt</dt>
        <dd class="py-3 text-pretty wrap-anywhere">{prompt}</dd>
        <CopyButton text={prompt} label="Copy prompt" size="md" />
      </div>
      {#each files as file (file.href)}
        <div class="fact">
          <dt>{file.label}</dt>
          <dd class="command font-mono">
            <a href={file.href} data-sveltekit-reload class="text-link">{file.href}</a>
          </dd>
          <CopyButton
            text={page.url.origin + file.href}
            label="Copy {file.label.toLowerCase()} address"
            size="md"
          />
        </div>
      {/each}
    </dl>
  </Card>
</div>

<section class="mt-12" aria-labelledby="screens-heading">
  <h2 id="screens-heading" class="mb-4 text-title-2 text-fg">Orchard screens</h2>
  <Screens />
</section>

{#each componentGroups as group (group.id)}
  <section class="mt-12" aria-labelledby="{group.id}-heading">
    <h2 id="{group.id}-heading" class="mb-4 text-title-2 text-fg">{group.title}</h2>
    <ul class="grid grid-cols-1 gap-4">
      {#each group.items as item (item.href)}
        {@const Variations = pageOf(item.href)}
        <li class="part" id={item.href.split('/').at(-1)}>
          <a href={item.href} class="text-headline font-medium text-fg">{item.title}</a>
          <div class="canvas">
            {#if Variations}<Variations />{/if}
          </div>
        </li>
      {/each}
    </ul>
  </section>
{/each}

<style>
  .fact {
    display: grid;
    grid-template-columns: 6.5rem minmax(0, 1fr) auto;
    align-items: center;
    gap: 0.75rem;
    min-height: 3rem;
    padding: 0 0.5rem 0 1.25rem;
    font-size: var(--text-body);
  }
  .fact + .fact {
    border-top: 1px solid var(--border-default);
  }
  dt {
    color: var(--text-muted);
  }
  .command {
    overflow-x: auto;
    font-size: var(--text-callout);
    white-space: nowrap;
    scrollbar-width: none;
  }
  .part {
    min-width: 0;
    overflow-x: clip;
    padding: 1.25rem;
    scroll-margin-top: 4.5rem;
    border-radius: calc(var(--radius-widget) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-surface);
    box-shadow: var(--shadow-raised);
  }
  .part > a {
    display: block;
    text-decoration: none;
  }
  .part > a:hover {
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .canvas {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 2rem;
    margin-top: 1.25rem;
    padding-top: 1.25rem;
    border-top: 1px solid var(--border-default);
  }
  .canvas :global(.tr--head) {
    background: none;
    backdrop-filter: none;
  }
</style>
