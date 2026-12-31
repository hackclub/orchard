import { readdirSync, readFileSync } from 'node:fs';
import { render } from 'svelte/server';
import { afterEach, describe, expect, it } from 'vitest';
import SeriesTable from '../src/components/data/SeriesTable.svelte';
import Stat from '../src/components/data/Stat.svelte';
import { capacityText, capacityWord } from '../src/components/data/capacity';
import {
  OTHER_COLOR,
  SERIES_COLORS,
  barPath,
  chartTime,
  fitted,
  heightAt,
  isDaily,
  seriesColor,
  timeTicks,
  trimmed,
  valueScale
} from '../src/components/data/chart';
import { offsetTo, posed, streams, type Frame } from '../src/components/data/chart-motion.svelte';

const day = (month: number, date: number) => new Date(2026, month, date).getTime();
const daily = (count: number) => [
  { id: 'spent', points: Array.from({ length: count }, (_, i) => ({ x: day(0, i + 1), y: i })) }
];

describe('the edges of a plot', () => {
  it('ends a line where the plot ends, on the line itself', () => {
    const line: [number, number][] = [
      [0, 0],
      [20, 40],
      [40, 0]
    ];
    expect(trimmed(line, 10, 30)).toEqual([
      [10, 20],
      [20, 40],
      [30, 20]
    ]);
    expect(trimmed(line, 0, 40)).toEqual(line);
    expect(trimmed([line[0], line[2]], 10, 30)).toEqual([
      [10, 0],
      [30, 0]
    ]);
  });

  it('makes room for values below zero', () => {
    const { min, max, ticks } = valueScale(60, [], false, String, -80);
    expect(min).toBeLessThan(-80);
    expect(max).toBeGreaterThan(60);
    expect(ticks.map(({ value }) => value)).toContain(0);
    expect(valueScale(0, [], false, String, -80).max).toBe(0);
    expect(valueScale(60, [], false, String).min).toBe(0);
  });

  it('shortens a name by its real width, between whole characters', () => {
    const widthOf = (text: string) =>
      [...new Intl.Segmenter().segment(text)].reduce(
        (sum, { segment }) => sum + (segment.length > 1 || segment > '\u2fff' ? 12 : 6),
        0
      );
    expect(fitted('Limit, 512 MB', 78, widthOf)).toBe('Limit, 512 MB');
    expect(fitted('Limit, 512 MB', 77, widthOf)).toBe('Limit, 512…');
    expect(fitted('本番環境の上限', 60, widthOf)).toBe('本番環境…');
    const family = '👨‍👩‍👧‍👦';
    expect(fitted(family.repeat(4), 40, widthOf)).toBe(`${family.repeat(2)}…`);
    expect(fitted('🇳🇱🇧🇪🇩🇪', 30, widthOf)).toBe('🇳🇱🇧🇪…');
    expect(fitted('Limit', 1, widthOf)).toBe('…');
  });

  it('rounds the far end of a bar below zero', () => {
    expect(barPath(0, 30, 10, -20, 4)).toBe('M0,10V26Q0,30 4,30H6Q10,30 10,26V10Z');
  });
});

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

