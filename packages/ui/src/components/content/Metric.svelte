<script lang="ts">
  import type { MetricProps } from '../../contracts';
  import NumberRoll from './NumberRoll.svelte';

  let {
    label,
    value,
    unit = undefined,
    detail = undefined,
    tone = 'neutral',
    chart = undefined,
    roll = false,
    stretch = false,
    size = 'md',
    tooltip = undefined,
    class: className = ''
  }: MetricProps = $props();

  const full = (text: string) => (!tooltip && text.length > 32 ? text : undefined);
</script>

<div class="metric metric--{size} {className}" class:metric--stretch={stretch} title={tooltip}>
  <span class="label" title={full(label)}>{label}</span>
  <span class="value-line">
    <span class="value"
      >{#if roll}<NumberRoll value={String(value)} />{:else}{value}{/if}</span
    >
    {#if unit}<span class="unit">{unit}</span>{/if}
  </span>
  {#if detail}<span class="detail detail--{tone}" title={full(detail)}>{detail}</span>{/if}
  {#if chart}<div class="chart">{@render chart()}</div>{/if}
</div>

<style>
  .metric {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .label {
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
    color: var(--text-muted);
  }
  .value-line {
    display: flex;
    align-items: baseline;
    gap: 0.25rem;
    flex-wrap: wrap;
    row-gap: 0;
  }
  .value {
    font-size: var(--text-title-2);
    line-height: var(--lh-title-2);
    font-weight: var(--weight-semibold);
    letter-spacing: -0.014em;
    color: var(--text-default);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
  }
  .metric--sm .value {
    font-size: var(--text-title-3);
    line-height: var(--lh-title-3);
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
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
    color: var(--text-muted);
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
    margin-top: 0.5rem;
  }
  .metric--stretch {
    height: 100%;
  }
  .metric--stretch .chart {
    margin-top: auto;
    padding-top: 0.5rem;
  }
  .label,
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
