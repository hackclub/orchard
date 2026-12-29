import { describe, expect, it } from 'vitest';
import {
  aggregate,
  aligned,
  colored,
  comparedOffset,
  lined,
  offsetOf,
  covered,
  changeText,
  deltaOf,
  deltaText,
  describe as told,
  expectedRange,
  extentOf,
  figureOf,
  fileName,
  gatheredCells,
  gatheredDrawn,
  gatheredFigures,
  keptFigures,
  heatCells,
  lttb,
  keptDrawn,
  layersOf,
  measureOf,
  named,
  OTHER_ID,
  quantileOf,
  reaches,
  idsOf,
  sameSet,
  shareOf,
  splitBy,
  thin,
  toCsv,
  topSeries,
  unseen,
  totalled,
  unusual,
  within,
  type Drawn,
  type Figures
} from '../src/components/data/chart-data';
import { ChartLink, Hold } from '../src/components/data/chart-link.svelte';
import type { ChartAggregate, ChartSeries } from '../src/components/data/types';
import { OTHER_COLOR, SERIES_COLORS, timeTicks } from '../src/components/data/chart';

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

  it('writes a percent up to ten times more, then how many times it is', () => {
    const say = (now: number, before: number) => {
      const delta = deltaOf(now, before)!;
      return [changeText(delta, String), deltaText(delta, String)];
    };
    expect(say(12, 10)).toEqual(['20.0%', '+20.0%']);
    expect(say(109, 10)).toEqual(['990%', '+990%']);
    expect(say(110, 10)).toEqual(['11×', '11×']);
    expect(say(250, 10)).toEqual(['25×', '25×']);
    expect(say(0, 10)).toEqual(['100%', '−100%']);
  });

  it('writes the change itself when no multiple is true', () => {
    const say = (now: number, before: number) => deltaText(deltaOf(now, before)!, String);
    expect(say(5, 0)).toBe('+5');
    expect(say(-5, 0)).toBe('−5');
    expect(say(110, -10)).toBe('+120');
    expect(say(-110, 10)).toBe('−120');
    expect(say(-110, -10)).toBe('−100');
    expect(say(5, -10)).toBe('+150%');
  });

  it('says the same multiple in the summary', () => {
    const series = [{ id: 'a', points: line([10, 10, 10, 10, 60, 110, 110, 110]) }];
    expect(told(series, 0, 480_000, String)).toContain('rising 11×');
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

  it('keeps projected series apart when splitting', () => {
    const series = [
      { id: 'web', points: line([4, 6]), tags: { app: 'web' } },
      { id: 'web2', points: line([1, 1]), tags: { app: 'web' } },
      {
        id: 'web-next',
        points: line([null, 6, 20]),
        tags: { app: 'web' },
        projected: true,
        dashed: true
      }
    ];
    const parts = splitBy(series, 'app');
    expect(parts.map(({ id, projected, dashed }) => [id, projected, dashed])).toEqual([
      ['app:web', undefined, undefined],
      ['projected:app:web', true, true]
    ]);
    expect(parts.map(({ points }) => points.map(({ y }) => y))).toEqual([
      [5, 7],
      [null, 6, 20]
    ]);
    expect(shareOf(parts)[0].points.map(({ y }) => y)).toEqual([100, 100]);
  });

  it('leaves projected series out of the ranking and out of other', () => {
    const next = { id: 'next', points: line([90, 90]), projected: true, dashed: true };
    const top = topSeries([next, ...routes], 1);
    expect(top.map(({ id }) => id)).toEqual(['a', 'chart:other', 'next']);
    expect(top[1].label).toBe('Other (2)');
    expect(top[1].points.map(({ y }) => y)).toEqual([3, 1]);
    expect(top[2]).toBe(next);
    const all = [...routes, next];
    expect(topSeries(all, 3)).toBe(all);
  });

  it('does not stack projected values on measured ones', () => {
    const [now, next] = layersOf(
      [
        { id: 'now', points: line([5, 5]) },
        { id: 'next', points: line([null, 5]), projected: true }
      ],
      true
    );
    expect([now[1].high, next[1].low, next[1].high]).toEqual([5, 0, 5]);
  });

  it('ranks by what is in range', () => {
    const series = [
      { id: 'before', points: line([900, 1, 1]) },
      { id: 'now', points: line([0, 50, 50]) }
    ];
    expect(topSeries(series, 1)[0].id).toBe('before');
    expect(topSeries(series, 1, { from: 60_000, to: 120_000 })[0].id).toBe('now');
  });

  it('draws every series when all are switched off', () => {
    const ids = ['a', 'b'];
    expect([...unseen(ids, null, ['a'])]).toEqual(['a']);
    expect([...unseen(ids, null, ['a', 'b'])]).toEqual([]);
    expect([...unseen(ids, 'a', ['a', 'b'])]).toEqual(['b']);
    expect([...unseen(ids, 'gone', ['b'])]).toEqual(['b']);
  });

  it('shares add up to a hundred', () => {
    const sums = totalled(shareOf(routes));
    expect(sums.map(({ y }) => Math.round(y!))).toEqual([100, 100]);
  });
});

