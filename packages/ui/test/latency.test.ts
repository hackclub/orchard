import { expect, test } from 'vitest';
import { formatLatency, latencyBands, latencyPeak, tickRoom } from '../src/components/data/latency';

const fast = { label: 'GET /health', p50: 4, p90: 7, p95: 9, max: 21 };
const tail = { label: 'POST /export', p50: 80, p90: 160, p95: 240, max: 4000 };

test('latency switches from ms to s once, at a second', () => {
  expect(formatLatency(0)).toBe('0 ms');
  expect(formatLatency(4.26)).toBe('4.3 ms');
  expect(formatLatency(42.4)).toBe('42 ms');
  expect(formatLatency(999.4)).toBe('999 ms');
  expect(formatLatency(999.6)).toBe('1.0 s');
  expect(formatLatency(4000)).toBe('4.0 s');
  expect(formatLatency(12_400)).toBe('12 s');
});

test('rows share the slowest maximum as their scale', () => {
  expect(latencyPeak([fast, tail])).toBe(4000);
  expect(latencyPeak([])).toBe(1);
  expect(latencyPeak([{ label: 'idle', p50: 0, p90: 0, p95: 0, max: 0 }])).toBe(1);
});

test('bands join end to end and stop at the maximum', () => {
  for (const row of [fast, tail]) {
    const bands = latencyBands(row, 4000);
    let end = 0;
    for (const band of bands) {
      expect(band.from).toBeCloseTo(end, 9);
      expect(band.share).toBeGreaterThanOrEqual(0);
      end = band.from + band.share;
    }
    expect(end).toBeCloseTo(row.max / 4000, 9);
  }
});

test('out of order percentiles never make a negative band', () => {
  const bands = latencyBands({ label: 'odd', p50: 50, p90: 40, p95: 60, max: 55 }, 60);
  expect(bands.every((band) => band.share >= 0)).toBe(true);
});

test('tick labels hide when p50 and p95 would touch', () => {
  expect(tickRoom(tail, 4000, 400)).toBe(false);
  expect(tickRoom(tail, 400, 400)).toBe(true);
});
