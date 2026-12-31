import {
  chartTime,
  nearestPoint,
  OTHER_COLOR,
  runsOf,
  SERIES_COLORS,
  valueAt,
  type Spot
} from './chart';
import type {
  ChartAggregate,
  ChartPoint,
  ChartCompare,
  ChartEvent,
  ChartExpected,
  ChartRange,
  ChartRangeOption,
  ChartSeries,
  HeatmapCell
} from './types';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export const CHART_RANGES: readonly ChartRangeOption[] = [
  { value: '1h', label: '1h', name: 'Last hour', span: HOUR },
  { value: '6h', label: '6h', name: 'Last 6 hours', span: 6 * HOUR },
  { value: '24h', label: '24h', name: 'Last 24 hours', span: DAY },
  { value: '7d', label: '7d', name: 'Last 7 days', span: 7 * DAY },
  { value: '30d', label: '30d', name: 'Last 30 days', span: 30 * DAY }
];

export const COMPARE_OPTIONS = [
  { value: 'previous', label: 'Previous period', short: 'previous period' },
  { value: 'day', label: 'Day before', short: 'day before' },
  { value: 'week', label: 'Week before', short: 'week before' },
  { value: 'month', label: '4 weeks before', short: '4 weeks before' }
] as const;

export type CompareId = (typeof COMPARE_OPTIONS)[number]['value'];

export function compareOffset(id: string, span: number): number {
  if (id === 'day') return DAY;
  if (id === 'week') return 7 * DAY;
  if (id === 'month') return 28 * DAY;
  return span;
}

export const compareName = (id: string) =>
  COMPARE_OPTIONS.find((option) => option.value === id)?.short ?? 'before';

export function firstAt(points: readonly { x: number }[], t: number): number {
  let low = 0;
  let high = points.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (points[middle].x < t) low = middle + 1;
    else high = middle;
  }
  return low;
}

export function within(
  points: readonly ChartPoint[],
  from: number,
  to: number,
  beside = 0
): readonly ChartPoint[] {
  const start = Math.max(0, firstAt(points, from) - beside);
  let end = firstAt(points, to);
  while (end < points.length && points[end].x <= to) end += 1;
  end = Math.min(points.length, end + beside);
  return start === 0 && end === points.length ? points : points.slice(start, end);
}

export function extentOf(
  series: readonly { points: readonly ChartPoint[] }[],
  from?: number,
  to?: number
): ChartRange | null {
  if (from !== undefined && to !== undefined) return { from, to };
  let low = Infinity;
  let high = -Infinity;
  for (const { points } of series) {
    if (!points.length) continue;
    low = Math.min(low, points[0].x);
    high = Math.max(high, points[points.length - 1].x);
  }
  if (low > high) return null;
  const room = low === high ? 30_000 : 0;
  const range = { from: from ?? low - room, to: to ?? high + room };
  return range.from < range.to ? range : null;
}

export const covered = (points: readonly ChartPoint[], step: number) =>
  points.length ? points[points.length - 1].x - points[0].x + step : 0;

export function lttb(points: readonly ChartPoint[], target: number): readonly ChartPoint[] {
  const n = points.length;
  if (target >= n || n < 3) return points;
  if (target < 3) return [points[0], points[n - 1]];
  const kept: ChartPoint[] = [points[0]];
  const every = (n - 2) / (target - 2);
  let highest = 0;
  let lowest = 0;
  for (let i = 1; i < n; i += 1) {
    if (points[i].y! > points[highest].y!) highest = i;
    if (points[i].y! < points[lowest].y!) lowest = i;
  }
  let a = 0;
  for (let bucket = 0; bucket < target - 2; bucket += 1) {
    const start = Math.floor(bucket * every) + 1;
    const end = Math.floor((bucket + 1) * every) + 1;
    const after = Math.min(n, Math.floor((bucket + 2) * every) + 1);
    let sumX = 0;
    let sumY = 0;
    for (let i = end; i < after; i += 1) {
      sumX += points[i].x;
      sumY += points[i].y!;
    }
    const count = Math.max(1, after - end);
    const nextX = after > end ? sumX / count : points[n - 1].x;
    const nextY = after > end ? sumY / count : points[n - 1].y!;
    const { x: ax, y: ay } = points[a];
    let best = start;
    let most = -1;
    for (let i = start; i < end; i += 1) {
      const area = Math.abs(
        (ax - nextX) * (points[i].y! - ay!) - (ax - points[i].x) * (nextY - ay!)
      );
      if (area > most) {
        most = area;
        best = i;
      }
    }
    if (highest >= start && highest < end) best = highest;
    if (lowest >= start && lowest < end) {
      if (best === highest && lowest !== highest) {
        kept.push(points[Math.min(highest, lowest)]);
        best = Math.max(highest, lowest);
      } else best = lowest;
    }
    kept.push(points[best]);
    a = best;
  }
  kept.push(points[n - 1]);
  return kept;
}

