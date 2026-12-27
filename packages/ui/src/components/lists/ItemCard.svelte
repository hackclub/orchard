<script lang="ts">
  import StatusDot from '../content/StatusDot.svelte';
  import HoverActions from './HoverActions.svelte';
  import ItemTile from './ItemTile.svelte';
  import { echo } from './motion.svelte';
  import { splitActions } from './split';
  import type { ItemCardProps } from './types';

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
  class:card--interactive={!!href || !!onclick}
  class:card--acts={count > 0}
  style:--count={count}
  aria-label={name}
>
  {#if href}
    <a class="hit" {href} {onclick} aria-label={name} bind:this={hit}></a>
  {:else if onclick}
    <button type="button" class="hit" {onclick} aria-label={name} bind:this={hit}></button>
  {/if}
  <div class="top">
    <ItemTile {icon} {image} size="lg" />
    <div class="text">
      <span class="name" data-allow-clip title={name}>{name}</span>
      {#if detail}<span class="detail" data-allow-clip title={detail}>{detail}</span>{/if}
    </div>
  </div>
  <HoverActions {actions} {menu} label="Actions for {name}" />
  <div class="bottom">
    <span class="status" class:status--error={status.kind === 'error'}>
      <StatusDot meta={status} size={8} />
      <span class="label">{status.label}</span>
    </span>
    {#if chart || value}
      <span class="reading">
        {#if chart}<span class="chart" {@attach openCard}>{@render chart()}</span>{/if}
        {#if value}<span>{value}</span>{/if}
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
    --hover-actions-top: 1.5rem;
    --hover-actions-right: 1rem;
    position: relative;
    container-type: inline-size;
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    min-width: 0;
    padding: 1rem;
    border-radius: calc(var(--item-r, var(--radius-card)) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-raised);
    box-shadow: var(--shadow-raised);
    transition: transform var(--spring-glide-duration) var(--spring-glide);
  }
  .card::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: inherit;
    corner-shape: inherit;
    box-shadow: var(--shadow-floating);
    opacity: 0;
    pointer-events: none;
    transition: opacity var(--dur-base) ease;
  }
  .card--interactive:is(:hover, :has(:focus-visible), :has(:global([aria-expanded='true']))) {
    transform: translateY(-1px);
  }
  .card--interactive:is(
      :hover,
      :has(:focus-visible),
      :has(:global([aria-expanded='true']))
    )::after {
    opacity: 1;
  }
  .card--interactive:has(.hit:active) {
    transform: scale(0.99);
    transition: transform var(--spring-press-duration) var(--spring-press);
  }
  :global(html.motion-reduce) .card.card--interactive {
    transform: none;
  }
  @media (prefers-reduced-motion: reduce) {
    :global(html:not(.motion-full)) .card.card--interactive {
      transform: none;
    }
  }
  .hit {
    position: absolute;
    inset: 0;
    padding: 0;
    border: none;
    border-radius: inherit;
    corner-shape: inherit;
    background: none;
    cursor: pointer;
  }
  .hit:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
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
    gap: 0.75rem;
  }
  .text {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
  }
  @media (hover: hover) {
    .card--acts:is(:hover, :has(:focus-visible), :has(:global([aria-expanded='true']))) .text {
      --clear: calc(var(--count) * 2rem);
      mask-image: linear-gradient(
        90deg,
        black calc(100% - var(--clear) - 1.5rem),
        transparent calc(100% - var(--clear))
      );
    }
  }
  .name,
  .detail {
    overflow-x: clip;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .name {
    color: var(--text-default);
    font-size: var(--text-headline);
    line-height: var(--lh-headline);
    font-weight: var(--weight-medium);
    letter-spacing: -0.01em;
  }
  .detail {
    color: var(--text-muted);
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
  }
  .bottom {
    gap: 0.75rem;
    padding-top: 0.75rem;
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
    gap: 0.5rem;
    margin-right: auto;
  }
  .status--error {
    color: var(--status-error);
    font-weight: var(--weight-semibold);
  }
  .reading {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
  }
  .chart {
    display: block;
    width: 3.5rem;
    cursor: pointer;
    pointer-events: auto;
  }
  .echo {
    position: absolute;
    inset: 0;
    border-radius: inherit;
    corner-shape: inherit;
    box-shadow: 0 0 0 1.5px currentColor;
    opacity: 0;
    pointer-events: none;
  }
  @container (max-width: 17rem) {
    .reading:has(.chart) + .meta {
      display: none;
    }
  }
  @media (hover: none) {
    .card--acts .top {
      padding-right: 2.5rem;
    }
  }
</style>
