import type { ChartPoint, LogLine } from '@orchardlabs/ui/components/data/types.ts';

const MINUTE = 60_000;
export const NOW = Math.floor(Date.now() / MINUTE) * MINUTE;
export const HOUR_AGO = NOW - 60 * MINUTE;

const ESC = String.fromCharCode(27);
const PAGES = ['/menu', '/cart', '/api/orders', '/checkout', '/', '/api/stock?sku=apple-pie'];

const EVENTS: Record<number, Omit<LogLine, 'id'>> = {
  1: { text: 'Listening on 0.0.0.0:3000', level: 'info', source: 'web' },
  5: { text: `${ESC}[32m✓${ESC}[0m Connected to Postgres in 12 ms`, level: 'info', source: 'web' },
  9: {
    text: 'Slow query, 1,284 ms: SELECT o.id, o.total, o.placed_at, c.email FROM orders o JOIN customers c ON c.id = o.customer_id WHERE o.status = $1 AND o.placed_at > $2 ORDER BY o.placed_at DESC LIMIT 500',
    level: 'warn',
    source: 'web'
  },
  14: {
    text: 'Payment failed for order 80214: connect ETIMEDOUT 10.42.3.17:443',
    level: 'error',
    source: 'worker'
  },
  15: {
    text: '    at TLSSocket.onTimeout (node:internal/tls/wrap:1021:14)',
    level: 'error',
    source: 'worker'
  },
  16: { text: 'Retrying order 80214 in 30 s, attempt 2 of 5', level: 'warn', source: 'worker' }
};

export function makeLogs(count: number, end = NOW, every = 900): LogLine[] {
  return Array.from({ length: count }, (_, i) => {
    const time = end - (count - 1 - i) * every;
    const known = EVENTS[i % 400];
    if (known) return { ...known, id: i, time };
    const page = PAGES[(i * 7) % PAGES.length];
    const worker = i % 5 === 3;
    return {
      id: i,
      time,
      level: 'info' as const,
      source: worker ? 'worker' : 'web',
      text: worker
        ? `Sent receipt for order ${80_000 + i}`
        : `GET ${page} 200 in ${8 + ((i * 13) % 90)} ms`
    };
  });
}

export const bytes = (value: number) =>
  value >= 1024 ? `${(value / 1024).toFixed(1)} GB` : `${Math.round(value)} MB`;

export function wave(
  count: number,
  middle: number,
  swing: number,
  seed = 1,
  from = HOUR_AGO,
  to = NOW
): ChartPoint[] {
  return Array.from({ length: count }, (_, i) => ({
    x: from + ((to - from) * i) / (count - 1),
    y: Math.max(
      0,
      middle +
        swing * Math.sin(i / 5 + seed) +
        swing * 0.4 * Math.sin(i * 1.7 + seed * 3) +
        swing * 0.25 * Math.cos(i * 3.1 + seed)
    )
  }));
}