describe('ticks when the clocks change', () => {
  const zone = process.env.TZ;
  afterEach(() => {
    if (zone === undefined) delete process.env.TZ;
    else process.env.TZ = zone;
  });

  const cases = [
    ['America/New_York', 2],
    ['America/New_York', 10],
    ['Europe/Helsinki', 2],
    ['Europe/Helsinki', 9]
  ].flatMap(([tz, month]) =>
    [300, 1000].map((width) => [String(tz), Number(month), width] as const)
  );

  it.each(cases)('stay at midnight in %s, month %i, at %ipx', (tz, month, width) => {
    process.env.TZ = tz;
    const [from, to] = [day(month, 1), day(month + 1, 5)];
    expect(new Date(from).getTimezoneOffset()).not.toBe(new Date(to).getTimezoneOffset());
    for (const daily of [true, false]) {
      const ticks = timeTicks(from, to, width, daily);
      expect(ticks.length).toBeGreaterThan(1);
      for (const { t, text } of ticks) {
        const date = new Date(t);
        expect([date.getHours(), date.getMinutes()]).toEqual([0, 0]);
        expect(text).toContain(String(date.getDate()));
        expect(new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()).toBe(t);
      }
    }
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

describe('charts that change', () => {
  const frame = (ys: (number | null)[], patch: Partial<Frame> = {}): Frame => ({
    from: 0,
    to: 100,
    min: 0,
    max: 10,
    step: 50,
    layers: [{ id: 'web', points: ys.map((y, i) => ({ x: i * 50, y, low: 0, high: y ?? 0 })) }],
    ...patch
  });
  const heights = (shown: Frame) => shown.layers[0].points.map((point) => point.high);

  it('starts at the old numbers and ends at the new ones', () => {
    const next = frame([8, 6, 4], { max: 20 });
    const offset = offsetTo(frame([2, 4, 6]), null, next);
    const first = posed(next, offset, 1, 0);
    expect(heights(first)).toEqual([2, 4, 6]);
    expect(first.max).toBe(10);
    expect(heights(posed(next, offset, 0.5, 0))).toEqual([5, 5, 5]);
    expect(heights(posed(next, offset, 0, 0))).toEqual([8, 6, 4]);
    expect(posed(next, null, 1, 0)).toBe(next);
  });

  it('never moves a gap to a number', () => {
    const next = frame([8, null, 4]);
    const shown = posed(next, offsetTo(frame([2, 4, 6]), null, next), 1, 0);
    expect(shown.layers[0].points[1].y).toBeNull();
    expect(heights(shown)).toEqual([2, 0, 6]);
  });

  it('puts a new series where it belongs', () => {
    const next = frame([8, 6, 4]);
    const other = { ...frame([1, 1, 1]), layers: [] };
    expect(heights(posed(next, offsetTo(other, null, next), 1, 0))).toEqual([8, 6, 4]);
  });

  it('survives no points and one point', () => {
    for (const ys of [[], [5]])
      expect(heights(posed(frame(ys), offsetTo(frame([1, 2, 3]), null, frame(ys)), 0, 0))).toEqual(
        ys
      );
  });

  it('rounds the top of a bar and keeps its foot square', () => {
    expect(barPath(0, 10, 20, 40, 4)).toBe('M0,50V14Q0,10 4,10H16Q20,10 20,14V50Z');
    expect(barPath(0, 49, 20, 1, 4)).toBe('M0,50V50Q0,49 1,49H19Q20,49 20,50V50Z');
  });

  it('reads the height of a line between two points', () => {
    const [layer] = frame([2, 6, null]).layers;
    expect(heightAt(layer.points, 25)).toBe(4);
    expect(heightAt([], 25)).toBeNull();
  });

  it('knows a live chart from a new range', () => {
    const now = frame([1]);
    expect(streams(now, frame([1], { from: 10, to: 110 }))).toBe(true);
    expect(streams(now, frame([1], { from: 80, to: 100 }))).toBe(false);
    expect(streams(now, frame([2]))).toBe(false);
  });

  it('gives six series their own colour and the rest one', () => {
    const colors = Array.from({ length: 12 }, (_, i) => seriesColor({ id: `${i}`, points: [] }, i));
    expect(colors.slice(0, 6)).toEqual(SERIES_COLORS);
    expect(new Set(colors.slice(6))).toEqual(new Set([OTHER_COLOR]));
  });
});

describe('capacity', () => {
  it('names the unit once when both amounts share it', () => {
    expect(capacityText('430 MB', '512 MB')).toBe('430 / 512 MB');
    expect(capacityText('900 MB', '2 GB')).toBe('900 MB / 2 GB');
    expect(capacityText('3', '10')).toBe('3 / 10');
  });

  it('says why a row is amber or red', () => {
    expect(capacityWord(0.5, 'neutral')).toBe('');
    expect(capacityWord(0.84, 'warning')).toBe('Filling up');
    expect(capacityWord(0.96, 'error')).toBe('Almost full');
    expect(capacityWord(1.2, 'error')).toBe('Over the limit');
  });
});

describe('series table', () => {
  const props = {
    rows: [{ id: 'web', label: 'web', color: 'red', avg: 2, min: 1, max: 3, value: 2 }],
    format: String,
    label: 'Memory',
    hideable: false,
    pickable: false
  };

  it('sorts only when asked to', () => {
    expect(render(SeriesTable, { props }).body).not.toContain('<button');
    const { body } = render(SeriesTable, { props: { ...props, sortable: true } });
    expect(body.match(/<button/g)).toHaveLength(5);
  });
});

describe('stat', () => {
  it('spreads a rate over the last bucket too', () => {
    const minutes = (from: number, each: number) =>
      [0, 60_000].map((x) => ({ x: from + x, y: each }));
    const { body } = render(Stat, {
      props: {
        label: 'Requests',
        points: minutes(600_000, 60),
        previous: minutes(0, 120),
        aggregate: 'rate',
        format: (value: number) => `${value} a second`
      }
    });
    expect(body).toContain('1 a second');
    expect(body).toContain('50.0%');
  });
});
