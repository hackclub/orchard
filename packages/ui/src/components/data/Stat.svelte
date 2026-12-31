<script lang="ts">
  import Metric from '../content/Metric.svelte';
  import Bone from '../content/Bone.svelte';
  import Skeleton from '../content/Skeleton.svelte';
  import { CHART_MASKS } from './chart-masks';
  import {
    AGGREGATES,
    aggregate as aggregated,
    aggregateLabel,
    comparedOffset,
    covered,
    gatheredFigures,
    keptFigures,
    lined,
    offsetOf,
    repeats,
    valuesOf,
    within,
    type Figures
  } from './chart-data';
  import { SERIES_COLORS, stepOf, valueAt } from './chart';
  import { chartLink, Hold } from './chart-link.svelte';
  import DeltaChip from './DeltaChip.svelte';
  import Dropdown from '../overlays/Dropdown.svelte';
  import Sparkline from './Sparkline.svelte';
  import type { ChartAggregate, StatProps } from './types';

  let {
    label,
    points: given,
    format,
    unit = undefined,
    aggregate = $bindable('last'),
    aggregates = [],
    previous: earlier = undefined,
    offset: apart = undefined,
    compareLabel = 'previous period',
    better = 'neither',
    thresholds = [],
    chart = 'area',
    hover = $bindable(null),
    status = 'ready',
    class: className = ''
  }: StatProps = $props();

  const MOST = 60;
  const link = chartLink();
  const key = () => `${link?.turn} ${label}`;
  const whole = $derived(link?.whole ?? { from: -Infinity, to: Infinity });
  const stale = (old: Figures, now: Figures) =>
    repeats(valuesOf([{ id: '', points: old.points }]), valuesOf([{ id: '', points: now.points }]));
  const source = new Hold<Figures>(
    () => link?.paused ?? false,
    () => ({
      points: given,
      previous: earlier,
      offset: apart ?? comparedOffset(earlier, link?.compare, link?.whole)
    }),
    { key, data: ({ points }) => points, stale }
  );
  const zoom = $derived(link?.zoom);
  const drawing = new Hold<Figures>(
    () => link?.reading ?? false,
    () => source.current,
    {
      key,
      data: ({ points }) => points,
      stale,
      extend: (kept, now) => keptFigures(kept, now, whole),
      gather: (seen, now) => gatheredFigures(seen, now, whole)
    }
  );
  const all = $derived(drawing.current.points);
  const earlierAll = $derived(drawing.current.previous);
  const offset = $derived(offsetOf(drawing.current) ?? 0);
  const points = $derived(zoom ? within(all, zoom.from, zoom.to) : all);
  const previous = $derived(
    zoom && earlierAll ? within(earlierAll, zoom.from - offset, zoom.to - offset) : earlierAll
  );
  const at = $derived(link ? link.hover : hover);
  const step = $derived(
    stepOf(
      [all, earlierAll ?? []].map((points, i) => ({ id: `${i}`, points })),
      covered(all, 0),
      false
    )
  );
  const spanOf = (each: typeof points) => (zoom ? zoom.to - zoom.from : covered(each, step));
  const nearAt = (all: typeof points, t: number) =>
    aggregated([{ x: t, y: valueAt(all, t, step * 0.75) }], aggregate, step);
  const picked = $derived(at === null ? null : nearAt(points, at));
  const value = $derived(at === null ? aggregated(points, aggregate, spanOf(points)) : picked);
  const before = $derived.by(() => {
    if (!previous?.length) return null;
    if (at === null) return aggregated(previous, aggregate, spanOf(previous));
    if (picked === null) return null;
    return nearAt(previous, at - offset);
  });
  const tone = $derived.by(() => {
    if (value === null) return 'neutral' as const;
    const over = thresholds
      .filter((limit) => value >= limit.value)
      .sort((a, b) => b.value - a.value)[0];
    return over?.tone ?? ('neutral' as const);
  });
  const limit = $derived(thresholds.find((item) => item.tone === tone));

  const buckets = $derived.by(() => {
    const size = Math.max(1, Math.ceil(points.length / MOST));
    const every = (all: typeof points) =>
      Array.from({ length: Math.ceil(all.length / size) }, (_, i) =>
        aggregated(all.slice(i * size, (i + 1) * size), aggregate === 'max' ? 'max' : 'avg')
      );
    const before = lined({ points, previous }, offset, step);
    return { now: every(points), before: before && every(before) };
  });
</script>

<div class="stat stat--{tone} {className}" aria-busy={status === 'loading' || undefined}>
  {#if status === 'loading'}
    <Metric {label} value={'\u00a0'} />
    <div class="wait"><Skeleton height="1.25rem" width="5rem" rounded="var(--radius-pill)" /></div>
  {:else}
    <Metric
      {label}
      value={value === null ? '–' : format(value)}
      unit={value === null ? '' : unit}
    />
  {/if}
  <div class="side">
    {#if before !== null && status !== 'loading'}
      <DeltaChip {value} previous={before} {format} {better} label={compareLabel} />
    {/if}
  </div>
  {#if aggregates.length > 1}
    <div class="pick">
      <Dropdown
        size="sm"
        ariaLabel="{label}, how to sum up"
        value={aggregate}
        options={AGGREGATES.filter((item) => aggregates.includes(item.value)).map((item) => ({
          ...item
        }))}
        onchange={(next) => (aggregate = next as ChartAggregate)}
      />
    </div>
  {/if}
  {#if limit}<span class="spoken">{limit.label}</span>{/if}
  {#if chart !== 'none'}
    <div class="chart">
      {#if status === 'loading'}
        <Bone
          width="100%"
          height="40px"
          radius="0"
          shape="round"
          mask={CHART_MASKS[chart === 'area' || chart === 'line' ? 'area' : 'bars']}
        />
      {:else}
        <Sparkline
          values={buckets.now}
          previous={buckets.before}
          variant={chart}
          height={40}
          {tone}
          color={tone === 'neutral' ? SERIES_COLORS[0] : undefined}
          label="{label}, {aggregateLabel(aggregate).toLowerCase()}"
          {format}
        />
      {/if}
    </div>
  {/if}
</div>

<style>
  .stat {
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: var(--space-2) var(--gap-card);
    align-items: end;
    min-width: 0;
  }
  .stat--warning :global(.metric .value) {
    color: var(--status-warning);
  }
  .stat--error :global(.metric .value) {
    color: var(--status-error);
  }
  .pick {
    display: flex;
    justify-self: start;
  }
  .side {
    display: flex;
    align-items: center;
    height: 1.75rem;
  }
  .wait {
    position: absolute;
    top: 1.5rem;
    left: 0;
  }
  .pick,
  .chart {
    grid-column: 1 / -1;
    min-width: 0;
  }
  .spoken {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
</style>