export function thin(
  points: readonly ChartPoint[],
  target: number,
  widest: number
): readonly ChartPoint[] {
  const runs = runsOf(points, widest);
  if (points.length <= target && runs.length < 2) return points;
  const total = runs.reduce((sum, run) => sum + run.length, 0);
  const out: ChartPoint[] = [];
  for (const [i, run] of runs.entries()) {
    if (i > 0) {
      const before = runs[i - 1][runs[i - 1].length - 1].x;
      out.push({ x: (before + run[0].x) / 2, y: null });
    }
    const share = Math.max(3, Math.round((run.length / Math.max(1, total)) * target));
    for (const point of lttb(run, share)) out.push(point);
  }
  return out;
}

export function prepared(
  points: readonly ChartPoint[],
  { from, to }: { from: number; to: number },
  target: number,
  widest: number
): readonly ChartPoint[] {
  const start = Math.max(0, firstAt(points, from) - 1);
  const end = Math.min(points.length, firstAt(points, to) + 2);
  const beside = Math.max(24, Math.round(target / 4));
  return [
    ...thin(points.slice(0, start), beside, widest),
    ...thin(points.slice(start, end), target, widest),
    ...thin(points.slice(end), beside, widest)
  ];
}

export function coverOf(points: readonly ChartPoint[], widest: number): Spot[] {
  const spans: Spot[] = [];
  let start: number | null = null;
  let last = 0;
  for (const { x, y } of points) {
    if (start !== null && (y === null || x - last > widest)) {
      spans.push([start, last]);
      start = null;
    }
    if (y === null) continue;
    start ??= x;
    last = x;
  }
  if (start !== null) spans.push([start, last]);
  return spans;
}

export const AGGREGATES: readonly { value: ChartAggregate; label: string }[] = [
  { value: 'avg', label: 'Average' },
  { value: 'p50', label: 'p50' },
  { value: 'p95', label: 'p95' },
  { value: 'p99', label: 'p99' },
  { value: 'max', label: 'Max' },
  { value: 'min', label: 'Min' },
  { value: 'sum', label: 'Total' },
  { value: 'rate', label: 'Per second' },
  { value: 'last', label: 'Latest' }
];

export const aggregateLabel = (value: ChartAggregate) =>
  AGGREGATES.find((item) => item.value === value)?.label ?? value;

export function quantile(sorted: readonly number[], share: number): number {
  const at = (sorted.length - 1) * share;
  const low = Math.floor(at);
  const high = Math.ceil(at);
  return sorted[low] + (sorted[high] - sorted[low]) * (at - low);
}

export function aggregate(
  points: readonly ChartPoint[],
  how: ChartAggregate,
  span = 0
): number | null {
  const values: number[] = [];
  for (const { y } of points) if (y !== null) values.push(y);
  if (!values.length) return null;
  if (how === 'last') return values[values.length - 1];
  if (how === 'max') return values.reduce((a, b) => Math.max(a, b));
  if (how === 'min') return values.reduce((a, b) => Math.min(a, b));
  if (how === 'p50' || how === 'p95' || how === 'p99')
    return quantile(
      values.sort((a, b) => a - b),
      Number(how.slice(1)) / 100
    );
  const sum = values.reduce((a, b) => a + b, 0);
  if (how === 'sum') return sum;
  if (how === 'rate') return span > 0 ? sum / (span / 1000) : null;
  return sum / values.length;
}

type Figure = {
  series: readonly ChartSeries[];
  line: readonly ChartPoint[];
  how: ChartAggregate;
  adds: 'sum' | 'avg';
  from: number;
  to: number;
  at: number | null;
  step: number;
  span?: number;
};

export function figureOf({
  series,
  line,
  how,
  adds,
  from,
  to,
  at,
  step,
  span = to - from
}: Figure): number | null {
  const pools = adds === 'avg' && how !== 'avg' && how !== 'last';
  const lines = pools ? series.map((item) => item.points) : [line];
  if (at === null)
    return aggregate(
      lines.flatMap((points) => within(points, from, to)),
      how,
      span
    );
  return aggregate(
    lines.map((points) => ({ x: at, y: valueAt(points, at, step * 0.75) })),
    how,
    step
  );
}

