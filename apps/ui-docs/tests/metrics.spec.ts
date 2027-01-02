import { expect, type Locator, type Page } from '@playwright/test';
import { bothWidths, everyMode, expectNoOverflow, gotoDocs, test } from '../e2e/helpers';

const EDGE = 12;
const at = '/components/metrics/metric-panel';
const board = (page: Page) => page.locator('section.group[aria-label="Storefront"]').first();
const plots = (group: Locator) => group.locator('.plot .hit');

async function reach(page: Page, plot: Locator, share: number) {
  await plot.scrollIntoViewIfNeeded();
  const box = (await plot.boundingBox())!;
  return { x: box.x + box.width * share, y: box.y + box.height / 2 };
}

for (const path of ['overview', 'metric-panel', 'time-chart', 'sparkline'])
  test(`${path} fits and has no layout shift`, everyMode, async ({ warmPage: page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript(() => {
      const seen = window as unknown as { shifts: { at: number; by: number }[] };
      seen.shifts = [];
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries())
          seen.shifts.push({
            at: entry.startTime,
            by: (entry as unknown as { value: number }).value
          });
      }).observe({ type: 'layout-shift', buffered: true });
    });
    await gotoDocs(page, `/components/metrics/${path}`);
    await page.waitForTimeout(600);
    await expectNoOverflow(page);
    const shift = await page.evaluate(() => {
      const { shifts } = window as unknown as { shifts: { at: number; by: number }[] };
      const [visit] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
      const sum = (from: number) =>
        shifts.reduce((total, { at, by }) => total + (at >= from ? by : 0), 0);
      return { all: sum(0), parsed: sum(visit.domInteractive) };
    });
    expect(shift.parsed).toBeLessThan(0.001);
    expect(shift.all).toBeLessThan(0.1);
    expect(errors).toEqual([]);
  });

test('pointing at one panel moves the cross-hair on all of them', async ({ page }) => {
  await gotoDocs(page, at);
  const group = board(page);
  const spot = await reach(page, plots(group).first(), 0.6);
  await page.mouse.move(spot.x, spot.y);
  await expect(group.locator('.cross')).toHaveCount(await plots(group).count());
  await expect(group.locator('.plot .tip')).toHaveCount(1);
});

test('dragging over one panel zooms all of them and double-click goes back', async ({ page }) => {
  await gotoDocs(page, at);
  const group = board(page);
  const times = () =>
    group
      .locator('.plot')
      .evaluateAll((all) =>
        all.map((plot) =>
          [...plot.querySelectorAll('.axis--time')].map((tick) => tick.textContent).join()
        )
      );
  const before = await times();
  const first = plots(group).first();
  const from = await reach(page, first, 0.4);
  const to = await reach(page, first, 0.6);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 5 });
  await page.mouse.up();
  await expect.poll(async () => (await times()).every((text, i) => text !== before[i])).toBe(true);
  await page.mouse.dblclick(to.x, to.y);
  await expect.poll(times).toEqual(before);
});

test('comparing draws the earlier period and says the change', async ({ page }) => {
  await gotoDocs(page, at);
  const group = board(page);
  await expect(group.locator('.delta')).toHaveCount(0);
  await group.getByRole('button', { name: /^Compare/ }).click();
  await page.getByRole('option', { name: 'Previous period' }).click();
  await expect(group.locator('.before').first()).toBeAttached();
  await expect(group.getByText(/%$/).first()).toBeVisible();
});

test('a panel grows into the window and back into its place', async ({ page }) => {
  await gotoDocs(page, `${at}?tempo=2`);
  const open = board(page).getByRole('button', { name: 'Open CPU' });
  await open.scrollIntoViewIfNeeded();
  await open.focus();
  const sizes = await page.evaluate(async () => {
    (document.activeElement as HTMLElement).click();
    const seen = new Set<string>();
    const until = performance.now() + 1500;
    while (performance.now() < until) {
      await new Promise(requestAnimationFrame);
      const dialog = document.querySelector('dialog.explore');
      if (dialog) seen.add(getComputedStyle(dialog).scale);
    }
    return seen.size;
  });
  expect(sizes).toBeGreaterThan(3);
  const dialog = page.getByRole('dialog', { name: 'CPU' });
  await expect(dialog.getByRole('table')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(open).toBeFocused();
});

test('a name in the table keeps one series, and Alt hides it', async ({ page }) => {
  await gotoDocs(page, '/components/metrics/metric-panel');
  const name = page.getByRole('button', { name: '/menu', exact: true }).first();
  const eye = page.getByRole('row').filter({ has: name }).locator('.eye').first();
  await name.click();
  await expect(name).toHaveAttribute('aria-pressed', 'true');
  await name.click();
  await expect(name).toHaveAttribute('aria-pressed', 'false');
  await expect(eye).toHaveAccessibleName('Hide /menu');
  await name.click({ modifiers: ['Alt'] });
  await expect(eye).toHaveAccessibleName('Show /menu');
  await expect(name).toHaveAttribute('aria-pressed', 'false');
  await name.click({ modifiers: ['Alt'] });
  await expect(eye).toHaveAccessibleName('Hide /menu');
});

test('arrow keys read a chart and Shift measures it', async ({ page }) => {
  await gotoDocs(page, '/components/metrics/time-chart');
  const chart = page.getByRole('slider').first();
  await chart.focus();
  await page.keyboard.press('ArrowLeft');
  const first = await chart.getAttribute('aria-valuetext');
  await page.keyboard.press('ArrowLeft');
  await expect(chart).not.toHaveAttribute('aria-valuetext', first!);
  await page.keyboard.press('Shift+ArrowLeft');
  await expect(chart).toHaveAttribute('aria-valuetext', / to .*→/);
});

for (const [from, to] of [
  ['data/sparkline', 'metrics/sparkline'],
  ['data/time-chart', 'metrics/time-chart'],
  ['content/metric', 'metrics/metric']
])
  test(`${from} leads to its new page`, async ({ page }) => {
    await page.goto(`/components/${from}`);
    await expect(page).toHaveURL(new RegExp(`/components/${to}$`));
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

test('a panel keeps its height while it loads, fails and reconnects', async ({ page }) => {
  await gotoDocs(page, at);
  const states = page.getByRole('radiogroup').filter({ hasText: 'Reconnecting' }).first();
  const panel = page
    .locator('.panel')
    .filter({ has: page.locator('[aria-busy="true"]') })
    .first();
  await expect(panel).toBeVisible();
  const id = await panel.evaluate((node) => (node.id ||= 'waiting-panel'));
  const height = () =>
    page.locator(`#${id}`).evaluate((node) => node.getBoundingClientRect().height);
  const before = await height();
  for (const name of ['Ready', 'Reconnecting', 'Failed', 'Loading']) {
    await states.getByRole('radio', { name }).click();
    await page.waitForTimeout(400);
    expect(await height(), name).toBeCloseTo(before, 0);
  }
});

type Spot = { x: number; y: number };

async function fingers(page: Page) {
  const wire = await page.context().newCDPSession(page);
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', spots: Spot[]) =>
    wire.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: spots.map((spot, id) => ({ ...spot, id }))
    });
  return {
    async tap(spot: Spot) {
      await send('touchStart', [spot]);
      await send('touchEnd', []);
    },
    send,
    async spread(a: Spot, b: Spot) {
      const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      await send('touchStart', [middle]);
      await send('touchStart', [middle, { ...middle, x: middle.x + 8 }]);
      await send('touchMove', [a, b]);
      await send('touchEnd', [a]);
      await send('touchEnd', []);
    }
  };
}

async function across(plot: Locator, from: number, to: number) {
  await plot.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  const box = (await plot.boundingBox())!;
  const at = (x: number, y: number) => ({ x: box.x + box.width * x, y: box.y + box.height * y });
  return [at(from, 0.35), at(to, 0.7)] as const;
}

const example = (page: Page, title: string) =>
  page.locator('section').filter({ has: page.getByRole('heading', { name: title, exact: true }) });
const state = (page: Page, label: string) =>
  page
    .locator('figure')
    .filter({ has: page.locator('figcaption', { hasText: label }) })
    .last();
const range = (plot: Locator) =>
  plot.evaluate(
    (el) => Number(el.getAttribute('aria-valuemax')) - Number(el.getAttribute('aria-valuemin'))
  );

test('Measure on a chart of its own measures and does not zoom', async ({ page }) => {
  await gotoDocs(page, '/components/metrics/time-chart');
  const demo = example(page, 'Range and zoom').last();
  const plot = demo.locator('.hit--zoom').first();
  const [a, b] = await across(plot, 0.3, 0.6);
  const whole = await range(plot);
  await demo.getByRole('radio', { name: 'Drag to measure' }).click();
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 4 });
  await page.mouse.up();
  await expect(demo.locator('.picked')).toBeVisible();
  expect(await range(plot)).toBe(whole);
  await demo.getByRole('radio', { name: 'Drag to zoom' }).click();
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 4 });
  await page.mouse.up();
  await expect.poll(() => range(plot)).toBeLessThan(whole / 2);
});

