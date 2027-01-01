import type { LatencyRow } from './types';

export const LATENCY_BANDS = [
  { id: 'p50', label: '0–p50' },
  { id: 'p90', label: 'p50–p90' },
  { id: 'p95', label: 'p90–p95' },
  { id: 'max', label: 'p95–max' }
] as const;

export function formatLatency(ms: number): string {
  if (Math.round(ms) >= 1000) return `${(ms / 1000).toFixed(ms >= 10_000 ? 0 : 1)} s`;
  return `${ms > 0 && ms < 10 ? Number(ms.toFixed(1)) : Math.round(ms)} ms`;
}

export function latencyPeak(rows: readonly LatencyRow[]): number {
  return Math.max(0, ...rows.flatMap(({ p50, p90, p95, max }) => [p50, p90, p95, max])) || 1;
}

export function latencyBands(row: LatencyRow, peak: number) {
  let from = 0;
  return LATENCY_BANDS.map(({ id }) => {
    const to = Math.min(1, Math.max(from, row[id] / peak));
    const band = { id, from, share: to - from };
    from = to;
    return band;
  });
}

const TICK_CHAR = 6.5;
const TICK_GAP = 8;

export function latencyTicks(
  row: LatencyRow,
  peak: number,
  width: number,
  format: (ms: number) => string = formatLatency
) {
  const tick = (id: string, at: number, text: string) => {
    const room = Math.ceil(text.length * TICK_CHAR);
    return {
      id,
      at,
      text,
      width: room,
      left: Math.max(0, Math.min(at * width, width - room))
    };
  };
  const p50 = tick('p50', row.p50 / peak, `p50 ${format(row.p50)}`);
  const p95 = tick('p95', row.p95 / peak, `p95 ${format(row.p95)}`);
  if (p50.left + p50.width + TICK_GAP <= p95.left) return [p50, p95];
  return [tick('p50', p50.at, `${p50.text} · ${p95.text}`)];
}
