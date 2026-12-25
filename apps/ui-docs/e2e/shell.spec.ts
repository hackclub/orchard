import { expect, test } from '@playwright/test';
import { ACCENT_KEY, expectAllFocusable, expectNoOverflow, gotoDocs } from './helpers';

const accent = (page: import('@playwright/test').Page) =>
  page.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue('--accent-7').trim()
  );

test.describe('docs shell', () => {
  test('home loads with a title', async ({ page }) => {
    await gotoDocs(page, '/');
    await expect(page.getByRole('heading', { level: 1, name: 'Orchard UI' })).toBeVisible();
  });

  test('navigation is present', async ({ page }) => {
    await gotoDocs(page, '/');
    const narrow = (page.viewportSize()?.width ?? 0) < 768;
    if (narrow) {
      await expect(page.getByRole('navigation', { name: 'Documentation' })).toBeHidden();
      await page.getByRole('button', { name: 'Open navigation' }).click();
    }
    const nav = page.getByRole('navigation', { name: 'Documentation' });
    await expect(nav).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Overview' })).toBeVisible();
    await nav.getByRole('link', { name: 'Tokens' }).click();
    await expect(page).toHaveURL(/\/tokens$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Tokens' })).toBeVisible();
    if (narrow) await expect(nav).toBeHidden();
  });

  test('theme toggle flips and persists', async ({ page }) => {
    await gotoDocs(page, '/');
    const html = page.locator('html');
    const before = await html.evaluate((el) => el.classList.contains('dark'));
    await page.getByTestId('scheme-toggle').click();
    await expect(html).toHaveClass(before ? /^(?!.*\bdark\b)/ : /\bdark\b/);
    await page.reload();
    await page.locator('html[data-ready]').waitFor({ state: 'attached' });
    expect(await html.evaluate((el) => el.classList.contains('dark'))).toBe(!before);
  });

  test('accent control changes and resets the accent', async ({ page }) => {
    await gotoDocs(page, '/');
    const initial = await accent(page);
    await page.getByRole('button', { name: 'Accent colour' }).click();
    await page.getByRole('button', { name: 'Accent preset Blue' }).click();
    await expect.poll(() => accent(page)).not.toBe(initial);
    await page.reload();
    await page.locator('html[data-ready]').waitFor({ state: 'attached' });
    await expect.poll(() => accent(page)).not.toBe(initial);
    expect(await page.evaluate((k) => localStorage.getItem(k), ACCENT_KEY)).not.toBeNull();
    await page.getByRole('button', { name: 'Accent colour' }).click();
    await page.getByRole('button', { name: 'Reset accent' }).click();
    await expect.poll(() => accent(page)).toBe(initial);
  });

  test('shell chrome is keyboard reachable with a visible focus ring', async ({ page }) => {
    await gotoDocs(page, '/');
    const narrow = (page.viewportSize()?.width ?? 0) < 768;
    if (narrow) await page.getByRole('button', { name: 'Open navigation' }).click();
    await page.getByRole('button', { name: 'Accent colour' }).click();
    await expectAllFocusable(page, page.locator('header'));
    await expectAllFocusable(page, page.getByRole('navigation', { name: 'Documentation' }));
  });

  for (const path of ['/', '/tokens']) {
    test(`no overflow on ${path}`, async ({ page }) => {
      await gotoDocs(page, path);
      await expectNoOverflow(page);
    });
  }
});