test('a chart in a group says it zoomed once, and so does the group', async ({ page }) => {
  await gotoDocs(page, '/components/metrics/metric-group');
  const demo = state(page, 'Bare charts');
  const drag = async (plot: Locator) => {
    const [a, b] = await across(plot, 0.3, 0.6);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 4 });
    await page.mouse.up();
  };
  await drag(demo.locator('.hit[role="slider"]').first());
  await expect(demo.getByText('1 zoom, 1 from Memory')).toBeVisible();
  await drag(demo.locator('.hit[role="slider"]').last());
  await expect(demo.getByText('2 zooms, 1 from Memory')).toBeVisible();
});

async function drag(page: Page, plot: Locator, from = 0.3, to = 0.6) {
  const [a, b] = await across(plot, from, to);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 4 });
  await page.mouse.up();
}
const undo = (host: Locator) => host.getByRole('button', { name: 'Reset zoom' });

test(
  'a zoomed panel of its own has a way back that moves nothing',
  everyMode,
  async ({ warmPage: page }) => {
    await gotoDocs(page, at);
    const demo = state(page, 'Headline, limit and finding');
    const panel = demo.locator('.panel');
    const plot = demo.getByRole('slider', { name: 'Time on Memory' });
    const whole = await range(plot);
    await expect(undo(demo)).toHaveCount(0);
    const boxes = () => Promise.all([panel.boundingBox(), plot.boundingBox()]);
    await plot.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    const before = await boxes();
    await drag(page, plot);
    await expect.poll(() => range(plot)).toBeLessThan(whole / 2);
    await expect(undo(demo)).toHaveCount(1);
    await expect(undo(demo)).toBeVisible();
    expect((await boxes()).map((box) => box!.height)).toEqual(before.map((box) => box!.height));
    expect((await boxes()).map((box) => box!.width)).toEqual(before.map((box) => box!.width));
    await undo(demo).click();
    await expect.poll(() => range(plot)).toBe(whole);
    await expect(undo(demo)).toHaveCount(0);
  }
);

test('the full size view has one way back from a zoom', async ({ page }) => {
  await gotoDocs(page, at);
  const demo = state(page, 'Headline, limit and finding');
  await drag(page, demo.getByRole('slider', { name: 'Time on Memory' }));
  await expect(undo(demo)).toHaveCount(1);
  await demo.getByRole('button', { name: 'Open Memory' }).click();
  const dialog = page.getByRole('dialog');
  await expect(undo(dialog)).toHaveCount(1);
  await expect(dialog.locator('.reset')).toHaveCount(0);
  await undo(dialog).click();
  await expect(undo(dialog)).toBeDisabled();
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(undo(demo)).toHaveCount(0);
});

test('a group with controls shows one way back from a zoom', async ({ page }) => {
  await gotoDocs(page, at);
  const group = board(page);
  await drag(page, plots(group).first());
  await expect(undo(group)).toBeEnabled();
  await expect(undo(group)).toHaveCount(1);
});

test('charts in a group without controls each have a way back', async ({ page }) => {
  await gotoDocs(page, '/components/metrics/metric-group');
  const group = page.locator('section.group[aria-label="Checkout service"]');
  const cpu = group.getByRole('slider', { name: 'Time on CPU' });
  const heat = group.getByRole('slider', { name: 'Time on Latency' });
  const whole = await range(cpu);
  for (const [plot, back] of [
    [cpu, 1],
    [heat, 0]
  ] as const) {
    await drag(page, plot);
    await expect.poll(() => range(cpu)).toBeLessThan(whole / 2);
    await expect.poll(() => range(heat)).toBeLessThan(whole / 2);
    await expect(undo(group)).toHaveCount(2);
    await undo(group).nth(back).click();
    await expect.poll(() => range(cpu)).toBe(whole);
    await expect.poll(() => range(heat)).toBe(whole);
    await expect(undo(group)).toHaveCount(0);
  }
});

test("a new range from the app's own picker ends a zoom", async ({ page }) => {
  await gotoDocs(page, '/components/metrics/metric-group');
  const demo = example(page, 'Own range').last();
  const plot = demo.getByRole('slider', { name: 'Time on CPU' });
  await drag(page, plot);
  await expect(undo(demo)).toHaveCount(2);
  await demo.getByRole('radio', { name: '1h' }).click();
  await expect.poll(() => range(plot)).toBe(3_600_000);
  await expect(undo(demo)).toHaveCount(0);
});

test('a panel whose app keeps the zoomed range can still go back', async ({ page }) => {
  await gotoDocs(page, at);
  const demo = example(page, 'Own range').last();
  const plot = demo.getByRole('slider', { name: 'Time on Memory' });
  const whole = await range(plot);
  await drag(page, plot);
  await expect.poll(() => range(plot)).toBeLessThan(whole / 2);
  await drag(page, plot);
  await expect.poll(() => range(plot)).toBeLessThan(whole / 4);
  await undo(demo).click();
  await expect.poll(() => range(plot)).toBe(whole);
  await expect(demo.getByRole('radio', { name: '6h' })).toBeChecked();
  await drag(page, plot);
  await expect(undo(demo)).toBeVisible();
  await demo.getByRole('radio', { name: '1h' }).click();
  await expect.poll(() => range(plot)).toBe(3_600_000);
  await expect(undo(demo)).toHaveCount(0);
});

