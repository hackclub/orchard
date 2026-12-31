import { expect, type Locator, type Page } from '@playwright/test';
import { everyMode, expectNoOverflow, gotoDocs, test } from '../e2e/helpers';

const SHEET = '/components/activity/island-sheet';
const GLYPHS = ['lucide-trash-2', 'lucide-trash2', 'lucide-x', 'lucide-circle-x'];

const settled = (page: Page) =>
  expect
    .poll(() =>
      page.evaluate(
        () =>
          document
            .getAnimations()
            .filter(
              ({ playState, effect }) =>
                playState === 'running' && effect?.getTiming().iterations !== Infinity
            ).length
      )
    )
    .toBe(0);

function readCards(cards: Locator) {
  return cards.evaluateAll((all, glyphs) => {
    const box = (el: Element) => el.getBoundingClientRect();
    return all.map((card) => {
      const shell = box(card.closest('[role="dialog"]')!);
      const inner = box(card);
      const parts = [...card.children].map(box);
      const [head, , foot] = card.children;
      const name = box(head.children[0]);
      const badge = card.querySelector('.sb')!;
      const label = badge.textContent!.trim();
      const stats = [...card.querySelectorAll('[data-metrics] > *')];
      const grid = getComputedStyle(card.querySelector('[data-metrics]')!);
      const base = (el: Element) => {
        const mark = document.createElement('span');
        mark.style.cssText = 'display:inline-block;width:0;height:0';
        el.append(mark);
        const { bottom } = box(mark);
        mark.remove();
        return bottom;
      };
      return {
        dots: card.querySelectorAll('.sb').length,
        said: card.textContent!.split(label).length - 1,
        toName: box(badge).left - name.right,
        middle: Math.abs((box(badge).top + box(badge).bottom) / 2 - (name.top + name.bottom) / 2),
        padding: [
          parts[0].top - shell.top,
          shell.bottom - parts.at(-1)!.bottom,
          inner.left - shell.left,
          shell.right - inner.right
        ],
        ends: [
          box(foot.children[0]).left - inner.left,
          inner.right - box(foot.lastElementChild!).right
        ],
        sections: parts.slice(1).map((part, i) => part.top - parts[i].bottom),
        columns: grid.gridTemplateColumns.split(' ').map(parseFloat),
        gap: parseFloat(grid.columnGap),
        tabular: stats.every(
          (stat) =>
            getComputedStyle(stat.querySelector('.value')!).fontVariantNumeric === 'tabular-nums'
        ),
        baselines: stats.flatMap((stat) =>
          [...stat.querySelectorAll('.value > :last-child, .value:not(:has(*)), .unit')].map(base)
        ),
        labels: stats.map((stat) => box(stat.querySelector('.label')!).top),
        overflow: stats.filter((stat) => stat.scrollWidth > stat.clientWidth).length,
        bare: glyphs.filter((glyph) =>
          [...card.querySelectorAll(`.${glyph}`)].some((el) => !el.closest('[role="menu"]'))
        )
      };
    });
  }, GLYPHS);
}

function check(cards: Awaited<ReturnType<typeof readCards>>) {
  expect(cards.length).toBeGreaterThan(0);
  for (const card of cards) {
    expect(card.dots).toBe(1);
    expect(card.said).toBe(1);
    expect(card.toName).toBeCloseTo(8, 0);
    expect(card.middle).toBeLessThanOrEqual(1);
    for (const side of card.padding) expect(side).toBeCloseTo(card.padding[2], 0);
    for (const end of card.ends) expect(end).toBeCloseTo(0, 0);
    for (const gap of card.sections) expect(gap).toBeCloseTo(card.sections[0], 0);
    for (const size of [...card.columns, card.gap]) expect(size % 4).toBe(0);
    expect(new Set(card.columns).size).toBe(1);
    expect(card.tabular).toBe(true);
    expect(Math.max(...card.baselines) - Math.min(...card.baselines)).toBeLessThanOrEqual(0.5);
    expect(Math.max(...card.labels) - Math.min(...card.labels)).toBeLessThanOrEqual(0.5);
    expect(card.overflow).toBe(0);
    expect(card.bare).toEqual([]);
  }
}

test('an instance card reads as one tidy block', everyMode, async ({ page }) => {
  await gotoDocs(page, SHEET);
  await settled(page);
  const cards = await readCards(page.locator('main [data-resource-card]'));
  check(cards);
  for (const { padding, sections } of cards) {
    expect(padding[0]).toBeCloseTo(20, 0);
    for (const gap of sections) expect(gap).toBeCloseTo(12, 0);
  }
  await expectNoOverflow(page);
});

