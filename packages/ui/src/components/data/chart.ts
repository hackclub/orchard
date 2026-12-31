import type { ChartPoint, ChartSeries, ChartTone } from './types';

export type Spot = [number, number];

export const EDGE = 12;

export function trimmed(points: readonly Spot[], left: number, right: number): Spot[] {
  const out: Spot[] = [];
  points.forEach(([x, y], i) => {
    const before = points[i - 1];
    if (before)
      for (const edge of [left, right])
        if (before[0] < edge && x > edge)
          out.push([edge, before[1] + (y - before[1]) * ((edge - before[0]) / (x - before[0]))]);
    if (x >= left && x <= right) out.push([x, y]);
  });
  return out;
}

export const kept = (at: number, wide: number, room: number) =>
  Math.min(Math.max(at, wide / 2), Math.max(wide / 2, room - wide / 2));

const letters = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

export function fitted(text: string, most: number, widthOf: (text: string) => number): string {
  if (widthOf(text) <= most) return text;
  const parts = [...letters.segment(text)].map(({ segment }) => segment);
  const cut = (count: number) => `${parts.slice(0, count).join('').trimEnd()}…`;
  let low = 0;
  let high = parts.length - 1;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (widthOf(cut(middle)) <= most) low = middle;
    else high = middle - 1;
  }
  return cut(low);
}

const TONES: Record<ChartTone, string> = {
  neutral: 'var(--neutral-9)',
  accent: 'var(--accent-7)',
  warning: 'var(--status-warning-solid)',
  error: 'var(--red-7)',
  faint: 'var(--neutral-6)'
};

export const SERIES_COLORS = [
  'light-dark(#1f6fd0, #3e8dec)',
  'light-dark(#c95a10, #e0702a)',
  'light-dark(#0f8a78, #12a890)',
  'light-dark(#8a5ad8, #9d7bea)',
  'light-dark(#b07d00, #c98f1a)',
  'light-dark(#c93d78, #e05590)'
] as const;

export const OTHER_COLOR = 'light-dark(#504647, #b8abab)';

export function seriesColor(series: ChartSeries, index = 0): string {
  if (series.color) return series.color;
  return series.tone ? TONES[series.tone] : (SERIES_COLORS[index] ?? OTHER_COLOR);
}

export function nearestPoint(points: readonly ChartPoint[], t: number): ChartPoint | null {
  if (!points.length) return null;
  let low = 0;
  let high = points.length - 1;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (points[middle].x < t) low = middle + 1;
    else high = middle;
  }
  const a = points[Math.max(0, low - 1)];
  const b = points[low];
  return Math.abs(a.x - t) <= Math.abs(b.x - t) ? a : b;
}

export function valueAt(
  points: readonly ChartPoint[],
  t: number,
  tolerance: number
): number | null {
  const point = nearestPoint(points, t);
  return point && Math.abs(point.x - t) <= tolerance ? point.y : null;
}

export function seriesStats(points: readonly ChartPoint[]) {
  const values = points.flatMap((point) => (point.y === null ? [] : [point.y]));
  if (!values.length) return null;
  const sum = values.reduce((a, b) => a + b, 0);
  return {
    sum,
    avg: sum / values.length,
    min: values.reduce((a, b) => Math.min(a, b)),
    max: values.reduce((a, b) => Math.max(a, b)),
    last: points[points.length - 1].y
  };
}

const DAY = 86_400_000;

export function chartTime(t: number, span: number, seconds = false, daily = false): string {
  const date = new Date(t);
  if (daily) {
    const month = span > 100 * DAY;
    return date.toLocaleDateString(undefined, {
      weekday: month ? undefined : 'short',
      month: 'short',
      day: 'numeric',
      year: month ? 'numeric' : undefined
    });
  }
  const time = date.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    second: seconds ? '2-digit' : undefined,
    hourCycle: 'h23'
  });
  if (span <= 86_400_000) return time;
  return `${date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })} ${time}`;
}

const STEP_SAMPLES = 500;

export function stepOf(series: readonly ChartSeries[], span: number, sparse: boolean): number {
  const points = series.find((item) => item.points.length > 1)?.points;
  if (sparse || !points) return span / (sparse ? 40 : 60);
  const every = Math.max(1, Math.floor((points.length - 1) / STEP_SAMPLES));
  const gaps: number[] = [];
  for (let i = 1; i < points.length; i += every) gaps.push(points[i].x - points[i - 1].x);
  return gaps.sort((a, b) => a - b)[gaps.length >> 1] || span / 60;
}

