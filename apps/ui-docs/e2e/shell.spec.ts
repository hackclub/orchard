import { expect } from '@playwright/test';
import {
  ACCENT_KEY,
  bothThemes,
  bothWidths,
  everyMode,
  expectAllFocusable,
  expectNoOverflow,
  gotoDocs,
  isNarrow,
  test
} from './helpers';

const accent = (page: import('@playwright/test').Page) =>
  page.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue('--accent-7').trim()
  );

test.describe('docs shell', () => {
  test('home loads with a title', async ({ warmPage: page }) => {
    await gotoDocs(page, '/');
    await expect(page.getByRole('heading', { level: 1, name: /Point Claude at it/ })).toBeVisible();
  });

  test('navigation is present', bothWidths, async ({ warmPage: page }) => {
    await gotoDocs(page, '/components/forms/button');
    const narrow = isNarrow(page);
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

  test('theme toggle flips and persists', bothThemes, async ({ warmPage: page }) => {
    await gotoDocs(page, '/');
    const html = page.locator('html');
    const before = await html.evaluate((el) => el.classList.contains('dark'));
    await page.getByTestId('scheme-toggle').click();
    await expect(html).toHaveClass(before ? /^(?!.*\bdark\b)/ : /\bdark\b/);
    await page.reload();
    await page.locator('html[data-ready]').waitFor({ state: 'attached' });
    expect(await html.evaluate((el) => el.classList.contains('dark'))).toBe(!before);
  });

  test('accent control changes and resets the accent', bothThemes, async ({ warmPage: page }) => {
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

  test(
    'shell chrome is keyboard reachable with a visible focus ring',
    everyMode,
    async ({ warmPage: page }) => {
      await gotoDocs(page, '/');
      await expectAllFocusable(page, page.getByRole('banner'));
      await gotoDocs(page, '/tokens');
      await expectAllFocusable(page, page.getByRole('banner'));
      await page.getByRole('button', { name: 'Accent colour' }).click();
      await expectAllFocusable(page, page.getByRole('dialog', { name: 'Accent colour' }));
      await page.keyboard.press('Escape');
      if (isNarrow(page)) await page.getByRole('button', { name: 'Open navigation' }).click();
      await expectAllFocusable(page, page.getByRole('navigation', { name: 'Documentation' }));
    }
  );

  test('open navigation keeps focus off the page behind it', async ({ warmPage: page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await gotoDocs(page, '/components/forms/button');
    await page.getByRole('button', { name: 'Open navigation' }).click();
    const nav = page.getByRole('navigation', { name: 'Documentation' });
    await nav.getByRole('link').last().focus();
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => !!document.activeElement?.closest('main'))).toBe(false);
    await page.setViewportSize({ width: 1024, height: 800 });
    await expect(page.locator('dialog[open]')).toHaveCount(0);
    await page.getByRole('button', { name: 'Copy code' }).first().click();
  });

  test('prop descriptions are on screen', everyMode, async ({ warmPage: page }) => {
    await gotoDocs(page, '/components/forms/button');
    const box = await page
      .getByText('One primary per view. Media sits on images.')
      .filter({ visible: true })
      .boundingBox();
    expect(box!.x + box!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  });

  test('the refined look is off until it is turned on, and stays on after a reload', async ({
    page
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await gotoDocs(page, '/components/content/avatar');
    const html = page.locator('html');
    const toggle = page.getByTestId('refined-toggle');
    const lineHeight = () =>
      html.evaluate((el) => getComputedStyle(el).getPropertyValue('--lh-display').trim());
    await expect(html).not.toHaveClass(/ui-refined/);
    const orchard = await lineHeight();
    await toggle.click();
    await expect(html).toHaveClass(/ui-refined/);
    expect(await lineHeight()).not.toBe(orchard);
    await gotoDocs(page, '/components/content/avatar');
    await expect(html).toHaveClass(/ui-refined/);
    await toggle.click();
    await expect(html).not.toHaveClass(/ui-refined/);
    expect(await lineHeight()).toBe(orchard);
  });

  for (const path of ['/', '/tokens']) {
    test(`no overflow on ${path}`, everyMode, async ({ warmPage: page }) => {
      await gotoDocs(page, path);
      await expectNoOverflow(page);
    });
  }
});
