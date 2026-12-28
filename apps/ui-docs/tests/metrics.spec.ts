import { expect, type Locator, type Page } from '@playwright/test';
import { everyMode, expectNoOverflow, gotoDocs, test } from '../e2e/helpers';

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
    expect(shift.all).toBeLessThan(0.02);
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
  await gotoDocs(page, at);
  const open = board(page).getByRole('button', { name: 'Open CPU' });
  await open.scrollIntoViewIfNeeded();
  await open.focus();
  const clips = await page.evaluate(async () => {
    (document.activeElement as HTMLElement).click();
    const seen = new Set<string>();
    const until = performance.now() + 1500;
    while (performance.now() < until) {
      await new Promise(requestAnimationFrame);
      const dialog = document.querySelector('dialog.explore');
      if (dialog) seen.add(getComputedStyle(dialog).clipPath);
    }
    return seen.size;
  });
  expect(clips).toBeGreaterThan(3);
  const dialog = page.getByRole('dialog', { name: 'CPU' });
  await expect(dialog.getByRole('table')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(open).toBeFocused();
});

test('a name in the table keeps one series, and Alt hides it', async ({ page }) => {
  await gotoDocs(page, '/components/metrics/metric-panel');
  const name = page.getByRole('button', { name: '/menu', exact: true }).first();
  const eye = page.getByRole('row').filter({ has: name }).getByRole('checkbox').first();
  await name.click();
  await expect(name).toHaveAttribute('aria-pressed', 'true');
  await name.click();
  await expect(name).toHaveAttribute('aria-pressed', 'false');
  await expect(eye).toBeChecked();
  await name.click({ modifiers: ['Alt'] });
  await expect(eye).not.toBeChecked();
  await expect(name).toHaveAttribute('aria-pressed', 'false');
  await name.click({ modifiers: ['Alt'] });
  await expect(eye).toBeChecked();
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