export function isDaily(series: readonly ChartSeries[]): boolean {
  const count = series.reduce((sum, item) => sum + item.points.length, 0);
  return (
    count > 1 &&
    series.every((item) => item.points.every(({ x }) => x === new Date(x).setHours(0, 0, 0, 0)))
  );
}

function niceStep(raw: number) {
  const size = 10 ** Math.floor(Math.log10(raw));
  const unit = raw / size;
  return (unit <= 1 ? 1 : unit <= 2 ? 2 : unit <= 2.5 ? 2.5 : unit <= 5 ? 5 : 10) * size;
}

export function valueScale(
  peak: number,
  limits: number[],
  integer: boolean,
  format: (value: number) => string,
  lowest = 0
) {
  const next = limits.filter((limit) => limit > peak).sort((a, b) => a - b)[0];
  const top = next !== undefined && peak >= next * 0.4 ? next * 1.08 : peak;
  const least = Math.min(0, lowest);
  const raw = niceStep(top > least ? ((top - least) * 1.08) / 3 : 1 / 3);
  const unit = integer ? Math.max(1, Math.ceil(raw)) : raw;
  const max = Math.max(least < 0 ? 0 : unit, Math.ceil((top * 1.04) / unit) * unit);
  const min = least < 0 ? Math.floor((least * 1.04) / unit) * unit : 0;
  const ticks: { value: number; text: string }[] = [];
  for (let i = Math.round(min / unit); i * unit <= max + unit / 2; i += 1) {
    const value = i * unit;
    const text = format(value);
    if (text !== ticks[ticks.length - 1]?.text) ticks.push({ value, text });
  }
  return { min, max, ticks };
}

const TIME_STEPS = [
  15_000, 30_000, 60_000, 120_000, 300_000, 600_000, 900_000, 1_200_000, 1_800_000, 3_600_000,
  7_200_000, 10_800_000, 21_600_000, 43_200_000, 86_400_000, 172_800_000, 604_800_000, 1_209_600_000
];

function monthTicks(from: number, to: number, width: number, target: number) {
  const span = to - from;
  const months = span / (30.44 * DAY);
  const every = [1, 2, 3, 6, 12].find((step) => months / step <= target) ?? 12;
  const first = new Date(from);
  const ticks: { t: number; x: number; text: string }[] = [];
  for (let at = Math.ceil(first.getMonth() / every) * every; ; at += every) {
    const date = new Date(first.getFullYear(), at, 1);
    const t = date.getTime();
    if (t > to) return ticks;
    const x = ((t - from) / span) * width;
    const edge = every < 60_000 ? 26 : 18;
    if (x < edge || x > width - edge) continue;
    const text = date.toLocaleDateString(undefined, {
      month: 'short',
      year: date.getMonth() === 0 ? 'numeric' : undefined
    });
    ticks.push({ t, x, text });
  }
}

function clockTimes(from: number, to: number, every: number) {
  const offset = -new Date(from).getTimezoneOffset() * 60_000;
  const times: number[] = [];
  for (let t = Math.ceil((from + offset) / every) * every - offset; t <= to; t += every)
    times.push(t);
  return times;
}

function midnights(from: number, to: number, days: number) {
  const start = new Date(from);
  const times: number[] = [];
  const today = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate()) / DAY;
  for (let day = Math.ceil(today / days) * days; ; day += days) {
    const date = new Date(day * DAY);
    const t = new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()).getTime();
    if (t > to) return times;
    if (t >= from) times.push(t);
  }
}

export function timeTicks(from: number, to: number, width: number, daily = false) {
  const span = to - from;
  const target = Math.max(2, Math.floor(width / 72));
  if (span > 100 * DAY || span / (14 * DAY) > target) return monthTicks(from, to, width, target);
  const every =
    TIME_STEPS.find((step) => span / step <= target && (!daily || step >= DAY)) ??
    TIME_STEPS[TIME_STEPS.length - 1];
  const times = every >= DAY ? midnights(from, to, every / DAY) : clockTimes(from, to, every);
  const ticks: { t: number; x: number; text: string }[] = [];
  for (const t of times) {
    const x = ((t - from) / span) * width;
    const edge = every < 60_000 ? 26 : 18;
    if (x < edge || x > width - edge) continue;
    const date = new Date(t);
    const midnight = date.getHours() === 0 && date.getMinutes() === 0;
    const text =
      every >= 86_400_000 || (span > 86_400_000 && midnight)
        ? date.toLocaleDateString(
            undefined,
            daily || span > 14 * DAY
              ? { month: 'short', day: 'numeric' }
              : { weekday: 'short', day: 'numeric' }
          )
        : date.toLocaleTimeString(undefined, {
            hour: '2-digit',
            minute: '2-digit',
            second: every < 60_000 ? '2-digit' : undefined,
            hourCycle: 'h23'
          });
    ticks.push({ t, x, text });
  }
  return ticks;
}

