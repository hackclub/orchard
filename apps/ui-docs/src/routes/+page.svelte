<script lang="ts">
  import { componentGroups, examples, componentCount } from '$lib/nav';

  const cards = [
    ...componentGroups.map((g) => ({
      href: g.items[0].href,
      title: g.title,
      count: g.items.length,
      noun: 'components'
    })),
    ...(examples.length
      ? [{ href: examples[0].href, title: 'Examples', count: examples.length, noun: 'screens' }]
      : [])
  ];
</script>

<svelte:head><title>Orchard UI</title></svelte:head>

<h1 class="text-title-1 text-fg">Orchard UI</h1>
<p class="mt-1 line-clamp-1 text-body text-muted">Tokens, components and example screens.</p>

<div class="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
  <a
    href="/tokens"
    class="block rounded-card border border-edge bg-surface p-4 no-underline shadow-[var(--elev-1)] hover:bg-hover"
  >
    <h2 class="text-headline text-fg">Tokens</h2>
    <p class="mt-1 text-callout text-muted">Colour, type, spacing, radius, elevation, motion</p>
  </a>
  {#each cards as card (card.title)}
    <a
      href={card.href}
      class="block rounded-card border border-edge bg-surface p-4 no-underline shadow-[var(--elev-1)] hover:bg-hover"
    >
      <h2 class="text-headline text-fg">{card.title}</h2>
      <p class="mt-1 text-callout text-muted">{card.count} {card.noun}</p>
    </a>
  {/each}
</div>

{#if componentCount === 0 && examples.length === 0}
  <div class="mt-8 rounded-card border border-dashed border-edge-strong p-6">
    <h2 class="text-headline text-fg">No component pages yet</h2>
    <p class="mt-1 text-callout text-muted">Pages appear here as they are added.</p>
  </div>
{/if}
