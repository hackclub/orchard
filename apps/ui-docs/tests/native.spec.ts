import { globSync } from 'node:fs';
import { dirname, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, type Page } from '@playwright/test';
import { bothWidths, gotoDocs, nativeControls, test } from '../e2e/helpers';

const routes = join(dirname(fileURLToPath(import.meta.url)), '../src/routes');
const paths = globSync('**/+page.svelte', { cwd: routes })
  .map((file) => `/${dirname(file).split(sep).join('/')}`.replace(/^\/\.$/, '/'))
  .filter((path) => !path.includes('['))
  .sort();
const GROUPS = 12;

for (let group = 0; group < GROUPS; group++)
  test(`No page shows a control the browser draws, part ${group + 1}`, async ({
    warmPage: page
  }) => {
    for (const path of paths.filter((_, at) => at % GROUPS === group)) {
      await gotoDocs(page, path);
      expect(await nativeControls(page), path).toEqual([]);
    }
  });

test('The check sees what the browser draws', async ({ warmPage: page }) => {
  await gotoDocs(page, '/components/forms/button');
  await page.evaluate(() => {
    const host = document.createElement('div');
    host.innerHTML = `
      <input type="checkbox" style="appearance: auto" />
      <select style="appearance: auto"><option>One</option></select>
      <input type="color" />
      <details><summary>More</summary></details>
      <span title="Full name">Name</span>`;
    document.querySelector('main')!.prepend(host);
  });
  const found = (await nativeControls(page)).map((one) => one.split(':')[0]);
  expect(found.filter((one) => one === 'drawn by the browser').length).toBeGreaterThanOrEqual(2);
  expect(found.filter((one) => one === 'native popup')).toHaveLength(2);
  expect(found.filter((one) => one === 'title tooltip')).toHaveLength(1);
});

const state = (page: Page, label: string) =>
  page
    .getByRole('figure')
    .filter({ has: page.locator('figcaption', { hasText: new RegExp(`^${label}$`) }) });

const tooltip = (page: Page) => page.getByRole('tooltip').filter({ visible: true });