test('a live panel keeps its zoom while time moves on', async ({ page }) => {
  await gotoDocs(page, at);
  const demo = example(page, 'Live').last();
  const plot = demo.getByRole('slider', { name: 'Time on CPU' });
  const start = async () => Number(await plot.getAttribute('aria-valuemin'));
  const first = await start();
  await expect.poll(start, { timeout: 10_000 }).toBeGreaterThan(first);
  await drag(page, plot, 0.6, 0.9);
  await expect(undo(demo)).toBeVisible();
  const kept = await start();
  await page.waitForTimeout(4500);
  expect(await start()).toBe(kept);
  await undo(demo).click();
  await expect.poll(start).toBeGreaterThan(first + 4000);
});

test('a zoomed live group keeps what it showed until reset', everyMode, async ({ page }) => {
  await gotoDocs(page, '/components/metrics/metric-group');
  const group = page.locator('section.group[aria-label="Live"]');
  const plot = group.getByRole('slider', { name: 'Time on CPU' });
  await drag(page, plot, 0.02, 0.12);
  await page.mouse.move(0, 0);
  await expect(group.getByRole('button', { name: 'Reset zoom' })).toBeEnabled();
  await page.waitForTimeout(1000);
  const end = Number(await plot.getAttribute('aria-valuemax'));
  const read = () =>
    group.evaluate((el) => ({
      lines: [...el.querySelectorAll('.plot path[d]')].map((path) => path.getAttribute('d')),
      cells: el.querySelector('canvas')!.toDataURL(),
      stat: el.querySelector('.stat')!.textContent,
      drawn: el.querySelector('.stat .chart path[d]')!.getAttribute('d')
    }));
  const before = await read();
  expect(before.lines.length).toBeGreaterThan(2);
  expect(before.stat).toMatch(/\d/);
  await page.waitForTimeout(18_000);
  expect(await read()).toEqual(before);
  await group.getByRole('button', { name: 'Reset zoom' }).click();
  await page.mouse.move(0, 0);
  await expect
    .poll(async () => Number(await plot.getAttribute('aria-valuemin')))
    .toBeGreaterThan(end);
  const live = await read();
  await expect.poll(async () => (await read()).lines).not.toEqual(live.lines);
  await expect.poll(async () => (await read()).cells).not.toBe(before.cells);
  await expect.poll(async () => (await read()).drawn).not.toBe(live.drawn);
});

const told = (group: Locator) =>
  group.evaluate((el) => ({
    charts: Object.fromEntries(
      [...el.querySelectorAll('.plot [role=slider]')].map((hit) => [
        hit.getAttribute('aria-label')!.replace('Time on ', ''),
        document.getElementById(hit.getAttribute('aria-describedby')!)!.textContent!
      ])
    ),
    stat: el.querySelector('.stat')!.textContent!
  }));
const latest = (text: string) => Number(/latest ([\d.]+)/.exec(text)![1]);
const requests = (text: string) => Number(/([\d,]+) requests/.exec(text)![1].replace(',', ''));

for (const paused of [false, true])
  test(
    `switching service while zoomed${paused ? ' and paused' : ''} shows only the new one`,
    everyMode,
    async ({ page }) => {
      await gotoDocs(page, '/components/metrics/metric-group');
      const group = page.locator('section.group[aria-label="Live"]');
      await drag(page, group.getByRole('slider', { name: 'Time on CPU' }), 0.02, 0.12);
      await page.mouse.move(0, 0);
      await expect(undo(group)).toBeEnabled();
      if (paused) await group.getByRole('button', { name: 'Pause' }).click();
      const before = await told(group);
      await group.getByRole('radio', { name: 'billing' }).click();
      await page.mouse.move(0, 0);
      await expect
        .poll(async () => latest((await told(group)).charts.CPU))
        .toBeLessThan(latest(before.charts.CPU) * 0.6);
      const after = await told(group);
      expect(latest(after.charts.Memory)).toBeLessThan(latest(before.charts.Memory) * 0.6);
      expect(requests(after.charts.Latency)).toBeLessThan(requests(before.charts.Latency) * 0.75);
      expect(parseFloat(after.stat.replace('CPU now', ''))).toBe(latest(after.charts.CPU));
      await expect(undo(group)).toBeEnabled();
      await page.waitForTimeout(3000);
      const later = await told(group);
      for (const name of ['CPU', 'Memory'])
        expect(latest(later.charts[name])).toBeLessThan(latest(before.charts[name]) * 0.6);
      expect(requests(later.charts.Latency)).toBeLessThan(requests(before.charts.Latency) * 0.75);
    }
  );

test('a heatmap and a stat alone drop the old service while zoomed', async ({ page }) => {
  await gotoDocs(page, '/components/metrics/metric-group');
  const group = page.locator('section.group[aria-label="Service"]');
  const plot = group.getByRole('slider', { name: 'Time on Latency' });
  await drag(page, plot, 0.3, 0.6);
  await page.mouse.move(0, 0);
  await expect(undo(group)).toBeEnabled();
  const average = (text: string) => parseFloat(text.replace('Average CPU', ''));
  const before = await told(group);
  await page.waitForTimeout(2500);
  expect(await told(group)).toEqual(before);
  await group.getByRole('radio', { name: 'billing' }).click();
  await page.mouse.move(0, 0);
  await expect
    .poll(async () => average((await told(group)).stat))
    .toBeLessThan(average(before.stat) * 0.6);
  const after = await told(group);
  expect(requests(after.charts['Latency p95'])).toBeLessThan(
    requests(before.charts['Latency p95']) * 0.75
  );
  await undo(group).click();
  await page.mouse.move(0, 0);
  await expect.poll(async () => requests((await told(group)).charts['Latency p95'])).toBe(4500);
  expect(average((await told(group)).stat)).toBeLessThan(average(before.stat) * 0.75);
});

test('a new heatmap label keeps what a zoomed group holds', async ({ page }) => {
  await gotoDocs(page, '/components/metrics/metric-group');
  const group = page.locator('section.group[aria-label="Service"]');
  await drag(page, group.getByRole('slider', { name: 'Time on Latency' }), 0.02, 0.12);
  await page.mouse.move(0, 0);
  await expect(undo(group)).toBeEnabled();
  await expect.poll(async () => (await told(group)).stat.trim()).toMatch(/^Average CPU [\d.]+%$/);
  const before = await told(group);
  await page.waitForTimeout(9000);
  await group.getByRole('radio', { name: 'p99' }).click();
  await page.mouse.move(0, 0);
  await expect(group.getByRole('slider', { name: 'Time on Latency p99' })).toBeVisible();
  await page.waitForTimeout(1500);
  const after = await told(group);
  expect(after.stat).toBe(before.stat);
  expect(requests(after.charts['Latency p99'])).toBe(requests(before.charts['Latency p95']));
});

