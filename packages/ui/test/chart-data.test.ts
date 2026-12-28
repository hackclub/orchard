import { describe, expect, it } from 'vitest';
import {
  aggregate,
  deltaOf,
  describe as told,
  expectedRange,
  heatCells,
  lttb,
  measureOf,
  quantileOf,
  shareOf,
  splitBy,
  thin,
  toCsv,
  topSeries,
  totalled,
  unusual,
  within
} from '../src/components/data/chart-data';
import { timeTicks } from '../src/components/data/chart';

const line = (values: (number | null)[], step = 60_000) =>
  values.map((y, i) => ({ x: i * step, y }));
const plain = (value: number) => String(value);

describe('thinning', () => {
  const wave = Array.from({ length: 10_000 }, (_, i) => ({
    x: i,
    y: i === 6123 ? 900 : i === 2001 ? -900 : Math.sin(i / 40)
  }));

  it('keeps the ends, the highest and the lowest', () => {
    const kept = lttb(wave, 200);
    expect(kept.length).toBeLessThanOrEqual(202);
    expect(kept[0]).toEqual(wave[0]);
    expect(kept.at(-1)).toEqual(wave.at(-1));
    expect(kept.some(({ y }) => y === 900)).toBe(true);
    expect(kept.some(({ y }) => y === -900)).toBe(true);
    expect(kept.every((point, i) => i === 0 || point.x > kept[i - 1].x)).toBe(true);
  });

  it('leaves a gap where numbers are missing', () => {
    const gone = wave.map((point) =>
      point.x > 4000 && point.x < 5000 ? { ...point, y: null } : point
    );
    const kept = thin(gone, 300, 5);
    expect(kept.some(({ x, y }) => y === null && x > 4000 && x < 5000)).toBe(true);
    expect(kept.some(({ x, y }) => y !== null && x > 4000 && x < 5000)).toBe(false);
  });

  it('cuts out a window with both its ends', () => {
    expect(within(line([1, 2, 3, 4, 5]), 120_000, 180_000).map(({ y }) => y)).toEqual([3, 4]);
  });
});

describe('figures', () => {
  it('sums up without counting gaps', () => {
    const points = line([1, null, 3, 8]);
    expect(aggregate(points, 'avg')).toBe(4);
    expect(aggregate(points, 'max')).toBe(8);
    expect(aggregate(points, 'min')).toBe(1);
    expect(aggregate(points, 'last')).toBe(8);
    expect(aggregate(points, 'sum')).toBe(12);
    expect(aggregate(points, 'rate', 6000)).toBe(2);
    expect(aggregate(line([null]), 'avg')).toBeNull();
  });

  it('finds the change over a picked range', () => {
    const picked = measureOf(line([10, 20, 30, 15]), 0, 120_000)!;
    expect([picked.start, picked.end]).toEqual([10, 30]);
    expect(picked.delta).toMatchObject({ change: 20, share: 2, direction: 'up' });
  });

  it('gives no percent of a change from zero', () => {
    expect(deltaOf(5, 0)).toMatchObject({ change: 5, share: null });
    expect(deltaOf(5, null)).toBeNull();
  });
});

describe('breakdown', () => {
  const routes = [
    { id: 'a', points: line([5, 5]), tags: { route: '/menu', region: 'eu' } },
    { id: 'b', points: line([1, 1]), tags: { route: '/menu', region: 'us' } },
    { id: 'c', points: line([2, null]), tags: { route: '/cart', region: 'eu' } }
  ];

  it('adds up series with the same tag', () => {
    expect(
      splitBy(routes, 'route').map(({ label, points }) => [label, points.map(({ y }) => y)])
    ).toEqual([
      ['/menu', [6, 6]],
      ['/cart', [2, null]]
    ]);
  });

  it('keeps the largest and folds the rest into other', () => {
    const top = topSeries(routes, 1);
    expect(top.map(({ label, id }) => label ?? id)).toEqual(['a', 'Other (2)']);
    expect(top[1].points.map(({ y }) => y)).toEqual([3, 1]);
    expect(topSeries(routes, 3)).toBe(routes);
  });

  it('shares add up to a hundred', () => {
    const sums = totalled(shareOf(routes));
    expect(sums.map(({ y }) => Math.round(y!))).toEqual([100, 100]);
  });
});

describe('heatmap', () => {
  const cells = heatCells(
    [
      { x: 0, y: 5 },
      { x: 1, y: 15 },
      { x: 99, y: 15 },
      { x: 100, y: 15 }
    ],
    { from: 0, to: 100, columns: 2, bounds: [0, 10, 20] }
  );

  it('counts samples by time and size', () => {
    expect(cells).toEqual([
      { x: 0, low: 0, high: 10, count: 1 },
      { x: 0, low: 10, high: 20, count: 1 },
      { x: 50, low: 10, high: 20, count: 1 }
    ]);
  });

  it('reads a percentile from the counts', () => {
    expect(quantileOf(cells, 1)).toBe(20);
    expect(quantileOf([], 0.5)).toBeNull();
  });
});

describe('what is usual', () => {
  it('marks a spike and nothing else', () => {
    const points = Array.from({ length: 200 }, (_, i) => ({
      x: i * 60_000,
      y: i === 150 ? 90 : 20 + (i % 3)
    }));
    const range = expectedRange({ id: 'cpu', points }, { season: 86_400_000 });
    expect(unusual(points, range).filter(({ y }) => y !== null)).toEqual([
      { x: 150 * 60_000, y: 90 }
    ]);
  });
});

describe('words and files', () => {
  it('tells the trend, the lowest and the highest', () => {
    const series = [{ id: 'cpu', label: 'web', points: line([10, 10, 10, 10, 20, 20, 40, 40]) }];
    const text = told(series, 0, 420_000, plain);
    expect(text).toContain('web: rising');
    expect(text).toContain('latest 40, lowest 10');
    expect(text).toContain('highest 40');
  });

  it('leaves a gap empty and disarms a formula in a CSV', () => {
    const csv = toCsv([{ id: 'a', label: '=SUM(A1)', points: line([1, null]) }], 0, 60_000);
    expect(csv.split('\n')).toEqual([
      "time,'=SUM(A1)",
      '1970-01-01T00:00:00.000Z,1',
      '1970-01-01T00:01:00.000Z,'
    ]);
  });

  it('shows seconds when ticks are closer than a minute', () => {
    const texts = timeTicks(0, 120_000, 600).map(({ text }) => text);
    expect(new Set(texts).size).toBe(texts.length);
  });
});