test('a pod in the app screen follows the same card', everyMode, async ({ page }) => {
  await gotoDocs(page, '/screens/app');
  await page.getByRole('list', { name: 'Pods' }).getByRole('button').first().click();
  await expect(page.locator('main [data-resource-card]')).toBeVisible();
  await settled(page);
  check(await readCards(page.locator('main [data-resource-card]')));
});

test('delete waits in the actions menu', async ({ page }) => {
  await gotoDocs(page, '/screens/app');
  await page.getByRole('list', { name: 'Pods' }).getByRole('button').first().click();
  const card = page.locator('main [data-resource-card]');
  await expect(page.getByRole('menuitem', { name: 'Delete pod' })).toBeHidden();
  await card.getByRole('button', { name: /^Actions for/ }).click();
  await expect(page.getByRole('menuitem', { name: 'Copy pod name' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menuitem', { name: 'Delete pod' })).toBeHidden();
  await expect(card).toBeVisible();
  await card.getByRole('button', { name: /^Actions for/ }).click();
  await page.getByRole('menuitem', { name: 'Delete pod' }).click();
  await expect(card).toHaveCount(0);
});

for (const path of ['/components/jobs/job-card', '/screens/jobs'])
  test(`job cards say their status by the name on ${path}`, everyMode, async ({ page }) => {
    await gotoDocs(page, path);
    await settled(page);
    const cards = await page.getByRole('article').evaluateAll((all) =>
      all.map((card) => {
        const box = (el: Element) => el.getBoundingClientRect();
        const at = box(card);
        const name = box(card.querySelector('.name')!);
        const badges = [...card.querySelectorAll('.sb')].map(box);
        const shown = [...card.children].map(box);
        return {
          badges: badges.length,
          toName: badges.map((badge) => badge.left - name.right),
          left: Math.min(...shown.map(({ left }) => left)) - at.left,
          right: at.right - Math.max(...shown.map(({ right }) => right)),
          spill: shown.some(({ right, bottom }) => right > at.right || bottom > at.bottom),
          bare: card.querySelectorAll('.lucide-trash-2, .lucide-trash2, .lucide-x').length
        };
      })
    );
    expect(cards.length).toBeGreaterThan(0);
    for (const card of cards) {
      expect(card.badges).toBeLessThanOrEqual(1);
      for (const gap of card.toName) expect(gap).toBeCloseTo(8, 0);
      expect(card.left).toBeCloseTo(20, 0);
      expect(card.right).toBeCloseTo(20, 0);
      expect(card.spill).toBe(false);
      expect(card.bare).toBe(0);
    }
  });

test('usage tiles keep their numbers on one line', everyMode, async ({ page }) => {
  await gotoDocs(page, '/screens/usage');
  await settled(page);
  const tiles = await page.locator('main .widget:has(> .metric)').evaluateAll((all) =>
    all.map((tile) => {
      const at = tile.getBoundingClientRect();
      const inner = tile.querySelector('.metric')!.getBoundingClientRect();
      const value = tile.querySelector('.value')!.getBoundingClientRect();
      return {
        row: Math.round(at.top),
        value: value.bottom - at.top,
        pads: [
          inner.top - at.top,
          at.bottom - inner.bottom,
          inner.left - at.left,
          at.right - inner.right
        ]
      };
    })
  );
  expect(tiles.length).toBeGreaterThan(1);
  for (const tile of tiles) {
    for (const pad of tile.pads) expect(pad).toBeCloseTo(20, 0);
    const beside = tiles.filter(({ row }) => row === tile.row);
    for (const other of beside) expect(Math.abs(other.value - tile.value)).toBeLessThanOrEqual(0.5);
  }
});

test('a changing number moves nothing around it', async ({ page }) => {
  await gotoDocs(page, '/components/activity/island-sheet');
  await settled(page);
  const moved = await page
    .locator('main [data-resource-card]')
    .first()
    .evaluate(async (card) => {
      const read = () =>
        [...card.querySelectorAll('.metric, .label, button')].map((el) => {
          const { left, top, width, height } = el.getBoundingClientRect();
          return [left, top, width, height].join();
        });
      const before = read();
      card.querySelector('.value')!.textContent = '999';
      await new Promise(requestAnimationFrame);
      return read().filter((at, i) => at !== before[i]);
    });
  expect(moved).toEqual([]);
});
