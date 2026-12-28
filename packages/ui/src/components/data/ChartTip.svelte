<script lang="ts" module>
  export type TipRow = {
    kind: 'series' | 'before' | 'total' | 'event' | 'note' | 'band' | 'finding' | 'cell';
    name: string;
    value?: string;
    delta?: string;
    detail?: string;
    color: string;
    strong?: boolean;
  };
</script>

<script lang="ts">
  import { appear, Follower, vanish } from './chart-motion.svelte';

  let {
    rows,
    at,
    plot,
    heading = undefined,
    aside = undefined,
    top = undefined
  }: {
    rows: TipRow[];
    at: number;
    plot: number;
    heading?: string;
    aside?: string;
    top?: number;
  } = $props();

  const GAP = 12;
  let width = $state(0);

  const target = $derived.by(() => {
    if (!width) return null;
    const wanted = at > plot / 2 ? at - GAP - width : at + GAP;
    return Math.min(Math.max(wanted, 0), Math.max(0, plot - width));
  });
  const follower = new Follower(() => target);
</script>

<div
  class="tip"
  style:top={top === undefined ? undefined : `${top}px`}
  style:max-width="min(18rem, {Math.max(96, plot)}px)"
  style:transform="translateX({follower.current ?? target ?? 0}px)"
  style:visibility={width ? undefined : 'hidden'}
  bind:offsetWidth={width}
  aria-hidden="true"
  in:appear
  out:vanish
>
  {#if heading}
    <div class="heading">
      <span>{heading}</span>{#if aside}<span class="aside">{aside}</span>{/if}
    </div>
  {/if}
  {#each rows as row, i (i)}
    <div class="row" class:row--strong={row.strong}>
      <span class="swatch swatch--{row.kind}" style:--series={row.color}></span>
      <span class="name"
        >{row.name}{#if row.detail}<span class="detail">{row.detail}</span>{/if}</span
      >
      {#if row.value}<span class="value">{row.value}</span>{/if}
      {#if row.delta}<span class="delta">{row.delta}</span>{/if}
    </div>
  {/each}
</div>

<style>
  .tip {
    position: absolute;
    top: var(--space-3);
    left: 0;
    z-index: 2;
    display: grid;
    gap: var(--space-1);
    width: max-content;
    padding: var(--space-2) var(--space-3);
    border-radius: calc(var(--radius-control-sm) * var(--corner-scale));
    corner-shape: var(--corner);
    border: 1px solid var(--border-default);
    background: var(--bg-raised);
    box-shadow: var(--shadow-floating);
    color: var(--text-muted);
    font-size: var(--text-caption);
    font-variant-numeric: tabular-nums;
    line-height: var(--lh-caption);
    pointer-events: none;
    --rond: var(--rond-data);
  }
  .heading {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 0 var(--gap-card);
    color: var(--text-default);
    font-weight: var(--weight-medium);
  }
  .aside {
    color: var(--text-muted);
    font-weight: var(--weight-regular);
  }
  .row {
    display: flex;
    align-items: baseline;
    gap: var(--gap-control);
    min-width: 0;
  }
  .row--strong {
    color: var(--text-default);
  }
  .name {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .detail {
    display: block;
    white-space: normal;
    color: var(--text-muted);
  }
  .value {
    flex-shrink: 0;
    white-space: nowrap;
    padding-left: var(--space-2);
    color: var(--text-default);
    font-weight: var(--weight-medium);
  }
  .delta {
    flex-shrink: 0;
    white-space: nowrap;
    text-align: right;
  }
  .swatch {
    flex-shrink: 0;
    align-self: flex-start;
    width: 0.5rem;
    height: 0.5rem;
    margin-top: 0.25rem;
    border-radius: 1px;
    background: var(--series);
  }
  .swatch--series,
  .swatch--before,
  .swatch--total {
    width: 0.75rem;
    height: 2px;
    margin-top: 0.4375rem;
  }
  .swatch--before {
    background: repeating-linear-gradient(90deg, var(--series) 0 2px, transparent 2px 5px);
  }
  .swatch--total {
    background: none;
  }
  .swatch--event {
    scale: 0.75;
    rotate: 45deg;
  }
  .swatch--note {
    border-radius: 50%;
  }
  .swatch--finding {
    border-radius: 50%;
    background: none;
    box-shadow: inset 0 0 0 1.5px var(--series);
  }
</style>
