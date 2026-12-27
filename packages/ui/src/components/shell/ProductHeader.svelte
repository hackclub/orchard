<script lang="ts">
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
  <span class="poster">
    <IconTile src={icon} class="poster-img" tint="var(--bg-raised)">
      {#snippet fallback()}<span class="letter">{letter}</span>{/snippet}
    </IconTile>
  </span>
  <div class="copy">
    {#if typeof eyebrow === 'string'}<p class="eyebrow">{eyebrow}</p>
    {:else if eyebrow}<div class="eyebrow">{@render eyebrow()}</div>{/if}
    <h1 class="title">{title}</h1>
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
    gap: 1.75rem;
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
    border-radius: 22.37%;
    corner-shape: var(--corner);
    box-shadow:
      0 0 0 0.5px var(--rule),
      0 1px 2px color-mix(in oklab, var(--neutral-10) 6%, transparent),
      0 16px 32px -16px color-mix(in oklab, var(--neutral-10) 30%, transparent);
  }
  .letter {
    font-size: 3rem;
    font-weight: var(--weight-semibold);
    color: var(--text-muted);
  }
  .copy {
    display: flex;
    flex-direction: column;
    gap: 0.375rem;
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
    letter-spacing: -0.011em;
    overflow-wrap: anywhere;
  }
  .description {
    max-width: 40rem;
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
    gap: 0.5rem;
    margin-top: 0.25rem;
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem;
    margin-top: 0.875rem;
  }
  .product--hero {
    display: flex;
    align-items: flex-end;
    gap: 1rem;
    width: 100%;
    max-width: calc(var(--page-wide) + 4rem);
    min-height: 13rem;
    margin: 0 auto 1.5rem;
    padding: 0 2rem;
  }
  .product--hero .poster {
    flex-shrink: 0;
    width: 4.5rem;
    height: 4.5rem;
  }
  .product--hero .poster :global(.poster-img) {
    border-radius: calc(1.25rem * var(--corner-scale));
    background: var(--bg-surface);
    box-shadow:
      0 0 0 0.5px var(--border-strong),
      var(--shadow-floating);
  }
  .product--hero .letter {
    color: var(--text-default);
    font-size: var(--text-title-1);
  }
  .product--hero .copy {
    flex: 1;
    padding-bottom: 0.25rem;
  }
  .product--hero .eyebrow {
    font-weight: var(--weight-regular);
  }
  .product--hero .title {
    letter-spacing: -0.018em;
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
    padding-bottom: 0.25rem;
  }
  @media (max-width: 40rem) {
    .product--poster {
      grid-template-columns: minmax(0, 1fr);
    }
    .product--poster .poster {
      width: 5rem;
      height: 5rem;
    }
    .product--hero {
      flex-wrap: wrap;
      padding: 0 1rem;
    }
    .product--hero .copy {
      flex-basis: 10rem;
    }
  }
</style>