test('The calendar works by mouse and by keyboard', bothWidths, async ({ warmPage: page }) => {
  await gotoDocs(page, '/components/forms/input');
  const day = state(page, 'Date').locator('input');
  const calendar = page.getByRole('dialog', { name: 'Calendar' });
  await state(page, 'Date').getByRole('button', { name: 'Open calendar' }).click();
  await expect(calendar).toBeVisible();
  await calendar.getByRole('button', { name: /December 10, 2026/ }).click();
  await expect(day).toHaveValue('2026-12-10');
  await expect(calendar).toBeHidden();
  await expect(state(page, 'Date').getByRole('button', { name: 'Open calendar' })).toBeFocused();

  await day.focus();
  await page.keyboard.press('F4');
  await expect(calendar.getByRole('button', { name: /December 10, 2026/ })).toBeFocused();
  await page.keyboard.press('PageDown');
  await page.keyboard.press('ArrowDown');
  await expect(calendar.getByRole('button', { name: /January 17, 2027/ })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(day).toHaveValue('2026-12-10');
  await expect(day).toBeFocused();
  await page.keyboard.press('F4');
  await expect(calendar.getByRole('button', { name: /December 10, 2026/ })).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(day).toHaveValue('2026-12-11');
  await expect(day).toBeFocused();
});

test('The calendar follows its field and keeps the time', async ({ warmPage: page }) => {
  await gotoDocs(page, '/components/forms/input');
  const box = state(page, 'Date and time');
  const field = box.locator('input').first();
  await box.getByRole('button', { name: 'Open calendar' }).click();
  const calendar = page.getByRole('dialog', { name: 'Calendar' });
  await calendar.getByRole('button', { name: /December 3, 2026/ }).click();
  await expect(field).toHaveValue('2026-12-03T09:30');
  await field.evaluate((el: HTMLInputElement) => {
    el.value = '2027-03-04T18:05';
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await expect(calendar.getByText('March 2027')).toBeVisible();
  await expect(calendar.getByLabel('Time')).toHaveValue('18:05');
  await calendar.getByLabel('Time').fill('07:15');
  await expect(field).toHaveValue('2027-03-04T07:15');
  await calendar.getByRole('button', { name: 'Clear' }).click();
  await expect(field).toHaveValue('');
});

test('The number arrows step inside the limits', async ({ warmPage: page }) => {
  await gotoDocs(page, '/components/forms/input');
  const box = state(page, 'Number');
  const field = box.getByRole('spinbutton');
  await field.hover();
  await expect(box.locator('.steps')).toHaveCSS('opacity', '1');
  await box.locator('[data-step=up]').click();
  await expect(field).toHaveValue('4');
  await expect(field).toBeFocused();
  await field.fill('0');
  await box.locator('[data-step=down]').click();
  await expect(field).toHaveValue('0');
});

test('A file picker opens the file window and gives its files', async ({ warmPage: page }) => {
  await gotoDocs(page, '/components/forms/file-picker');
  const file = { name: 'logo.png', mimeType: 'image/png', buffer: Buffer.from('x') };
  const box = state(page, 'One file');
  const asked = page.waitForEvent('filechooser');
  await box.getByRole('button', { name: 'Choose picture' }).click();
  const chooser = await asked;
  expect(chooser.isMultiple()).toBe(false);
  await chooser.setFiles(file);
  await expect(box.getByRole('button', { name: 'logo.png' })).toBeVisible();
});

test('Our tooltip shows on hover and focus, and hides on Escape', async ({ warmPage: page }) => {
  await gotoDocs(page, '/components/forms/button');
  const cut = state(page, 'Long text').getByText('Deploy feature/');
  await cut.hover();
  await expect(tooltip(page)).toHaveText(
    'Deploy feature/customer-invoices-export-with-timezones to production'
  );
  await page.keyboard.press('Escape');
  await expect(tooltip(page)).toHaveCount(0);
  await state(page, 'Primary').getByText('Deploy').hover();
  await page.waitForTimeout(900);
  await expect(tooltip(page)).toHaveCount(0);
});

test('The calendar stays open when its month name is clicked', async ({ warmPage: page }) => {
  await gotoDocs(page, '/components/forms/field');
  await state(page, 'Date and time').getByRole('button', { name: 'Open calendar' }).click();
  const calendar = page.getByRole('dialog', { name: 'Calendar' });
  await expect(calendar.getByRole('button', { name: /December 24, 2026/ })).toBeFocused();
  await calendar.getByText('December 2026').click();
  await page.waitForTimeout(400);
  await expect(calendar).toBeVisible();
});

test('The calendar opens again right after it closes', async ({ warmPage: page }) => {
  await gotoDocs(page, '/components/forms/input');
  const box = state(page, 'Date');
  const calendar = page.getByRole('dialog', { name: 'Calendar' });
  await box.getByRole('button', { name: 'Open calendar' }).focus();
  await box.locator('input').evaluate((el: HTMLInputElement) => {
    el.focus();
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'F4', bubbles: true, cancelable: true }));
  });
  await page.waitForTimeout(400);
  await expect(calendar).toBeVisible();
  await expect(calendar.getByRole('button', { name: /December 24, 2026/ })).toBeFocused();
});