test('zooming out of a live group draws up to the newest point', everyMode, async ({ page }) => {
  await gotoDocs(page, '/components/metrics/metric-group');
  const group = page.locator('section.group[aria-label="Live"]');
  const plot = group.getByRole('slider', { name: 'Time on CPU' });
  await drag(page, plot, 0.3, 0.6);
  await page.mouse.move(0, 0);
  await expect(undo(group)).toBeEnabled();
  const zoomed = Number(await plot.getAttribute('aria-valuemax'));
  await page.waitForTimeout(3500);
  const lines = () =>
    group.evaluate(
      (el, edge) =>
        [...el.querySelectorAll('.plot')].flatMap((plot) => {
          const box = plot.querySelector('[role=slider]')!.getBoundingClientRect();
          const step = plot.querySelector('canvas') ? 1 / 45 : 1 / 120;
          return [...plot.querySelectorAll<SVGPathElement>('path.line')].map((path) => {
            const at = path.getScreenCTM()!;
            const xs = [...path.getAttribute('d')!.matchAll(/(-?[\d.]+),-?[\d.]+/g)].map(
              ([, x]) => (Number(x) * at.a + at.e - box.left - edge) / (box.width - edge * 2)
            );
            const gap = Math.max(...xs.slice(1).map((x, i) => x - xs[i]));
            return { from: xs[0] / step, to: (1 - xs[xs.length - 1]) / step, gap: gap / step };
          });
        }),
      EDGE
    );
  await undo(group).evaluate(async (button: HTMLElement) => {
    button.click();
    await new Promise((done) => requestAnimationFrame(done));
  });
  const first = await lines();
  expect(first).toHaveLength(7);
  for (const { from, to } of first) expect(Math.max(from, to)).toBeLessThan(1);
  await expect
    .poll(async () => (await lines()).every((all) => Math.max(...Object.values(all)) < 1.2))
    .toBe(true);
  expect(Number(await plot.getAttribute('aria-valuemax'))).toBeGreaterThan(zoomed + 10_000);
  const { charts, stat } = await told(group);
  expect(requests(charts.Latency)).toBe(9000);
  expect(parseFloat(stat.replace('CPU now', ''))).toBe(latest(charts.CPU));
});

test('a stat over a gap says there is no value', async ({ page }) => {
  await gotoDocs(page, '/components/metrics/metric-group');
  const group = page.locator('section.group[aria-label="Checkout service"]');
  const stat = group.locator('.stat');
  const plot = group.getByRole('slider', { name: 'Time on CPU' });
  await expect(stat).toContainText('%');
  await expect(stat.locator('.delta')).toHaveCount(1);
  const gap = await reach(page, plot, 1 - 30 / 180);
  await page.mouse.move(gap.x, gap.y);
  await expect(stat).toContainText('–');
  await expect(stat.locator('.delta')).toHaveCount(0);
  const spot = await reach(page, plot, 0.4);
  await page.mouse.move(spot.x, spot.y);
  await expect(stat).not.toContainText('–');
  await expect(stat.locator('.delta')).toHaveCount(1);
});

test('zooming a group zooms its stat too', everyMode, async ({ page }) => {
  await gotoDocs(page, '/components/metrics/metric-group');
  const group = page.locator('section.group[aria-label="Checkout service"]');
  const stat = group.locator('.stat');
  const plot = group.getByRole('slider', { name: 'Time on CPU' });
  const line = () => stat.locator('.chart path[d]').first().getAttribute('d');
  await expect(stat).toContainText('%');
  const before = await stat.innerText();
  const drawn = await line();
  await drag(page, plot, 0.1, 0.3);
  await page.mouse.move(0, 0);
  await expect(undo(group)).toHaveCount(2);
  await expect.poll(() => stat.innerText()).not.toBe(before);
  await expect(stat.locator('.delta')).toHaveCount(1);
  expect(await line()).not.toBe(drawn);
  await undo(group).first().click();
  await page.mouse.move(0, 0);
  await expect.poll(() => stat.innerText()).toBe(before);
  await expect.poll(line).toBe(drawn);
});

test('a group without a range shows what its charts cover', everyMode, async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await gotoDocs(page, '/components/metrics/metric-group');
  const group = page.locator('section.group[aria-label="From the data"]');
  const all = group.locator('.panels .plot').getByRole('slider');
  const ends = () =>
    all.evaluateAll((hits) =>
      hits.map((hit) => ['min', 'max'].map((end) => Number(hit.getAttribute(`aria-value${end}`))))
    );
  await expect(all).toHaveCount(3);
  await expect.poll(async () => new Set((await ends()).map(String)).size).toBe(1);
  const [whole] = await ends();
  expect(whole[0]).toBeGreaterThan(Date.UTC(2020, 0));
  expect(whole[1] - whole[0]).toBeGreaterThanOrEqual(3 * 3_600_000);
  await drag(page, all.first());
  await expect
    .poll(async () => (await ends()).every(([a, b]) => b - a < (whole[1] - whole[0]) / 2))
    .toBe(true);
  await undo(group).click();
  await expect.poll(async () => (await ends()).every((end) => `${end}` === `${whole}`)).toBe(true);
  await group.getByRole('radio', { name: '1h', exact: true }).click();
  await expect.poll(async () => (await ends()).every(([a, b]) => b - a === 3_600_000)).toBe(true);
  expect(errors).toEqual([]);
});

test('an empty heatmap has nothing to pick', async ({ page }) => {
  await gotoDocs(page, '/components/metrics/heatmap-chart');
  const demo = state(page, 'Empty');
  await drag(page, demo.locator('.plot'));
  await expect(demo.locator('.picked')).toHaveCount(0);
  await expect(demo.getByText('Nothing picked')).toBeVisible();
});

test('a paused group holds every chart and number in it', async ({ page }) => {
  await gotoDocs(page, '/components/metrics/metric-group');
  const group = page.locator('section.group[aria-label="Live"]');
  await group.scrollIntoViewIfNeeded();
  const read = () =>
    group.evaluate((el) =>
      [
        ...[...el.querySelectorAll('.hit')].map((hit) => hit.getAttribute('aria-valuemax')),
        el.querySelector('.panels > :last-child')?.textContent
      ].join()
    );
  const first = await read();
  await expect.poll(read).not.toBe(first);
  await group.getByRole('button', { name: 'Pause' }).click();
  await page.waitForTimeout(600);
  const held = await read();
  await page.waitForTimeout(2500);
  expect(await read()).toBe(held);
  await group.getByRole('button', { name: /Resume|Live/ }).click();
  await expect.poll(read).not.toBe(held);
});

test('a paused panel still splits and shows shares', async ({ page }) => {
  await gotoDocs(page, at);
  const demo = example(page, 'Live').last();
  await demo.getByRole('button', { name: 'Open CPU' }).click();
  const sheet = page.getByRole('dialog', { name: 'CPU' });
  await sheet.getByRole('button', { name: 'Pause' }).click();
  const line = sheet.locator('.plot path[d]').first();
  const names = () => sheet.locator('.plot').first().textContent();
  await expect(line).toBeVisible();
  const before = await names();
  await sheet.getByRole('button', { name: 'Share of total' }).click();
  await expect.poll(names).not.toBe(before);
});

