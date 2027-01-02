<script lang="ts">
  import { shared } from '../../motion/index';
  import { partKey } from '../navigation/part';
  import IconTile from './IconTile.svelte';
  import { initial } from '../navigation/initial';
  import type { ProductHeaderProps } from './types';

  let {
    title,
    layout = 'poster',
    eyebrow = undefined,
    description = undefined,
    icon = null,
    meta = undefined,
    actions = undefined
  }: ProductHeaderProps = $props();

  const letter = $derived(initial(title));
</script>

{#snippet buttons()}
  {#if actions}<div class="actions">{@render actions()}</div>{/if}
{/snippet}

<header class="product product--{layout}">
  <span class="poster" {@attach shared(partKey('icon', title))}>
    <IconTile src={icon} class="poster-img" tint="var(--bg-raised)">
      {#snippet fallback()}<span class="letter">{letter}</span>{/snippet}
    </IconTile>
  </span>
  <div class="copy">
    {#if typeof eyebrow === 'string'}<p class="eyebrow">{eyebrow}</p>
    {:else if eyebrow}<div class="eyebrow">{@render eyebrow()}</div>{/if}
    <h1 class="title" {@attach shared(partKey('title', title))}>{title}</h1>
    {#if description}<p class="description">{description}</p>{/if}
    {#if typeof meta === 'string'}<p class="meta">{meta}</p>
    {:else if meta}<div class="meta">{@render meta()}</div>{/if}
    {#if layout === 'poster'}{@render buttons()}{/if}
  </div>
  {#if layout === 'hero'}{@render buttons()}{/if}
</header>

<style>
  .product {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    align-items: center;
    gap: calc(var(--space-6) + var(--space-1));
  }
  .poster {
    display: block;
    width: 8rem;
    height: 8rem;
  }
  .poster :global(.poster-img) {
    display: grid;
    width: 100%;
    height: 100%;
    border-radius: calc(var(--radius-widget) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-surface);
    box-shadow: var(--shadow-glass);
  }
  .letter {
    font-size: calc(var(--text-title-1) * 2);
    font-weight: var(--weight-semibold);
    color: var(--text-muted);
  }
  .copy {
    display: flex;
    flex-direction: column;
    gap: var(--gap-label);
    min-width: 0;
  }
  .eyebrow {
    margin: 0;
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
    font-weight: var(--weight-medium);
    color: var(--text-muted);
  }
  .title {
    margin: 0;
    font-size: var(--text-title-1);
    line-height: var(--lh-title-1);
    font-weight: var(--weight-semibold);
    letter-spacing: var(--track-title);
    overflow-wrap: anywhere;
  }
  .description {
    max-width: calc(var(--page-narrow) - var(--space-16));
    margin: 0;
    font-size: var(--text-headline);
    line-height: var(--lh-headline);
    color: var(--text-muted);
    text-wrap: pretty;
  }
  .meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--gap-control);
    margin-top: var(--space-1);
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--gap-control);
    margin-top: calc(var(--space-4) - var(--space-1) / 2);
  }
  .product--hero {
    display: flex;
    align-items: flex-end;
    gap: var(--space-4);
    width: 100%;
    max-width: calc(var(--page-wide) + var(--page-gutter) * 2);
    min-height: 13rem;
    margin: 0 auto var(--gap-group);
    padding: 0 var(--page-gutter);
  }
  .product--hero .poster {
    flex-shrink: 0;
    width: 4.5rem;
    height: 4.5rem;
  }
  .product--hero .poster :global(.poster-img) {
    border-radius: calc(var(--radius-panel) * var(--corner-scale));
    box-shadow: var(--shadow-floating);
  }
  .product--hero .letter {
    color: var(--text-default);
    font-size: var(--text-title-1);
  }
  .product--hero .copy {
    flex: 1;
    padding-bottom: var(--space-1);
  }
  .product--hero .eyebrow {
    font-weight: var(--weight-regular);
  }
  .product--hero .meta {
    margin-top: 0;
    color: var(--text-muted);
    font-size: var(--text-body);
  }
  .product--hero .actions {
    flex-shrink: 0;
    flex-wrap: nowrap;
    margin-top: 0;
    padding-bottom: var(--space-1);
  }
  @media (max-width: 40rem) {
    .product--poster {
      grid-template-columns: minmax(0, 1fr);
    }
    .product--poster .poster {
      width: 5rem;
      height: 5rem;
    }
    .product--poster .poster :global(.poster-img) {
      border-radius: calc(var(--radius-panel) * var(--corner-scale));
    }
    .product--hero {
      flex-wrap: wrap;
    }
    .product--hero .copy {
      flex-basis: 10rem;
    }
    .product--hero .actions {
      flex-shrink: 1;
      flex-wrap: wrap;
      min-width: 0;
    }
  }
</style>
