<script lang="ts">
  import StatusDot from '../content/StatusDot.svelte';
  import HoverActions from './HoverActions.svelte';
  import ItemTile from './ItemTile.svelte';
  import { lift, shared } from '../../motion/index';
  import { swap } from '../content/swap.svelte';
  import { echo, rowIn, rowOut } from './motion.svelte';
  import { splitActions } from './split';
  import type { ItemCardProps } from './types';
  import { tip } from '../overlays/tip.svelte';

  let {
    name,
    icon,
    status,
    href = undefined,
    onclick = undefined,
    image = undefined,
    detail = undefined,
    value = undefined,
    chart = undefined,
    meta = undefined,
    actions = undefined,
    menu = undefined
  }: ItemCardProps = $props();

  const count = $derived(splitActions(actions, menu).count);
  let hit = $state<HTMLElement>();

  function openCard(el: HTMLElement) {
    const press = () => hit?.click();
    el.addEventListener('click', press);
    return () => el.removeEventListener('click', press);
  }
</script>

<article
  class="card"
  data-surface="card"
  class:card--interactive={!!href || !!onclick}
  class:card--acts={count > 0}
  style:--count={count}
  aria-label={name}
  {@attach href || onclick ? lift('card') : undefined}
  in:rowIn
  out:rowOut
