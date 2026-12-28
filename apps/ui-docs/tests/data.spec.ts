import { expect, type Locator, type Page } from '@playwright/test';
import { everyMode, expectNoOverflow, gotoDocs, test } from '../e2e/helpers';

const at = '/components/data/console';
const live = (page: Page) =>
  page
    .locator('.console')
    .filter({ has: page.getByRole('button', { name: 'Shell', exact: true }) });
const button = (page: Page, name: string) => live(page).getByRole('button', { name, exact: true });
const tab = (page: Page, name: string) => live(page).getByRole('tab', { name, exact: true });

test('console page fits', everyMode, async ({ warmPage: page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await gotoDocs(page, at);
  await expectNoOverflow(page);
  expect(errors).toEqual([]);
});

test('console opens a shell beside the logs and closes it', async ({ page }) => {
  await gotoDocs(page, at);
  await button(page, 'Shell').click();
  await expect(tab(page, 'Shell 1')).toHaveAttribute('aria-selected', 'true');
  await tab(page, 'Shell 1').press('ArrowLeft');
  await expect(tab(page, 'Logs')).toHaveAttribute('aria-selected', 'true');
  await expect(tab(page, 'Logs')).toBeFocused();
  await button(page, 'Close Shell 1').click();
  await expect(tab(page, 'Shell 1')).toHaveCount(0);
});

test('console covers the window until Escape', async ({ page }) => {
  await gotoDocs(page, at);
  const before = await live(page).boundingBox();
  await button(page, 'Expand console').click();
  const size = page.viewportSize()!;
  await expect
    .poll(async () => (await live(page).boundingBox())!.width)
    .toBeGreaterThan(size.width - 40);
  await page.keyboard.press('Escape');
  await expect(button(page, 'Expand console')).toBeVisible();
  await expect
    .poll(async () => Math.round((await live(page).boundingBox())!.height))
    .toBe(Math.round(before!.height));
});

test('console says when its logs are paused', async ({ page }) => {
  await gotoDocs(page, at);
  await button(page, 'Pause logs').click();
  await button(page, 'Resume').click();
  await expect(button(page, 'Resume')).toHaveCount(0);
  await expect(button(page, 'Pause logs')).toBeVisible();
});

const example = (page: Page, name: string | RegExp) =>
  page.locator('figure').filter({ has: page.locator('figcaption', { hasText: name }) });

const opacityOf = (target: Locator) =>
  target.evaluate((el) => Number(getComputedStyle(el).opacity));

async function framesOf(target: Locator, read: 'd' | 'clipPath' | 'transform', act: Locator) {
  const handle = await target.elementHandle();
  const button = await act.elementHandle();
  return target.page().evaluate(
    ([el, trigger, name]) =>
      new Promise<string[]>((done) => {
        const seen: string[] = [];
        const until = performance.now() + 900;
        const step = () => {
          const node = el as Element;
          const value =
            name === 'd' ? node.getAttribute('d')! : getComputedStyle(node)[name as 'transform'];
          if (value !== seen.at(-1)) seen.push(value);
          if (performance.now() < until) requestAnimationFrame(step);
          else done(seen);
        };
        step();
        (trigger as HTMLElement).click();
        requestAnimationFrame(step);
      }),
    [handle, button, read] as const
  );
}

test('pointing at a legend entry dims the other series', async ({ page }) => {
  await gotoDocs(page, '/components/data/time-chart');
  const chart = example(page, /^Lines$/);
  await chart.getByRole('button', { name: 'web', exact: true }).hover();
  await expect.poll(() => opacityOf(chart.locator('g[data-series="worker"]'))).toBeLessThan(0.4);
  expect(await opacityOf(chart.locator('g[data-series="web"]'))).toBe(1);
  await page.mouse.move(0, 0);
  await expect.poll(() => opacityOf(chart.locator('g[data-series="worker"]'))).toBe(1);
});

test('pointing at a table row dims the other rows and their lines', async ({ page }) => {
  await gotoDocs(page, '/components/data/metric-panel');
  const panel = example(page, 'Move together, memory');
  await panel.getByRole('button', { name: 'web', exact: true }).hover();
  await expect.poll(() => opacityOf(panel.locator('g[data-series="worker"]'))).toBeLessThan(0.4);
  await expect.poll(() => opacityOf(panel.locator('tr[data-series="worker"]'))).toBeLessThan(1);
  expect(await opacityOf(panel.locator('tr[data-series="web"]'))).toBe(1);
});

test('new numbers move the line and the bars over several frames', async ({ page }) => {
  await gotoDocs(page, '/components/data/time-chart');
  const chart = example(page, 'New numbers');
  const line = chart.locator('g[data-series="web"] path').first();
  const load = chart.getByRole('button', { name: 'Load new numbers' });
  expect((await framesOf(line, 'd', load)).length).toBeGreaterThan(3);
  await gotoDocs(page, '/components/data/capacity-list');
  const volumes = example(page, 'Fills up');
  const add = volumes.getByRole('button', { name: 'Add 4 GB' });
  const fill = volumes.locator('.fill').first();
  expect((await framesOf(fill, 'clipPath', add)).length).toBeGreaterThan(3);
});

test('5,000 new log lines draw at once without moving a row', async ({ page }) => {
  await gotoDocs(page, '/components/data/log-viewer');
  const add = page.getByRole('button', { name: 'Add 5,000 lines' });
  await add.scrollIntoViewIfNeeded();
  const log = page
    .locator('div')
    .filter({ has: add })
    .filter({ has: page.locator('[role="log"]') })
    .last()
    .locator('[role="log"]');
  const handle = await log.elementHandle();
  const button = await add.elementHandle();
  const result = await page.evaluate(
    async ([el, trigger]) => {
      const root = el as HTMLElement;
      const frame = () => new Promise(requestAnimationFrame);
      let moving = 0;
      const start = performance.now();
      (trigger as HTMLElement).click();
      await frame();
      await frame();
      const took = performance.now() - start;
      for (let i = 0; i < 8; i += 1) {
        moving += root
          .getAnimations({ subtree: true })
          .filter((one) =>
            (one.effect as KeyframeEffect)
              .getKeyframes()
              .some((step) => 'transform' in step || 'translate' in step || 'scale' in step)
          ).length;
        await frame();
      }
      return { took, moving, drawn: root.querySelectorAll('*').length, height: root.scrollHeight };
    },
    [handle, button] as const
  );
  expect(result.height).toBeGreaterThan(50_000);
  expect(result.moving).toBe(0);
  expect(result.drawn).toBeLessThan(2_000);
  expect(result.took).toBeLessThan(1_500);
});

test('a focused legend entry gets a ring and rises', async ({ page }) => {
  await gotoDocs(page, '/components/data/time-chart');
  const entry = example(page, /^Lines$/).getByRole('button', { name: 'web', exact: true });
  await entry.focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await expect(entry).toBeFocused();
  await expect(entry).toHaveCSS('outline-style', 'solid');
  await expect(entry).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, -1)');
});

test('with reduced motion new numbers show at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await gotoDocs(page, '/components/data/time-chart');
  const chart = example(page, 'New numbers');
  const line = chart.locator('g[data-series="web"] path').first();
  const load = chart.getByRole('button', { name: 'Load new numbers' });
  expect(await framesOf(line, 'd', load)).toHaveLength(2);
  const entry = chart.getByRole('button', { name: 'web', exact: true });
  await entry.hover();
  expect(await framesOf(entry, 'transform', load)).toEqual(['matrix(1, 0, 0, 1, 0, 0)']);
});

test('a chart hidden and shown again keeps its drawing', async ({ page }) => {
  await gotoDocs(page, '/components/data/time-chart');
  const plot = page.locator('.plot').first();
  await expect(plot.locator('svg')).toBeVisible();
  const kept = await plot.evaluate(async (el) => {
    const settle = () =>
      new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    const drawing = el.querySelector('svg');
    el.style.display = 'none';
    await settle();
    el.style.display = '';
    await settle();
    return el.querySelector('svg') === drawing;
  });
  expect(kept).toBe(true);
});
