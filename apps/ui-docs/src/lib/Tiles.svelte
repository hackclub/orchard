<script lang="ts" module>
  import type { Component, Snippet } from 'svelte';

  export type Tile = { href: string; title: string; art?: Component; picture?: Snippet };
</script>

<script lang="ts">
  import { group, lift, shared } from '@orchardlabs/ui';
  import { carryFirst } from './carry';

  let { tiles, labelledby, label }: { tiles: Tile[]; labelledby?: string; label?: string } =
    $props();
</script>

<ul class="tiles" aria-labelledby={labelledby} aria-label={label} {@attach group('dim')}>
  {#each tiles as { href, title, art: Art, picture } (href)}
    <li class="tile" data-surface="card" {@attach lift('card')}>
      <div
        class="art"
        inert
        aria-hidden="true"
        data-allow-clip
        {@attach carryFirst(`preview:${href}`)}
      >
        {#if Art}<Art />{:else}{@render picture?.()}{/if}
      </div>
      <a {href}><span {@attach shared(`title:${href}`)}>{title}</span></a>
    </li>
  {/each}
</ul>

<style>
  .tiles {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--gap-card);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .tile {
    display: grid;
    grid-template-rows: 1fr auto;
    grid-template-columns: minmax(0, 1fr);
    min-width: 0;
    padding: var(--space-1);
    border-radius: calc(var(--radius-card) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--depth-sheen), var(--bg-surface);
    box-shadow: var(--elev-1);
  }
  .art {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    place-content: center;
    place-items: center;
    box-sizing: border-box;
    min-width: 0;
    min-height: 15rem;
    padding: var(--space-4);
    overflow: clip;
    border-radius: calc((var(--radius-card) - var(--space-1)) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-app);
  }
  a {
    padding: var(--space-3);
    color: var(--text-default);
    font-size: var(--text-body);
    font-weight: var(--weight-medium);
    line-height: var(--lh-body);
    text-decoration: none;
    outline: none;
  }
  a::after {
    position: absolute;
    inset: 0;
    border-radius: calc(var(--radius-card) * var(--corner-scale));
    corner-shape: var(--corner);
    content: '';
  }
  a > span {
    display: inline-block;
  }
  a:focus-visible::after {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
  .tile:has(a:focus-visible) {
    --_scale: min(var(--lift-scale), var(--lift-cap, 2));
    --_rise: var(--lift-rise);
    --_shadow: 1;
  }
  .tile:has(a:active) {
    --_scale: var(--press-scale);
    --_rise: 0px;
    --_shadow: 0;
    --_time: var(--spring-press-duration);
    --_curve: var(--spring-press);
  }
  @media (width >= 40rem) {
    .tiles {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .art {
      height: 17.5rem;
    }
  }
</style>