>
  {#if href}
    <a class="hit" {href} {onclick} aria-label={name} bind:this={hit}></a>
  {:else if onclick}
    <button type="button" class="hit" {onclick} aria-label={name} bind:this={hit}></button>
  {/if}
  <div class="top">
    <span class="icon" {@attach href ? shared(`icon:${href}`) : undefined}
      ><ItemTile {icon} {image} size="lg" /></span
    >
    <div class="text">
      <span
        class="name"
        data-allow-clip
        {@attach tip(() => name)}
        {@attach href ? shared(`title:${href}`) : undefined}>{name}</span
      >
      {#if detail}<span class="detail" data-allow-clip {@attach tip(() => detail)}>{detail}</span
        >{/if}
    </div>
  </div>
  <HoverActions {actions} {menu} label="Actions for {name}" />
  <div class="bottom">
    <span class="status" class:status--error={status.kind === 'error'}>
      <StatusDot meta={status} size={8} />
      <span class="label" {@attach swap(() => status.label)}>{status.label}</span>
    </span>
    {#if chart || value}
      <span class="reading">
        {#if chart}<span class="chart" {@attach openCard}>{@render chart()}</span>{/if}
        {#if value}<span {@attach swap(() => value)}>{value}</span>{/if}
      </span>
    {/if}
    {#if meta}
      <span class="meta">
        {#if typeof meta === 'string'}{meta}{:else}{@render meta()}{/if}
      </span>
    {/if}
  </div>
  <span class="echo status--{status.kind}" aria-hidden="true" {@attach echo(() => status.kind)}
  ></span>
</article>

<style>
  .card {
    --hover-actions-top: calc(var(--card-pad) + (var(--tile-lg) - var(--control-sm)) / 2);
    --hover-actions-right: var(--card-pad);
    position: relative;
    container-type: inline-size;
    display: flex;
    flex-direction: column;
    gap: calc(var(--space-1) * 3.5);
    min-width: 0;
    --lift-shadow: var(--shadow-floating);
    --tile-r-max: max(var(--radius-control), var(--item-r, var(--radius-card)) - var(--card-pad));
    padding: var(--card-pad);
    border-radius: calc(var(--item-r, var(--radius-card)) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-raised);
    box-shadow: var(--shadow-raised);
  }
  .card--interactive:is(:has(> .hit:focus-visible), :has(:global([aria-expanded='true']))) {
    --_scale: min(var(--lift-scale), var(--lift-cap, 2));
    --_shadow: 1;
  }
  .card--interactive:has(> .hit:focus-visible) {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
  .card--interactive:has(> .hit:active) {
    --_scale: var(--press-scale);
    --_shadow: 0;
    --_wash: calc((1 - var(--motion-move)) * 0.6);
    --_time: var(--spring-press-duration);
    --_curve: var(--spring-press);
  }
  .hit {
    position: absolute;
    inset: 0;
    padding: 0;
    border: none;
    border-radius: inherit;
    corner-shape: inherit;
    background: none;
    outline: none;
    cursor: pointer;
  }
  .top,
  .bottom {
    position: relative;
    display: flex;
    align-items: center;
    min-width: 0;
  }
  .card--interactive :is(.top, .bottom) {
    pointer-events: none;
  }
  .top {
    gap: var(--gap-row);
  }
  .icon {
    display: flex;
    flex-shrink: 0;
  }
  .text {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: var(--space-2);
    min-width: 0;
    padding-block: 0.3em;
    margin-block: -0.3em;
  }
  @property --item-clear {
    syntax: '<length>';
    inherits: false;
    initial-value: 0px;
  }
  @media (hover: hover) and (pointer: fine) {
    .card--acts .text {
      mask-image: linear-gradient(
        90deg,
        black calc(100% - var(--item-clear) * 1.25),
        transparent calc(100% - var(--item-clear) + 1px)
      );
      transition: --item-clear var(--fade-in) var(--curve-out);
    }
    .card--acts:is(:hover, :has(:focus-visible), :has(:global([aria-expanded='true']))) .text {
      --item-clear: calc(var(--count) * 2rem);
    }
  }
  .name,
  .detail {
    overflow-x: clip;
    text-overflow: ellipsis;
    white-space: nowrap;
    text-box: trim-both cap alphabetic;
    padding-block: 0.3em;
    margin-block: -0.3em;
  }
  .name {
    color: var(--text-default);
    font-size: var(--text-headline);
    line-height: var(--lh-headline);
    font-weight: var(--weight-medium);
    letter-spacing: var(--track-headline);
  }
  .detail {
    color: var(--text-faint);
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
  }
  .bottom {
    gap: var(--gap-related);
    padding-top: calc(var(--space-1) * 3.5);
    box-shadow: inset 0 1px 0 var(--border-default);
    color: var(--text-muted);
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
    white-space: nowrap;
  }
  .status {
    display: inline-flex;
    align-items: center;
    gap: var(--gap-related);
    margin-right: auto;
  }
  .status > :global(.dot) {
    margin-inline-end: calc(var(--dot-size) / 2);
    transform: translateY(calc((1cap - 1ex) / 2));
  }
  .reading,
  .meta,
  .label {
    text-box: trim-both cap alphabetic;
  }
  .status--error {
    color: var(--status-error);
    font-weight: var(--weight-semibold);
  }
  .reading,
  .meta {
    color: var(--text-faint);
  }
  .reading {
    display: inline-flex;
    align-items: center;
    gap: var(--gap-related);
    min-width: 0;
  }
  .reading > span:not(.chart) {
    min-width: 0;
    overflow-x: clip;
    text-overflow: ellipsis;
    white-space: nowrap;
    text-box: trim-both cap alphabetic;
    padding-block: 0.3em;
    margin-block: -0.3em;
  }
  .reading:has(> span:not(.chart)) + .meta {
    flex-shrink: 0;
  }
  .chart {
    display: block;
    flex: 0 1 3.5rem;
    width: 3.5rem;
    min-width: 1.5rem;
    cursor: pointer;
    pointer-events: auto;
  }
  .echo {
    position: absolute;
    inset: 0;
    border-radius: inherit;
    corner-shape: inherit;
    background: color-mix(in oklab, currentColor 10%, transparent);
    opacity: 0;
    pointer-events: none;
  }
  @container (max-width: 17rem) {
    .reading:has(.chart) + .meta {
      display: none;
    }
  }
  @media not ((hover: hover) and (pointer: fine)) {
    .card--acts .top {
      padding-right: 2.5rem;
    }
  }
</style>