describe('a view held while zoomed', () => {
  const drawn = (series: ChartSeries[], events: { t: number; label: string }[] = []) => ({
    series,
    events,
    expected: [],
    against: null
  });

  it('keeps points that left the live range and takes in older ones', () => {
    const all = line([1, 2, 3, 4, 5, 6]);
    const kept = drawn([{ id: 'web', points: all.slice(2, 4) }]);
    const later = keptDrawn(kept, drawn([{ id: 'web', points: all.slice(4) }]));
    expect(later.series[0].points).toEqual(all.slice(2, 4));
    const longer = keptDrawn(later, drawn([{ id: 'web', points: all }]));
    expect(longer.series[0].points).toEqual(all.slice(0, 4));
  });

  it('keeps series and events that are gone and adds ones that arrive', () => {
    const kept = drawn([{ id: 'web', points: line([1]) }], [{ t: 0, label: 'Deploy' }]);
    const next = keptDrawn(
      kept,
      drawn([{ id: 'worker', points: line([2]) }], [{ t: 9, label: 'Restart' }])
    );
    expect(next.series.map(({ id }) => id)).toEqual(['web', 'worker']);
    expect(next.events.map(({ label }) => label)).toEqual(['Deploy', 'Restart']);
    expect(keptDrawn(drawn([]), kept).series).toEqual(kept.series);
  });
});