export function reaches(
  points: readonly ChartPoint[],
  from: number,
  to: number,
  slack: number
): boolean {
  const first = points.find(({ y }) => y !== null);
  const last = points.findLast(({ y }) => y !== null);
  return !!first && !!last && first.x <= from + slack && last.x >= to - slack;
}

const REGULAR = 0.1;
const TOGETHER = 0.9;

function beatOf(points: readonly ChartPoint[]): number {
  const gaps: number[] = [];
  for (let i = 1; i < points.length; i += 1) gaps.push(points[i].x - points[i - 1].x);
  const middle = [...gaps].sort((a, b) => a - b)[gaps.length >> 1] ?? 0;
  const even = gaps.filter((gap) => Math.abs(gap - middle) <= middle * REGULAR).length;
  return even >= gaps.length * 0.8 ? middle : 0;
}

export function aligned<T extends ChartSeries>(series: readonly T[]): readonly T[] {
  if (series.length < 2) return series;
  const longest = series.reduce((a, b) => (b.points.length > a.points.length ? b : a)).points;
  const same = series.every(({ points }) => {
    let at = 0;
    return points.every(({ x }) => {
      while (at < longest.length && longest[at].x < x) at += 1;
      return longest[at]?.x === x;
    });
  });
  if (same) return series;
  const beat = beatOf(longest);
  if (!beat) return series;
  const all = series
    .flatMap(({ points }, item) => points.map(({ x }, i) => ({ x, item, i })))
    .sort((a, b) => a.x - b.x);
  const slots = series.map(({ points }) => points.map(({ x }) => x));
  let start = -Infinity;
  let taken = new Set<number>();
  for (const { x, item, i } of all) {
    if (x - start >= beat * TOGETHER || taken.has(item)) {
      start = x;
      taken = new Set();
    }
    taken.add(item);
    slots[item][i] = start;
  }
  return series.map((item, at) => ({
    ...item,
    points: item.points.map(({ y }, i) => ({ x: slots[at][i], y }))
  }));
}

export function layersOf(given: readonly ChartSeries[], stacked: boolean, splits = false) {
  const measured = [new Map<number, number>(), new Map<number, number>()];
  const ahead = [new Map<number, number>(), new Map<number, number>()];
  return (stacked ? aligned(given) : given).map((item) => {
    const bases = item.projected ? ahead : measured;
    return item.points.map(({ x, y }) => {
      const base = bases[splits && (y ?? 0) < 0 ? 1 : 0];
      const low = stacked ? (base.get(x) ?? 0) : 0;
      const high = low + (y ?? 0);
      if (stacked) base.set(x, high);
      return { x, y, low, high };
    });
  });
}

export function totalled(given: readonly ChartSeries[], how: 'sum' | 'avg' = 'sum'): ChartPoint[] {
  if (given.length === 1) return [...given[0].points];
  const series = aligned(given);
  const sums = new Map<number, { sum: number; count: number }>();
  for (const item of series)
    for (const { x, y } of item.points) {
      const at = sums.get(x) ?? { sum: 0, count: 0 };
      if (y !== null) {
        at.sum += y;
        at.count += 1;
      }
      sums.set(x, at);
    }
  return [...sums]
    .sort((a, b) => a[0] - b[0])
    .map(([x, { sum, count }]) => ({
      x,
      y: count ? (how === 'sum' ? sum : sum / count) : null
    }));
}

export const OTHER_ID = 'chart:other';

export function colored<T extends ChartSeries>(
  series: readonly T[],
  book: Map<string, string>
): readonly T[] {
  const used = new Set(series.flatMap(({ color }) => (color ? [color] : [])));
  const chosen = new Map<string, string>();
  const open = series.filter(({ color, tone }) => !color && !tone);
  const take = (id: string, color: string) => {
    used.add(color);
    chosen.set(id, color);
  };
  for (const { id } of open) {
    const color = book.get(id);
    if (color && !used.has(color)) take(id, color);
  }
  for (const { id } of open) {
    if (chosen.has(id)) continue;
    const owned = new Set(book.values());
    const free = SERIES_COLORS.filter((color) => !used.has(color));
    const own = SERIES_COLORS[series.findIndex((item) => item.id === id)];
    const color =
      own && free.includes(own) && !owned.has(own)
        ? own
        : (free.find((each) => !owned.has(each)) ??
          [...book.values()].find((held) => free.some((each) => each === held)));
    if (!color) continue;
    for (const [other, held] of book) if (held === color) book.delete(other);
    book.set(id, color);
    take(id, color);
  }
  return series.map((item) =>
    item.color || item.tone ? item : { ...item, color: chosen.get(item.id) ?? OTHER_COLOR }
  );
}

