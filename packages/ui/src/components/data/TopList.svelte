<script lang="ts">
  import { reflow } from '../../motion/index';
  import { Calm, onLost } from './chart-motion.svelte';
  import { arriveRow, departRow } from './list-motion';
  import type { TopListProps } from './types';
  import { tip } from '../overlays/tip.svelte';

  let {
    items,
    format,
    label,
    emphasis = $bindable(null),
    class: className = ''
  }: TopListProps = $props();

  const ranked = $derived(
    [...items].sort((a, b) => (b.value ?? -Infinity) - (a.value ?? -Infinity))
  );
  const calm = new Calm(() => ranked);
  const front = $derived(items.some((item) => item.id === emphasis) ? emphasis : null);
  const peak = $derived(Math.max(0, ...ranked.map((item) => item.value ?? 0)) || 1);

  onLost(
    () => items.map((item) => item.id),
    (lost) => {
      if (lost(emphasis)) emphasis = null;
    }
  );
</script>

<ol class="top {className}" aria-label={label} {@attach reflow()} {@attach calm.watch}>
  {#each calm.shown as item (item.id)}
    <li
      class="item"
      class:item--on={front === item.id}
      class:item--dim={front !== null && front !== item.id}
      data-series={item.id}
      onpointerenter={() => (emphasis = calm.gone(item.id) ? null : item.id)}
      onpointerleave={() => (emphasis = null)}
      in:arriveRow
      out:departRow
    >
      <span class="value" class:value--none={item.value === null}
        >{item.value === null ? '–' : format(item.value)}</span
      >
      <span class="rule" aria-hidden="true"></span>
      <span class="track">
        {#if item.value !== null}
          <span
            class="fill"
            style:--share="{Math.max(0, item.value / peak) * 100}%"
            style:--bar={item.color ?? 'var(--neutral-8)'}
          ></span>
        {/if}
        <span class="name" data-allow-clip {@attach tip(() => item.label)}
          >{item.label}{#if calm.gone(item.id)}<span class="gone">, removed</span>{/if}</span
        >
      </span>
    </li>
  {/each}
</ol>

<style>
  .top {
    display: grid;
    grid-template-columns: max-content 1px minmax(0, 1fr);
    position: relative;
    column-gap: var(--gap-row);
    width: 100%;
    min-width: 0;
    margin: 0;
    padding: 0;
    font-size: var(--text-callout);
    font-variant-numeric: tabular-nums;
    line-height: var(--lh-callout);
    list-style: none;
    --rond: var(--rond-data);
    --dim: 0.3;
  }
  :global(html.contrast-high) .top {
    --dim: 1;
  }
  @media (prefers-contrast: more) {
    .top {
      --dim: 1;
    }
  }
  .item {
    display: grid;
    grid-column: 1 / -1;
    grid-template-columns: subgrid;
    column-gap: var(--gap-row);
    align-items: center;
  }
  .value,
  .name {
    transition: color var(--fade-color) var(--curve-out);
  }
  .item--dim :is(.name, .value) {
    color: var(--text-muted);
  }
  .item--dim .fill {
    opacity: var(--dim);
  }
  .rule {
    align-self: stretch;
    background: var(--rule);
  }
  .value {
    min-width: 2ch;
    color: var(--text-default);
    text-align: right;
    white-space: nowrap;
  }
  .value--none {
    color: var(--text-muted);
  }
  .track {
    position: relative;
    display: flex;
    align-items: center;
    height: 1.75rem;
    min-width: 0;
    margin-block: 2px;
  }
  .fill {
    position: absolute;
    inset: 0;
    clip-path: inset(
      0 calc(100% - max(4px, var(--share))) 0 0 round
        calc(var(--radius-control-sm) * var(--corner-scale))
    );
    background: color-mix(in oklab, var(--bar) 28%, transparent);
    transition:
      background-color var(--fade-color) var(--curve-out),
      opacity var(--fade-color) var(--curve-out),
      clip-path calc(var(--spring-glide-duration) * var(--motion-move)) var(--spring-glide);
  }
  .item--on .fill {
    background: color-mix(in oklab, var(--bar) 45%, transparent);
  }
  .gone {
    color: var(--text-muted);
  }
  .name {
    position: relative;
    min-width: 0;
    overflow-x: clip;
    padding-inline: var(--space-2);
    color: var(--text-default);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  :global(html.motion-reduce) .fill {
    transition-property: background-color, opacity;
  }
  @media (prefers-reduced-motion: reduce) {
    :global(html:not(.motion-full)) .fill {
      transition-property: background-color, opacity;
    }
  }
</style>
