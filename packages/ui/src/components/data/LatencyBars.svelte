<script lang="ts">
  import { reflow } from '../../motion/index';
  import { tip } from '../overlays/tip.svelte';
  import { LATENCY_BANDS, formatLatency, latencyBands, latencyPeak, tickRoom } from './latency';
  import { arriveRow, departRow } from './list-motion';
  import type { LatencyBarsProps } from './types';

  let { items, label, format = formatLatency, class: className = '' }: LatencyBarsProps = $props();

  let width = $state(480);
  const ranked = $derived([...items].sort((a, b) => b.p95 - a.p95));
  const peak = $derived(latencyPeak(items));
  const spoken = (row: LatencyBarsProps['items'][number]) =>
    LATENCY_BANDS.map(({ id }) => `${id} ${format(row[id])}`).join(', ');
</script>

<div class="latency {className}">
  <ul class="legend" aria-hidden="true">
    {#each LATENCY_BANDS as band (band.id)}
      <li><span class="swatch swatch--{band.id}"></span>{band.label}</li>
    {/each}
  </ul>
  <ul class="rows" aria-label={label} bind:clientWidth={width} {@attach reflow()}>
    {#each ranked as row (row.id)}
      {@const apart = tickRoom(row, peak, width)}
      <li class="row" in:arriveRow out:departRow>
        <div class="head">
          <span class="name" data-allow-clip {@attach tip(() => row.label)}>{row.label}</span>
          <span class="values">
            {#each LATENCY_BANDS as { id } (id)}
              <span class="value"><span class="key">{id}</span> {format(row[id])}</span>
            {/each}
          </span>
        </div>
        <div class="plot" aria-hidden="true" {@attach tip(() => spoken(row))}>
          <div class="track">
            {#each latencyBands(row, peak) as band (band.id)}
              {#if band.share > 0}
                <span
                  class="band band--{band.id}"
                  style:--from="{band.from * 100}%"
                  style:--share="{band.share * 100}%"
                ></span>
              {/if}
            {/each}
          </div>
          <div class="ticks">
            <span
              class="tick"
              class:tick--end={row.p50 / peak > 0.8}
              style:--at="{(row.p50 / peak) * 100}%"
              >p50{#if !apart}{' '}and p95{/if}</span
            >
            {#if apart}
              <span
                class="tick"
                class:tick--end={row.p95 / peak > 0.8}
                style:--at="{(row.p95 / peak) * 100}%">p95</span
              >
            {/if}
          </div>
        </div>
      </li>
    {/each}
  </ul>
</div>

<style>
  .latency {
    container: latency / inline-size;
    display: flex;
    flex-direction: column;
    gap: var(--gap-row);
    width: 100%;
    min-width: 0;
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
  }
  .legend,
  .rows {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .legend {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1) var(--space-4);
    color: var(--text-muted);
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
  }
  .legend li {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    white-space: nowrap;
  }
  .swatch {
    width: 10px;
    height: 10px;
    border-radius: var(--radius-floor);
    background: var(--band);
  }
  .swatch--p50,
  .band--p50 {
    --band: var(--latency-1);
  }
  .swatch--p90,
  .band--p90 {
    --band: var(--latency-2);
  }
  .swatch--p95,
  .band--p95 {
    --band: var(--latency-3);
  }
  .swatch--max,
  .band--max {
    --band: var(--latency-4);
  }
  .rows {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
  }
  .row {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    min-width: 0;
  }
  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 0 var(--space-4);
    min-width: 0;
  }
  .name {
    flex: 1 1 10rem;
    min-width: 0;
    overflow-x: clip;
    color: var(--text-default);
    font-weight: var(--weight-medium);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .values {
    display: flex;
    flex-wrap: wrap;
    gap: 0 var(--space-3);
    color: var(--text-default);
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
  }
  .value {
    white-space: nowrap;
  }
  .key,
  .tick {
    color: var(--text-muted);
  }
  .track {
    position: relative;
    height: 10px;
    overflow: hidden;
    border-radius: var(--radius-mark-sm);
    background: var(--fill-soft);
  }
  .band {
    position: absolute;
    inset-block: 0;
    left: var(--from);
    width: max(2px, calc(var(--share) - 1px));
    background: var(--band);
    transition:
      left calc(var(--spring-glide-duration) * var(--motion-move)) var(--spring-glide),
      width calc(var(--spring-glide-duration) * var(--motion-move)) var(--spring-glide);
  }
  .ticks {
    position: relative;
    height: var(--lh-micro);
    margin-top: 2px;
    font-size: var(--text-micro);
    line-height: var(--lh-micro);
  }
  .tick {
    position: absolute;
    left: var(--at);
    white-space: nowrap;
  }
  .tick--end {
    right: calc(100% - var(--at));
    left: auto;
  }
  @container latency (width < 20rem) {
    .values {
      flex-basis: 100%;
      justify-content: space-between;
    }
    .value {
      display: flex;
      flex-direction: column;
    }
  }
</style>