export function named<T>(items: readonly T[], name: (item: T) => string): (T & { key: string })[] {
  const seen = new Map<string, number>();
  return items.map((item) => {
    const base = name(item);
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    return { ...item, key: count ? `${base}#${count}` : base };
  });
}

export const fileName = (title: string) =>
  title
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '') || 'chart';

export function topSeries(
  series: readonly ChartSeries[],
  most: number,
  {
    how = 'sum',
    name = 'Other',
    from = -Infinity,
    to = Infinity
  }: { how?: 'sum' | 'avg'; name?: string; from?: number; to?: number } = {}
): readonly ChartSeries[] {
  const measured = series.filter((item) => !item.projected);
  if (measured.length <= most) return series;
  const size = new Map(
    measured.map((item) => [item, aggregate(within(item.points, from, to), how) ?? 0])
  );
  const ranked = [...measured].sort((a, b) => size.get(b)! - size.get(a)!);
  const rest = ranked.slice(most);
  return [
    ...ranked.slice(0, most),
    {
      id: OTHER_ID,
      label: `${name} (${rest.length})`,
      color: OTHER_COLOR,
      points: totalled(rest, how)
    },
    ...series.filter((item) => item.projected)
  ];
}

export function unseen(
  ids: readonly string[],
  isolated: string | null,
  hidden: readonly string[]
): ReadonlySet<string> {
  if (isolated !== null && ids.includes(isolated))
    return new Set(ids.filter((id) => id !== isolated));
  return new Set(ids.every((id) => hidden.includes(id)) ? [] : hidden);
}

export function tagsOf(series: readonly ChartSeries[]): string[] {
  const names = new Set<string>();
  for (const item of series) for (const name of Object.keys(item.tags ?? {})) names.add(name);
  return [...names];
}

export function splitBy(
  series: readonly ChartSeries[],
  tag: string,
  how: 'sum' | 'avg' = 'sum'
): readonly ChartSeries[] {
  const groups = new Map<string, ChartSeries[]>();
  const id = (item: ChartSeries) =>
    `${item.projected ? 'projected:' : ''}${tag}:${item.tags?.[tag] ?? 'none'}`;
  for (const item of series) groups.set(id(item), [...(groups.get(id(item)) ?? []), item]);
  return [...groups].map(([id, items]) => ({
    id,
    label: `${items[0].tags?.[tag] ?? 'none'}${items[0].projected ? ' (projected)' : ''}`,
    ...(items[0].projected ? { projected: true } : {}),
    ...(items.every((item) => item.dashed) ? { dashed: true } : {}),
    ...(items.length === 1 && items[0].color ? { color: items[0].color } : {}),
    ...(items.length === 1 && items[0].tone ? { tone: items[0].tone } : {}),
    points: totalled(items, how)
  }));
}

export function shareOf(given: readonly ChartSeries[]): readonly ChartSeries[] {
  const series = aligned(given);
  const totalsOf = (items: readonly ChartSeries[]) =>
    new Map(totalled(items).map(({ x, y }) => [x, y]));
  const measured = totalsOf(series.filter((item) => !item.projected));
  const ahead = totalsOf(series.filter((item) => item.projected));
  return series.map((item) => ({
    ...item,
    points: item.points.map(({ x, y }) => {
      const total = (item.projected ? ahead : measured).get(x);
      return { x, y: y === null || !total ? null : (y / total) * 100 };
    })
  }));
}

export function withOlder<P extends { x: number }>(kept: readonly P[], now: readonly P[]) {
  if (!kept.length) return now;
  const end = firstAt(now, kept[0].x);
  return end ? [...now.slice(0, end), ...kept] : kept;
}

function joined<T>(
  kept: readonly T[],
  now: readonly T[],
  name: (item: T) => string,
  merge: (kept: T, now: T) => T = (item) => item
): readonly T[] {
  const latest = new Map(now.map((item) => [name(item), item]));
  const known = new Set(kept.map(name));
  return [
    ...kept.map((item) => {
      const next = latest.get(name(item));
      return next ? merge(item, next) : item;
    }),
    ...now.filter((item) => !known.has(name(item)))
  ];
}

const pointed = <P extends { x: number }, T extends { points: readonly P[] }>(kept: T, now: T) => ({
  ...now,
  points: withOlder(kept.points, now.points)
});

export const idsOf = (series: readonly ChartSeries[]) =>
  series.filter(({ projected }) => !projected).map(({ id }) => id);

export function sameSet(known: Iterable<string>, next: readonly string[]) {
  const ids = new Set(known);
  return !ids.size || !next.length || next.some((id) => ids.has(id));
}

type Value = readonly [name: string, x: number, value: number | null];

