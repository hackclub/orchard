<script lang="ts">
  import { untrack } from 'svelte';
  import {
    areaBetween,
    barPath,
    chartTime,
    curve,
    emptySpans,
    heightAt,
    isDaily,
    nearestPoint,
    peaksOf,
    runsOf,
    seriesColor,
    stepOf,
    timeTicks,
    valueAt,
    valueScale,
    type Spot
  } from './chart';
  import { chartAxis } from './chart-axis.svelte';
  import { appear, ChartMotion, onLost, vanish, type Frame } from './chart-motion.svelte';
  import ChartTip, { type TipRow } from './ChartTip.svelte';
  import { arrive, depart, lift, reflow } from '../../motion/index';
  import type { TimeChartProps } from './types';
  import { tip as titled } from '../overlays/tip.svelte';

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
  const GAP = 12;
  const BAR_ROUND = 4;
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
  let pinned = $state<string | null>(null);

  const front = $derived(series.some((item) => item.id === emphasis) ? emphasis : null);

  onLost(
    () => (series.length > 1 ? series.map((item) => item.id) : []),
    (lost) => {
      if (lost(pinned)) pinned = null;
      if (lost(emphasis)) emphasis = pinned;
    }
  );

  $effect.pre(() => {
    void display;
    untrack(() => {
      if (pinned === null) return;
      pinned = null;
      emphasis = null;
    });
  });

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

  const motion = new ChartMotion((): Frame => ({
    from,
    to,
    max: scale.max,
    step,
    layers: series.map((item, index) => ({ id: item.id, points: layers[index] }))
  }));
  const view = $derived(motion.view);
  const shownSpan = $derived(Math.max(1, view.to - view.from));
  const barred = $derived(display === 'bars' || display === 'stacked');

  const barWidth = $derived(
    Math.min(24, Math.max(1, (view.step / (shownSpan + view.step)) * plot * 0.72))
  );
  const inset = $derived(barred ? barWidth / 2 : 0);

  const sx = (t: number) => inset + ((t - view.from) / shownSpan) * (plot - inset * 2);
  const sy = (value: number) => bottom - (value / view.max) * (bottom - TOP);
  const timeAt = (x: number) =>
    from + Math.min(1, Math.max(0, (x - inset) / (plot - inset * 2))) * span;
  const inPlot = (x: number, room = 0) => x >= room && x <= plot - room;

  const drawn = $derived(
    view.layers.map((layer, index) => {
      const item = series[index];
      const runs = runsOf(layer.points, sparse ? Infinity : view.step * 2.5).map((run) => ({
        top: run.map((p): Spot => [sx(p.x), sy(p.high)]),
        base: run.map((p): Spot => [sx(p.x), sy(p.low)])
      }));
      return {
        id: item.id,
        name: item.label ?? item.id,
        color: seriesColor(item, index),
        dashed: !!item.dashed,
        points: item.points,
        line: runs.map((run) => curve(run.top)).join(''),
        area: display === 'lines' ? '' : runs.map((run) => areaBetween(run.top, run.base)).join(''),
        lone: runs.filter((run) => run.top.length === 1).map((run) => run.top[0]),
        bars: barred ? barsOf(index) : ''
      };
    })
  );

  const peaksByTime = $derived.by(() => {
    const top = new Map<number, number>();
    if (display === 'stacked')
      layers.forEach((layer, index) => {
        for (const p of layer) if (p.y) top.set(p.x, index);
      });
    return top;
  });

  function barsOf(index: number) {
    const count = display === 'bars' ? series.length : 1;
    const slot = barWidth / count;
    const wide = Math.max(1, slot - (count > 1 && slot > 5 ? 2 : count > 1 && slot > 3 ? 1 : 0));
    const shift = count > 1 ? index * slot : 0;
    return view.layers[index].points
      .map((p) => {
        if (p.y === null) return '';
        const x = sx(p.x) - barWidth / 2 + shift;
        const base = display === 'stacked' && index > 0;
        if (!p.y && base) return '';
        const foot = sy(p.low);
        const gap = base && foot - sy(p.high) > 4 && p.low > 0 ? 2 : 0;
        const tall = Math.max(p.y ? 0.5 : 1, foot - sy(p.high) - gap);
        const topmost = display === 'bars' || peaksByTime.get(p.x) === index;
        return barPath(x, foot - gap - tall, wide, tall, topmost ? BAR_ROUND : 0);
      })
      .join('');
  }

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
        strong: series.length > 1 && reading.id === front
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
    if (series.length > 1) emphasis = pinned ?? nearest?.id ?? null;
  }

  function leave() {
    if (drag) return;
    pointer = null;
    keyed = false;
    hover = null;
    if (series.length > 1) emphasis = pinned;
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

  let near: string | null = null;
  const forward = (id: string) => (emphasis = near = id);
  const back = () => {
    near = null;
    emphasis = pinned;
  };

  function pin(id: string) {
    pinned = pinned === id ? null : id;
    emphasis = pinned ?? near;
  }

  function knobY(id: string, fallback: number) {
    if (cross === null || barred) return fallback;
    const layer = view.layers.find((item) => item.id === id);
    const t = view.from + ((cross - inset) / Math.max(1, plot - inset * 2)) * shownSpan;
    const value = layer && heightAt(layer.points, t);
    return value == null ? fallback : sy(value);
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
  <div
    class="plot"
    style:height="{height}px"
    bind:clientWidth={() => width, (next) => (width = next || width)}
  >
    <span class="probe" aria-hidden="true" {@attach probe}>0000000000</span>
    {#if width > 0}
      <svg {width} {height} aria-hidden="true" in:appear>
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
          <g in:appear out:vanish>
            <line class="rule" x1={gutter} x2={width} y1={sy(tick.value)} y2={sy(tick.value)} />
            <text class="axis" x="0" y={sy(tick.value)} dominant-baseline="middle">{tick.text}</text
            >
          </g>
        {/each}

        <g transform="translate({gutter} 0)">
          <g clip-path="url(#plot-{uid})">
            {#each gaps as [start, end] (start)}
              <rect
                x={sx(start)}
                y={TOP}
                width={Math.max(0, sx(end) - sx(start))}
                height={bottom - TOP}
                fill="url(#gap-{uid})"
                in:appear
                out:vanish
              />
            {/each}

            {#each limits as limit, i (i)}
              <rect
                class="zone tone--{limit.tone}"
                x="0"
                y={limit.top}
                width={plot}
                height={Math.max(0, limit.line - limit.top)}
                in:appear
                out:vanish
              />
            {/each}

            {#each tinted as band, i (i)}
              <g class="tone--{band.tone ?? 'error'}" in:appear out:vanish>
                <rect class="band" x={band.x} y={TOP} width={band.width} height={bottom - TOP} />
                <rect class="band-foot" x={band.x} y={bottom - 1} width={band.width} height="3" />
              </g>
            {/each}

            {#each drawn as item (item.id)}
              <g
                class="series"
                class:series--dim={front !== null && front !== item.id}
                data-series={item.id}
                style:--series={item.color}
              >
                <g in:appear out:vanish>
                  {#if barred}
                    <path class="bar" d={item.bars} in:appear out:vanish />
                  {:else}
                    <g in:appear out:vanish>
                      {#if display !== 'lines'}
                        <path class="area" d={item.area} in:appear out:vanish />
                      {/if}
                      <path
                        class="line"
                        class:line--dashed={item.dashed}
                        class:line--strong={front === item.id}
                        d={item.line}
                      />
                      {#each item.lone as [x, y], i (i)}
                        <circle class="dot" cx={x} cy={y} r="4" />
                      {/each}
                    </g>
                  {/if}
                </g>
              </g>
            {/each}
          </g>

          {#each limits as limit, i (i)}
            <g in:appear out:vanish>
              <line
                class="limit tone--{limit.tone}"
                x1="0"
                x2={plot}
                y1={limit.line}
                y2={limit.line}
              />
              <text class="limit-name" x="4" y={limit.line - 5}>{limit.label}</text>
            </g>
          {/each}

          {#each marks as mark (mark.t + mark.label)}
            {#if inPlot(mark.x)}
              <g style:--series={mark.color} in:appear out:vanish>
                <line class="event" x1={mark.x} x2={mark.x} y1={TOP - 4} y2={bottom} />
                <rect
                  class="event-head"
                  x={mark.x - 4}
                  y={TOP - 8}
                  width="8"
                  height="8"
                  rx="1"
                  transform="rotate(45 {mark.x} {TOP - 4})"
                />
              </g>
            {/if}
          {/each}

          {#each tops as top, i (i)}
            <g in:appear out:vanish>
              <circle class="knob" cx={top.x} cy={top.y} r="4" style:--series={top.color} />
              <text
                class="top"
                x={Math.min(Math.max(top.x, 24), plot - 24)}
                y={Math.max(top.y - 9, TOP + 8)}
                text-anchor="middle">{top.text}</text
              >
            </g>
          {/each}

          {#each rings as ring, i (i)}
            {#if inPlot(ring.x)}
              <circle class="ring" cx={ring.x} cy={ring.y} r="8" in:appear out:vanish />
            {/if}
          {/each}

          {#if drag}
            <rect
              class="picked"
              x={Math.min(drag.from, drag.to)}
              y={TOP}
              width={Math.abs(drag.to - drag.from)}
              height={bottom - TOP}
              out:vanish
            />
          {/if}

          {#if cross !== null}
            <g in:appear out:vanish>
              <line class="cross" x1={cross} x2={cross} y1={TOP} y2={bottom} />
              {#if !drag}
                {#each readings as reading (reading.id)}
                  <circle
                    class="knob"
                    class:knob--dim={front !== null && front !== reading.id}
                    cx={cross}
                    cy={knobY(reading.id, reading.y)}
                    r="4"
                    style:--series={reading.color}
                  />
                {/each}
              {/if}
            </g>
          {/if}

          {#each ticks as tick (tick.t)}
            {#if inPlot(tick.x, 12)}
              <g in:appear out:vanish>
                <text
                  class="axis axis--time"
                  class:axis--under={cross !== null && Math.abs(tick.x - cross) < nowWidth / 2 + 24}
                  x={tick.x}
                  y={height - 6}
                  text-anchor="middle">{tick.text}</text
                >
              </g>
            {/if}
          {/each}
        </g>
      </svg>

      <div class="field" style:left="{gutter}px" style:width="{plot}px">
        {#if cross !== null}
          <span
            class="now"
            style:width="{nowWidth}px"
            style:transform="translateX({Math.min(
              Math.max(cross - nowWidth / 2, 0),
              Math.max(0, plot - nowWidth)
            )}px)"
            in:appear
            out:vanish>{now}</span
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
      </div>
    {/if}
  </div>
  {#if named}
    <ul class="legend" in:appear out:vanish {@attach reflow()}>
      {#each drawn as item (item.id)}
        <li
          class="entry"
          class:entry--dim={front !== null && front !== item.id}
          in:arrive
          out:depart
        >
          <button
            type="button"
            class="key"
            {@attach titled(() => item.name)}
            aria-pressed={pinned === item.id}
            onpointerenter={() => forward(item.id)}
            onpointerleave={back}
            onfocus={(event) => {
              if (event.currentTarget.matches(':focus-visible')) forward(item.id);
            }}
            onblur={back}
            onclick={() => pin(item.id)}
            {@attach lift('control')}
          >
            <span class="swatch" class:swatch--dashed={item.dashed} style:--series={item.color}
            ></span>
            <span class="name">{item.name}</span>
          </button>
        </li>
      {/each}
    </ul>
  {/if}
</figure>

<style>
  :where(.plot svg, .plot svg *) {
    transition: none;
  }
  .chart {
    display: flex;
    flex-direction: column;
    gap: var(--gap-control);
    width: 100%;
    min-width: 0;
    margin: 0;
    font-size: var(--text-micro);
    font-variant-numeric: tabular-nums;
    line-height: var(--lh-micro);
    --rond: var(--rond-data);
    --dim: 0.3;
    --strong: 2px;
  }
  :global(html.contrast-high) .chart {
    --dim: 1;
    --strong: 3px;
  }
  @media (prefers-contrast: more) {
    .chart {
      --dim: 1;
      --strong: 3px;
    }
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
    font-weight: var(--weight-medium);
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
    fill: var(--text-faint);
    font-weight: var(--weight-medium);
  }
  .axis--time {
    transition: opacity var(--fade-in) var(--curve-out);
  }
  .axis--under {
    opacity: 0;
  }
  .series,
  .knob,
  .swatch {
    transition: opacity var(--fade-color) var(--curve-out);
  }
  .series--dim,
  .knob--dim,
  .entry--dim .swatch {
    opacity: var(--dim);
  }
  .line {
    fill: none;
    stroke: color-mix(in oklab, var(--series) var(--line-strength), var(--text-default));
    stroke-width: 2px;
    stroke-linejoin: round;
    stroke-linecap: round;
    transition: stroke-width var(--fade-color) var(--curve-out);
  }
  .line--strong {
    stroke-width: var(--strong);
  }
  .line--dashed {
    stroke-dasharray: 4 4;
  }
  .area {
    fill: var(--series);
    fill-opacity: 0.1;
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
    font-size: var(--text-footnote);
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
  .picked {
    fill: color-mix(in oklab, var(--text-default) 8%, transparent);
    stroke: color-mix(in oklab, var(--text-default) 22%, transparent);
    stroke-width: 1;
    shape-rendering: crispEdges;
  }
  .field {
    position: absolute;
    top: 0;
    bottom: 0;
  }
  .now {
    position: absolute;
    bottom: 0;
    left: 0;
    height: 1.25rem;
    border-radius: calc(var(--radius-mark-sm) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--text-default);
    color: var(--bg-surface);
    font-weight: var(--weight-medium);
    line-height: 1.25rem;
    text-align: center;
    white-space: nowrap;
    pointer-events: none;
  }
  .hit {
    position: absolute;
    inset: 0 0 auto;
    touch-action: pan-y;
  }
  .hit--zoom {
    cursor: crosshair;
  }
  .hit:focus-visible {
    border-radius: calc(var(--radius-floor) * var(--corner-scale));
    corner-shape: var(--corner);
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
  .legend {
    position: relative;
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1) var(--gap-control);
    margin: 0 calc(var(--key-pad) * -1);
    padding: 0;
    color: var(--text-muted);
    font-size: var(--text-footnote);
    line-height: var(--lh-footnote);
    list-style: none;
    --key-pad: 0.375rem;
  }
  .entry {
    min-width: 0;
    max-width: 100%;
  }
  .key {
    display: flex;
    align-items: center;
    gap: 0.375rem;
    max-width: 100%;
    height: 1.5rem;
    padding: 0 var(--key-pad);
    border: 0;
    border-radius: calc(var(--radius-mark) * var(--corner-scale));
    corner-shape: var(--corner);
    background: none;
    color: inherit;
    font: inherit;
    cursor: pointer;
    --motion-also: color var(--fade-color) var(--curve-out);
  }
  .key:focus-visible,
  .key[aria-pressed='true'] {
    color: var(--text-default);
  }
  @media (hover: hover) and (pointer: fine) {
    .key:hover {
      color: var(--text-default);
    }
  }
  .key[aria-pressed='true'] {
    background: var(--float-hover);
    box-shadow: var(--mark-edge);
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
    height: 2px;
    border-radius: 1px;
    background: var(--series);
  }
  .swatch--dashed {
    width: 1rem;
    background: repeating-linear-gradient(90deg, var(--series) 0 4px, transparent 4px 6px);
  }
  @media (pointer: coarse) {
    .key {
      height: 2.75rem;
    }
  }
</style>
