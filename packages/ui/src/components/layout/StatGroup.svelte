<script lang="ts">
  import ProgressTrack from '../content/ProgressTrack.svelte';
  import Skeleton from '../content/Skeleton.svelte';
  import { swap } from '../content/swap.svelte';
  import Sparkline from '../data/Sparkline.svelte';
  import { meterTone } from './stat';
  import type { StatGroupProps, StatItem, StatTone } from './types';

  let {
    label,
    value,
    unit = undefined,
    detail = undefined,
    tone = 'neutral',
    size = 'lead',
    layout = 'rows',
    items = [],
    chart = undefined,
    loading = false,
    missing = 'No data yet',
    warnAt = 0.7,
    errorAt = 0.9,
    class: className = ''
  }: StatGroupProps = $props();

  const shaped = $derived(items.some((item) => item.meter != null || item.trend));

  function toneOf(item: StatItem): StatTone {
    if (item.tone) return item.tone;
    return item.meter == null ? 'neutral' : meterTone(item.meter, warnAt, errorAt);
  }
</script>

<div
  class="stats stats--{size} stats--{layout} {className}"
  class:stats--shaped={shaped}
  role="group"
  aria-label={label}
  aria-busy={loading}
>
  <div class="lead">
    <span class="label">{label}</span>
    {#if loading}
      <Skeleton class="bone"><span class="line"><span class="value">00.0</span></span></Skeleton>
    {:else if value === null}
      <span class="line"><span class="none">{missing}</span></span>
    {:else}
      <span class="line">
        <span class="value" {@attach swap(() => value)}>{value}</span>
        {#if unit}<span class="unit">{unit}</span>{/if}
      </span>
    {/if}
    {#if detail && !loading && value !== null}
      <span class="detail detail--{tone}" {@attach swap(() => detail)}>{detail}</span>
    {/if}
  </div>
  {#if chart}<div class="chart">{@render chart()}</div>{/if}
  {#if items.length}
    <dl class="items">
      {#each items as item (item.label)}
        {@const state = toneOf(item)}
        <div class="item">
          <dt class="name">{item.label}</dt>
          {#if shaped}
            <span class="shape" aria-hidden="true">
              {#if loading || item.value === null}
                <span></span>
              {:else if item.meter != null}
                <ProgressTrack value={item.meter} tone={state} />
              {:else if item.trend}
                <Sparkline values={item.trend} height={16} tone={state} />
              {/if}
            </span>
          {/if}
          <dd class="amount amount--{state}">
            {#if loading}
              <Skeleton><span class="figure">00.0</span></Skeleton>
            {:else if item.value === null}
              <span class="none">Not available</span>
            {:else}
              <span class="figure" {@attach swap(() => item.value)}>{item.value}</span>
              {#if item.unit}<span class="unit">{item.unit}</span>{/if}
            {/if}
          </dd>
        </div>
      {/each}
    </dl>
  {/if}
</div>

<style>
  .stats {
    container: stats / inline-size;
    display: flex;
    flex-direction: column;
    gap: var(--gap-row);
    min-width: 0;
  }
  .lead {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .label {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--text-muted);
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
  }
  .line {
    display: flex;
    align-items: baseline;
    gap: var(--gap-hint);
    min-width: 0;
    white-space: nowrap;
  }
  .value {
    color: var(--text-default);
    font-size: var(--text-title-2);
    line-height: var(--lh-title-2);
    font-weight: var(--weight-semibold);
    letter-spacing: var(--track-title);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
  }
  .stats--hero .value {
    font-size: 2rem;
    line-height: 2.5rem;
  }
  .unit {
    color: var(--text-muted);
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
    font-weight: var(--weight-regular);
  }
  .none {
    color: var(--text-muted);
    font-size: var(--text-callout);
    line-height: var(--lh-title-2);
  }
  .stats--hero .lead .none {
    line-height: 2.5rem;
  }
  .detail {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--text-muted);
    font-size: var(--text-footnote);
    line-height: var(--lh-footnote);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
  }
  .detail--success {
    color: var(--status-success);
  }
  .detail--warning {
    color: var(--status-warning);
  }
  .detail--error {
    color: var(--status-error);
  }
  .chart {
    min-width: 0;
  }
  .items {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    margin: 0;
    min-width: 0;
  }
  .stats--shaped .items {
    grid-template-columns: minmax(0, 1fr) minmax(3rem, 6rem) auto;
  }
  .item {
    display: grid;
    grid-column: 1 / -1;
    grid-template-columns: subgrid;
    align-items: center;
    column-gap: var(--gap-row);
    min-height: 2rem;
    border-top: var(--hairline) solid var(--border-default);
  }
  .name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--text-muted);
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
  }
  .shape {
    display: block;
    min-width: 0;
    --track-height: 0.25rem;
  }
  .amount {
    display: flex;
    align-items: baseline;
    justify-content: flex-end;
    gap: var(--gap-hint);
    margin: 0;
    white-space: nowrap;
    color: var(--text-muted);
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
  }
  .figure {
    font-weight: var(--weight-medium);
  }
  .amount--warning .figure {
    color: var(--status-warning);
  }
  .amount--error .figure {
    color: var(--status-error);
  }
  .amount--success .figure {
    color: var(--status-success);
  }
  .stats--columns .items {
    display: flex;
    flex-wrap: wrap;
    gap: var(--gap-row) var(--gap-group);
  }
  .stats--columns .item {
    display: flex;
    flex: 1 1 6rem;
    flex-direction: column;
    align-items: stretch;
    gap: var(--gap-hint);
    min-width: 0;
    min-height: 0;
    padding-top: var(--gap-row);
  }
  .stats--columns .name {
    order: 0;
  }
  .stats--columns .amount {
    order: 1;
    justify-content: flex-start;
  }
  .stats--columns .shape {
    order: 2;
  }
  .stats :global(.bone) {
    width: fit-content;
  }
</style>
