<script lang="ts">
  import ProgressTrack from '../content/ProgressTrack.svelte';
  import Skeleton from '../content/Skeleton.svelte';
  import { swap } from '../content/swap.svelte';
  import { capacityTone } from '../data/capacity';
  import { fullText } from '../forms/internal/clipped';
  import Sparkline from '../data/Sparkline.svelte';
  import Button from '../forms/Button.svelte';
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
    chartHeight = 48,
    meter = undefined,
    status = 'ready',
    onretry = undefined,
    asOf = undefined,
    missing = 'No data yet',
    failed = undefined,
    warnAt = 0.8,
    errorAt = 0.9,
    class: className = ''
  }: StatGroupProps = $props();

  const loading = $derived(status === 'loading');
  const broken = $derived(status === 'error');
  const stale = $derived(status === 'stale');
  const shaped = $derived(items.some((item) => item.meter != null || item.trend));
  const sentence = $derived(failed ?? `Couldn't load ${label.toLowerCase()}`);
  const note = $derived(stale && asOf ? `as of ${asOf}` : detail);

  const level = $derived(
    meter == null ? 'neutral' : tone !== 'neutral' ? tone : capacityTone(meter, warnAt, errorAt)
  );

  function toneOf(item: StatItem): StatTone {
    if (item.tone) return item.tone;
    return item.meter == null ? 'neutral' : capacityTone(item.meter, warnAt, errorAt);
  }
</script>

<div
  class="stats stats--{size} stats--{layout} {className}"
  class:stats--shaped={shaped}
  class:stats--stale={stale}
  role="group"
  aria-label={label}
  aria-busy={loading}
>
  <div class="lead">
    <span class="label" data-truncates {@attach fullText}>{label}</span>
    {#if loading}
      <Skeleton class="bone"><span class="line"><span class="value">00.0</span></span></Skeleton>
    {:else if broken}
      <span class="line" role="alert"><span class="none">{sentence}</span></span>
    {:else if value === null}
      <span class="line"><span class="none">{missing}</span></span>
    {:else}
      <span class="line">
        <span class="value" {@attach swap(() => value)}>{value}</span>
        {#if unit}<span class="unit">{unit}</span>{/if}
      </span>
    {/if}
    {#if note && !loading && !broken && value !== null}
      <span
        class="detail detail--{stale ? 'neutral' : tone}"
        data-truncates
        {@attach fullText}
        {@attach swap(() => note)}>{note}</span
      >
    {/if}
  </div>
  {#if chart}
    <div class="chart" style:min-height="{chartHeight}px">
      {#if loading}
        <Skeleton height="{chartHeight}px" rounded="var(--radius-row)" />
      {:else if broken}
        {#if onretry}<Button size="sm" onclick={onretry}>Try again</Button>{/if}
      {:else if value !== null}
        {@render chart()}
      {/if}
    </div>
  {:else if meter != null && !broken}
    <div class="gauge" aria-hidden="true">
      {#if loading}
        <Skeleton height="0.25rem" />
      {:else if value !== null}
        <ProgressTrack value={meter} tone={stale ? 'idle' : level} />
      {/if}
    </div>
  {:else if broken && onretry}
    <div class="retry"><Button size="sm" onclick={onretry}>Try again</Button></div>
  {/if}
  {#if items.length}
    <dl class="items">
      {#each items as item (item.label)}
        {@const state = stale ? 'neutral' : toneOf(item)}
        {@const absent = broken || item.value === null}
        <div class="item">
          <dt class="name" data-truncates {@attach fullText}>{item.label}</dt>
          <dd class="amount amount--{state}">
            {#if loading}
              <Skeleton><span class="figure">00.0</span></Skeleton>
            {:else if broken}
              <span class="none">Not available</span>
            {:else if item.value === null}
              <span class="none">{item.missing ?? missing}</span>
            {:else}
              <span class="figure" {@attach swap(() => item.value)}>{item.value}</span>
              {#if item.unit}<span class="unit">{item.unit}</span>{/if}
            {/if}
          </dd>
          {#if shaped}
            <span class="shape" aria-hidden="true">
              {#if loading || absent}
                <span></span>
              {:else if item.meter != null}
                <ProgressTrack value={item.meter} tone={stale ? 'idle' : state} />
              {:else if item.trend}
                <Sparkline values={item.trend} height={16} tone={state} />
              {/if}
            </span>
          {/if}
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
    gap: var(--gap-hint);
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
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0 var(--gap-hint);
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .value {
    color: var(--text-default);
    font-size: var(--text-metric);
    line-height: var(--lh-metric);
    font-weight: var(--wt-metric);
    letter-spacing: var(--track-metric);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
    min-width: 0;
    transition: color var(--fade-color) var(--curve-out);
  }
  .stats--hero .value {
    font-size: var(--text-display);
    line-height: var(--lh-display);
    letter-spacing: var(--track-display);
  }
  .stats--stale .value,
  .stats--stale .figure {
    color: var(--text-muted);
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
    line-height: var(--lh-display);
  }
  .detail {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--text-muted);
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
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
    display: grid;
    align-items: center;
    justify-items: stretch;
    min-width: 0;
  }
  .gauge {
    display: grid;
    align-items: center;
    min-height: 0.5rem;
    min-width: 0;
    --track-height: 0.25rem;
  }
  .chart > :global(.button),
  .retry > :global(*) {
    justify-self: start;
    width: fit-content;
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
    grid-auto-flow: dense;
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
    grid-column: 2;
    grid-row: 1;
    min-width: 0;
    --track-height: 0.25rem;
  }
  .stats--shaped .amount {
    grid-column: 3;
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
  @container stats (width < 17rem) {
    .stats--rows.stats--shaped .items {
      grid-template-columns: minmax(0, 1fr) auto;
    }
    .stats--rows.stats--shaped .item {
      padding-block: var(--space-2);
      row-gap: var(--space-2);
    }
    .stats--rows.stats--shaped .amount {
      grid-column: 2;
    }
    .stats--rows .shape {
      grid-column: 1 / -1;
      grid-row: 2;
    }
    .stats--rows .shape:empty,
    .stats--rows .shape:has(> span:only-child:empty) {
      display: none;
    }
  }
  .stats :global(.bone) {
    width: fit-content;
  }
</style>