export const valuesOf = (series: readonly { id: string; points: readonly ChartPoint[] }[]) =>
  series.flatMap(({ id, points }) => points.map(({ x, y }): Value => [id, x, y]));

export const countsOf = (cells: readonly HeatmapCell[]) =>
  cells.map(({ x, low, count }): Value => [`${low}`, x, count]);

export function repeats(old: readonly Value[], now: readonly Value[]) {
  const last = old.reduce((most, [, x]) => Math.max(most, x), -Infinity);
  const known = new Map(old.map(([name, x, value]) => [`${x} ${name}`, value]));
  const shared = new Set<number | null>();
  for (const [name, x, value] of now) {
    const key = `${x} ${name}`;
    if (x >= last || !known.has(key)) continue;
    if (known.get(key) !== value) return false;
    shared.add(value);
  }
  return shared.size > 1;
}

function around<P extends { x: number }>(
  seen: readonly P[],
  now: readonly P[],
  [first, last]: readonly [number, number],
  range: ChartRange,
  width = 0
): readonly P[] {
  if (seen === now) return now;
  const inside = seen.filter(({ x }) => x >= range.from && x <= range.to);
  if (!now.length) return inside.length ? inside : now;
  const before = inside.filter(({ x }) => x < first && x + width <= first);
  const after = inside.filter(({ x }) => x > last && x >= last + width);
  return before.length || after.length ? [...before, ...now, ...after] : now;
}

export const gatheredPoints = <P extends { x: number }>(
  seen: readonly P[],
  now: readonly P[],
  range: ChartRange
) => around(seen, now, [now[0]?.x, now[now.length - 1]?.x], range);

export function gatheredCells(
  seen: readonly HeatmapCell[],
  now: readonly HeatmapCell[],
  range: ChartRange,
  width: number
) {
  let [first, last] = [Infinity, -Infinity];
  for (const { x } of now) {
    first = Math.min(first, x);
    last = Math.max(last, x);
  }
  return around(seen, now, [first, last], range, width);
}

function gathered<T extends { points: readonly { x: number }[] }>(
  seen: readonly T[],
  now: readonly T[],
  name: (item: T) => string,
  range: ChartRange,
  released: boolean
): readonly T[] {
  if (seen === now) return now;
  const before = new Map(seen.map((item) => [name(item), item.points]));
  const all = now.map((item) => {
    const points = gatheredPoints(before.get(name(item)) ?? [], item.points, range);
    return points === item.points ? item : { ...item, points };
  });
  const known = new Set(now.map(name));
  let [first, last] = [Infinity, -Infinity];
  if (released)
    for (const { points } of now) {
      if (!points.length) continue;
      first = Math.min(first, points[0].x);
      last = Math.max(last, points[points.length - 1].x);
    }
  const missing = seen.flatMap((item) => {
    if (known.has(name(item))) return [];
    const points = item.points.filter(
      ({ x }) => x >= range.from && x <= range.to && (x < first || x > last)
    );
    return points.length > 1 ? [{ ...item, points }] : [];
  });
  return missing.length || all.some((item, i) => item !== now[i]) ? [...all, ...missing] : now;
}

export type Drawn = {
  series: readonly ChartSeries[];
  events: readonly ChartEvent[];
  expected: readonly ChartExpected[];
  against: ChartCompare | null | undefined;
};

export const keptEvents = (kept: readonly ChartEvent[], now: readonly ChartEvent[]) =>
  joined(kept, now, (event) => `${event.t} ${event.label}`);

const keptSeries = (kept: readonly ChartSeries[], now: readonly ChartSeries[]) =>
  joined(kept, now, (item) => item.id, pointed);

type Earlier = ChartCompare & { series: readonly ChartSeries[] };

function samePeriod(kept: Drawn['against'], now: Drawn['against']): now is Earlier {
  return (
    !!now?.series &&
    !!kept?.series &&
    kept.offset === now.offset &&
    sameSet(idsOf(kept.series), idsOf(now.series))
  );
}

export function keptDrawn(kept: Drawn, now: Drawn): Drawn {
  const { against } = now;
  return {
    series: keptSeries(kept.series, now.series),
    events: keptEvents(kept.events, now.events),
    expected: joined(kept.expected, now.expected, (item) => item.seriesId, pointed),
    against: samePeriod(kept.against, against)
      ? { ...against, series: keptSeries(kept.against?.series ?? [], against.series) }
      : against
  };
}

const moved = ({ from, to }: ChartRange, by: number) => ({ from: from - by, to: to - by });

