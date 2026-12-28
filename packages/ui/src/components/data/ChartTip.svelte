<script lang="ts" module>
  export type TipRow = {
    kind: 'series' | 'event' | 'band' | 'finding';
    name: string;
    value?: string;
    detail?: string;
    color: string;
    strong?: boolean;
  };
</script>

<script lang="ts">
  import { appear, Follower, vanish } from './chart-motion.svelte';

  let { rows, at, plot }: { rows: TipRow[]; at: number; plot: number } = $props();

  const GAP = 12;
  let width = $state(0);

  const room = $derived(Math.max(96, plot / 2 - GAP));
  const target = $derived.by(() => {
    if (!width) return null;
    const wanted = at > plot / 2 ? at - GAP - width : at + GAP;
    return Math.min(Math.max(wanted, 0), Math.max(0, plot - width));
  });
  const follower = new Follower(() => target);
</script>

<div
  class="tip"
  data-material="regular"
  style:max-width="min(18rem, {room}px)"
  style:transform="translateX({follower.current ?? target ?? 0}px)"
  style:visibility={width ? undefined : 'hidden'}
  bind:offsetWidth={width}
  aria-hidden="true"
  in:appear
  out:vanish
>
  {#each rows as row, i (i)}
    <div class="row" class:row--strong={row.strong}>
      <span class="swatch swatch--{row.kind}" style:--series={row.color}></span>
      <span class="name"
        >{row.name}{#if row.detail}<span class="detail">{row.detail}</span>{/if}</span
      >
      {#if row.value}<span class="value">{row.value}</span>{/if}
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
    box-shadow: var(--shadow-floating);
    color: var(--material-text-muted);
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
    pointer-events: none;
  }
  .row {
    display: flex;
    align-items: baseline;
    gap: var(--gap-control);
    min-width: 0;
  }
  .row--strong {
    color: var(--material-text);
  }
  .name {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .detail {
    display: block;
    color: var(--material-text-muted);
  }
  .value {
    flex-shrink: 0;
    padding-left: var(--space-2);
    color: var(--material-text);
    font-weight: var(--weight-medium);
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
  .swatch--series {
    width: 0.75rem;
    height: 2px;
    margin-top: 0.4375rem;
  }
  .swatch--event {
    scale: 0.75;
    rotate: 45deg;
  }
  .swatch--finding {
    border-radius: 50%;
    background: none;
    box-shadow: inset 0 0 0 1.5px var(--series);
  }
</style>
