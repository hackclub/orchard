<script lang="ts">
  import { untrack } from 'svelte';
  import {
    ChartArea,
    ChartBarDecreasing,
    ChartColumn,
    ChartColumnStacked,
    ChartLine,
    Layers,
    TriangleAlert
  } from 'lucide-svelte';
  import Card from '../content/Card.svelte';
  import SegmentedControl from '../forms/SegmentedControl.svelte';
  import { chartTime, isDaily, seriesColor, seriesStats, stepOf, valueAt } from './chart';
  import { appear, onLost, vanish } from './chart-motion.svelte';
  import { resize } from '../../motion/index';
  import { settleDown, swapIn, swapOut } from './list-motion';
  import SeriesTable, { type SeriesRow } from './SeriesTable.svelte';
  import TimeChart from './TimeChart.svelte';
  import TopList from './TopList.svelte';
  import type { MetricPanelMode, MetricPanelProps } from './types';

  let {
    title,
    description = undefined,
    series,
    from,
    to,
    format,
    mode = $bindable('lines'),
    modes = ['lines', 'areas', 'bars', 'top'],
    headline = undefined,
    hover = $bindable(null),
    height = 160,
    table = true,
    sum = false,
    zeroIsData = false,
    empty = 'No data in this range',
    events = [],
    findings = [],
    thresholds = [],
    bands = [],
    peaks = 0,
    sparse = false,
    onzoom = undefined,
    note = undefined,
    class: className = ''
  }: MetricPanelProps = $props();

  const MODES = [
    { value: 'lines', label: 'Lines', icon: ChartLine },
    { value: 'areas', label: 'Areas', icon: ChartArea },
    { value: 'stackedAreas', label: 'Stacked areas', icon: Layers },
    { value: 'bars', label: 'Bars', icon: ChartColumn },
    { value: 'stacked', label: 'Stacked bars', icon: ChartColumnStacked },
    { value: 'top', label: 'Top list', icon: ChartBarDecreasing }
  ];

  let emphasis = $state<string | null>(null);
  let pinned = $state<string | null>(null);

  onLost(
    () => (series.length > 1 ? series.map((item) => item.id) : []),
    (lost) => {
      if (lost(pinned)) pinned = null;
      if (lost(emphasis)) emphasis = pinned;
    }
  );

  const options = $derived(MODES.filter((item) => modes.includes(item.value as MetricPanelMode)));
  const step = $derived(stepOf(series, to - from, sparse));
  const filled = $derived(
    series.some((item) =>
      item.points.some((point) => point.y !== null && (zeroIsData || point.y !== 0))
    )
  );
  const listed = $derived(table && filled && mode !== 'top');

  $effect.pre(() => {
    void mode;
    void listed;
    untrack(() => (emphasis = pinned = null));
  });

  const painted = $derived(
    series.map((item, index) => ({
      ...item,
      color: seriesColor(item, index),
      dashed: !!item.dashed
    }))
  );
  const rows = $derived<SeriesRow[]>(
    painted
      .filter((item) => !item.projected)
      .map((item) => {
        const stats = seriesStats(item.points);
        return {
          id: item.id,
          label: item.label ?? item.id,
          color: item.color,
          dashed: item.dashed,
          avg: (sum ? stats?.sum : stats?.avg) ?? null,
          min: stats?.min ?? null,
          max: stats?.max ?? null,
          value: hover === null ? (stats?.last ?? null) : valueAt(item.points, hover, step * 0.75),
          finding: findings.find((finding) => finding.seriesId === item.id)?.label ?? null
        };
      })
  );
  const valueLabel = $derived(
    hover === null ? 'Latest' : chartTime(hover, to - from, false, isDaily(series))
  );
  const avgLabel = $derived(sum ? 'Total' : 'Average');
</script>

<Card {title} {description} class={className}>
  {#snippet actions()}
    {#if headline}
      <span class="headline headline--{headline.tone ?? 'neutral'}"
        >{#if headline.tone && headline.tone !== 'neutral'}<TriangleAlert
            size={14}
            aria-label={headline.tone === 'error' ? 'Too high' : 'High'}
          />{/if}{headline.value}</span
      >
    {/if}
    {#if options.length > 1}
      <SegmentedControl
        label="{title} chart"
        size="sm"
        iconOnly
        {options}
        value={mode}
        onchange={(next) => (mode = next as MetricPanelMode)}
      />
    {/if}
  {/snippet}
  <div class="stack" {@attach resize()}>
    <div class="view" style:min-height="{height}px">
      {#if mode === 'top'}
        <div class="ranked" style:height="{height}px" in:swapIn out:swapOut>
          <TopList
            label="{title}, {avgLabel.toLowerCase()}"
            items={rows.map((row) => ({
              id: row.id,
              label: row.label,
              color: row.color,
              value: row.avg
            }))}
            {format}
            bind:emphasis
          />
        </div>
      {:else}
        <div class="drawn" in:swapIn out:swapOut>
          <TimeChart
            series={painted}
            {from}
            {to}
            {format}
            {height}
            label={title}
            display={mode}
            legend={!table && series.length > 1}
            bind:hover
            bind:emphasis={() => emphasis, (next) => (emphasis = next ?? pinned)}
            {events}
            {findings}
            {thresholds}
            {bands}
            {peaks}
            integer={sum}
            {sparse}
            {onzoom}
          />
          {#if !filled}<p class="empty" in:appear out:vanish>{empty}</p>{/if}
        </div>
      {/if}
    </div>
    {#if listed}
      <div in:swapIn out:swapOut>
        <SeriesTable
          {rows}
          {format}
          {valueLabel}
          {avgLabel}
          label="{title} by series"
          bind:emphasis
          bind:pinned
        />
      </div>
    {/if}
    {#if note}<div class="note" {@attach settleDown}>{@render note()}</div>{/if}
  </div>
</Card>

<style>
  .stack {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: var(--gap-row);
    min-width: 0;
  }
  .stack:global([data-resizing]) {
    overflow: clip;
    overflow-clip-margin: var(--space-2);
  }
  .view {
    position: relative;
    min-width: 0;
  }
  .ranked {
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  .empty {
    position: absolute;
    inset: 0 0 var(--space-6);
    display: grid;
    place-items: center;
    margin: 0;
    color: var(--text-muted);
    font-size: var(--text-callout);
    pointer-events: none;
  }
  .headline {
    display: inline-flex;
    align-items: center;
    gap: var(--gap-hint);
    color: var(--text-default);
    transition: color var(--fade-color) var(--curve-out);
    font-size: var(--text-callout);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
    white-space: nowrap;
  }
  .headline--warning {
    color: var(--status-warning);
  }
  .headline--error {
    color: var(--status-error);
  }
  .note {
    color: var(--text-muted);
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
  }
</style>
