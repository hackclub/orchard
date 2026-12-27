import { expect, type Page } from '@playwright/test';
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
