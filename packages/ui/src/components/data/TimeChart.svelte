<script lang="ts">
  import {
    areaBetween,
    chartTime,
    curve,
    emptySpans,
    isDaily,
    nearestPoint,
    peaksOf,
    runsOf,
    seriesColor,
    seriesDashed,
    stepOf,
    timeTicks,
    valueAt,
    valueScale,
    type Spot
  } from './chart';
  import { chartAxis } from './chart-axis.svelte';
  import ChartTip, { type TipRow } from './ChartTip.svelte';
  import type { TimeChartProps } from './types';

  let {
    series,
    from,
    to,
    label,
    format,
    display = 'lines',
    height = 200,
    legend = undefined,
    hover = $bindable(null),
    emphasis = $bindable(null),
    events = [],
    findings = [],
    thresholds = [],
    bands = [],
    peaks = 0,
    integer = false,
    sparse = false,
    onzoom = undefined,
    class: className = ''
  }: TimeChartProps = $props();

  const uid = $props.id();
  const TOP = 12;
  const AXIS = 24;
  const GAP = 10;
  const LEAST_ZOOM = 12;
  const NEAR = 6;
  const MOST_READINGS = 5;
  const EVENT_COLORS = {
    deploy: 'var(--status-deploy-solid)',
    error: 'var(--status-error-solid)',
    warning: 'var(--status-warning-solid)',
    neutral: 'var(--neutral-8)'
  };

  let width = $state(0);
  let charWidth = $state(6.6);
  let pointer = $state<{ x: number; y: number } | null>(null);
  let keyed = $state(false);
  let drag = $state<{ from: number; to: number } | null>(null);

  const span = $derived(Math.max(1, to - from));
  const bottom = $derived(Math.max(TOP + 1, height - AXIS));
  const step = $derived(stepOf(series, span, sparse));
  const daily = $derived(isDaily(series));
  const widest = $derived(sparse ? Infinity : step * 2.5);
  const stacked = $derived(display === 'stacked' || display === 'stackedAreas');

  const layers = $derived.by(() => {
    const base = new Map<number, number>();
    return series.map((item) =>
      item.points.map(({ x, y }) => {
        const low = stacked ? (base.get(x) ?? 0) : 0;
        if (stacked) base.set(x, low + (y ?? 0));
        return { x, y, low, high: low + (y ?? 0) };
      })
    );
  });

  const scale = $derived(
    valueScale(
      layers.reduce((top, layer) => layer.reduce((most, p) => Math.max(most, p.high), top), 0),
      thresholds.map((threshold) => threshold.value),
      integer,
      format
    )
  );

  const axis = chartAxis();
  const ownGutter = $derived(
    Math.ceil(Math.max(0, ...scale.ticks.map((tick) => tick.text.length)) * charWidth) + GAP
  );
  const gutter = $derived(Math.max(ownGutter, axis?.gutter ?? 0));
  const plot = $derived(Math.max(1, width - gutter));

  $effect(() => axis?.report(uid, ownGutter));
  $effect(() => () => axis?.drop(uid));

  const barWidth = $derived(Math.min(24, Math.max(1, (step / (span + step)) * plot * 0.72)));
  const inset = $derived(display === 'bars' || display === 'stacked' ? barWidth / 2 : 0);

  const sx = (t: number) => inset + ((t - from) / span) * (plot - inset * 2);
  const sy = (value: number) => bottom - (value / scale.max) * (bottom - TOP);
  const timeAt = (x: number) =>
    from + Math.min(1, Math.max(0, (x - inset) / (plot - inset * 2))) * span;

  const drawn = $derived(
    series.map((item, index) => {
      const runs = runsOf(layers[index], widest).map((run) => ({
        top: run.map((p): Spot => [sx(p.x), sy(p.high)]),
        base: run.map((p): Spot => [sx(p.x), sy(p.low)])
      }));
      return {
        id: item.id,
        name: item.label ?? item.id,
        color: seriesColor(item, index),
        dashed: seriesDashed(item, index),
        points: item.points,
        line: runs.map((run) => curve(run.top)).join(''),
        area: runs.map((run) => areaBetween(run.top, run.base)).join(''),
        lone: runs.filter((run) => run.top.length === 1).map((run) => run.top[0]),
        bars: layers[index]
          .filter((p) => p.y !== null)
          .map((p) => ({ x: sx(p.x), y: sy(p.high), height: sy(p.low) - sy(p.high), low: p.low }))
      };
    })
  );

  const gaps = $derived(
    sparse
      ? []
      : emptySpans(
          layers.flatMap((layer) =>
            runsOf(layer, widest).map((run): Spot => [run[0].x, run[run.length - 1].x])
          ),
          from,
          to,
          Math.max(widest, span * 0.02)
        )
  );

  const limits = $derived.by(() => {
    const sorted = [...thresholds].sort((a, b) => a.value - b.value);
    return sorted
      .filter((limit) => limit.value < scale.max)
      .map((limit, i) => ({
        ...limit,
        line: sy(limit.value),
        top: sy(Math.min(sorted[i + 1]?.value ?? scale.max, scale.max))
      }));
  });

  const tinted = $derived(
    bands
      .filter((band) => band.to >= from && band.from <= to)
      .map((band) => {
        const x = sx(Math.max(band.from, from));
        return { ...band, x, width: Math.max(3, sx(Math.min(band.to, to)) - x) };
      })
  );

  const marks = $derived(
    events
      .filter((event) => event.t >= from && event.t <= to)
      .map((event) => ({ ...event, x: sx(event.t), color: EVENT_COLORS[event.tone ?? 'neutral'] }))
  );

  const rings = $derived(
    findings.flatMap((finding) => {
      const index = series.findIndex((item) => item.id === finding.seriesId);
      const value = layers[index] && highAt(index, finding.t, step);
      return value == null || finding.t < from || finding.t > to
        ? []
        : [{ ...finding, x: sx(finding.t), y: sy(value) }];
    })
  );

  const tops = $derived.by(() => {
    if (!peaks || (display !== 'lines' && display !== 'areas')) return [];
    const first = drawn.find((item) => item.points.length > 4);
    if (!first) return [];
    const known = first.points.flatMap((p) => (p.y === null ? [] : [{ x: p.x, y: p.y }]));
    const spots = known.map((p): Spot => [sx(p.x), sy(p.y)]);
    const values = known.map((p) => p.y);
    return peaksOf(spots, values, peaks, plot * 0.12).map((i) => ({
      x: spots[i][0],
      y: spots[i][1],
      text: format(values[i]),
      color: first.color
    }));
  });

  const ticks = $derived(
    timeTicks(from, to, plot, daily).map((tick) => ({ ...tick, x: sx(tick.t) }))
  );
  const cross = $derived(hover !== null && hover >= from && hover <= to ? sx(hover) : null);

  function highAt(index: number, t: number, tolerance: number) {
    const point = nearestPoint(layers[index], t);
    if (!point || point.y === null || Math.abs(point.x - t) > tolerance) return null;
    return layers[index].find((p) => p.x === point.x)!.high;
  }

  const readings = $derived(
    hover === null
      ? []
      : drawn.flatMap((item, index) => {
          const value = valueAt(item.points, hover!, step * 0.75);
          const high = highAt(index, hover!, step * 0.75);
          return value === null || high === null
            ? []
            : [{ id: item.id, name: item.name, color: item.color, value, y: sy(high) }];
        })
  );
  const nearest = $derived(
    pointer && readings.length
      ? readings.reduce((a, b) => (Math.abs(b.y - pointer!.y) < Math.abs(a.y - pointer!.y) ? b : a))
      : null
  );

  const tip = $derived.by((): TipRow[] => {
    if (cross === null || drag || (!pointer && !keyed)) return [];
    const near = (x: number, reach: number) => Math.abs(x - (pointer?.x ?? cross)) <= reach;
    const listed = readings.length > MOST_READINGS && nearest ? [nearest] : readings;
    return [
      ...listed.slice(0, MOST_READINGS).map((reading) => ({
        kind: 'series' as const,
        name: reading.name,
        value: format(reading.value),
        color: reading.color,
        strong: series.length > 1 && reading.id === emphasis
      })),
      ...marks
        .filter((mark) => near(mark.x, NEAR))
        .map((mark) => ({
          kind: 'event' as const,
          name: mark.label,
          detail: [mark.detail, mark.actor && `by ${mark.actor}`].filter(Boolean).join(', '),
          color: mark.color
        })),
      ...tinted
        .filter((band) => near(band.x + band.width / 2, band.width / 2 + 2))
        .map((band) => ({
          kind: 'band' as const,
          name: band.label,
          color: `var(--status-${band.tone ?? 'error'}-solid)`
        })),
      ...rings
        .filter((ring) => near(ring.x, NEAR * 2))
        .map((ring) => ({
          kind: 'finding' as const,
          name: ring.label,
          color: 'var(--status-warning-solid)'
        }))
    ];
  });

  const now = $derived(hover === null ? '' : chartTime(hover, span, step < 60_000, daily));
  const nowWidth = $derived(now.length * charWidth + 12);
  const spoken = $derived(
    hover === null
      ? 'No time picked'
      : [now, ...readings.map((r) => `${r.name} ${format(r.value)}`)].join(', ')
  );
  const named = $derived(legend ?? series.length > 1);

  function snap(t: number): number {
    const points = series.flatMap((item) => nearestPoint(item.points, t) ?? []);
    if (!points.length) return t;
    const best = points.reduce((a, b) => (Math.abs(b.x - t) < Math.abs(a.x - t) ? b : a)).x;
    return Math.abs(best - t) <= step * 0.75 ? best : t;
  }

  function place(event: PointerEvent) {
    const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
    return {
      x: Math.min(Math.max(event.clientX - box.left, 0), plot),
      y: Math.min(Math.max(event.clientY - box.top, 0), bottom)
    };
  }

  function move(event: PointerEvent) {
    const spot = place(event);
    pointer = spot;
    keyed = false;
    if (drag) drag = { ...drag, to: spot.x };
    hover = snap(timeAt(spot.x));
    if (series.length > 1) emphasis = nearest?.id ?? null;
  }

  function leave() {
    if (drag) return;
    pointer = null;
    keyed = false;
    hover = null;
    if (series.length > 1) emphasis = null;
  }

  function down(event: PointerEvent) {
    if (event.pointerType === 'touch') return move(event);
    if (!onzoom || event.button !== 0) return;
    const { x } = place(event);
    drag = { from: x, to: x };
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  }

  function up() {
    const done = drag;
    drag = null;
    if (!done || !onzoom || Math.abs(done.to - done.from) < LEAST_ZOOM) return;
    onzoom(timeAt(Math.min(done.from, done.to)), timeAt(Math.max(done.from, done.to)));
  }

  function keydown(event: KeyboardEvent) {
    if (event.key === 'Escape' && hover !== null) {
      event.stopPropagation();
      return leave();
    }
    const times = [...new Set(series.flatMap((item) => item.points.map((p) => p.x)))]
      .filter((t) => t >= from && t <= to)
      .sort((a, b) => a - b);
    if (!times.length) return;
    const last = times.length - 1;
    const at = hover === null ? -1 : times.findIndex((t) => t >= hover!);
    const next = {
      ArrowRight: at < 0 ? 0 : Math.min(last, at + 1),
      ArrowLeft: at < 0 ? last : Math.max(0, at - 1),
      Home: 0,
      End: last
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    pointer = null;
    keyed = true;
    hover = times[next];
  }

  function probe(el: HTMLElement) {
    const observer = new ResizeObserver(() => {
      charWidth = el.offsetWidth / 10 || charWidth;
    });
    observer.observe(el);
    return () => observer.disconnect();
  }
</script>

<figure class="chart {className}" aria-label={label}>
  <div class="plot" style:height="{height}px" bind:clientWidth={width}>
    <span class="probe" aria-hidden="true" {@attach probe}>0000000000</span>
    {#if width > 0}
      <svg {width} {height} aria-hidden="true">
        <defs>
          <clipPath id="plot-{uid}"
            ><rect x="0" y="0" width={plot} height={bottom + 1.5} /></clipPath
          >
          <pattern
            id="gap-{uid}"
            width="6"
            height="6"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <line class="hatch" x1="0" y1="0" x2="0" y2="6" />
          </pattern>
        </defs>

        {#each scale.ticks as tick (tick.value)}
          <line class="rule" x1="0" x2={plot} y1={sy(tick.value)} y2={sy(tick.value)} />
          <text
            class="axis"
            x={width}
            y={sy(tick.value)}
            text-anchor="end"
            dominant-baseline="middle">{tick.text}</text
          >
        {/each}

        {#each gaps as [start, end] (start)}
          <rect
            x={sx(start)}
            y={TOP}
            width={sx(end) - sx(start)}
            height={bottom - TOP}
            fill="url(#gap-{uid})"
          />
        {/each}

        {#each limits as limit, i (i)}
          <rect
            class="zone tone--{limit.tone}"
            x="0"
            y={limit.top}
            width={plot}
            height={Math.max(0, limit.line - limit.top)}
          />
        {/each}

        {#each tinted as band, i (i)}
          <g class="tone--{band.tone ?? 'error'}">
            <rect class="band" x={band.x} y={TOP} width={band.width} height={bottom - TOP} />
            <rect class="band-foot" x={band.x} y={bottom - 1} width={band.width} height="3" />
          </g>
        {/each}

        <g clip-path="url(#plot-{uid})">
          {#each drawn as item, index (item.id)}
            <g
              class="series"
              class:series--dim={emphasis !== null && emphasis !== item.id}
              style:--series={item.color}
            >
              {#if display === 'bars' || display === 'stacked'}
                {@const slot = display === 'bars' ? barWidth / series.length : barWidth}
                {#each item.bars as bar, i (i)}
                  {#if bar.height > 0 || (bar.low === 0 && (display === 'bars' || index === 0))}
                    <rect
                      class="bar"
                      x={bar.x - barWidth / 2 + (display === 'bars' ? index * slot : 0)}
                      y={bar.height > 0 ? bar.y : bottom - 1}
                      width={Math.max(1, slot - (display === 'bars' && slot > 3 ? 1 : 0))}
                      height={Math.max(1, bar.height - (bar.low > 0 && bar.height > 3 ? 1.5 : 0))}
                    />
                  {/if}
                {/each}
              {:else}
                {#if display !== 'lines'}
                  <path class="area" class:area--stacked={stacked} d={item.area} />
                {/if}
                <path
                  class="line"
                  class:line--dashed={item.dashed}
                  class:line--strong={emphasis === item.id}
                  d={item.line}
                />
                {#each item.lone as [x, y], i (i)}<circle class="dot" cx={x} cy={y} r="2" />{/each}
              {/if}
            </g>
          {/each}
        </g>

        {#each limits as limit, i (i)}
          <line class="limit tone--{limit.tone}" x1="0" x2={plot} y1={limit.line} y2={limit.line} />
          <text class="limit-name" x="4" y={limit.line - 5}>{limit.label}</text>
        {/each}

        {#each marks as mark, i (i)}
          <g style:--series={mark.color}>
            <line class="event" x1={mark.x} x2={mark.x} y1={TOP - 4} y2={bottom} />
            <rect
              class="event-head"
              x={mark.x - 3}
              y={TOP - 7}
              width="6"
              height="6"
              transform="rotate(45 {mark.x} {TOP - 4})"
            />
          </g>
        {/each}

        {#each tops as top, i (i)}
          <circle class="knob" cx={top.x} cy={top.y} r="4" style:--series={top.color} />
          <text
            class="top"
            x={Math.min(Math.max(top.x, 24), plot - 24)}
            y={Math.max(top.y - 9, TOP + 8)}
            text-anchor="middle">{top.text}</text
          >
        {/each}

        {#each rings as ring, i (i)}<circle class="ring" cx={ring.x} cy={ring.y} r="7" />{/each}

        {#if drag}
          <rect
            class="picked"
            x={Math.min(drag.from, drag.to)}
            y={TOP}
            width={Math.abs(drag.to - drag.from)}
            height={bottom - TOP}
          />
        {/if}

        {#if cross !== null}
          <line class="cross" x1={cross} x2={cross} y1={TOP} y2={bottom} />
          {#if !drag}
            {#each readings as reading (reading.id)}
              <circle
                class="knob"
                class:knob--dim={emphasis !== null && emphasis !== reading.id}
                cx={cross}
                cy={reading.y}
                r="4"
                style:--series={reading.color}
              />
            {/each}
          {/if}
        {/if}

        {#each ticks as tick (tick.t)}
          {#if cross === null || Math.abs(tick.x - cross) >= nowWidth / 2 + 24}
            <text class="axis" x={tick.x} y={height - 6} text-anchor="middle">{tick.text}</text>
          {/if}
        {/each}
      </svg>

      {#if cross !== null}
        <span
          class="now"
          style:width="{nowWidth}px"
          style:left="{Math.min(Math.max(cross - nowWidth / 2, 0), plot - nowWidth)}px">{now}</span
        >
      {/if}
      <div
        class="hit"
        class:hit--zoom={!!onzoom}
        role="slider"
        tabindex="0"
        aria-label="Time on {label}"
        aria-valuemin={from}
        aria-valuemax={to}
        aria-valuenow={hover ?? to}
        aria-valuetext={spoken}
        style:width="{plot}px"
        style:height="{bottom}px"
        onpointermove={move}
        onpointerdown={down}
        onpointerup={up}
        onpointercancel={() => {
          drag = null;
          leave();
        }}
        onpointerleave={leave}
        onkeydown={keydown}
        onblur={leave}
      ></div>

      {#if tip.length && cross !== null}<ChartTip rows={tip} at={cross} {plot} />{/if}
    {/if}
  </div>
  {#if named}
    <ul class="legend">
      {#each drawn as item (item.id)}
        <li
          class="key"
          class:key--dim={emphasis !== null && emphasis !== item.id}
          onpointerenter={() => (emphasis = item.id)}
          onpointerleave={() => (emphasis = null)}
        >
          <span class="swatch" class:swatch--dashed={item.dashed} style:--series={item.color}
          ></span>
          <span class="name" title={item.name}>{item.name}</span>
        </li>
      {/each}
    </ul>
  {/if}
</figure>

<style>
  .chart {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    width: 100%;
    min-width: 0;
    margin: 0;
    font-size: var(--text-micro);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
  }
  .plot {
    position: relative;
    min-width: 0;
    user-select: none;
  }
  svg {
    position: absolute;
    inset: 0;
    display: block;
    overflow: visible;
  }
  .probe {
    position: absolute;
    visibility: hidden;
  }
  .tone--warning {
    --tone: var(--status-warning-solid);
  }
  .tone--error {
    --tone: var(--status-error-solid);
  }
  .rule,
  .hatch {
    stroke: var(--border-default);
    stroke-width: 1;
  }
  .rule {
    shape-rendering: crispEdges;
  }
  .axis {
    fill: var(--text-muted);
  }
  .series {
    transition: opacity var(--dur-fast) ease;
  }
  .series--dim {
    opacity: 0.25;
  }
  .line {
    fill: none;
    stroke: var(--series);
    stroke-width: 1.75;
    stroke-linejoin: round;
    stroke-linecap: round;
  }
  .line--strong {
    stroke-width: 2.25;
  }
  .line--dashed {
    stroke-dasharray: 4 4;
  }
  .area {
    fill: var(--series);
    opacity: 0.12;
  }
  .area--stacked {
    opacity: 0.28;
  }
  .bar,
  .dot,
  .event-head {
    fill: var(--series);
  }
  .event {
    stroke: var(--series);
    stroke-width: 1;
    stroke-dasharray: 2 3;
  }
  .zone {
    fill: color-mix(in oklab, var(--tone) 8%, transparent);
  }
  .limit {
    stroke: var(--tone);
    stroke-width: 1.5;
    stroke-dasharray: 6 4;
  }
  .limit-name,
  .top {
    fill: var(--text-default);
    stroke: var(--chart-ground, var(--bg-surface));
    stroke-width: 3;
    stroke-linejoin: round;
    paint-order: stroke;
  }
  .limit-name {
    fill: var(--text-muted);
  }
  .band {
    fill: color-mix(in oklab, var(--tone) 13%, transparent);
  }
  .band-foot {
    fill: var(--tone);
  }
  .top {
    font-weight: var(--weight-medium);
  }
  .ring {
    fill: none;
    stroke: var(--status-warning-solid);
    stroke-width: 1.5;
  }
  .cross {
    stroke: color-mix(in oklab, var(--text-default) 45%, transparent);
    stroke-width: 1;
    shape-rendering: crispEdges;
  }
  .knob {
    fill: var(--series);
    stroke: var(--chart-ground, var(--bg-surface));
    stroke-width: 2;
  }
  .knob--dim {
    opacity: 0.3;
  }
  .picked {
    fill: color-mix(in oklab, var(--text-default) 8%, transparent);
    stroke: color-mix(in oklab, var(--text-default) 22%, transparent);
    stroke-width: 1;
    shape-rendering: crispEdges;
  }
  .now {
    position: absolute;
    bottom: 1px;
    height: 1.125rem;
    border-radius: calc(var(--radius-mark-sm) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--text-default);
    color: var(--bg-surface);
    font-weight: var(--weight-medium);
    line-height: 1.125rem;
    text-align: center;
    white-space: nowrap;
    pointer-events: none;
  }
  .hit {
    position: absolute;
    top: 0;
    left: 0;
    touch-action: pan-y;
  }
  .hit--zoom {
    cursor: crosshair;
  }
  .hit:focus-visible {
    border-radius: calc(var(--radius-floor) * var(--corner-scale));
    corner-shape: var(--corner);
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: 0;
  }
  .legend {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem 1rem;
    margin: 0;
    padding: 0;
    color: var(--text-default);
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
    list-style: none;
  }
  .key {
    display: flex;
    align-items: center;
    gap: 0.375rem;
    min-width: 0;
    max-width: 100%;
    transition: opacity var(--dur-fast) ease;
  }
  .key--dim {
    opacity: 0.5;
  }
  .name {
    min-width: 0;
    overflow-x: clip;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .swatch {
    flex-shrink: 0;
    width: 0.75rem;
    border-top: 2px solid var(--series);
  }
  .swatch--dashed {
    width: 1rem;
    height: 2px;
    border: 0;
    background: repeating-linear-gradient(90deg, var(--series) 0 4px, transparent 4px 6px);
  }
</style>
