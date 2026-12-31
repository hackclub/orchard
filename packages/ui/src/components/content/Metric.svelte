<script lang="ts">
  import type { MetricProps } from '../../contracts';
  import NumberRoll from './NumberRoll.svelte';
  import { fullText } from '../forms/internal/clipped';
  import { swap } from './swap.svelte';
  import { tip } from '../overlays/tip.svelte';

  let {
    label,
    value,
    unit = undefined,
    detail = undefined,
    tone = 'neutral',
    chart = undefined,
    roll = false,
    stretch = false,
    nowrap = false,
    size = 'md',
    tooltip = undefined,
    class: className = ''
  }: MetricProps = $props();
</script>

<div
  class="metric metric--{size} {className}"
  class:metric--stretch={stretch}
  class:metric--nowrap={nowrap}
  {@attach tip(() => tooltip)}
>
  <span class="label" {@attach !tooltip && fullText}>{label}</span>
  <span class="value-line">
    {#if roll}
      <span class="value"><NumberRoll value={String(value)} /></span>
    {:else}
      <span class="value" {@attach swap(() => value)}>{value}</span>
    {/if}
    {#if unit}<span class="unit">{unit}</span>{/if}
  </span>
  {#if detail}<span
      class="detail detail--{tone}"
      {@attach !tooltip && fullText}
      {@attach swap(() => detail)}>{detail}</span
    >{/if}
  {#if chart}<div class="chart">{@render chart()}</div>{/if}
</div>

<style>
  .metric {
    display: flex;
    flex-direction: column;
    gap: var(--gap-hint);
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .label {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
    color: var(--text-muted);
  }
  .value-line {
    display: flex;
    align-items: baseline;
    gap: var(--gap-hint);
    flex-wrap: wrap;
    row-gap: 0;
  }
  .metric--nowrap .value-line {
    flex-wrap: nowrap;
    white-space: nowrap;
  }
  .value {
    font-size: var(--text-metric);
    line-height: var(--lh-metric);
    font-weight: var(--wt-metric);
    letter-spacing: var(--track-metric);
    color: var(--text-default);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
  }
  .metric--sm .value {
    font-size: var(--text-title-3);
    line-height: var(--lh-title-3);
    letter-spacing: var(--track-title-3);
  }
  .metric--sm .detail {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .unit {
    font-size: var(--text-callout);
    color: var(--text-muted);
  }
  .detail {
    font-size: var(--text-footnote);
    line-height: var(--lh-footnote);
    color: var(--text-muted);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
    transition: color var(--fade-color) var(--curve-out);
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
    margin-top: var(--space-2);
  }
  .metric--stretch {
    height: 100%;
  }
  .metric--stretch .chart {
    margin-top: auto;
    padding-top: var(--space-2);
  }
  .metric:not(.metric--sm) .detail {
    display: -webkit-box;
    overflow: hidden;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
  }
  :is(.value, .unit) {
    min-width: 0;
  }
</style>
