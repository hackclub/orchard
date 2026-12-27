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
  let { rows, at, plot }: { rows: TipRow[]; at: number; plot: number } = $props();

  const GAP = 10;
  const left = $derived(at > plot / 2);
  const room = $derived(Math.max(96, (left ? at : plot - at) - GAP));
</script>

<div
  class="tip"
  class:tip--left={left}
  style:left="{left ? at - GAP : at + GAP}px"
  style:max-width="min(18rem, {room}px)"
  aria-hidden="true"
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
    top: 0.75rem;
    z-index: 2;
    display: grid;
    gap: 0.25rem;
    width: max-content;
    padding: 0.5rem 0.625rem;
    border-radius: calc(var(--radius-control) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-raised);
    box-shadow: var(--shadow-floating);
    color: var(--text-muted);
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
    pointer-events: none;
  }
  .tip--left {
    translate: -100% 0;
  }
  .row {
    display: flex;
    align-items: baseline;
    gap: 0.375rem;
    min-width: 0;
  }
  .row--strong {
    color: var(--text-default);
  }
  .name {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .detail {
    display: block;
    color: var(--text-muted);
  }
  .value {
    flex-shrink: 0;
    padding-left: 0.5rem;
    color: var(--text-default);
    font-weight: var(--weight-medium);
  }
  .swatch {
    flex-shrink: 0;
    align-self: flex-start;
    width: 0.5rem;
    height: 0.5rem;
    margin-top: 0.25rem;
    background: var(--series);
  }
  .swatch--series {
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