test('Escape in the full size view clears one thing at a time', async ({ page }) => {
  await gotoDocs(page, at);
  const open = board(page).getByRole('button', { name: 'Open CPU' });
  await open.click();
  const sheet = page.getByRole('dialog', { name: 'CPU' });
  const chart = sheet.getByRole('slider', { name: 'Time on CPU' });
  await expect(sheet.getByRole('table')).toBeVisible();
  await chart.focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Shift+ArrowRight');
  await expect(sheet.locator('.picked')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(sheet.locator('.picked')).toHaveCount(0);
  await expect(chart).not.toHaveAttribute('aria-valuetext', 'No time picked');
  await page.waitForTimeout(500);
  await expect(sheet).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(chart).toHaveAttribute('aria-valuetext', 'No time picked');
  await page.waitForTimeout(500);
  await expect(sheet).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(sheet).toHaveCount(0);
  await expect(open).toBeFocused();
});

test('shares are parts of a hundred in the table and the top list', async ({ page }) => {
  await gotoDocs(page, at);
  await board(page).getByRole('button', { name: 'Open Requests' }).click();
  const sheet = page.getByRole('dialog', { name: 'Requests' });
  await sheet.getByRole('button', { name: 'Share of total' }).click();
  await expect(sheet.getByRole('columnheader', { name: 'Avg', exact: true })).toBeVisible();
  const added = async (cells: Locator) =>
    (await cells.allTextContents()).reduce((sum, text) => sum + parseFloat(text), 0);
  const averages = await added(sheet.locator('td.num--avg'));
  expect(Math.abs(averages - 100)).toBeLessThan(4);
  await sheet.getByRole('radio', { name: 'Top list' }).click();
  const list = sheet.getByRole('list', { name: 'Requests, average' });
  await expect(list).toBeVisible();
  const biggest = Math.max(
    ...((await list.textContent())!.match(/[\d,]+(?=%)/g) ?? ['999']).map((text) =>
      Number(text.replace(',', ''))
    )
  );
  expect(biggest).toBeLessThanOrEqual(100);
});

test('a note can be written beside the full size top list and table', async ({ page }) => {
  await gotoDocs(page, at);
  const panel = example(page, 'Notes').last().locator('.panel').first();
  await panel.getByRole('button', { name: 'Open Error rate' }).click();
  const sheet = page.getByRole('dialog', { name: 'Error rate' });
  await sheet.getByRole('radio', { name: 'Top list' }).click();
  await sheet.getByRole('button', { name: 'More' }).click();
  await page.getByRole('menuitem', { name: 'Add note' }).click();
  await expect(sheet.getByRole('textbox', { name: 'Note' })).toBeVisible();
});

test('hiding the largest of a stack brings the axis down to the rest', async ({ page }) => {
  await gotoDocs(page, at);
  await board(page).getByRole('button', { name: 'Open Requests' }).click();
  const sheet = page.getByRole('dialog', { name: 'Requests' });
  const top = () =>
    sheet
      .locator('.plot')
      .first()
      .evaluate((el) =>
        Math.max(
          ...[...el.querySelectorAll('text, span')]
            .map((node) => node.textContent!.trim())
            .filter((text) => /^[\d,]+$/.test(text))
            .map((text) => Number(text.replace(',', '')))
        )
      );
  await expect(sheet.getByRole('table')).toBeVisible();
  const before = await top();
  await sheet.locator('.eye').first().click();
  await expect.poll(top).toBeLessThan(before);
});

test('names that cannot be picked are not buttons', async ({ page }) => {
  await gotoDocs(page, '/components/metrics/series-table');
  const table = state(page, 'Only names').getByRole('table');
  await expect(table.locator('tbody th')).not.toHaveCount(0);
  await expect(table.locator('tbody button')).toHaveCount(0);
});

test('charts in a group say when the feed is coming back', async ({ page }) => {
  await gotoDocs(page, '/components/metrics/metric-group');
  const group = page.locator('section.group[aria-label="Checkout"]').first();
  await expect(group.getByRole('status').filter({ hasText: 'Reconnecting' })).toBeVisible();
  await expect(group.getByRole('toolbar')).toHaveCount(0);
});

test('a panel copies its numbers and its picture', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await gotoDocs(page, at);
  const panel = board(page).locator('.panel').first();
  const more = panel.getByRole('button', { name: 'More' });
  await more.click();
  await page.getByRole('menuitem', { name: 'Copy as CSV' }).click();
  await expect(panel.getByRole('button', { name: 'CSV copied' })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/^time,web,worker/);
  await expect(more).toBeVisible();
  await more.click();
  await page.getByRole('menuitem', { name: 'Copy as image' }).click();
  await expect(panel.getByRole('button', { name: 'Image copied' })).toBeVisible();
  const kinds = await page.evaluate(async () =>
    (await navigator.clipboard.read()).flatMap((item) => item.types)
  );
  expect(kinds).toContain('image/png');
  await expect(more).toBeVisible();
  await page.evaluate(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error('no'));
    document.execCommand = () => false;
  });
  await more.click();
  await page.getByRole('menuitem', { name: 'Copy as CSV' }).click();
  await page.waitForTimeout(300);
  await expect(panel.getByRole('button', { name: 'CSV copied' })).toHaveCount(0);
});