describe('zooming a live view', () => {
  const minutes = (from: number, to: number) =>
    Array.from({ length: to - from + 1 }, (_, i) => ({ x: from + i, y: from + i }));
  const web = (points: { x: number; y: number }[], id = 'web') => [{ id, points }];
  const viewed = (first: ChartSeries[]) => {
    const app = { series: first, zoomed: false, key: 'web', to: 20 };
    const hold = new Hold<Drawn>(
      () => app.zoomed,
      () => ({ series: app.series, events: [], expected: [], against: null }),
      {
        key: () => app.key,
        data: ({ series }) => series,
        extend: keptDrawn,
        gather: (seen, now) => gatheredDrawn(seen, now, { from: app.to - 20, to: app.to })
      }
    );
    const show = (next: Partial<typeof app> = {}) => {
      Object.assign(app, next);
      return hold.current.series;
    };
    return show;
  };

  it('joins what was kept and everything that arrived', () => {
    const show = viewed(web(minutes(0, 20)));
    show();
    expect(show({ zoomed: true })[0].points).toEqual(minutes(0, 20));
    for (const to of [22, 24, 26])
      expect(show({ series: web(minutes(to - 1, to)), to })[0].points).toEqual(minutes(0, 20));
    expect(show({ zoomed: false })[0].points).toEqual(minutes(6, 26));
    expect(show({ series: web(minutes(27, 28)), to: 28 })[0].points).toEqual(minutes(8, 28));
  });

  it('joins the numbers of a stat and of the time before it', () => {
    const DAY = 1000;
    const before = (from: number, to: number) => minutes(from - DAY, to - DAY);
    const app = { from: 0, to: 20, zoomed: false, day: DAY };
    const hold = new Hold<Figures>(
      () => app.zoomed,
      () => ({
        points: minutes(app.from, app.to),
        previous: minutes(app.from - app.day, app.to - app.day)
      }),
      {
        key: () => 'web',
        data: ({ points }) => points,
        extend: (kept, now) => keptFigures(kept, now, { from: app.to - 20, to: app.to }),
        gather: (seen, now) => gatheredFigures(seen, now, { from: app.to - 20, to: app.to })
      }
    );
    const show = (next: Partial<typeof app>) => {
      Object.assign(app, next);
      return hold.current;
    };
    show({});
    show({ zoomed: true });
    for (const to of [22, 24, 26]) {
      const kept = show({ from: to - 1, to });
      expect(kept.points).toEqual(minutes(0, 20));
      expect(kept.previous).toEqual(before(0, 20));
    }
    const all = show({ zoomed: false });
    expect(all.points).toEqual(minutes(6, 26));
    expect(all.previous).toEqual(before(6, 26));
    const other = show({ from: 27, to: 28, day: 7 * DAY });
    expect(other.points).toEqual(minutes(8, 28));
    expect(other.previous).toEqual(minutes(27 - 7 * DAY, 28 - 7 * DAY));
  });

  it('joins what a stat held when only its points are cut to the zoom', () => {
    const range = { from: 6, to: 26 };
    const seen = { points: minutes(0, 20), previous: minutes(-1000, -980) };
    const now = { points: minutes(20, 26), previous: minutes(-994, -974) };
    const all = gatheredFigures(seen, now, range);
    expect(all).toMatchObject({ points: minutes(6, 26), previous: minutes(-994, -974) });
    expect(all.offset).toBe(1000);
    const whole = { points: minutes(6, 26), previous: minutes(-994, -974) };
    expect(gatheredFigures(seen, whole, range)).toBe(whole);
  });

  it('compares a stat with the right moment when either period starts late', () => {
    const range = { from: 0, to: 24 };
    const late = minutes(-12, 0);
    expect(comparedOffset(late, 'previous', range)).toBe(24);
    expect(comparedOffset(minutes(-100, -90), 'previous', range)).toBeUndefined();
    expect(comparedOffset(late, null, range)).toBeUndefined();
    const now = { points: minutes(0, 24), previous: late, offset: 24 };
    expect(offsetOf(now)).toBe(24);
    const ghost = lined(now, 24, 1)!;
    expect(ghost.map(({ x }) => x)).toEqual(minutes(-24, 0).map(({ x }) => x));
    expect(ghost.filter(({ y }) => y === null)).toHaveLength(12);
    expect(lined({ points: minutes(4, 24), previous: minutes(-24, 0) }, 24, 1)).toEqual(
      minutes(-20, 0)
    );
    const kept = keptFigures(
      now,
      { points: minutes(20, 26), previous: minutes(-4, 2), offset: 24 },
      {
        from: 2,
        to: 26
      }
    );
    expect(kept).toEqual(now);
    const week = { points: minutes(20, 26), previous: minutes(-148, -142), offset: 168 };
    expect(keptFigures(now, week, range)).toMatchObject({ previous: week.previous, offset: 168 });
  });

  it('joins events and the comparison of a chart', () => {
    const at = (t: number) => ({ t, label: `Deploy ${t}` });
    const against = (from: number, to: number, offset = 1000, id = 'web') => ({
      label: 'before',
      offset,
      series: web(minutes(from - offset, to - offset), id)
    });
    const drawn = (from: number, to: number, events: number[]): Drawn => ({
      series: web(minutes(from, to)),
      events: events.map(at),
      expected: [],
      against: against(from, to)
    });
    const seen = drawn(0, 20, [2, 8, 15]);
    const range = { from: 6, to: 26 };
    const all = gatheredDrawn(seen, drawn(25, 26, [25]), range);
    expect(all.events).toEqual([8, 15, 25].map(at));
    expect(gatheredDrawn(seen, drawn(25, 26, []), range).events).toEqual([8, 15].map(at));
    expect(all.against?.series?.[0].points).toEqual([
      ...minutes(6 - 1000, 20 - 1000),
      ...minutes(25 - 1000, 26 - 1000)
    ]);
    for (const other of [against(25, 26, 7000), against(25, 26, 1000, 'cart')])
      expect(gatheredDrawn(seen, { ...drawn(25, 26, []), against: other }, range).against).toBe(
        other
      );
    const same = drawn(6, 26, [8, 25]);
    expect(gatheredDrawn(seen, same, range)).toBe(same);
  });

  it('keeps the earlier half of series that carry their own comparison', () => {
    const seen = { series: web(minutes(-20, 20)), events: [], expected: [], against: null };
    const now = { ...seen, series: web(minutes(19, 26)) };
    const all = gatheredDrawn(seen, now, { from: 6, to: 26 }, 20);
    expect(all.series[0].points).toEqual(minutes(-14, 26));
  });

  it('uses the points as they are when the app sends the whole range', () => {
    const show = viewed(web(minutes(0, 20)));
    show({ zoomed: true });
    show({ series: web(minutes(4, 24)), to: 24 });
    const series = web(minutes(6, 26));
    expect(show({ series, to: 26, zoomed: false })).toBe(series);
  });

  it('drops the old set at once, also when the new one comes later', () => {
    const show = viewed(web(minutes(0, 20)));
    show({ zoomed: true });
    const billing = web(minutes(2, 22), 'billing');
    expect(show({ series: billing, key: 'billing', to: 22 })).toEqual(billing);
    const later = show({ series: web(minutes(20, 40), 'billing'), to: 40 });
    expect(later[0].points).toEqual(minutes(2, 22));
    show({ key: 'cart' });
    const cart = web(minutes(21, 41), 'cart');
    expect(show({ series: cart, to: 41 })).toEqual(cart);
    show({ series: web(minutes(42, 62), 'cart'), to: 62 });
    expect(show()).toEqual(cart);
  });

  it('knows a set by its series and not by their points or order', () => {
    const cart = { id: 'cart', points: minutes(0, 2) };
    const [one] = web(minutes(0, 2));
    const same = (a: ChartSeries[], b: ChartSeries[]) => sameSet(idsOf(a), idsOf(b));
    expect(same([one, cart], [cart, { ...one, points: minutes(5, 9) }])).toBe(true);
    expect(same([one], [cart])).toBe(false);
    expect(same([one], [one, cart])).toBe(true);
    expect(same([one, cart], [cart])).toBe(true);
    expect(same([one], [{ ...one, label: 'web (3)', tags: { region: 'eu' } }])).toBe(true);
    expect(same([one], [])).toBe(true);
    expect(same([one], [cart, { ...one, projected: true }])).toBe(false);
    expect(idsOf([one, { ...cart, projected: true }])).toEqual(['web']);
  });

  const linked = (first: ChartSeries[]) => {
    const app = { series: first, zoomed: false, to: 20 };
    const link = new ChartLink({});
    link.join(
      () => ({ range: null, step: 0 }),
      () => idsOf(app.series)
    );
    const now = (): Drawn => ({ series: app.series, events: [], expected: [], against: null });
    const more = { key: () => link.turn, data: ({ series }: Drawn) => series };
    const paused = new Hold<Drawn>(() => app.zoomed, now, more);
    const zoomed = new Hold<Drawn>(() => app.zoomed, now, {
      ...more,
      extend: keptDrawn,
      gather: (seen, now, released) =>
        gatheredDrawn(seen, now, { from: app.to - 20, to: app.to }, 0, released)
    });
    return (next: Partial<typeof app> = {}) => {
      Object.assign(app, next);
      const seen = [paused.current.series, zoomed.current.series];
      return seen.map((series) => Object.fromEntries(series.map(({ id, points }) => [id, points])));
    };
  };

  it('keeps what is held while series come, go, change name or fail to load', () => {
    const show = linked([...web(minutes(0, 20)), ...web(minutes(0, 20), 'api')]);
    show();
    const held = { web: minutes(0, 20), api: minutes(0, 20) };
    expect(show({ zoomed: true })).toEqual([held, held]);
    for (const series of [
      web(minutes(21, 22)),
      [],
      web(minutes(21, 22), 'api'),
      [{ ...web(minutes(21, 22))[0], label: 'web (2)', tags: { version: '2' } }]
    ])
      expect(show({ series, to: 22 })).toEqual([held, held]);
    const more = [...web(minutes(23, 24)), ...web(minutes(23, 24), 'cart')];
    expect(show({ series: more, to: 24 })).toEqual([held, { ...held, cart: minutes(23, 24) }]);
    const [, all] = show({ zoomed: false });
    expect(all.web).toEqual(minutes(4, 24));
    expect(all.api).toEqual(minutes(4, 22));
    expect(all.cart).toEqual(minutes(23, 24));
    expect(show({ series: web(minutes(25, 45), 'other'), to: 45 })[1]).toEqual({
      other: minutes(25, 45)
    });
  });

  it('gives the last good series back when a load fails around the reset', () => {
    const show = linked(web(minutes(0, 20)));
    show({ zoomed: true });
    show({ series: [], to: 21 });
    expect(show({ zoomed: false })[1]).toEqual({ web: minutes(1, 20) });
    expect(show({ series: web(minutes(21, 22)), to: 22 })[1]).toEqual({ web: minutes(2, 22) });
  });

  it('lets go of a series the app took out of a whole range', () => {
    const show = linked([...web(minutes(0, 20)), ...web(minutes(0, 20), 'api')]);
    show({ zoomed: true });
    show({ series: web(minutes(2, 22)), to: 22 });
    expect(show({ zoomed: false })[1]).toEqual({ web: minutes(2, 22) });
  });

  it('keeps the numbers of a stat through an empty answer', () => {
    const range = { from: 0, to: 20 };
    const seen = { points: minutes(0, 20), previous: minutes(-1000, -980) };
    for (const now of [{ points: [] }, { points: [], previous: [] }])
      for (const join of [keptFigures, gatheredFigures])
        expect(join(seen, now, range)).toEqual({ ...seen, offset: 1000 });
    const off = { points: minutes(0, 20) };
    expect(gatheredFigures(seen, off, range).previous).toBeUndefined();
  });

  it('joins heatmap columns without drawing one over another', () => {
    const column = (x: number) => ({ x, low: 0, high: 1, count: 1 });
    const now = [column(25), column(35)];
    const all = gatheredCells([0, 10, 20, 30].map(column), now, { from: 5, to: 45 }, 10);
    expect(all.map(({ x }) => x)).toEqual([10, 25, 35]);
    expect(gatheredCells(now, now, { from: 0, to: 45 }, 10)).toBe(now);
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
      { x: 50, low: 0, high: 10, count: 0 },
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

describe('the big number', () => {
  const series = [
    { id: 'a', points: line([10, 20]) },
    { id: 'b', points: line([30, 60]) }
  ];
  const read = (how: ChartAggregate, adds: 'sum' | 'avg', at: number | null) =>
    figureOf({
      series,
      line: totalled(series, adds),
      how,
      adds,
      from: 0,
      to: 60_000,
      at,
      step: 60_000
    });

  it.each([
    ['avg', 40, 80],
    ['min', 20, 80],
    ['max', 60, 80],
    ['p50', 40, 80],
    ['sum', 80, 80],
    ['last', 40, 80]
  ] as const)('reads %s of the pointed time from every series', (how, averaged, added) => {
    expect(read(how, 'avg', 60_000)).toBe(averaged);
    expect(read(how, 'sum', 60_000)).toBe(added);
  });

  it('reads the slowest shares and the rate of the pointed time', () => {
    expect(read('p95', 'avg', 60_000)).toBeCloseTo(58);
    expect(read('p99', 'avg', 60_000)).toBeCloseTo(59.6);
    expect(read('rate', 'avg', 60_000)).toBeCloseTo(80 / 60);
    expect(read('rate', 'sum', 60_000)).toBeCloseTo(80 / 60);
  });

  it('sums up the whole range when nothing is pointed at', () => {
    expect(read('sum', 'sum', null)).toBe(120);
    expect(read('max', 'avg', null)).toBe(60);
  });

  it('counts the time of the last bucket', () => {
    const points = line([60, 60]);
    expect(covered(points, 60_000)).toBe(120_000);
    expect(aggregate(points, 'rate', covered(points, 60_000))).toBe(1);
    expect(covered([], 60_000)).toBe(0);
  });

  it('finds the time the data covers', () => {
    const series = [{ points: line([1, 2, 3]) }, { points: [] }];
    expect(extentOf(series)).toEqual({ from: 0, to: 120_000 });
    expect(extentOf(series, 60_000)).toEqual({ from: 60_000, to: 120_000 });
    expect(extentOf([], 5, 9)).toEqual({ from: 5, to: 9 });
    expect(extentOf([{ points: [] }])).toBeNull();
    expect(extentOf([{ points: line([1]) }])).toEqual({ from: -30_000, to: 30_000 });
  });

  it('needs the earlier period to be there from its start', () => {
    const points = line([1, 2, 3, 4]);
    expect(reaches(points, 0, 180_000, 90_000)).toBe(true);
    expect(reaches(points, -180_000, 0, 90_000)).toBe(false);
    expect(reaches(points, -120_000, 60_000, 90_000)).toBe(false);
  });
});

describe('one color per series', () => {
  const of = (...ids: string[]): ChartSeries[] => ids.map((id) => ({ id, points: line([1]) }));
  const read = (series: readonly ChartSeries[]) =>
    Object.fromEntries(series.map(({ id, color }) => [id, color]));

  it('keeps each color when the order changes', () => {
    const book = new Map<string, string>();
    const first = read(colored(of('a', 'b', 'c'), book));
    expect(first).toEqual({ a: SERIES_COLORS[0], b: SERIES_COLORS[1], c: SERIES_COLORS[2] });
    expect(read(colored(of('c', 'a', 'b'), book))).toEqual(first);
    const joined = read(colored(of('d', 'c', 'a'), book));
    expect(joined).toMatchObject({ a: first.a, c: first.c });
    expect(Object.values(first)).not.toContain(joined.d);
    expect(read(colored(of('b', 'd'), book))).toEqual({ b: first.b, d: joined.d });
  });

  it('keeps the colors of the ranked ones and gives Other its own', () => {
    const book = new Map<string, string>();
    const sized = (sizes: number[]) =>
      topSeries(
        sizes.map((size, i) => ({ id: `s${i}`, points: line([size]) })),
        3
      );
    const before = read(colored(sized([9, 8, 7, 1, 1]), book));
    const after = read(colored(sized([7, 9, 1, 8, 1]), book));
    expect(after.s0).toBe(before.s0);
    expect(after.s1).toBe(before.s1);
    expect([before[OTHER_ID], after[OTHER_ID]]).toEqual([OTHER_COLOR, OTHER_COLOR]);
    expect(new Set(Object.values(after)).size).toBe(4);
  });

  it('never shows one color twice after many series came and went', () => {
    const book = new Map<string, string>();
    for (let i = 0; i < 20; i += 1) {
      const shown = colored(of(`${i}`, `${i + 3}`, `${i + 7}`, `${i + 9}`, 'stays'), book);
      expect(new Set(shown.map(({ color }) => color)).size).toBe(5);
    }
  });

  it('leaves a color the host gave', () => {
    const [own, other] = colored(
      [{ ...of('a')[0], color: SERIES_COLORS[1] }, of('b')[0]],
      new Map()
    );
    expect(own.color).toBe(SERIES_COLORS[1]);
    expect(other.color).not.toBe(SERIES_COLORS[1]);
  });

  it('carries the color of a group with one series', () => {
    const [lone, pair] = splitBy(
      [
        { id: 'a', points: line([1]), tone: 'error', tags: { kind: 'x' } },
        { id: 'b', points: line([1]), color: 'red', tags: { kind: 'y' } },
        { id: 'c', points: line([1]), color: 'red', tags: { kind: 'y' } }
      ],
      'kind'
    );
    expect(lone.tone).toBe('error');
    expect(pair.color).toBeUndefined();
  });
});

describe('uneven data', () => {
  it('adds up series read a little apart', () => {
    const late = (by: number, y: number) => line([y, y, y]).map((p) => ({ ...p, x: p.x + by }));
    const series = [
      { id: 'a', points: late(0, 1) },
      { id: 'b', points: late(40, 2) },
      { id: 'c', points: late(48_000, 3) }
    ];
    expect(totalled(series).map(({ y }) => y)).toEqual([6, 6, 6]);
    expect(shareOf(series)[2].points.map(({ y }) => y)).toEqual([50, 50, 50]);
  });

  it('stacks series read a little apart on top of each other', () => {
    const series = [
      { id: 'a', points: line([1, 1, 1]) },
      { id: 'b', points: line([2, 2, 2]).map((p) => ({ ...p, x: p.x + 900 })) }
    ];
    expect(layersOf(series, true)[1].map(({ low, high }) => [low, high])).toEqual([
      [1, 3],
      [1, 3],
      [1, 3]
    ]);
    expect(layersOf(series, false)[1][0]).toEqual({ x: 900, y: 2, low: 0, high: 2 });
  });

  it('leaves times that match or follow no beat', () => {
    const series = [
      { id: 'a', points: line([1, 2, 3]) },
      { id: 'b', points: line([1, 2]) }
    ];
    expect(aligned(series)).toBe(series);
    const events = [
      { id: 'a', points: [0, 7, 90, 1000, 1004].map((x) => ({ x, y: 1 })) },
      { id: 'b', points: [3, 80].map((x) => ({ x, y: 1 })) }
    ];
    expect(aligned(events)).toBe(events);
  });

  it('keeps a series called other apart from the folded ones', () => {
    const series = ['other', 'b', 'c'].map((id, i) => ({ id, points: line([9 - i]) }));
    expect(new Set(topSeries(series, 1).map(({ id }) => id)).size).toBe(2);
  });

  it('keeps empty cells and skips readings that are not numbers', () => {
    const cells = heatCells(
      [
        { x: 0, y: 5 },
        { x: 1, y: NaN }
      ],
      { from: 0, to: 20, columns: 2, bounds: [0, 10, 20, 40] }
    );
    expect(cells).toHaveLength(6);
    expect(cells.reduce((sum, { count }) => sum + count, 0)).toBe(1);
  });

  it('gives moments with one time and name their own key', () => {
    const twice = { t: 1, label: 'Deployed' };
    const keys = named([twice, twice], ({ t, label }) => `${t}${label}`).map(({ key }) => key);
    expect(new Set(keys).size).toBe(2);
  });

  it('names files in any language', () => {
    expect(fileName('Slowest 5%')).toBe('slowest-5');
    expect(fileName('Задержка сети')).toBe('задержка-сети');
    expect(fileName('Café')).toBe('café');
    expect(fileName('%')).toBe('chart');
  });
});