export function runsOf<T extends { x: number; y: number | null }>(
  points: readonly T[],
  widest: number
): T[][] {
  const runs: T[][] = [];
  let run: T[] = [];
  for (const point of points) {
    if (point.y === null || (run.length && point.x - run[run.length - 1].x > widest)) {
      if (run.length) runs.push(run);
      run = [];
    }
    if (point.y !== null) run.push(point);
  }
  if (run.length) runs.push(run);
  return runs;
}

export function emptySpans(covered: Spot[], from: number, to: number, least: number): Spot[] {
  const out: Spot[] = [];
  let at = from;
  for (const [start, end] of [...covered].sort((a, b) => a[0] - b[0])) {
    if (start - at > least) out.push([at, start]);
    at = Math.max(at, end);
  }
  if (to - at > least) out.push([at, to]);
  return out;
}

export function curve(points: Spot[]): string {
  const n = points.length;
  if (n === 0) return '';
  if (n === 1) return `M${points[0][0]},${points[0][1]}`;
  const dx: number[] = [];
  const slope: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    dx[i] = points[i + 1][0] - points[i][0];
    slope[i] = dx[i] ? (points[i + 1][1] - points[i][1]) / dx[i] : 0;
  }
  const tangent = points.map((_, i) => {
    if (i === 0) return slope[0];
    if (i === n - 1) return slope[n - 2];
    if (slope[i - 1] * slope[i] <= 0) return 0;
    return (
      (3 * (dx[i - 1] + dx[i])) /
      ((2 * dx[i] + dx[i - 1]) / slope[i - 1] + (dx[i] + 2 * dx[i - 1]) / slope[i])
    );
  });
  let d = `M${points[0][0]},${points[0][1]}`;
  for (let i = 0; i < n - 1; i++) {
    const third = dx[i] / 3;
    const [x0, y0] = points[i];
    const [x1, y1] = points[i + 1];
    d += `C${x0 + third},${y0 + tangent[i] * third} ${x1 - third},${y1 - tangent[i + 1] * third} ${x1},${y1}`;
  }
  return d;
}

export function straight(points: Spot[]): string {
  let d = '';
  for (const [x, y] of points) d += `${d ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`;
  return d;
}

export function straightBetween(top: Spot[], base: Spot[]): string {
  return top.length > 1 ? `${straight(top)}L${straight([...base].reverse()).slice(1)}Z` : '';
}

export function areaBetween(top: Spot[], base: Spot[]): string {
  return top.length > 1 ? `${curve(top)}L${curve([...base].reverse()).slice(1)}Z` : '';
}

export function peaksOf(points: Spot[], values: number[], count: number, apart: number): number[] {
  if (!count || values.length < 5) return [];
  const typical = [...values].sort((a, b) => a - b)[values.length >> 1];
  const picked: number[] = [];
  const tops = values
    .map((value, i) => ({ value, i }))
    .filter(
      ({ value, i }) =>
        value > typical * 1.4 &&
        (i === 0 || value >= values[i - 1]) &&
        (i === values.length - 1 || value >= values[i + 1])
    )
    .sort((a, b) => b.value - a.value);
  for (const { i } of tops) {
    if (picked.length >= count) break;
    if (picked.every((other) => Math.abs(points[other][0] - points[i][0]) >= apart)) picked.push(i);
  }
  return picked;
}

export function barPath(x: number, y: number, width: number, height: number, round: number) {
  const r = Math.min(round, width / 2, Math.abs(height));
  const turn = height < 0 ? -r : r;
  const right = x + width;
  const foot = y + height;
  return `M${x},${foot}V${y + turn}Q${x},${y} ${x + r},${y}H${right - r}Q${right},${y} ${right},${y + turn}V${foot}Z`;
}

export function heightAt(
  points: readonly { x: number; y: number | null; high: number }[],
  t: number
): number | null {
  if (!points.length) return null;
  let low = 0;
  let high = points.length - 1;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (points[middle].x < t) low = middle + 1;
    else high = middle;
  }
  const b = points[low];
  const a = points[Math.max(0, low - 1)];
  if (b.y === null || a.y === null || b.x <= a.x || t >= b.x || t <= a.x) {
    const near = Math.abs(a.x - t) < Math.abs(b.x - t) ? a : b;
    return near.y === null ? null : near.high;
  }
  return a.high + (b.high - a.high) * ((t - a.x) / (b.x - a.x));
}