test.describe('by touch', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('two fingers zoom, or measure when that is picked', async ({ page }) => {
    await gotoDocs(page, at);
    const plot = plots(board(page)).first();
    const whole = await range(plot);
    const hand = await fingers(page);
    await board(page).getByRole('radio', { name: 'Drag to measure' }).first().click();
    await hand.spread(...(await across(plot, 0.25, 0.6)));
    await expect(board(page).locator('.picked').first()).toBeVisible();
    expect(await range(plot)).toBe(whole);
    await board(page).getByRole('radio', { name: 'Drag to zoom' }).first().click();
    await hand.spread(...(await across(plot, 0.25, 0.6)));
    await expect.poll(() => range(plot)).toBeLessThan(whole / 2);
  });

  test('two fingers zoom the heatmap of a dashboard and box cells on its own', async ({ page }) => {
    await gotoDocs(page, at);
    const heat = board(page).getByRole('slider', { name: 'Time on Latency' });
    const whole = await range(heat);
    const hand = await fingers(page);
    await hand.spread(...(await across(heat, 0.25, 0.6)));
    await expect.poll(() => range(heat)).toBeLessThan(whole / 2);
    await gotoDocs(page, '/components/metrics/heatmap-chart');
    const picks = state(page, 'Draw a box');
    await hand.spread(...(await across(picks.locator('.hit'), 0.25, 0.6)));
    await expect(picks.locator('.picked')).toBeVisible();
  });

  test('a mouse points again after two fingers, and the last finger does not', async ({ page }) => {
    await gotoDocs(page, '/components/metrics/metric-group');
    const group = page.locator('section.group[aria-label="Checkout service"]');
    const hand = await fingers(page);
    for (const name of ['CPU', 'Latency']) {
      const plot = group.getByRole('slider', { name: `Time on ${name}` });
      const now = () => plot.getAttribute('aria-valuenow');
      const [a, b] = await across(plot, 0.25, 0.6);
      await hand.send('touchStart', [a]);
      await hand.send('touchStart', [a, b]);
      await hand.send('touchMove', [a, { ...b, x: b.x + 4 }]);
      await hand.send('touchEnd', [a]);
      await expect(undo(group)).toHaveCount(2);
      const rested = await now();
      await hand.send('touchMove', [{ ...a, x: a.x + 60 }]);
      await page.waitForTimeout(100);
      expect(await now()).toBe(rested);
      await hand.send('touchEnd', []);
      await undo(group).first().click();
      await expect(undo(group)).toHaveCount(0);
      await page.mouse.move(a.x, a.y);
      await expect(group.locator('.cross')).toHaveCount(2);
      const first = await now();
      await page.mouse.move(b.x, b.y);
      await expect.poll(now).not.toBe(first);
    }
  });

  test('a tap places the note being written', async ({ page }) => {
    await gotoDocs(page, at);
    const panel = example(page, 'Notes').last().locator('.panel').first();
    await panel.getByRole('button', { name: 'More' }).click();
    await page.getByRole('menuitem', { name: 'Add note' }).click();
    const when = panel.locator('.when');
    const before = await when.textContent();
    const hand = await fingers(page);
    const [spot] = await across(panel.locator('.hit--zoom'), 0.3, 0.5);
    await hand.tap(spot);
    await expect(when).not.toHaveText(before!);
  });
});

const look = (target: Locator, props: readonly string[]) =>
  target.first().evaluate((node, names) => {
    const style = getComputedStyle(node);
    return Object.fromEntries(names.map((name) => [name, style.getPropertyValue(name)]));
  }, props);
const TYPE = ['font-family', 'font-size', 'font-weight'] as const;
const RING = /^rgb\(\d+, \d+, \d+\) 0px 0px 0px 1px, rgba\(0, 0, 0, 0\.04\) 0px 1px 2px 0px$/;
const surfaceOf = (page: Page) =>
  page.evaluate(() => {
    const probe = document.body.appendChild(document.createElement('div'));
    probe.style.background = 'var(--bg-surface)';
    const color = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return color;
  });

test("a metric panel is drawn in main's type on main's card", bothWidths, async ({ page }) => {
  await gotoDocs(page, at);
  const panel = state(page, 'Headline, limit and finding').locator('.panel');
  const card = await look(panel.locator('> section'), ['background-color', 'box-shadow']);
  expect(card['background-color']).toBe(await surfaceOf(page));
  expect(card['box-shadow']).toMatch(RING);
  expect(await look(panel.locator('.head'), ['padding'])).toEqual({ padding: '16px 16px 0px' });
  expect(await look(panel.locator('.body'), ['padding'])).toEqual({
    padding: '12px 16px 16px'
  });
  expect(await look(panel.locator('.title'), TYPE)).toMatchObject({
    'font-family': expect.stringMatching(/^Allo\b/),
    'font-size': '15px'
  });
  expect(await look(panel.locator('.headline'), TYPE)).toMatchObject({
    'font-family': expect.stringMatching(/^Allo\b/),
    'font-size': '13px',
    'font-weight': '550'
  });
  expect(await look(panel.locator('.stack'), ['row-gap'])).toEqual({ 'row-gap': '12px' });
  expect(await look(panel.locator('.view'), ['min-height'])).toEqual({ 'min-height': '168px' });
  const figure = state(page, 'Figure, note and no table').locator('.panel');
  expect(
    await look(figure.locator('.amount'), [...TYPE, 'line-height', 'letter-spacing'])
  ).toMatchObject({
    'font-size': '20px',
    'font-weight': '650',
    'line-height': '26px',
    'letter-spacing': '-0.24px'
  });
  expect(await look(figure.locator('.note'), [...TYPE, 'line-height'])).toMatchObject({
    'font-size': '12px',
    'font-weight': '450',
    'line-height': '16px'
  });
});

test("a series table has main's rows, type and hover", bothWidths, async ({ page }) => {
  await gotoDocs(page, '/components/metrics/series-table');
  const table = state(page, 'Sortable').locator('table');
  const row = table.locator('tbody tr').first();
  expect((await row.boundingBox())!.height).toBe(24);
  expect((await table.locator('thead tr').boundingBox())!.height).toBe(20);
  expect(
    await look(row.locator('td.num--value'), [...TYPE, 'padding', 'border-top-width', 'color'])
  ).toEqual({
    'font-family': expect.stringMatching(/^Allo\b/),
    'font-size': '12px',
    'font-weight': '550',
    padding: '0px 8px',
    'border-top-width': '0px',
    color: (await look(row.locator('.text'), ['color'])).color
  });
  expect(
    await look(row.locator('th.name'), [...TYPE, 'padding', 'border-top-width'])
  ).toMatchObject({
    'font-size': '12px',
    'font-weight': '450',
    padding: '0px 0px 0px 8px',
    'border-top-width': '0px'
  });
  expect(await look(table.locator('thead th.num--value'), [...TYPE, 'color'])).toMatchObject({
    'font-size': '12px',
    'font-weight': '450',
    color: (await look(table.locator('thead th.name'), ['color'])).color
  });
  expect(await look(row.locator('.swatch'), ['border-top-width', 'height', 'width'])).toEqual({
    'border-top-width': '0px',
    height: '2px',
    width: '12px'
  });
  expect((await look(row.locator('.swatch'), ['background-color']))['background-color']).not.toBe(
    'rgba(0, 0, 0, 0)'
  );
  await page.mouse.move(0, 0);
  const ground = () => look(row.locator('th.name'), ['background-color']);
  const clear = (await ground())['background-color'];
  await row.locator('td.num--value').hover();
  await expect.poll(async () => (await ground())['background-color']).not.toBe(clear);
  expect(await look(row.locator('th.name'), ['border-top-left-radius'])).not.toEqual({
    'border-top-left-radius': '0px'
  });
});

