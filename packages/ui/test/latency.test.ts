import { expect, test } from 'vitest';
import {
  formatLatency,
  latencyBands,
  latencyPeak,
  latencyTicks
} from '../src/components/data/latency';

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

test('ticks name their value, and share one label when they would touch', () => {
  expect(latencyTicks(tail, 400, 400).map(({ text }) => text)).toEqual(['p50 80 ms', 'p95 240 ms']);
  expect(latencyTicks(tail, 4000, 400).map(({ text }) => text)).toEqual(['p50 80 ms · p95 240 ms']);
  expect(latencyTicks(fast, 4000, 400, (ms) => `${ms}!`)[0].text).toBe('p50 4! · p95 9!');
});

test('ticks never overlap or leave the track, down to 240px', () => {
  for (const width of [240, 320, 480, 1200])
    for (const p50 of [0, 4, 96, 900, 2400, 3990])
      for (const p95 of [p50, p50 + 40, p50 + 900, 4000]) {
        const ticks = latencyTicks({ label: 'row', p50, p90: p95, p95, max: 4000 }, 4000, width);
        let end = 0;
        for (const tick of ticks) {
          expect(tick.left).toBeGreaterThanOrEqual(end);
          end = tick.left + tick.width;
          expect(end).toBeLessThanOrEqual(width);
        }
      }
});