export function gatheredEvents(
  seen: readonly ChartEvent[],
  now: readonly ChartEvent[],
  range: ChartRange
): readonly ChartEvent[] {
  if (seen === now) return now;
  let [first, last] = [Infinity, -Infinity];
  for (const { t } of now) {
    first = Math.min(first, t);
    last = Math.max(last, t);
  }
  const outside = seen.filter(
    ({ t }) => t >= range.from && t <= range.to && (!now.length || t <= first || t >= last)
  );
  const all = keptEvents(outside, now);
  return all.length === now.length ? now : [...all].sort((a, b) => a.t - b.t);
}

export function reachBack(
  against: ChartCompare | null | undefined,
  id: string | null | undefined,
  range: ChartRange
): number {
  if (against) return against.series ? 0 : against.offset;
  return against === undefined && id ? compareOffset(id, range.to - range.from) : 0;
}

export function gatheredDrawn(
  seen: Drawn,
  now: Drawn,
  range: ChartRange,
  back = 0,
  released = true
): Drawn {
  const wide = { from: range.from - back, to: range.to };
  const series = gathered(seen.series, now.series, (item) => item.id, wide, released);
  const expected = gathered(seen.expected, now.expected, (item) => item.seriesId, range, released);
  const events = gatheredEvents(seen.events, now.events, range);
  let { against } = now;
  if (samePeriod(seen.against, against)) {
    const shift = moved(range, against.offset);
    const earlier = gathered(
      seen.against?.series ?? [],
      against.series,
      (item) => item.id,
      shift,
      released
    );
    if (earlier !== against.series) against = { ...against, series: earlier };
  }
  return series === now.series &&
    expected === now.expected &&
    events === now.events &&
    against === now.against
    ? now
    : { series, expected, events, against };
}

export type Figures = {
  points: readonly ChartPoint[];
  previous?: readonly ChartPoint[];
  offset?: number;
};

const inside = (points: readonly ChartPoint[], { from, to }: ChartRange) => {
  const last = points[points.length - 1].x;
  const slack = points.length > 1 ? (last - points[0].x) / (points.length - 1) : 0;
  return points[0].x >= from - slack && last <= to + slack;
};

export function comparedOffset(
  previous: readonly ChartPoint[] | undefined,
  id: string | null | undefined,
  range: ChartRange | undefined
): number | undefined {
  if (!id || !range || !previous?.length) return undefined;
  const offset = compareOffset(id, range.to - range.from);
  return inside(previous, moved(range, offset)) ? offset : undefined;
}

export function lined(
  { points, previous }: Figures,
  offset: number,
  step: number
): readonly ChartPoint[] | undefined {
  if (!points.length || !previous?.length || !(step > 0)) return previous;
  const lead = Math.round((previous[0].x + offset - points[0].x) / step);
  if (lead <= 0) return previous.slice(-lead);
  const missing = Math.min(lead, points.length);
  return [
    ...Array.from({ length: missing }, (_, i) => ({ x: points[0].x - offset + i * step, y: null })),
    ...previous
  ];
}

export function offsetOf({ points, previous, offset }: Figures): number | undefined {
  return offset ?? (points.length && previous?.length ? points[0].x - previous[0].x : undefined);
}

function joinedFigures(
  seen: Figures,
  now: Figures,
  points: readonly ChartPoint[],
  range: ChartRange,
  join: (
    seen: readonly ChartPoint[],
    now: readonly ChartPoint[],
    range: ChartRange
  ) => Figures['previous']
): Figures {
  const known = seen.previous ?? [];
  const previous = now.previous ?? (now.points.length ? undefined : []);
  if (!previous || (!previous.length && !known.length))
    return points === now.points ? now : { ...now, points };
  const offset = now.offset ?? offsetOf(seen) ?? offsetOf(now) ?? 0;
  const changed = now.offset !== undefined && (seen.offset ?? now.offset) !== now.offset;
  const window = moved(range, offset);
  const slack =
    known.length > 1 ? (known[known.length - 1].x - known[0].x) / (known.length - 1) : 0;
  const same =
    !changed &&
    (!previous.length ||
      (previous[0].x >= window.from - slack &&
        previous[previous.length - 1].x <= window.to + slack));
  if (!same) return { points, previous, offset: offsetOf(now) };
  const earlier = join(known, previous, window);
  return points === now.points && earlier === previous && offset === offsetOf(now)
    ? now
    : { points, previous: earlier, offset };
}

export const keptFigures = (kept: Figures, now: Figures, range: ChartRange) =>
  joinedFigures(kept, now, withOlder(kept.points, now.points), range, withOlder);

