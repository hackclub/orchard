<script lang="ts">
  import { componentGroups, examples } from '$lib/nav';

  const cards = [
    ...componentGroups.map((g) => ({
      href: g.items[0].href,
      title: g.title,
      note: g.items.map((item) => item.title).join(', ')
    })),
    ...(examples.length
      ? [
          {
            href: examples[0].href,
            title: 'Examples',
            note: examples.map((item) => item.title).join(', ')
          }
        ]
      : [])
  ];
</script>

<svelte:head><title>Overview - Orchard UI</title></svelte:head>

<h1 class="text-title-1 text-fg">Overview</h1>
<p class="mt-1 line-clamp-1 text-body text-muted">
  {examples.length ? 'Tokens, components and example screens.' : 'Tokens and components.'}
</p>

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
      <p class="mt-1 text-callout text-muted">{card.note}</p>
    </a>
  {/each}
</div>
