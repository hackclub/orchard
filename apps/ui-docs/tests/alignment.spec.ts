import { expect, type Page } from '@playwright/test';
import { bothWidths, test } from '../e2e/helpers';
import { COMPONENTS, FOUNDATIONS, PAGES, RETICLE, SCREENS, open, shards } from './pages';

type Issue = { rule: string; at: string; detail: string };
type Reticle = {
  audit: () => Issue[];
  linesOf: (node: Text) => { left: number; cap: number; ex: number; base: number }[];
  textNodes: (root: Element) => Text[];
  painted: (el: Element) => boolean;
  radiusOf: (el: Element) => number;
};
declare global {
  interface Window {
    reticle: Reticle;
  }
}

const measured = async (page: Page, path: string) => {
  await open(page, path);
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every(
        ({ effect, playState }) =>
          playState !== 'running' || effect?.getComputedTiming().endTime === Infinity
      )
  );
  await page.evaluate(RETICLE);
};

for (const [i, paths] of shards(
  [...FOUNDATIONS, '/components', ...COMPONENTS, ...SCREENS],
  8
).entries())
  test(
    `corners, tiles, padding and centre lines hold on every page, ${i + 1} of 8 (R-CURVE-6)`,
    bothWidths,
    async ({ page }) => {
      test.setTimeout(120_000);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      const found: string[] = [];
      for (const path of paths) {
        await measured(page, path);
        const issues = await page.evaluate(() => window.reticle.audit());
        found.push(...issues.map(({ rule, at, detail }) => `${path} ${rule}: ${at}: ${detail}`));
      }
      expect(found).toEqual([]);
    }
  );

test('the pages cover the whole site', () => {
  expect(PAGES.length).toBeGreaterThan(150);
});

test(
  'a group title and its status start on one edge, centred on the tile',
  bothWidths,
  async ({ page }) => {
    await measured(page, '/components/lists/item-group');
    const rows = await page.locator('main [data-tile]').evaluateAll((tiles) =>
      tiles
        .map((tile) => tile.closest<HTMLElement>('.head'))
        .filter((head) => head !== null)
        .map((head) => {
          const { linesOf, textNodes } = window.reticle;
          const tile = head.querySelector('[data-tile]')!.getBoundingClientRect();
          const title = head.querySelector('.title');
          const state = head.querySelector('.state, .status');
          const box = head.getBoundingClientRect();
          const dot = state?.querySelector('.dot')?.getBoundingClientRect();
          const first = title && textNodes(title).flatMap(linesOf)[0];
          const status = state && textNodes(state).flatMap(linesOf)[0];
          return {
            title: first,
            status,
            dot: dot && { left: dot.left, middle: (dot.top + dot.bottom) / 2, height: dot.height },
            tile: { middle: (tile.top + tile.bottom) / 2 },
            box: { middle: (box.top + box.bottom) / 2 }
          };
        })
    );
    expect(rows.length).toBeGreaterThan(0);
    for (const { title, status, dot, tile, box } of rows) {
      expect(Math.abs(tile.middle - box.middle)).toBeLessThan(1);
      if (!title || !status || !dot || status.base - title.base < 8) continue;
      expect(Math.abs(dot.left - title.left), 'status starts on the title').toBeLessThan(2.1);
      expect(Math.abs(dot.middle - (status.ex + status.base) / 2), 'dot on x-height').toBeLessThan(
        1
      );
      expect(Math.abs((title.cap + status.base) / 2 - tile.middle), 'block centred').toBeLessThan(
        1.5
      );
    }
  }
);

test('cards share one radius', async ({ page }) => {
  test.setTimeout(120_000);
  const odd: string[] = [];
  for (const path of [
    '/components/content/card',
    '/components/lists/item-card',
    '/components/lists/item-group',
    '/components/lists/widget',
    '/components/jobs/job-card',
    '/components/content/metric-panel'
  ]) {
    await measured(page, path);
    const radii = await page.evaluate(() =>
      [...document.querySelectorAll('main :is(.panel, .section, .card, .group, .widget, .job)')]
        .filter((el) => window.reticle.painted(el) && el.getBoundingClientRect().height > 80)
        .filter(
          (el) => !el.parentElement?.closest('.panel, .section, .card, .group, .widget, .job')
        )
        .map((el) => Math.round(window.reticle.radiusOf(el)))
    );
    odd.push(...radii.filter((radius) => radius !== 24).map((radius) => `${path}: ${radius}`));
  }
  expect(odd).toEqual([]);
});

test('the reticle is off until asked for, and measures what is under the pointer', async ({
  page
}) => {
  await open(page, '/components/lists/item-group');
  const layer = page.locator('[data-reticle]');
  await expect(layer).toHaveCount(0);
  await page.keyboard.press('Alt+Shift+KeyG');
  await expect(layer).toBeVisible();
  await page.locator('main [data-tile]').first().hover();
  await expect(layer.locator('.tag').first()).toContainText('×');
  expect(await layer.locator('.base').count()).toBeGreaterThan(10);
  await page.keyboard.press('Alt+Shift+KeyG');
  await expect(layer).toHaveCount(0);
  await page.getByRole('button', { name: 'Show alignment' }).click();
  await expect(layer).toBeVisible();
});