export const gatheredFigures = (seen: Figures, now: Figures, range: ChartRange) =>
  joinedFigures(seen, now, gatheredPoints(seen.points, now.points, range), range, gatheredPoints);

export function shifted(points: readonly ChartPoint[], by: number): ChartPoint[] {
  return points.map(({ x, y }) => ({ x: x + by, y }));
}

export type Delta = {
  change: number;
  share: number | null;
  times: number | null;
  direction: 'up' | 'down' | 'flat';
};

export function deltaOf(now: number | null, before: number | null): Delta | null {
  if (now === null || before === null) return null;
  const change = now - before;
  const share = before === 0 ? null : change / Math.abs(before);
  const flat = share === null ? change === 0 : Math.abs(share) < 0.0005;
  const times = before > 0 && change / before >= 10 ? now / before : null;
  return { change, share, times, direction: flat ? 'flat' : change > 0 ? 'up' : 'down' };
}

export function changeText(delta: Delta, format: (value: number) => string): string {
  if (delta.direction === 'flat') return '0%';
  if (delta.times !== null) return `${Math.round(delta.times)}×`;
  const percent = Math.abs((delta.share ?? Infinity) * 100);
  if (percent >= 1000) return format(Math.abs(delta.change));
  return `${percent >= 100 ? Math.round(percent) : percent.toFixed(1)}%`;
}

export function deltaText(delta: Delta, format: (value: number) => string): string {
  const text = changeText(delta, format);
  if (delta.direction === 'flat' || delta.times !== null) return text;
  return `${delta.direction === 'up' ? '+' : '−'}${text}`;
}

export function spanText(ms: number): string {
  const units = [
    [DAY, 'd'],
    [HOUR, 'h'],
    [MINUTE, 'min'],
    [1000, 's']
  ] as const;
  const at = units.findIndex(([size]) => ms >= size);
  if (at < 0) return `${Math.round(ms)} ms`;
  const [size, name] = units[at];
  const next = units[at + 1];
  const whole = Math.floor(ms / size);
  const rest = next ? Math.round((ms - whole * size) / next[0]) : 0;
  if (next && rest * next[0] >= size) return `${whole + 1} ${name}`;
  return rest && whole < 10 ? `${whole} ${name} ${rest} ${next[1]}` : `${whole} ${name}`;
}

export function expectedRange(
  item: ChartSeries,
  { season, width = 3, label = 'Expected' }: { season: number; width?: number; label?: string }
): ChartExpected {
  const { points } = item;
  const values = points.flatMap(({ y }) => (y === null ? [] : [y]));
  const middle = values.length
    ? quantile(
        [...values].sort((a, b) => a - b),
        0.5
      )
    : 0;
  const step =
    points.length > 1 ? (points[points.length - 1].x - points[0].x) / (points.length - 1) : 1;
  const repeats = points.length > 1 && points[points.length - 1].x - points[0].x >= season * 2;
  const bucket = (x: number) => Math.round((((x % season) + season) % season) / step);
  const near = new Map<number, number[]>();
  for (const { x, y } of points)
    if (y !== null) {
      const key = bucket(x);
      near.set(key, [...(near.get(key) ?? []), y]);
    }
  const typical = (x: number) => {
    if (!repeats) return middle;
    const key = bucket(x);
    const seen = [-2, -1, 0, 1, 2].flatMap((by) => near.get(key + by) ?? []);
    return seen.length
      ? quantile(
          seen.sort((a, b) => a - b),
          0.5
        )
      : middle;
  };
  const off = points
    .flatMap(({ x, y }) => (y === null ? [] : [Math.abs(y - typical(x))]))
    .sort((a, b) => a - b);
  const spread = (off.length ? quantile(off, 0.5) : 0) * 1.4826 * width;
  return {
    seriesId: item.id,
    label,
    points: points.map(({ x }) => {
      const mid = typical(x);
      return { x, low: Math.max(0, mid - spread), high: mid + spread };
    })
  };
}

export function expectedAt(expected: ChartExpected, t: number) {
  const { points } = expected;
  if (!points.length || t < points[0].x || t > points[points.length - 1].x) return null;
  const at = Math.min(points.length - 1, firstAt(points, t));
  const b = points[at];
  const a = points[Math.max(0, at - 1)];
  if (b.x <= a.x || t >= b.x) return { low: b.low, high: b.high };
  const share = (t - a.x) / (b.x - a.x);
  return { low: a.low + (b.low - a.low) * share, high: a.high + (b.high - a.high) * share };
}

export function unusual(points: readonly ChartPoint[], expected: ChartExpected): ChartPoint[] {
  return points.map(({ x, y }) => {
    const range = y === null ? null : expectedAt(expected, x);
    return { x, y: range && y !== null && (y < range.low || y > range.high) ? y : null };
  });
}