test("a top list has main's value column, rule and bars", bothWidths, async ({ page }) => {
  await gotoDocs(page, '/components/metrics/top-list');
  const list = state(page, 'Zero and missing').locator('ol');
  const item = list.locator('li').first();
  expect(await look(list, TYPE)).toMatchObject({
    'font-family': expect.stringMatching(/^Allo\b/),
    'font-size': '13px',
    'font-weight': '450'
  });
  expect(await look(item, ['padding', 'display'])).toEqual({ padding: '2px 0px', display: 'grid' });
  expect(await look(item.locator('.value'), [...TYPE, 'text-align'])).toMatchObject({
    'font-size': '13px',
    'font-weight': '550',
    'text-align': 'right'
  });
  expect(await look(item.locator('.track'), ['height'])).toEqual({ height: '28px' });
  expect(await look(item.locator('.rule'), ['width'])).toEqual({ width: '1px' });
  expect(await look(item.locator('.name'), [...TYPE, 'padding'])).toMatchObject({
    'font-weight': '450',
    padding: '0px 8px'
  });
  const bar = await look(item.locator('.fill'), ['background-color', 'clip-path', 'height']);
  expect(bar['background-color']).toMatch(/\/ 0\.28\)$/);
  expect(bar['clip-path']).toBe('none');
  expect(bar.height).toBe('28px');
  const [value, rule, track] = await Promise.all(
    ['.value', '.rule', '.track'].map(async (name) => (await item.locator(name).boundingBox())!)
  );
  expect(value.x + value.width).toBeLessThan(rule.x);
  expect(rule.x).toBeLessThan(track.x);
});

test("a capacity list has main's bars with the name inside", bothWidths, async ({ page }) => {
  await gotoDocs(page, '/components/metrics/capacity-list');
  const list = state(page, 'Volumes').locator('ul');
  const item = list.locator('li').nth(1);
  expect(await look(list, TYPE)).toMatchObject({
    'font-family': expect.stringMatching(/^Allo\b/),
    'font-size': '13px',
    'font-weight': '450'
  });
  expect(await look(item.locator('.track'), ['height', 'background-color'])).toEqual({
    height: '28px',
    'background-color': expect.stringMatching(/\/ 0\.09\)$/)
  });
  expect(
    await item.locator('.fill').evaluate((el) => getComputedStyle(el, '::before').backgroundColor)
  ).toMatch(/\/ 0\.28\)$/);
  expect(await look(item.locator('.track'), ['padding'])).toEqual({ padding: '0px 8px' });
  expect(await look(item.locator('.name'), [...TYPE, 'padding'])).toMatchObject({
    'font-size': '13px',
    'font-weight': '450',
    padding: '0px'
  });
  expect(await look(item.locator('.detail'), TYPE)).toMatchObject({ 'font-size': '12px' });
  expect(await look(item.locator('.value'), TYPE)).toMatchObject({
    'font-size': '13px',
    'font-weight': '550'
  });
  await expect(item.locator('.amount')).toHaveText('16.7 GB of 20.0 GB · 83%');
  const [track, name] = await Promise.all(
    ['.track', '.name'].map(async (part) => (await item.locator(part).boundingBox())!)
  );
  expect(name.y).toBeGreaterThan(track.y);
  expect(name.y + name.height).toBeLessThan(track.y + track.height);
  expect(await list.locator('li').first().locator('.tick').count()).toBe(2);
});

test("a stat and its change are in main's figure and badge type", bothWidths, async ({ page }) => {
  await gotoDocs(page, '/components/metrics/stat');
  const stat = state(page, 'With a change').locator('.stat');
  expect(await look(stat.locator('.label'), [...TYPE, 'line-height'])).toMatchObject({
    'font-family': expect.stringMatching(/^Allo\b/),
    'font-size': '13px',
    'font-weight': '450',
    'line-height': '18px'
  });
  expect(await look(stat.locator('.value'), [...TYPE, 'line-height'])).toMatchObject({
    'font-size': '20px',
    'font-weight': '650',
    'line-height': '26px'
  });
  expect(
    await look(stat.locator('.delta'), [...TYPE, 'height', 'padding', 'background-color', 'color'])
  ).toMatchObject({
    'font-size': '12px',
    'font-weight': '550',
    height: '20px',
    padding: '0px 6px',
    'background-color': 'rgb(186, 248, 220)'
  });
  await gotoDocs(page, '/components/metrics/delta-chip');
  const worse = state(page, 'Worse').locator('.delta');
  expect(await look(worse, ['background-color', 'font-size'])).toEqual({
    'background-color': 'rgb(246, 227, 226)',
    'font-size': '12px'
  });
  const small = state(page, 'Small').locator('.delta');
  expect(await look(small, ['background-color', 'height', 'font-size'])).toEqual({
    'background-color': 'rgba(0, 0, 0, 0)',
    height: '16px',
    'font-size': '12px'
  });
});

test('a panel description is an info icon with a tooltip, not a line under the title', async ({
  page
}) => {
  await gotoDocs(page, '/components/metrics/metric-panel');
  const panel = state(page, 'Headline, limit and finding').locator('.panel');
  await expect(panel.getByText('Limit is 512 MB', { exact: true })).toBeHidden();
  await expect(panel.locator('.desc')).toHaveCount(0);
  const info = panel.getByRole('button', { name: 'Limit is 512 MB' });
  await expect(info).toBeVisible();
  expect(await look(info, ['width', 'height'])).toEqual({ width: '28px', height: '28px' });
  expect(await info.locator('svg').evaluate((el) => el.getBoundingClientRect().width)).toBe(14);
  const [icon, title, plot] = await panel.evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el.querySelector('.title')!);
    return [
      el.querySelector('[aria-label="Limit is 512 MB"]')!,
      range,
      el.querySelector('.plot')!
    ].map((part) => {
      const at = part.getBoundingClientRect();
      return { left: at.left, top: at.top, bottom: at.bottom };
    });
  });
  expect(icon.top).toBeGreaterThanOrEqual(title.top);
  expect(icon.bottom).toBeLessThanOrEqual(plot.top);
  expect(await info.evaluate((el) => el.closest('.title, .desc, p'))).toBeNull();
  await info.hover();
  await expect(page.getByRole('tooltip').filter({ hasText: 'Limit is 512 MB' })).toBeVisible();
});

test('a series table says Now, Avg and Filter series, with findings in a column', async ({
  page
}) => {
  await gotoDocs(page, '/components/metrics/series-table');
  const table = state(page, 'Wide, with a finding').locator('table').first();
  await expect(table.getByRole('columnheader', { name: 'Now', exact: true })).toBeVisible();
  await expect(table.getByRole('columnheader', { name: 'Avg', exact: true })).toBeVisible();
  await expect(table.getByRole('columnheader', { name: 'Latest' })).toHaveCount(0);
  await expect(table.getByRole('columnheader', { name: 'Average' })).toHaveCount(0);
  const findings = table.getByRole('columnheader', { name: 'Findings', exact: true });
  await expect(findings).toBeVisible();
  const cell = table.locator('td.finding--beside').filter({ hasText: /\S/ }).first();
  await expect(cell).toBeVisible();
  await expect(cell).toHaveText('Growing for 40 minutes');
  const [head, text] = [(await findings.boundingBox())!, (await cell.boundingBox())!];
  expect(Math.abs(head.x - text.x)).toBeLessThanOrEqual(1);
  await expect(table.locator('.finding--under').first()).toBeHidden();
  const narrow = page
    .locator('figure')
    .filter({ has: page.locator('figcaption', { hasText: /^\s*With a finding\s*$/ }) })
    .locator('table')
    .first();
  await expect(narrow.locator('.finding--under').first()).toBeVisible();
  await expect(narrow.locator('td.finding--beside').first()).toBeHidden();
  const filter = state(page, 'More than six').getByPlaceholder('Filter series');
  await expect(filter).toBeVisible();
  await expect(filter).toHaveAttribute('placeholder', 'Filter series');
});

