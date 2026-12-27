import { readdirSync } from 'node:fs';
import { expect, type Page } from '@playwright/test';
import { everyMode, expectAllFocusable, expectNoOverflow, gotoDocs, test } from '../e2e/helpers';

const pages = readdirSync(new URL('../src/routes/components/shell', import.meta.url), {
  withFileTypes: true
})
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);
const open = (page: Page, name: string) => gotoDocs(page, `/components/shell/${name}`);

const ownFocus = ['shelf', 'spotlight-search'];

test('every shell component has a page', () => {
  expect(pages.length).toBe(27);
});

for (const name of pages) {
  test(
    `${name}: fits and every control shows a focus ring`,
    everyMode,
    async ({ warmPage: page }) => {
      await open(page, name);
      await expectNoOverflow(page);
      if (!ownFocus.includes(name)) await expectAllFocusable(page, page.locator('main').first());
    }
  );
}

test('shelf rings the picture of the focused item', everyMode, async ({ warmPage: page }) => {
  await open(page, 'shelf');
  const tile = page.locator('main .shelf a').first();
  const ring = () =>
    tile.locator('.art-clip').evaluate((el) => getComputedStyle(el).boxShadow.includes('3px'));
  expect(await ring()).toBe(false);
  await page.keyboard.press('Tab');
  await tile.focus();
  await expect.poll(ring).toBe(true);
});

test('spotlight search takes typing when Tab reaches it', async ({ warmPage: page }) => {
  await open(page, 'spotlight-search');
  const floating = page.locator('[data-floating]');
  await page.locator('main button').first().focus();
  for (let i = 0; i < 5 && !(await floating.count()); i++) await page.keyboard.press('Tab');
  await expect(floating).toHaveCount(1);
  await page.keyboard.type('store');
  await expect(page.getByRole('option').first()).toBeVisible();
});

test('spotlight search finds and clears by keyboard', async ({ warmPage: page }) => {
  await open(page, 'spotlight-search');
  await page.keyboard.press('/');
  await page.keyboard.type('store');
  await expect(page.getByRole('option').first()).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('option')).toHaveCount(0);
});

test('project spotlight moves between projects with the arrow keys', async ({ warmPage: page }) => {
  await open(page, 'project-spotlight');
  const shelf = page.getByRole('region', { name: 'Recent projects' }).last();
  await shelf.getByRole('button', { name: 'Show North Pier' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(shelf.getByRole('button', { name: 'Show Riverside' })).toHaveAttribute(
    'aria-current',
    'true'
  );
});

test(
  'the last breadcrumb stays in view when names are long',
  everyMode,
  async ({ warmPage: page }) => {
    await open(page, 'breadcrumbs');
    const trail = page.getByRole('navigation', { name: 'Breadcrumb' });
    for (const nav of await trail.all()) {
      const last = nav.locator('[aria-current="page"]');
      const [box, frame] = [await last.boundingBox(), await nav.boundingBox()];
      expect(box!.width).toBeGreaterThan(24);
      expect(box!.x + box!.width).toBeLessThanOrEqual(frame!.x + frame!.width + 8);
    }
  }
);