export function heatCells(
  samples: readonly { x: number; y: number }[],
  {
    from,
    to,
    columns,
    bounds
  }: { from: number; to: number; columns: number; bounds: readonly number[] }
): HeatmapCell[] {
  const width = (to - from) / columns;
  const counts = new Map<number, number>();
  const rows = bounds.length - 1;
  for (const { x, y } of samples) {
    if (x < from || x >= to || !(y >= bounds[0])) continue;
    const column = Math.min(columns - 1, Math.floor((x - from) / width));
    let row = 0;
    while (row < rows - 1 && y >= bounds[row + 1]) row += 1;
    const key = column * rows + row;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return Array.from({ length: columns * rows }, (_, key) => {
    const row = key % rows;
    return {
      x: from + ((key - row) / rows) * width,
      low: bounds[row],
      high: bounds[row + 1],
      count: counts.get(key) ?? 0
    };
  });
}

export function quantileOf(
  cells: readonly { low: number; high: number; count: number }[],
  share: number
): number | null {
  const sorted = cells.filter((cell) => cell.count > 0).sort((a, b) => a.low - b.low);
  const total = sorted.reduce((sum, cell) => sum + cell.count, 0);
  if (!total) return null;
  let left = total * share;
  for (const cell of sorted) {
    if (left <= cell.count) return cell.low + (cell.high - cell.low) * (left / cell.count);
    left -= cell.count;
  }
  return sorted[sorted.length - 1].high;
}

function trendOf(points: readonly ChartPoint[]): Delta | null {
  const known = points.filter(({ y }) => y !== null);
  if (known.length < 8) return null;
  const part = Math.max(1, Math.floor(known.length / 4));
  return deltaOf(aggregate(known.slice(-part), 'avg'), aggregate(known.slice(0, part), 'avg'));
}

export function describe(
  series: readonly ChartSeries[],
  from: number,
  to: number,
  format: (value: number) => string,
  most = 6
): string {
  const time = (t: number) => chartTime(t, to - from);
  const range = `${time(from)} to ${time(to)}`;
  const parts = series.slice(0, most).flatMap((item) => {
    const points = within(item.points, from, to).filter(({ y }) => y !== null);
    if (!points.length) return [`${item.label ?? item.id}: no data`];
    const low = points.reduce((a, b) => (b.y! < a.y! ? b : a));
    const high = points.reduce((a, b) => (b.y! > a.y! ? b : a));
    const trend = trendOf(points);
    const way =
      !trend || trend.direction === 'flat' || (trend.share !== null && Math.abs(trend.share) < 0.02)
        ? 'steady'
        : `${trend.direction === 'up' ? 'rising' : 'falling'}${trend.share === null ? '' : ` ${changeText(trend, format)}`}`;
    return [
      `${item.label ?? item.id}: ${way}, latest ${format(points[points.length - 1].y!)}, lowest ${format(low.y!)} at ${time(low.x)}, highest ${format(high.y!)} at ${time(high.x)}`
    ];
  });
  const left = series.length - most;
  return [range, ...parts, ...(left > 0 ? [`and ${left} more`] : [])].join('. ');
}

export type DataRow = { x: number; values: (number | null)[] };

export function rowsOf(series: readonly ChartSeries[], from: number, to: number): DataRow[] {
  const rows = new Map<number, (number | null)[]>();
  series.forEach((item, at) => {
    for (const { x, y } of within(item.points, from, to)) {
      let row = rows.get(x);
      if (!row) rows.set(x, (row = series.map(() => null)));
      row[at] = y;
    }
  });
  return [...rows].sort((a, b) => a[0] - b[0]).map(([x, values]) => ({ x, values }));
}

const quoted = (text: string) => {
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return /[",\n\r]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
};

export function toCsv(series: readonly ChartSeries[], from: number, to: number): string {
  const head = ['time', ...series.map((item) => quoted(item.label ?? item.id))].join(',');
  const rows = rowsOf(series, from, to).map(({ x, values }) =>
    [new Date(x).toISOString(), ...values.map((value) => value ?? '')].join(',')
  );
  return [head, ...rows].join('\n');
}

export function measureOf(points: readonly ChartPoint[], from: number, to: number) {
  const inside = within(points, from, to).filter(({ y }) => y !== null);
  const start = inside[0] ?? nearestPoint(points, from);
  const end = inside[inside.length - 1] ?? nearestPoint(points, to);
  if (!start || !end) return null;
  return { start: start.y, end: end.y, delta: deltaOf(end.y, start.y) };
}
