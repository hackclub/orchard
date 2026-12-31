import { heatCells } from '@orchardlabs/ui';
import type {
  ChartEvent,
  ChartExpected,
  ChartPoint,
  ChartSeries
} from '@orchardlabs/ui/components/data/types.ts';

export { bytes, HOUR_AGO, NOW, wave } from '../data/samples';
import { NOW } from '../data/samples';

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

export const count = (value: number) => Math.round(value).toLocaleString('en');
export const percent = (value: number) =>
  value === 0 ? '0%' : `${value.toFixed(value < 10 ? 1 : 0)}%`;
export const ms = (value: number) =>
  value >= 1000
    ? `${(value / 1000).toFixed(value >= 10_000 ? 0 : 1)} s`
    : `${Math.round(value)} ms`;

export function random(seed: number) {
  let state = seed * 2654435761;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DEPLOY = NOW - 95 * MINUTE;
const FIXED = NOW - 62 * MINUTE;

export const deploys: ChartEvent[] = [
  { t: DEPLOY, label: 'Deployed 1.8.2', actor: 'marlowe', detail: 'storefront', tone: 'deploy' },
  {
    t: FIXED,
    label: 'Rolled back to 1.8.1',
    actor: 'marlowe',
    detail: 'storefront',
    tone: 'deploy'
  },
  {
    t: NOW - 4 * HOUR,
    label: 'Deployed 1.8.1',
    actor: 'wren',
    detail: 'storefront',
    tone: 'deploy'
  }
];

const bad = (t: number) =>
  t < DEPLOY || t > FIXED + 6 * MINUTE ? 0 : Math.min(1, (t - DEPLOY) / (9 * MINUTE));
const hours = (t: number) => {
  const at = new Date(t);
  return at.getHours() + at.getMinutes() / 60;
};
const busy = (t: number) => 0.62 + 0.38 * Math.sin(((hours(t) - 8) / 24) * Math.PI * 2);

export type Sizing = { span?: number; step?: number; end?: number; offset?: number };

export function walk(
  seed: number,
  shape: (t: number, noise: number) => number,
  { span = 6 * HOUR, step = 2 * MINUTE, end = NOW, offset = 0 }: Sizing = {}
): ChartPoint[] {
  const next = random(seed);
  const amount = Math.floor((span * 2) / step);
  const stretch = (last: number) => {
    let drift = 0;
    return Array.from({ length: amount + 1 }, (_, i) => {
      drift = drift * 0.9 + (next() - 0.5) * 0.35;
      const t = last - (amount - i) * step;
      return { x: t, y: Math.max(0, shape(t, drift + (next() - 0.5) * 0.25)) };
    });
  };
  const recent = stretch(end);
  return offset > span * 3 ? [...stretch(end - offset), ...recent] : recent;
}

export const sized = (span: number, offset = 0): Sizing => ({
  span,
  step: Math.max(10_000, Math.round(span / 180 / 10_000) * 10_000),
  offset
});

export const cpu = (sizing?: Sizing): ChartSeries[] => [
  {
    id: 'web',
    label: 'web',
    tags: { region: 'Helsinki', kind: 'server' },
    points: walk(3, (t, n) => 18 + 34 * busy(t) + 7 * n + 26 * bad(t), sizing)
  },
  {
    id: 'worker',
    label: 'worker',
    tags: { region: 'Helsinki', kind: 'jobs' },
    points: walk(8, (t, n) => 21 + 9 * busy(t) + 9 * n, sizing)
  },
  {
    id: 'postgres',
    label: 'postgres',
    tags: { region: 'Frankfurt', kind: 'database' },
    points: walk(11, (t, n) => 9 + 12 * busy(t) + 4 * n + 11 * bad(t), sizing)
  }
];

export const memory = (sizing?: Sizing): ChartSeries[] => [
  {
    id: 'web',
    label: 'web',
    points: walk(5, (t, n) => 340 + 52 * busy(t) + 22 * n + 148 * bad(t), sizing)
  },
  { id: 'worker', label: 'worker', points: walk(6, (t, n) => 212 + 16 * n + 10 * busy(t), sizing) }
];

const ROUTES = [
  ['/', 62, 'GET', 'Helsinki'],
  ['/menu', 48, 'GET', 'Helsinki'],
  ['/api/orders', 31, 'POST', 'Frankfurt'],
  ['/cart', 22, 'GET', 'Frankfurt'],
  ['/checkout', 14, 'POST', 'Helsinki'],
  ['/api/stock', 9, 'GET', 'Frankfurt'],
  ['/login', 6, 'POST', 'Helsinki'],
  ['/healthz', 4, 'GET', 'Frankfurt']
] as const;

export const requests = (sizing?: Sizing): ChartSeries[] =>
  ROUTES.map(([route, size, method, region], i) => ({
    id: route,
    label: route,
    tags: { route, method, region },
    points: walk(20 + i, (t, n) => size * (busy(t) + 0.3 * n) * (1 - 0.35 * bad(t)), sizing).map(
      ({ x, y }) => ({ x, y: Math.round((y ?? 0) * 6) })
    )
  }));

export const errorRate = (sizing?: Sizing): ChartSeries[] => [
  {
    id: 'errors',
    label: 'Error rate',
    tone: 'error',
    points: walk(41, (t, n) => 0.45 + 0.5 * Math.abs(n) + 7.4 * bad(t) * (0.8 + 0.3 * n), sizing)
  }
];

export const latency = (sizing?: Sizing): ChartSeries[] => [
  {
    id: 'p95',
    label: 'p95',
    points: walk(52, (t, n) => 118 + 46 * busy(t) + 30 * n + 420 * bad(t), sizing)
  }
];

export const usualLatency = (points: readonly ChartPoint[]): ChartExpected => ({
  seriesId: 'p95',
  points: points.map(({ x }) => {
    const middle = 118 + 46 * busy(x);
    return { x, low: middle - 32, high: middle + 32 };
  })
});

export const LATENCY_BOUNDS = [5, 10, 20, 40, 80, 160, 320, 640, 1280, 2560];

export function latencySamples(span = 3 * HOUR, most = 9000, end = NOW) {
  const next = random(77);
  return Array.from({ length: most }, () => {
    const x = end - next() * span;
    const slow = next() < 0.12 + 0.45 * bad(x);
    const spread = Math.exp((next() + next() + next() - 1.5) * 1.1);
    return { x, y: Math.max(6, (slow ? 260 + 480 * bad(x) : 34) * spread) };
  });
}

export const latencyCells = (span = 3 * HOUR, end = NOW, columns = 45, most = 9000) =>
  heatCells(latencySamples(span, most, end), {
    from: end - span,
    to: end,
    columns,
    bounds: LATENCY_BOUNDS
  });

const steps = (values: readonly (number | null)[]): ChartPoint[] =>
  values.map((y, i) => ({ x: NOW - HOUR + (i * HOUR) / (values.length - 1), y }));

export const LONG_NAME =
  'storefront-production-eu-west-1-checkout-worker-with-a-very-long-name-7f9c4d5b6-x2x9q';

export const WIDE_LIMIT =
  'MAXIMUM MEMORY 🚨👩🏽‍💻 FOR EVERY WORKER 本番環境のメモリ上限 BEFORE ALL PODS RESTART IN EVERY REGION';

export const extremes: ChartSeries[] = [
  { id: 'edges', label: 'edges', points: steps([100, 0, 60, 0, 100, 40, 0, 100]) }
];
export const batches: ChartSeries[] = [
  { id: 'jobs', label: 'jobs', points: steps([4, 7, 3, 8, 5]) }
];
export const signed: ChartSeries[] = [
  { id: 'in', label: 'in', points: steps([-40, 25, -10, 60, -80, 35, 0, -80]) },
  { id: 'out', label: 'out', points: steps([20, -30, 45, -5, 30, -60, 80, 80]) }
];
export const huge: ChartSeries[] = [
  {
    id: 'huge',
    label: LONG_NAME,
    points: steps([9_007_199_254_740_991, 1, 4_503_599_627_370_496, 0, 9_007_199_254_740_991])
  }
];
export const alone: ChartSeries[] = [{ id: 'alone', label: 'alone', points: [{ x: NOW, y: 42 }] }];
