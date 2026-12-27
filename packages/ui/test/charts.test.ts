import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { chartTime, isDaily, timeTicks } from '../src/components/data/chart';

const day = (month: number, date: number) => new Date(2026, month, date).getTime();
const daily = (count: number) => [
  { id: 'spent', points: Array.from({ length: count }, (_, i) => ({ x: day(0, i + 1), y: i })) }
];

describe('daily charts', () => {
  it('knows points at local midnight from points during the day', () => {
    expect(isDaily(daily(90))).toBe(true);
    expect(isDaily([{ id: 'a', points: [{ x: day(0, 1), y: 1 }] }])).toBe(false);
    expect(
      isDaily([
        {
          id: 'a',
          points: [
            { x: day(0, 1), y: 1 },
            { x: day(0, 1) + 3_600_000, y: 2 }
          ]
        }
      ])
    ).toBe(false);
  });

  it('names a day without a time', () => {
    const span = day(0, 31) - day(0, 1);
    expect(chartTime(day(0, 5), span, false, true)).not.toContain(':');
    expect(chartTime(day(0, 5), span)).toContain(':');
  });

  it('never ticks inside a day', () => {
    const ticks = timeTicks(day(0, 1), day(0, 7), 1000, true);
    expect(ticks.length).toBeGreaterThan(2);
    expect(ticks.filter(({ text }) => text.includes(':'))).toEqual([]);
  });

  it.each([260, 330, 1000])('dates a month at %ipx', (width) => {
    for (const month of [0, 1, 10, 11]) {
      const ticks = timeTicks(day(month, 1), day(month, 28), width, true);
      expect(ticks.length).toBeGreaterThan(0);
      expect(ticks.every(({ text }) => /\d/.test(text))).toBe(true);
    }
  });

  it.each([300, 1000])('keeps a year of ticks apart at %ipx', (width) => {
    const ticks = timeTicks(day(0, 1), new Date(2027, 0, 1).getTime(), width, true);
    expect(ticks.length).toBeGreaterThan(1);
    expect(new Set(ticks.map(({ text }) => text)).size).toBe(ticks.length);
    for (const [i, tick] of ticks.slice(1).entries())
      expect(tick.x - ticks[i].x).toBeGreaterThan(60);
  });
});

describe('package source', () => {
  it('types every component, so an app can check its own', () => {
    const root = new URL('../src/components/', import.meta.url);
    const files = readdirSync(root, { recursive: true, encoding: 'utf8' }).filter((path) =>
      path.endsWith('.svelte')
    );
    expect(files.length).toBeGreaterThan(100);
    expect(
      files.filter((path) => !readFileSync(new URL(path, root), 'utf8').includes('lang="ts"'))
    ).toEqual([]);
  });
});