test('a panel description opens from the keyboard and closes on Escape', async ({ page }) => {
  await gotoDocs(page, '/components/metrics/metric-panel');
  const panel = state(page, 'Headline, limit and finding').locator('.panel');
  const info = panel.getByRole('button', { name: 'Limit is 512 MB' });
  await info.scrollIntoViewIfNeeded();
  await page.keyboard.press('Tab');
  await info.focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await expect(info).toBeFocused();
  await expect(page.getByRole('tooltip').filter({ hasText: 'Limit is 512 MB' })).toBeVisible();
  await page.keyboard.press('Enter');
  const about = page.getByRole('dialog', { name: 'About Memory' });
  await expect(about).toBeVisible();
  await expect(about).toHaveText('Limit is 512 MB');
  await expect(info).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Escape');
  await expect(about).toBeHidden();
  await expect(info).toBeFocused();
});

test('on touch a panel description opens on tap and series controls are 44px', async ({
  browser,
  baseURL
}) => {
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true
  });
  const page = await context.newPage();
  await gotoDocs(page, '/components/metrics/metric-panel');
  const panel = state(page, 'Headline, limit and finding').locator('.panel');
  const info = panel.getByRole('button', { name: 'Limit is 512 MB' });
  await info.scrollIntoViewIfNeeded();
  const hit = (await info.boundingBox())!;
  expect(hit.width).toBeGreaterThanOrEqual(44);
  expect(hit.height).toBeGreaterThanOrEqual(44);
  const beside = await panel.evaluate((el) => {
    const own = el.querySelector('.info')!.getBoundingClientRect();
    return [...el.querySelectorAll('header button, header [role="radio"]')]
      .filter((other) => !other.classList.contains('info'))
      .map((other) => other.getBoundingClientRect())
      .filter((box) => box.width > 0)
      .some(
        (box) =>
          box.left < own.right - 0.5 &&
          box.right > own.left + 0.5 &&
          box.top < own.bottom - 0.5 &&
          box.bottom > own.top + 0.5
      );
  });
  expect(beside).toBe(false);
  await info.tap();
  const about = page.getByRole('dialog', { name: 'About Memory' });
  await expect(about).toBeVisible();
  await expect(about).toHaveText('Limit is 512 MB');
  await page.keyboard.press('Escape');
  await expect(about).toBeHidden();

  await gotoDocs(page, '/components/metrics/series-table');
  const table = state(page, 'Sortable').locator('table').first();
  await table.scrollIntoViewIfNeeded();
  const boxes = await table.evaluate((el) =>
    [...el.querySelectorAll('tr')].map((row) =>
      [...row.querySelectorAll('button')]
        .map((part) => part.getBoundingClientRect())
        .filter((box) => box.width > 0)
        .map((box) => ({ left: box.left, right: box.right, wide: box.width, tall: box.height }))
    )
  );
  expect(boxes.flat().length).toBeGreaterThan(6);
  for (const row of boxes)
    for (const [i, box] of row.entries()) {
      expect(box.tall).toBeGreaterThanOrEqual(44);
      expect(box.wide).toBeGreaterThanOrEqual(44);
      if (i) expect(box.left).toBeGreaterThanOrEqual(row[i - 1].right - 0.5);
    }
  await context.close();
  const fine = await browser.newContext({ baseURL, viewport: { width: 1440, height: 900 } });
  const desk = await fine.newPage();
  await gotoDocs(desk, '/components/metrics/series-table');
  const small = await state(desk, 'Sortable')
    .locator('table')
    .first()
    .evaluate((el) => ({
      who: el.querySelector<HTMLElement>('.who')!.offsetHeight,
      eye: el.querySelector<HTMLElement>('.eye')!.offsetHeight,
      sort: el.querySelector<HTMLElement>('.sort')!.offsetHeight
    }));
  expect(small).toEqual({ who: 24, eye: 24, sort: 20 });
  await fine.close();
});

test('the reconnecting chip covers no axis or limit label', bothWidths, async ({ page }) => {
  for (const path of ['/components/metrics/time-chart', '/components/metrics/metric-group']) {
    await gotoDocs(page, path);
    const chip = state(page, 'Reconnecting')
      .getByRole('status')
      .filter({ hasText: 'Reconnecting' });
    await chip.first().scrollIntoViewIfNeeded();
    await expect(chip.first()).toBeVisible();
    const covered = await state(page, 'Reconnecting').evaluate((figure) => {
      const chips = [...figure.querySelectorAll('[role="status"]')].filter((el) =>
        el.textContent!.includes('Reconnecting')
      );
      const words = [...figure.querySelectorAll('*')].filter(
        (el) =>
          !chips.some((chip) => chip.contains(el)) &&
          !el.closest('figcaption') &&
          [...el.childNodes].some((node) => node.nodeType === 3 && node.textContent!.trim())
      );
      return chips.flatMap((chip) => {
        const own = chip.getBoundingClientRect();
        return words
          .filter((el) => {
            const at = el.getBoundingClientRect();
            return (
              at.width > 0 &&
              at.left < own.right &&
              at.right > own.left &&
              at.top < own.bottom &&
              at.bottom > own.top
            );
          })
          .map((el) => el.textContent!.trim());
      });
    });
    expect(covered, path).toEqual([]);
  }
});

test('a waiting panel holds the height its series table takes, with a mouse and on touch', async ({
  browser,
  baseURL
}) => {
  for (const touch of [false, true]) {
    const context = await browser.newContext({
      baseURL,
      viewport: touch ? { width: 390, height: 844 } : { width: 1440, height: 900 },
      hasTouch: touch,
      isMobile: touch
    });
    const page = await context.newPage();
    await gotoDocs(page, '/components/metrics/metric-panel');
    await expect(page.locator('.panel .waiting').first()).toBeAttached();
    const sizes = await page.evaluate(() => {
      const waiting = [...document.querySelectorAll<HTMLElement>('.panel .waiting')].map((el) => ({
        rows: el.querySelectorAll('.waiting-row').length,
        tall: el.getBoundingClientRect().height
      }));
      const loaded = [...document.querySelectorAll<HTMLElement>('.panel .series')]
        .filter((el) => !el.querySelector('.finding--under') && !el.querySelector('input'))
        .map((el) => ({
          rows: el.querySelectorAll('tbody tr').length,
          tall: el.getBoundingClientRect().height
        }));
      return waiting.map((wait) => ({
        wait: wait.tall,
        table: loaded.find((table) => table.rows === wait.rows)?.tall ?? null
      }));
    });
    expect(sizes.length, String(touch)).toBeGreaterThan(0);
    for (const { wait, table } of sizes) {
      expect(table, String(touch)).not.toBeNull();
      expect(Math.abs(wait - table!), String(touch)).toBeLessThanOrEqual(1);
    }
    if (touch) expect(sizes[0].wait).toBeGreaterThanOrEqual(3 * 44);
    await context.close();
  }
});