test('The number arrows work without a fixed step', async ({ warmPage: page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await gotoDocs(page, '/components/forms/input');
  const box = state(page, 'Any number');
  const field = box.getByRole('spinbutton');
  await field.hover();
  await box.locator('[data-step=up]').click();
  await expect(field).toHaveValue('2.5');
  await box.locator('[data-step=up]').click();
  await expect(field).toHaveValue('3');
  await box.locator('[data-step=down]').click();
  await expect(field).toHaveValue('2');
  expect(errors).toEqual([]);
});

test('A linked row shows its name again only when it is cut off', async ({ warmPage: page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoDocs(page, '/components/lists/list-row');
  const short = state(page, 'Link').getByRole('link', { name: 'Deploy hook' });
  const name = 'Customer invoices export with timezones, weekly and monthly';
  const long = state(page, 'Long text').getByRole('link', { name });
  await short.hover();
  await page.waitForTimeout(900);
  await expect(tooltip(page)).toHaveCount(0);
  await long.hover();
  await expect(tooltip(page)).toHaveText(name);
  await page.mouse.move(0, 0);
  await expect(tooltip(page)).toHaveCount(0);
  await page.keyboard.press('Shift');
  await short.focus();
  await page.waitForTimeout(300);
  await expect(short).toBeFocused();
  await expect(tooltip(page)).toHaveCount(0);
  await long.focus();
  await expect(tooltip(page)).toHaveText(name);
});

test('Text cut off by its parent shows in full, then the parent tip', async ({
  warmPage: page
}) => {
  await gotoDocs(page, '/components/content/badge');
  await state(page, 'Long text with its own tooltip')
    .getByText('feature/checkout')
    .hover({ position: { x: 20, y: 4 } });
  await expect(tooltip(page)).toHaveText(
    'feature/checkout-with-a-very-long-branch-name-from-the-issue-tracker'
  );
  await state(page, 'Long text with its own tooltip')
    .locator('.ui-badge')
    .hover({ position: { x: 2, y: 8 } });
  await expect(tooltip(page)).toHaveText('Branch');
});

test('A held number arrow stops when its field is turned off', async ({ warmPage: page }) => {
  await gotoDocs(page, '/components/forms/input');
  const box = state(page, 'Number');
  const field = box.getByRole('spinbutton');
  await field.fill('0');
  await box.locator('[data-step=up]').hover();
  for (const lock of ['disabled', 'readOnly'] as const) {
    await page.mouse.down();
    await field.evaluate((el: HTMLInputElement, lock) => (el[lock] = true), lock);
    await page.waitForTimeout(700);
    const before = await field.inputValue();
    await field.evaluate((el: HTMLInputElement, lock) => (el[lock] = false), lock);
    await page.waitForTimeout(400);
    await expect(field).toHaveValue(before);
    await page.mouse.up();
  }
});

test('The calendar stays inside its limits', async ({ warmPage: page }) => {
  await gotoDocs(page, '/components/forms/input');
  const box = state(page, 'Date and time with limits');
  const field = box.locator('input').first();
  const calendar = page.getByRole('dialog', { name: 'Calendar' });
  const stop = calendar.locator('[role=grid] button[tabindex="0"]');
  const time = calendar.getByLabel('Time');
  const set = (value: string) =>
    field.evaluate((el: HTMLInputElement, value) => {
      el.value = value;
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }, value);

  await set('2026-11-02T10:00');
  await box.getByRole('button', { name: 'Open calendar' }).click();
  await expect(calendar.getByRole('button', { name: /December 10, 2026/ })).toBeFocused();
  await expect(calendar.getByRole('button', { name: 'Previous month' })).toBeDisabled();
  await calendar.getByRole('button', { name: 'Next month' }).click();
  await expect(calendar.getByText('January 2027')).toBeVisible();
  await expect(calendar.getByRole('button', { name: 'Next month' })).toBeDisabled();
  await expect(stop).toHaveCount(1);
  await expect(stop).toBeEnabled();
  await expect(stop).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(field).toHaveValue('2027-01-10T10:00');

  await set('2027-03-05T10:00');
  await expect(stop).toHaveAccessibleName(/January 20, 2027/);

  await set('2026-12-10T12:00');
  await time.fill('07:15');
  await expect(field).toHaveValue('2026-12-10T07:15');
  await calendar.getByRole('button', { name: 'Next month' }).focus();
  await expect(field).toHaveValue('2026-12-10T09:00');
  await time.fill('07:30');
  await page.keyboard.press('Escape');
  await expect(calendar).toBeHidden();
  await expect(field).toHaveValue('2026-12-10T09:00');

  await set('');
  await box.getByRole('button', { name: 'Open calendar' }).click();
  await time.fill('12:00');
  const day = (await field.inputValue()).slice(0, 10);
  expect(day >= '2026-12-10' && day <= '2027-01-20').toBe(true);
});
