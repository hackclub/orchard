<script lang="ts">
  import { untrack } from 'svelte';
  import Skeleton from '../content/Skeleton.svelte';
  import ChartBar from './ChartBar.svelte';
  import ChartCanvas from './ChartCanvas.svelte';
  import ChartNotice from './ChartNotice.svelte';
  import ChartReset from './ChartReset.svelte';
  import ChartTip, { type TipRow } from './ChartTip.svelte';
  import {
    areaBetween,
    barPath,
    chartTime,
    curve,
    EDGE,
    emptySpans,
    fitted,
    heightAt,
    isDaily,
    kept,
    nearestPoint,
    peaksOf,
    runsOf,
    seriesColor,
    stepOf,
    straight,
    straightBetween,
    timeTicks,
    trimmed,
    valueAt,
    valueScale,
    type Spot
  } from './chart';
  import { chartAxis } from './chart-axis.svelte';
  import {
    aligned,
    unseen,
    colored,
    compareName,
    compareOffset,
    coverOf,
    deltaOf,
    deltaText,
    describe,
    expectedAt,
    firstAt,
    measureOf,
    named as keyedBy,
    prepared,
    shifted,
    spanText,
    thin,
    totalled,
    gatheredDrawn,
    reachBack,
    keptDrawn,
    idsOf,
    repeats,
    valuesOf,
    type Drawn,
    extentOf,
    unusual,
    within
  } from './chart-data';
  import { ChartLink, chartLink, chartsHeld, Hold } from './chart-link.svelte';
  import { appear, ChartMotion, onLost, vanish, type Frame } from './chart-motion.svelte';
  import { arrive, depart, lift, reflow } from '../../motion/index';
  import type { ChartDrag, ChartRange, ChartSeries, TimeChartProps } from './types';
  import { tip as titled } from '../overlays/tip.svelte';

  let {
    source: identity = undefined,
    series: given,
    from: start = undefined,
    to: end = undefined,
    label,
    format,
    display = 'lines',
    height = 200,
    legend = undefined,
    hover = $bindable(null),
    emphasis = $bindable(null),
    isolated = $bindable(null),
    hidden = $bindable([]),
    events: marked = [],
    findings = [],
    thresholds = [],
    bands = [],
    expected: usually = [],
    notes = [],
    onnote = undefined,
    placing = false,
    compare: compared = undefined,
    peaks = 0,
    integer = false,
    sparse = false,
    zoomable = undefined,
    drag = $bindable('zoom'),
    onzoom = undefined,
    ranges = undefined,
    range = $bindable(null),
    onrange = undefined,
    live = false,
    paused = $bindable(false),
    status: told = 'ready',
    onretry = undefined,
    empty = undefined,
    seriesCount = 0,
    renderer = 'auto',
    class: className = ''
  }: TimeChartProps = $props();

  const uid = $props.id();
  const TOP = 10;
  const AXIS = 24;
  const GAP = 10;
  const BAR_ROUND = 0;
  const LEAST_ZOOM = 12;
  const NEAR = 6;
  const NEAR_LIMIT = 18;
  const MOST_READINGS = 5;
  const CANVAS_AT = 3000;
  const PAGE = 10;
  const EVENT_COLORS = {
    deploy: 'var(--status-deploy-solid)',
    error: 'var(--status-error-solid)',
    warning: 'var(--status-warning-solid)',
    neutral: 'var(--neutral-8)'
  };

  let width = $state(0);
  let charWidth = $state(6.6);
  let ruler = $state.raw<{ widthOf: (text: string) => number } | null>(null);
  let pointer = $state<{ x: number; y: number } | null>(null);
  let keyed = $state(false);
  let origin = $state<number | null>(null);
  let pressed = $state<ChartDrag>('zoom');
  const touches = new Map<number, number>();
  let spread = false;

  const group = chartLink();
  const own = new ChartLink({
    range: () => whole,
    onzoom: (a, b) => onzoom?.(a, b),
    live: () => live,
    drag: () => drag,
    ondrag: (next) => (drag = next)
  });
  const link: ChartLink = group ?? own;
  const following = $derived(group ? group.live : live);
  const held = $derived(group ? group.paused : paused);

  const status = $derived(told === 'ready' && group?.reconnecting ? 'reconnecting' : told);

  const outside = chartsHeld();
  type Shown = { series: readonly ChartSeries[] };
  const stale = (old: Shown, now: Shown) => repeats(valuesOf(old.series), valuesOf(now.series));
  const source = new Hold(
    () => held && !outside,
    () => ({ series: given, range: extentOf(given, start, end) }),
    { key: () => link.turn, data: ({ series }) => series, stale }
  );
  $effect.pre(() =>
    outside
      ? undefined
      : link.join(
          () => {
            const { series, range } = source.current;
            return { range, step: range ? stepOf(series, range.to - range.from, sparse) : 0 };
          },
          () => idsOf(given),
          () => identity
        )
  );
  const drawing = new Hold<Drawn>(
    () => keeps && following && !!link.zoom && !outside,
    () => ({
      series: source.current.series,
      events: marked,
      expected: usually,
      against: compared
    }),
    {
      key: () => link.turn,
      data: ({ series }) => series,
      stale,
      extend: keptDrawn,
      gather: (seen, now, released) =>
        gatheredDrawn(seen, now, whole, reachBack(compared, group?.compare, whole), released)
    }
  );
  const events = $derived(drawing.current.events);
  const expected = $derived(drawing.current.expected);
  const against = $derived(drawing.current.against);
  const colors = new Map<string, string>();
  const stacked = $derived(display === 'stacked' || display === 'stackedAreas');
  const series = $derived(
    colored(stacked ? aligned(drawing.current.series) : drawing.current.series, colors)
  );
  const whole = $derived(
    group?.whole ?? source.current.range ?? { from: start ?? 0, to: end ?? 1 }
  );
  const keeps = $derived(zoomable ?? (!!group || !!ranges));
  const zooms = $derived(keeps || !!onzoom);
  const shownRange = $derived(keeps ? (link.zoom ?? whole) : whole);
  const from = $derived(shownRange.from);
  const to = $derived(shownRange.to);
  const at = $derived(group ? group.hover : hover);
  const measured = $derived(link.measured);

  function pickRange(a: number, b: number, id: string | null) {
    paused = false;
    onrange?.(a, b, id);
  }

  function point(t: number | null) {
    hover = t;
    if (group) group.hover = t;
  }

  const front = $derived(series.some((item) => item.id === emphasis) ? emphasis : null);
  const alone = $derived(series.some((item) => item.id === isolated) ? isolated : null);
  const away = $derived(
    unseen(
      series.map((item) => item.id),
      alone,
      hidden
    )
  );

  onLost(
    () => (series.length > 1 ? series.map((item) => item.id) : []),
    (lost) => {
      if (lost(isolated)) isolated = null;
      if (lost(emphasis)) emphasis = isolated;
    }
  );

  let drawnAs = untrack(() => display);

  $effect.pre(() => {
    const next = display;
    untrack(() => {
      if (next === drawnAs) return;
      drawnAs = next;
      if (isolated === null) return;
      isolated = null;
      emphasis = null;
    });
  });

  const span = $derived(Math.max(1, to - from));
  const compare = $derived(
    against === undefined && group?.compare
      ? {
          label: compareName(group.compare),
          offset: compareOffset(group.compare, whole.to - whole.from)
        }
      : (against ?? null)
  );
  const bottom = $derived(Math.max(TOP + 1, height - AXIS));
  const step = $derived(stepOf(series, span, sparse));
  const daily = $derived(isDaily(series));
  const widest = $derived(sparse ? Infinity : step * 2.5);
  const barred = $derived(display === 'bars' || display === 'stacked');
  const target = $derived(Math.max(120, Math.round((width || 600) * (barred ? 0.2 : 1))));
  const dense = $derived(series.some((item) => item.points.length > target * 2));
  const seen = $derived(series.filter((item) => !away.has(item.id)));

  const settled = $derived.by(() => {
    if (!dense) return series.map((item) => item.points);
    if (!stacked) return series.map((item) => prepared(item.points, { from, to }, target, widest));
    const total = prepared(totalled(seen), { from, to }, target, widest);
    return series.map((item) =>
      total.map(({ x, y }) => {
        if (y === null) return { x, y };
        const near = item.points[firstAt(item.points, x)];
        return { x, y: near?.x === x ? near.y : null };
      })
    );
  });

  const splits = $derived(display === 'stacked');
  const layers = $derived.by(() => {
    const measured = [new Map<number, number>(), new Map<number, number>()];
    const ahead = [new Map<number, number>(), new Map<number, number>()];
    return series.map((item, index) => {
      const bases = item.projected ? ahead : measured;
      const stacks = stacked && !away.has(item.id);
      return settled[index].map(({ x, y }) => {
        const base = bases[splits && (y ?? 0) < 0 ? 1 : 0];
        const low = stacks ? (base.get(x) ?? 0) : 0;
        if (stacks) base.set(x, low + (y ?? 0));
        return { x, y, low, high: low + (y ?? 0) };
      });
    });
  });

  const ghosts = $derived.by(() => {
    if (!compare) return [];
    const { offset, series: other } = compare;
    const room = { from: from - offset, to: to - offset };
    const taken = (other ?? series).filter(
      (item) => !away.has(item.id) && !(stacked && item.projected)
    );
    const picked = stacked
      ? [{ id: 'total', points: totalled(taken), color: 'var(--text-muted)' }]
      : taken.map((item) => {
          const index = series.findIndex(({ id }) => id === item.id);
          return {
            id: item.id,
            points: item.points,
            color: index < 0 ? seriesColor(item, 0) : seriesColor(series[index], index)
          };
        });
    return picked.map((item) => ({
      id: item.id,
      color: item.color,
      points: shifted(thin(within(item.points, room.from, room.to, 1), target, widest), offset)
    }));
  });

  const reach = $derived.by(() => {
    let most = 0;
    let least = 0;
    if (stacked)
      for (const [index, layer] of layers.entries())
        for (const p of away.has(series[index].id) ? [] : layer)
          if (p.x >= from && p.x <= to) {
            most = Math.max(most, p.high);
            least = Math.min(least, p.high);
          }
    if (!stacked)
      for (const item of seen)
        for (const { y } of within(item.points, from, to)) {
          if (y !== null && y > most) most = y;
          if (y !== null && y < least) least = y;
        }
    for (const ghost of ghosts)
      for (const { x, y } of ghost.points) {
        if (y === null || x < from || x > to) continue;
        if (y > most) most = y;
        if (y < least) least = y;
      }
    for (const range of expected)
      if (!away.has(range.seriesId))
        for (const { x, low, high } of range.points) {
          if (x < from || x > to) continue;
          if (high > most) most = high;
          if (low < least) least = low;
        }
    return { most, least };
  });

  const scale = $derived(
    valueScale(
      reach.most,
      thresholds.map((threshold) => threshold.value),
      integer,
      format,
      reach.least
    )
  );

  const axis = chartAxis();
  const ownGutter = $derived(
    Math.ceil(Math.max(0, ...scale.ticks.map((tick) => tick.text.length)) * charWidth) + GAP
  );
  const gutter = $derived(Math.max(ownGutter, axis?.gutter ?? 0));
  const plot = $derived(Math.max(1, width - gutter));

  $effect(() => () => axis?.drop(uid));

  const motion = new ChartMotion((): Frame => ({
    from,
    to,
    min: scale.min,
    max: scale.max,
    step,
    layers: [
      ...series.map((item, index) => ({ id: item.id, points: layers[index] })),
      ...ghosts.map((ghost) => ({
        id: `before:${ghost.id}`,
        points: ghost.points.map(({ x, y }) => ({ x, y, low: 0, high: y ?? 0 }))
      }))
    ]
  }));
  const view = $derived(motion.view);
  const shownSpan = $derived(Math.max(1, view.to - view.from));

  const barWidth = $derived(
    Math.min(24, Math.max(1, (view.step / (shownSpan + view.step)) * (plot - EDGE * 2) * 0.72))
  );
  const ownInset = $derived(barred ? Math.max(EDGE, barWidth / 2 + 4) : EDGE);
  const inset = $derived(Math.max(ownInset, axis?.inset ?? 0));
  $effect(() => axis?.report(uid, ownGutter, ownInset));
  const room = $derived(Math.max(1, plot - inset * 2));

  const sx = (t: number) => inset + ((t - view.from) / shownSpan) * room;
  const sy = (value: number) =>
    bottom - ((value - view.min) / (view.max - view.min)) * (bottom - TOP);
  const inside = (points: readonly Spot[]) => trimmed(points, inset, inset + room);
  const timeAt = (x: number) => from + Math.min(1, Math.max(0, (x - inset) / room)) * span;
  const inPlot = (x: number, room = 0) => x >= room && x <= plot - room;

  const canvased = $derived(
    renderer === 'canvas' ||
      (renderer === 'auto' && layers.reduce((sum, layer) => sum + layer.length, 0) > CANVAS_AT)
  );
  const trace = $derived(dense ? straight : curve);
  const fillTo = $derived(dense ? straightBetween : areaBetween);

  const shownOf = <P extends { x: number }>(points: readonly P[]) =>
    points.slice(
      Math.max(0, firstAt(points, view.from) - 2),
      firstAt(points, view.from + shownSpan) + 2
    );

  const drawn = $derived(
    view.layers.slice(0, series.length).map((layer, index) => {
      const item = series[index];
      const runs = runsOf(shownOf(layer.points), sparse || dense ? Infinity : view.step * 2.5).map(
        (run) => ({
          top: inside(run.map((p): Spot => [sx(p.x), sy(p.high)])),
          base: inside(run.map((p): Spot => [sx(p.x), sy(p.low)]))
        })
      );
      return {
        id: item.id,
        name: item.label ?? item.id,
        color: seriesColor(item, index),
        dashed: !!item.dashed,
        points: item.points,
        line: runs.map((run) => trace(run.top)).join(''),
        area: display === 'lines' ? '' : runs.map((run) => fillTo(run.top, run.base)).join(''),
        lone: runs.filter((run) => run.top.length === 1).map((run) => run.top[0]),
        bars: barred ? barsOf(index) : ''
      };
    })
  );

  const pastLines = $derived(
    ghosts.flatMap((ghost, index) => {
      const layer = view.layers[series.length + index];
      if (!layer) return [];
      const runs = runsOf(shownOf(layer.points), sparse || dense ? Infinity : view.step * 2.5);
      return [
        {
          id: ghost.id,
          color: ghost.color,
          line: runs
            .map((run) => trace(inside(run.map((p): Spot => [sx(p.x), sy(p.high)]))))
            .join('')
        }
      ];
    })
  );

  const usual = $derived(
    expected
      .filter((item) => !away.has(item.seriesId) && series.some(({ id }) => id === item.seriesId))
      .map((item) => {
        const index = series.findIndex(({ id }) => id === item.seriesId);
        const first = Math.max(0, firstAt(item.points, from) - 1);
        const last = Math.min(item.points.length, firstAt(item.points, to) + 2);
        const every = Math.max(1, Math.floor((last - first) / target));
        const points = item.points.slice(first, last).filter((_, i) => i % every === 0);
        const odd = runsOf(
          thin(unusual(within(series[index].points, from, to, 1), item), target, widest),
          widest
        ).map((run) => inside(run.map((p): Spot => [sx(p.x), sy(p.y!)])));
        return {
          ...item,
          color: seriesColor(series[index], index),
          area: straightBetween(
            inside(points.map((p): Spot => [sx(p.x), sy(p.high)])),
            inside(points.map((p): Spot => [sx(p.x), sy(p.low)]))
          ),
          odd: stacked ? '' : odd.map((run) => trace(run)).join(''),
          lone: stacked ? [] : odd.filter((run) => run.length === 1).map(([spot]) => spot)
        };
      })
  );

  const peaksByTime = $derived.by(() => {
    const above = new Map<number, number>();
    const below = new Map<number, number>();
    if (display === 'stacked')
      layers.forEach((layer, index) => {
        if (away.has(series[index].id)) return;
        for (const p of layer) if (p.y) (p.y < 0 ? below : above).set(p.x, index);
      });
    return { above, below };
  });

  function barsOf(index: number) {
    const place = seen.findIndex((item) => item.id === series[index].id);
    const count = display === 'bars' ? Math.max(1, seen.length) : 1;
    const slot = barWidth / count;
    const wide = Math.max(1, slot - (count > 1 && slot > 5 ? 2 : count > 1 && slot > 3 ? 1 : 0));
    const shift = count > 1 ? Math.max(0, place) * slot : 0;
    return shownOf(view.layers[index].points)
      .map((p) => {
        if (p.y === null) return '';
        const start = sx(p.x) - barWidth / 2 + shift;
        const x = Math.max(start, inset - barWidth / 2);
        const thick = Math.min(start + wide, inset + room + barWidth / 2) - x;
        if (thick <= 0) return '';
        const base = display === 'stacked' && place > 0;
        if (!p.y && base) return '';
        const foot = sy(p.low);
        const length = Math.abs(foot - sy(p.high));
        const way = p.y < 0 ? -1 : 1;
        const tall = Math.max(p.y ? 0.5 : 1, length);
        const last = way < 0 ? peaksByTime.below : peaksByTime.above;
        const topmost = display === 'bars' || last.get(p.x) === index;
        return barPath(x, foot - way * tall, thick, way * tall, topmost ? BAR_ROUND : 0);
      })
      .join('');
  }

  const gaps = $derived(
    sparse
      ? []
      : emptySpans(
          seen.flatMap((item) => coverOf(item.points, widest)),
          from,
          to,
          Math.max(widest, span * 0.02)
        )
  );

  const limitNames = $derived(
    new Map(
      thresholds.map(({ label }) => [label, ruler ? fitted(label, plot - 8, ruler.widthOf) : label])
    )
  );
  const limits = $derived.by(() => {
    const sorted = [...thresholds].sort((a, b) => a.value - b.value);
    return sorted
      .filter((limit) => limit.value < scale.max)
      .map((limit, i) => ({
        ...limit,
        crossed: limit.value >= scale.min,
        line: sy(Math.max(limit.value, scale.min)),
        name: limitNames.get(limit.label) ?? limit.label,
        top: sy(Math.min(Math.max(sorted[i + 1]?.value ?? scale.max, scale.min), scale.max))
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

  const marks = $derived([
    ...keyedBy(
      [...(group?.events ?? []), ...events].filter((event) => event.t >= from && event.t <= to),
      (event) => `event ${event.t} ${event.label}`
    ).map((event) => ({
      key: event.key,
      kind: 'event' as const,
      t: event.t,
      label: event.label,
      detail: [event.detail, event.actor && `by ${event.actor}`].filter(Boolean).join(', '),
      x: sx(event.t),
      color: EVENT_COLORS[event.tone ?? 'neutral']
    })),
    ...notes
      .filter((note) => note.t >= from && note.t <= to)
      .map((note) => ({
        key: `note ${note.id}`,
        kind: 'note' as const,
        t: note.t,
        label: note.text,
        detail: note.author ?? '',
        x: sx(note.t),
        color: 'var(--accent)'
      }))
  ]);

  const rings = $derived(
    findings.flatMap((finding) => {
      const index = series.findIndex((item) => item.id === finding.seriesId);
      const value =
        index < 0 || away.has(finding.seriesId) ? null : heightsAt(finding.t, step)[index];
      return value == null || finding.t < from || finding.t > to
        ? []
        : [{ ...finding, x: sx(finding.t), y: sy(value) }];
    })
  );

  const tops = $derived.by(() => {
    if (!peaks || (display !== 'lines' && display !== 'areas')) return [];
    const first = drawn.find((item) => item.points.length > 4 && !away.has(item.id));
    if (!first) return [];
    const known = within(first.points, from, to).flatMap((p) =>
      p.y === null ? [] : [{ x: p.x, y: p.y }]
    );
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
    timeTicks(from, to, plot, daily).map((tick) => ({
      ...tick,
      x: sx(tick.t),
      at: kept(sx(tick.t), tick.text.length * charWidth, plot)
    }))
  );
  const cross = $derived(at !== null && at >= from && at <= to ? sx(at) : null);

  function heightsAt(t: number, tolerance: number): (number | null)[] {
    const sums = [0, 0];
    return series.map((item) => {
      if (away.has(item.id)) return null;
      const value = valueAt(item.points, t, tolerance);
      if (value === null || !stacked) return value;
      return (sums[splits && value < 0 ? 1 : 0] += value);
    });
  }

  const readings = $derived.by(() => {
    if (at === null || cross === null) return [];
    const highs = heightsAt(at, step * 0.75);
    return drawn.flatMap((item, index) => {
      const high = highs[index];
      const value = high === null ? null : valueAt(item.points, at, step * 0.75);
      if (value === null || high === null) return [];
      return [
        {
          id: item.id,
          name: item.name,
          color: item.color,
          value,
          y: sy(high),
          before: past(item.id)
        }
      ];
    });
  });

  function past(id: string): number | null {
    if (!compare || at === null) return null;
    const item = (compare.series ?? series).find((other) => other.id === id);
    return item ? valueAt(item.points, at - compare.offset, step * 0.75) : null;
  }

  const nearest = $derived(
    pointer && readings.length
      ? readings.reduce((a, b) => (Math.abs(b.y - pointer!.y) < Math.abs(a.y - pointer!.y) ? b : a))
      : null
  );

  const change = (now: number | null, before: number | null) => {
    const delta = deltaOf(now, before);
    return delta ? deltaText(delta, format) : undefined;
  };

  const measuring = $derived.by(() => {
    if (!measured || measured.to <= from || measured.from >= to) return null;
    const x = sx(Math.max(from, measured.from));
    return { x, width: Math.max(1, sx(Math.min(to, measured.to)) - x) };
  });

  const changes = $derived.by((): TipRow[] => {
    if (!measured || !measuring) return [];
    const ranked = seen.flatMap((item) => {
      const result = measureOf(item.points, measured.from, measured.to);
      return result && result.start !== null && result.end !== null
        ? [{ item, start: result.start, end: result.end }]
        : [];
    });
    const most = ranked
      .sort((a, b) => Math.abs(b.end - b.start) - Math.abs(a.end - a.start))
      .slice(0, MOST_READINGS);
    return most.map(({ item, start: first, end: last }) => ({
      kind: 'series',
      name: item.label ?? item.id,
      value: `${format(first)} → ${format(last)}`,
      delta: change(last, first),
      color: drawn.find(({ id }) => id === item.id)?.color ?? 'var(--text-muted)'
    }));
  });

  const summed = $derived.by(() => {
    const measured = readings.filter(
      ({ id }) => !series.some((item) => item.id === id && item.projected)
    );
    return measured.length ? measured : readings;
  });

  const tip = $derived.by((): TipRow[] => {
    if (cross === null || measuring || (group && !pointer && !keyed)) return [];
    const near = (x: number, reach: number) => Math.abs(x - (pointer?.x ?? cross)) <= reach;
    const listed = readings.length > MOST_READINGS && nearest ? [nearest] : readings;
    return [
      ...listed.slice(0, MOST_READINGS).map((reading) => ({
        kind: 'series' as const,
        name: reading.name,
        value: format(reading.value),
        delta: compare ? change(reading.value, reading.before) : undefined,
        color: reading.color,
        strong: series.length > 1 && reading.id === front
      })),
      ...(compare && listed.length === 1 && listed[0].before !== null
        ? [
            {
              kind: 'before' as const,
              name: compare.label.charAt(0).toUpperCase() + compare.label.slice(1),
              value: format(listed[0].before),
              delta: '',
              color: listed[0].color
            }
          ]
        : []),
      ...(stacked && summed.length > 1
        ? [
            {
              kind: 'total' as const,
              name: 'Total',
              value: format(summed.reduce((sum, reading) => sum + reading.value, 0)),
              color: 'transparent'
            }
          ]
        : []),
      ...usual.flatMap((item) => {
        const reading = readings.find(({ id }) => id === item.seriesId);
        const span = at === null ? null : expectedAt(item, at);
        if (!span || (reading && reading.value >= span.low && reading.value <= span.high))
          return [];
        return [
          {
            kind: 'band' as const,
            name: item.label ?? 'Expected',
            value: `${format(span.low)} to ${format(span.high)}`,
            color: reading ? 'var(--status-error-solid)' : item.color
          }
        ];
      }),
      ...marks
        .filter((mark) => near(mark.x, NEAR))
        .map((mark) => ({
          kind: mark.kind,
          name: mark.label,
          detail: mark.detail,
          color: mark.color
        })),
      ...tinted
        .filter((band) => near(band.x + band.width / 2, band.width / 2 + 2))
        .map((band) => ({
          kind: 'band' as const,
          name: band.label,
          color: `var(--status-${band.tone ?? 'error'}-solid)`
        })),
      ...limits
        .filter(
          (limit) =>
            limit.crossed &&
            (pointer ? Math.abs(pointer.y - limit.line) <= NEAR_LIMIT : limit.name !== limit.label)
        )
        .map((limit) => ({
          kind: 'limit' as const,
          name: limit.label,
          value: format(limit.value),
          color: `var(--status-${limit.tone}-solid)`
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

  const now = $derived(at === null ? '' : chartTime(at, span, step < 60_000, daily));
  const nowWidth = $derived(now.length * charWidth + 12);
  const spokenChange = $derived(
    measured && measuring
      ? [
          `${chartTime(measured.from, span, false, daily)} to ${chartTime(measured.to, span, false, daily)}`,
          ...changes.map((row) => `${row.name} ${row.value} ${row.delta ?? ''}`)
        ].join(', ')
      : ''
  );
  const spoken = $derived(
    spokenChange ||
      (at === null
        ? 'No time picked'
        : [now, ...readings.map((r) => `${r.name} ${format(r.value)}`)].join(', '))
  );
  const summary = $derived(
    describe(
      seen.map((item) => ({ ...item, points: settled[series.indexOf(item)] })),
      from,
      to,
      format
    )
  );
  const ends = $derived(
    !following || held || barred || stacked || status !== 'ready'
      ? []
      : view.layers.slice(0, series.length).flatMap((layer, index) => {
          const last = layer.points.findLast((p) => p.y !== null);
          return !last || away.has(layer.id)
            ? []
            : [{ id: layer.id, x: sx(last.x), y: sy(last.high), color: drawn[index].color }];
        })
  );
  const filled = $derived(
    !empty || seen.some((item) => within(item.points, from, to).some(({ y }) => y !== null))
  );
  const waiting = $derived(legend !== false && !series.length && seriesCount > 1);
  const named = $derived(!waiting && (legend ?? series.length > 1));

  function snap(t: number): number {
    let best: number | null = null;
    for (const item of seen) {
      const near = nearestPoint(item.points, t);
      if (near && (best === null || Math.abs(near.x - t) < Math.abs(best - t))) best = near.x;
    }
    return best !== null && Math.abs(best - t) <= step * 0.75 ? best : t;
  }

  function place(event: PointerEvent) {
    const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
    return {
      x: Math.min(Math.max(event.clientX - box.left, 0), plot),
      y: Math.min(Math.max(event.clientY - box.top, 0), bottom)
    };
  }

  function measure(a: number, b: number) {
    link.measurer = uid;
    link.measured = { from: Math.min(a, b), to: Math.max(a, b) };
  }

  function move(event: PointerEvent) {
    const spot = place(event);
    if (touches.has(event.pointerId)) touches.set(event.pointerId, spot.x);
    if (touches.size === 2 && touches.has(event.pointerId)) {
      const [a, b] = [...touches.values()];
      spread = true;
      return measure(snap(timeAt(a)), snap(timeAt(b)));
    }
    if (spread && event.pointerType === 'touch') return;
    pointer = spot;
    keyed = false;
    if (origin !== null) measure(origin, snap(timeAt(spot.x)));
    point(snap(timeAt(spot.x)));
    if (series.length > 1) emphasis = isolated ?? nearest?.id ?? null;
  }

  function leave() {
    if (origin !== null) return;
    pointer = null;
    keyed = false;
    point(null);
    if (series.length > 1) emphasis = isolated;
  }

  function down(event: PointerEvent) {
    if (event.pointerType === 'touch') {
      if (!touches.size) {
        spread = false;
        link.measured = null;
      }
      touches.set(event.pointerId, place(event).x);
      return move(event);
    }
    if (event.button !== 0) return;
    const t = snap(timeAt(place(event).x));
    if ((event.altKey || placing) && onnote) return onnote(t);
    const way = zooms ? link.drag : 'measure';
    pressed = event.shiftKey && zooms ? (way === 'zoom' ? 'measure' : 'zoom') : way;
    origin = t;
    link.measured = null;
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  }

  function up(event: PointerEvent) {
    if (touches.size) {
      const both = touches.size === 2;
      touches.delete(event.pointerId);
      if (both) finish(zooms ? link.drag : 'measure');
      else if (!spread && placing && onnote) onnote(snap(timeAt(place(event).x)));
      if (!touches.size) spread = false;
      return;
    }
    if (origin === null) return;
    origin = null;
    finish(pressed);
  }

  function finish(way: ChartDrag) {
    if (!measured) return;
    const wide = Math.abs(sx(measured.to) - sx(measured.from)) >= LEAST_ZOOM;
    if (!wide) {
      link.measured = null;
      return;
    }
    if (way === 'zoom') enlarge(measured);
  }

  function enlarge(picked: ChartRange) {
    link.measured = null;
    if (keeps) announce(link.zoomTo(picked.from, picked.to));
    else onzoom?.(picked.from, picked.to);
  }

  function announce(moved: boolean) {
    const range = group?.range;
    if (moved && range) onzoom?.(range.from, range.to);
  }

  function resize(by: number) {
    const middle = at ?? (from + to) / 2;
    const half = (span * by) / 2;
    const next = {
      from: Math.max(whole.from, middle - half),
      to: Math.min(whole.to, middle + half)
    };
    if (next.from <= whole.from && next.to >= whole.to) announce(link.reset());
    else announce(link.zoomTo(next.from, next.to));
  }

  function drop() {
    origin = null;
    spread = false;
    touches.clear();
    link.measured = null;
    leave();
  }

  function times() {
    const most = dense
      ? [seen.reduce((a, b) => (b.points.length > a.points.length ? b : a))]
      : seen;
    return [...new Set(most.flatMap((item) => within(item.points, from, to).map((p) => p.x)))].sort(
      (a, b) => a - b
    );
  }

  function keydown(event: KeyboardEvent) {
    if (event.metaKey || event.ctrlKey) return;
    if (event.key === 'Escape' && (measured || at !== null)) {
      event.preventDefault();
      event.stopPropagation();
      if (measured) {
        link.measured = null;
        return;
      }
      return leave();
    }
    if (event.key === 'Enter' && measured && zooms) return enlarge(measured);
    if (event.key.toLowerCase() === 'n' && onnote && at !== null) {
      event.preventDefault();
      return onnote(at);
    }
    if (keeps && ['+', '=', '-', 'Backspace'].includes(event.key)) {
      event.preventDefault();
      if (event.key === 'Backspace') return announce(link.back());
      return resize(event.key === '-' ? 2 : 0.5);
    }
    if (!seen.length) return;
    const all = times();
    if (!all.length) return;
    const last = all.length - 1;
    const here = at === null ? -1 : all.findIndex((t) => t >= at);
    const next = {
      ArrowRight: here < 0 ? 0 : Math.min(last, here + 1),
      ArrowLeft: here < 0 ? last : Math.max(0, here - 1),
      PageDown: Math.max(0, (here < 0 ? last : here) - PAGE),
      PageUp: Math.min(last, Math.max(0, here) + PAGE),
      Home: 0,
      End: last
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    pointer = null;
    keyed = true;
    if (event.shiftKey) {
      anchor = measured && anchor !== null ? anchor : (at ?? all[next]);
      measure(anchor, all[next]);
    } else {
      anchor = null;
      link.measured = null;
    }
    point(all[next]);
  }

  let anchor: number | null = null;

  let near: string | null = null;
  const forward = (id: string) => (emphasis = near = id);
  const back = () => {
    near = null;
    emphasis = isolated;
  };

  function pick(event: MouseEvent, id: string) {
    if (event.altKey) return hide(id);
    if (away.has(id) && alone === null) return hide(id);
    isolated = isolated === id ? null : id;
    emphasis = isolated ?? near;
  }

  function hide(id: string) {
    isolated = null;
    hidden = hidden.includes(id) ? hidden.filter((other) => other !== id) : [...hidden, id];
    emphasis = null;
  }

  const inks = $derived(
    canvased
      ? [
          ...pastLines.map((item) => ({
            id: `before:${item.id}`,
            color: item.color,
            line: item.line,
            area: '',
            bars: '',
            lone: [],
            dots: [2, 4],
            solid: false,
            shown: 0.55
          })),
          ...drawn.map((item) => ({
            id: item.id,
            color: item.color,
            line: barred ? '' : item.line,
            area: item.area,
            bars: item.bars,
            lone: item.lone,
            dots: item.dashed ? [3, 3] : [],
            solid: stacked,
            shown: away.has(item.id) ? 0 : 1
          }))
        ]
      : []
  );
  const weight = 1.5;

  function knobY(id: string, fallback: number) {
    if (cross === null || barred) return fallback;
    const layer = view.layers.find((item) => item.id === id);
    const t = view.from + ((cross - inset) / room) * shownSpan;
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

  function measureNames(el: HTMLElement) {
    const observer = new ResizeObserver(() => {
      ruler = {
        widthOf: (text) => {
          const { textContent } = el;
          el.textContent = text;
          const wide = el.offsetWidth;
          el.textContent = textContent;
          return wide;
        }
      };
    });
    observer.observe(el);
    return () => observer.disconnect();
  }
</script>

{#snippet ground()}
  {#each status === 'loading' ? [] : scale.ticks as tick (tick.value)}
    <g in:appear out:vanish>
      <line class="rule" x1="0" x2={plot} y1={sy(tick.value)} y2={sy(tick.value)} />
      <text class="axis" x={width} y={sy(tick.value)} text-anchor="end" dominant-baseline="middle"
        >{tick.text}</text
      >
    </g>
  {/each}

  <svg class="window" width={plot} height={bottom + EDGE}>
    {#if status !== 'loading'}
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
    {/if}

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

    {#each usual as item (item.seriesId)}
      <path class="usual" d={item.area} style:--series={item.color} in:appear out:vanish />
    {/each}
  </svg>
{/snippet}

{#snippet marking()}
  <svg class="window" width={plot} height={bottom + EDGE}>
    {#each pastLines as item (item.id)}
      <path
        class="before"
        d={item.line}
        data-before={item.id}
        style:--series={item.color}
        in:appear
        out:vanish
      />
    {/each}
    {#each drawn as item, index (item.id)}
      <g
        class="series"
        class:series--dim={front !== null && front !== item.id}
        class:series--away={away.has(item.id)}
        data-series={item.id}
        style:--series={item.color}
      >
        <g in:appear out:vanish>
          {#if barred}
            <path class="bar" d={item.bars} in:appear out:vanish />
          {:else}
            <g in:appear out:vanish>
              {#if display !== 'lines'}
                <path
                  class="area"
                  class:area--stacked={stacked}
                  d={item.area}
                  fill={stacked ? undefined : `url(#fill-${uid}-${index})`}
                  in:appear
                  out:vanish
                />
              {/if}
              <path
                class="line"
                class:line--dashed={item.dashed}
                class:line--strong={front === item.id}
                d={item.line}
              />
              {#each item.lone as [x, y], i (i)}
                <circle class="dot" cx={x} cy={y} r="2" />
              {/each}
            </g>
          {/if}
        </g>
      </g>
    {/each}
  </svg>
{/snippet}

{#snippet over()}
  <g>
    <svg class="window" width={plot} height={bottom + EDGE}>
      {#each usual as item (item.seriesId)}
        <path class="odd" d={item.odd} />
        {#each item.lone as [x, y], i (i)}
          <circle class="odd-dot" cx={x} cy={y} r="3" />
        {/each}
      {/each}
    </svg>
    {#each limits.filter((limit) => limit.crossed) as limit, i (i)}
      <g in:appear out:vanish>
        <line class="limit tone--{limit.tone}" x1="0" x2={plot} y1={limit.line} y2={limit.line} />
        <text class="limit-name" x="4" y={limit.line < TOP + 8 ? limit.line + 14 : limit.line - 5}
          >{limit.name}</text
        >
      </g>
    {/each}

    {#each marks as mark (mark.key)}
      {#if inPlot(mark.x)}
        <g style:--series={mark.color} in:appear out:vanish>
          <line
            class="event"
            class:event--near={cross !== null && Math.abs(mark.x - cross) <= NEAR}
            x1={mark.x}
            x2={mark.x}
            y1={TOP - 4}
            y2={bottom}
          />
          {#if mark.kind === 'note'}
            <circle class="event-head" cx={mark.x} cy={TOP - 4} r="3.5" />
          {:else}
            <rect
              class="event-head"
              x={mark.x - 3}
              y={TOP - 7}
              width="6"
              height="6"
              rx="1.5"
              transform="rotate(45 {mark.x} {TOP - 4})"
            />
          {/if}
        </g>
      {/if}
    {/each}

    {#each tops as peak, i (i)}
      <g in:appear out:vanish>
        <circle class="knob knob--peak" cx={peak.x} cy={peak.y} r="3" style:--series={peak.color} />
        <text
          class="top"
          x={kept(peak.x, peak.text.length * charWidth + 4, plot)}
          y={Math.max(peak.y - 8, TOP + 8)}
          text-anchor="middle">{peak.text}</text
        >
      </g>
    {/each}

    {#each rings as ring, i (i)}
      {#if inPlot(ring.x)}
        <circle class="ring" cx={ring.x} cy={ring.y} r="7" in:appear out:vanish />
      {/if}
    {/each}

    {#each ends as item (item.id)}
      {#if inPlot(item.x)}
        <g style:--series={item.color} in:appear out:vanish>
          <circle class="beat" cx={item.x} cy={item.y} r="3.5" data-motion="progress" />
          <circle class="knob" cx={item.x} cy={item.y} r="3.5" />
        </g>
      {/if}
    {/each}

    {#if measuring}
      <g in:appear out:vanish>
        <rect
          class="picked"
          x={measuring.x}
          y={TOP}
          width={measuring.width}
          height={bottom - TOP}
        />
      </g>
    {/if}

    {#if cross !== null}
      <g in:appear out:vanish>
        <line class="cross" x1={cross} x2={cross} y1={TOP} y2={bottom} />
        {#if !measuring}
          {#each readings as reading (reading.id)}
            <circle
              class="knob"
              class:knob--dim={front !== null && front !== reading.id}
              cx={cross}
              cy={knobY(reading.id, reading.y)}
              r="3.5"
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
            x={tick.at}
            y={height - 6}
            text-anchor="middle">{tick.text}</text
          >
        </g>
      {/if}
    {/each}
  </g>
{/snippet}

<figure class="chart {className}" aria-label={label} aria-busy={status === 'loading' || undefined}>
  {#if ranges}
    <ChartBar
      {link}
      {label}
      {ranges}
      bind:range
      bind:paused
      from={whole.from}
      to={whole.to}
      live={following}
      onrange={pickRange}
    />
  {/if}
  <div
    class="plot"
    data-plot
    data-renderer={canvased ? 'canvas' : 'svg'}
    style:--weight="{weight}px"
    style:height="{height}px"
    bind:clientWidth={() => width, (next) => (width = next || width)}
  >
    <span class="probe" aria-hidden="true" {@attach probe}>0000000000</span>
    {#if thresholds.length}
      <span class="probe probe--limit" aria-hidden="true" {@attach measureNames}>0</span>
    {/if}
    {#if width > 0}
      <svg {width} {height} aria-hidden="true" in:appear>
        <defs>
          <pattern
            id="gap-{uid}"
            width="6"
            height="6"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <line class="hatch" x1="0" y1="0" x2="0" y2="6" />
          </pattern>
          {#if display === 'areas'}
            {#each drawn as item, index (item.id)}
              <linearGradient id="fill-{uid}-{index}" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-opacity="0.24" style:stop-color={item.color} />
                <stop offset="100%" stop-opacity="0.02" style:stop-color={item.color} />
              </linearGradient>
            {/each}
          {/if}
        </defs>
        {@render ground()}
        {#if !canvased}
          {@render marking()}
          {@render over()}
        {/if}
      </svg>
      {#if canvased}
        <ChartCanvas
          left={0}
          painting={{ width: plot, height: bottom + EDGE, layers: inks, weight }}
          {front}
        />
        <svg class="above" {width} {height} aria-hidden="true">{@render over()}</svg>
      {/if}

      <div class="field" style:width="{plot}px">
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
          class:hit--zoom={zooms}
          role="slider"
          tabindex="0"
          aria-label="Time on {label}"
          aria-describedby="{uid}-summary"
          aria-valuemin={from}
          aria-valuemax={to}
          aria-valuenow={at ?? to}
          aria-valuetext={spoken}
          style:height="{bottom}px"
          onpointermove={move}
          onpointerdown={down}
          onpointerup={up}
          onpointercancel={drop}
          onpointerleave={leave}
          ondblclick={() => keeps && announce(link.reset())}
          onkeydown={keydown}
          onblur={leave}
        ></div>

        {#if keeps && link.resets}<ChartReset onclick={() => announce(link.reset())} />{/if}

        {#if measuring && changes.length && link.measurer === uid}
          <ChartTip
            heading="{chartTime(measured!.from, span, false, daily)} – {chartTime(
              measured!.to,
              span,
              false,
              daily
            )}"
            aside={spanText(measured!.to - measured!.from)}
            rows={changes}
            at={measuring.x + measuring.width}
            {plot}
          />
        {:else if tip.length && cross !== null}<ChartTip rows={tip} at={cross} {plot} />{/if}
      </div>
    {/if}
    <ChartNotice
      {status}
      {onretry}
      empty={filled ? undefined : empty}
      foot={AXIS}
      shape={barred ? 'bars' : 'area'}
    />
  </div>
  <p class="summary" id="{uid}-summary">{summary}</p>
  <div class="names">
    {#if waiting}
      <div class="legend"><span class="key"><Skeleton width="4rem" height="0.5rem" /></span></div>
    {/if}
    {#if named}
      <ul class="legend" in:appear out:vanish {@attach reflow()}>
        {#each drawn as item (item.id)}
          <li
            class="entry"
            class:entry--dim={(front !== null && front !== item.id) || away.has(item.id)}
            in:arrive
            out:depart
          >
            <button
              type="button"
              class="key"
              {@attach titled(() => item.name)}
              aria-label={hidden.includes(item.id) ? `${item.name}, hidden` : undefined}
              aria-pressed={isolated === item.id}
              onpointerenter={() => forward(item.id)}
              onpointerleave={back}
              onfocus={(event) => {
                if (event.currentTarget.matches(':focus-visible')) forward(item.id);
              }}
              onblur={back}
              onclick={(event) => pick(event, item.id)}
              onkeydown={(event) => {
                if (event.key.toLowerCase() === 'h' && !event.metaKey && !event.ctrlKey)
                  hide(item.id);
              }}
              {@attach lift('control')}
            >
              <span class="swatch" class:swatch--dashed={item.dashed} style:--series={item.color}
              ></span>
              <span class="name" data-truncates class:name--away={hidden.includes(item.id)}
                >{item.name}</span
              >
            </button>
          </li>
        {/each}
      </ul>
    {/if}
  </div>
</figure>

<style>
  :where(.plot svg, .plot svg *) {
    transition: none;
  }
  .chart {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    width: 100%;
    min-width: 0;
    margin: 0;
    font-size: var(--text-micro);
    font-variant-numeric: tabular-nums;
    line-height: var(--lh-micro);
    --rond: var(--rond-data);
    --dim: 0.22;
    --strong: 2.25px;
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
  .window {
    overflow: hidden;
  }
  .probe {
    position: absolute;
    visibility: hidden;
  }
  .probe--limit {
    white-space: pre;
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
  .series--away {
    opacity: 0;
  }
  .series--dim:not(.series--away) {
    opacity: var(--dim);
  }
  .knob--dim {
    opacity: max(var(--dim), 0.3);
  }
  .line {
    fill: none;
    stroke: color-mix(in oklab, var(--series) var(--line-strength), var(--text-default));
    stroke-width: var(--weight);
    stroke-linejoin: round;
    stroke-linecap: round;
    transition: stroke-width var(--fade-color) var(--curve-out);
  }
  .line--strong {
    stroke-width: var(--strong);
  }
  .line--dashed {
    stroke-dasharray: 3 3;
  }
  .area--stacked {
    fill: var(--series);
    opacity: 0.3;
  }
  .before {
    fill: none;
    stroke: var(--series);
    stroke-width: 1.5px;
    stroke-linecap: round;
    stroke-linejoin: round;
    stroke-dasharray: 2 4;
    opacity: 0.55;
  }
  .usual {
    fill: color-mix(in oklab, var(--series) 16%, transparent);
  }
  .odd {
    fill: none;
    stroke: var(--status-error-solid);
    stroke-width: 3px;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .odd-dot {
    fill: var(--status-error-solid);
  }
  .beat {
    fill: var(--series);
    opacity: 0.4;
    transform-box: fill-box;
    transform-origin: center;
    animation: beat 1.8s ease-out infinite;
  }
  @keyframes beat {
    to {
      opacity: 0;
      transform: scale(calc(1 + 1.75 * var(--motion-move)));
    }
  }
  .bar,
  .dot,
  .event-head {
    fill: var(--series);
  }
  .bar {
    opacity: 0.85;
  }
  .event {
    stroke: var(--series);
    stroke-width: 1;
    stroke-dasharray: 2 3;
    opacity: 0.8;
  }
  .event--near {
    stroke-dasharray: none;
    opacity: 1;
  }
  .zone {
    fill: color-mix(in oklab, var(--tone) 9%, transparent);
  }
  .zone.tone--error {
    fill: color-mix(in oklab, var(--tone) 10%, transparent);
  }
  .limit {
    stroke: color-mix(in oklab, var(--tone) 55%, transparent);
    stroke-width: 1;
    stroke-dasharray: 4 3;
    shape-rendering: crispEdges;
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
  .knob--peak {
    stroke-width: 1.5;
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
    bottom: 2px;
    left: 0;
    height: 1.0625rem;
    border-radius: var(--radius-pill);
    background: var(--text-default);
    color: var(--bg-surface);
    font-weight: var(--weight-medium);
    line-height: 1.0625rem;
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
  .summary {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: 0;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
  .above {
    pointer-events: none;
  }
  .names {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
  }
  .names:not(:has(> *)) {
    display: none;
  }
  .names > * {
    grid-area: 1 / 1;
  }
  .legend {
    position: relative;
    align-self: start;
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
    margin: 0 calc(var(--key-pad) * -1);
    padding: 0;
    color: var(--text-default);
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
    list-style: none;
    --key-pad: 0.375rem;
  }
  .entry {
    min-width: 0;
    max-width: 100%;
  }
  .entry--dim .key {
    color: var(--text-muted);
  }
  .entry--dim .swatch {
    opacity: max(var(--dim), 0.5);
  }
  .key {
    display: flex;
    align-items: center;
    gap: 0.375rem;
    max-width: 100%;
    height: 1.5rem;
    padding: 0 var(--key-pad);
    border: 0;
    border-radius: var(--radius-mark);
    corner-shape: var(--corner-capsule);
    background: none;
    color: inherit;
    font: inherit;
    cursor: pointer;
    --motion-also: color var(--fade-color) var(--curve-out);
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
  .name--away {
    text-decoration: line-through;
  }
  .swatch {
    flex-shrink: 0;
    width: 0.75rem;
    height: 2px;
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
