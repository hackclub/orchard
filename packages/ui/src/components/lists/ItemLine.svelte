<script lang="ts">
  import Icon from '../icons/Icon.svelte';
  import StatusDot from '../content/StatusDot.svelte';
  import { swap } from '../content/swap.svelte';
  import { rowIn, rowOut } from './motion.svelte';
  import { needsAttention } from './split';
  import type { ItemLineProps } from './types';
  import { tip } from '../overlays/tip.svelte';

  let {
    name,
    icon: Mark,
    status,
    href = undefined,
    onclick = undefined,
    detail = undefined,
    value = undefined,
    chart = undefined,
    meta = undefined
  }: ItemLineProps = $props();

  const loud = $derived(needsAttention(status));
  const tag = $derived(href ? 'a' : onclick ? 'button' : 'div');
</script>

<svelte:element
  this={tag}
  class="line"
  class:line--interactive={tag !== 'div'}
  {href}
  type={tag === 'button' ? 'button' : undefined}
  {onclick}
  role={tag === 'div' ? 'group' : undefined}
  data-row-face={tag === 'div' ? '' : 'target'}
  data-lift={tag === 'div' ? undefined : 'row'}
  in:rowIn
  out:rowOut
>
  <span class="dot"
    ><StatusDot meta={status} size={8} label={loud ? undefined : status.label} /></span
  >
  <span class="icon"><Icon icon={Mark} text="footnote" /></span>
  <span class="words" class:words--split={loud || !!detail}>
    <span class="name" data-allow-clip {@attach tip(() => name)}>{name}</span>
    {#if loud}<span class="state status--{status.kind}" {@attach swap(() => status.label)}
        >{status.label}</span
      >{/if}
    <span class="detail" data-allow-clip {@attach tip(() => detail)}>{detail ?? ''}</span>
  </span>
  {#if chart || value}
    <span class="reading">
      {#if chart}<span class="chart">{@render chart()}</span>{/if}
      {#if value}<span {@attach swap(() => value)}>{value}</span>{/if}
    </span>
  {/if}
  {#if meta}
    <span class="meta">
      {#if typeof meta === 'string'}{meta}{:else}{@render meta()}{/if}
    </span>
  {/if}
</svelte:element>

<style>
  .line {
    position: relative;
    isolation: isolate;
    container-type: inline-size;
    display: flex;
    align-items: center;
    gap: var(--gap-row);
    width: 100%;
    min-height: var(--row-menu);
    padding: var(--space-1) calc(var(--inset-card) - var(--group-pad, var(--space-2)));
    border: none;
    border-radius: calc(var(--line-r, var(--radius-row)));
    corner-shape: var(--corner-capsule);
    background: none;
    color: var(--text-default);
    font: inherit;
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
    text-align: start;
    text-decoration: none;
    white-space: nowrap;
  }
  .line--interactive {
    cursor: pointer;
  }
  :global([data-group='plate']) > .line {
    --lift-wash: 0;
  }
  .name,
  .detail,
  .state,
  .reading > span:not(.chart) {
    text-box: trim-both cap alphabetic;
  }
  .dot,
  .icon {
    display: grid;
    flex: 0 0 1rem;
    place-items: center;
  }
  .icon {
    flex-basis: 1.25rem;
    color: var(--text-faint);
  }
  .words {
    display: flex;
    flex: 1;
    align-items: baseline;
    gap: var(--gap-row);
    min-width: 0;
  }
  .name {
    flex: 1;
  }
  .words--split .name {
    flex: 0 0 clamp(8rem, 30cqi, 14rem);
  }
  .name,
  .detail {
    min-width: 0;
    overflow-x: clip;
    text-overflow: ellipsis;
  }
  .state {
    flex-shrink: 0;
    font-size: var(--text-footnote);
    font-weight: var(--weight-medium);
  }
  .detail {
    flex: 1 10 0;
    color: var(--text-muted);
  }
  .reading,
  .meta {
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: flex-end;
    gap: var(--gap-related);
    color: var(--text-muted);
    font-size: var(--text-caption);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
  }
  .chart {
    display: block;
    width: 3rem;
  }
  .meta {
    min-width: 4rem;
  }
  @container (max-width: 26rem) {
    .words--split {
      flex-wrap: wrap;
      gap: var(--gap-related);
      padding-block: var(--space-2);
    }
    .words--split .name {
      flex-basis: 100%;
    }
    .words--split .detail {
      flex: 1 1 8rem;
    }
    .words--split .detail:empty {
      display: none;
    }
    .chart {
      display: none;
    }
  }
  @container (max-width: 22rem) {
    .reading {
      display: none;
    }
    .meta {
      min-width: 0;
    }
  }
</style>
