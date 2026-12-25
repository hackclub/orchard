import { expect, test, type Page } from '@playwright/test';
import { expectAllFocusable, expectNoOverflow, gotoDocs } from '../e2e/helpers';

const pages = [
  ['button', 'Button'],
  ['icon-button', 'Icon Button'],
  ['input', 'Input'],
  ['textarea', 'Textarea'],
  ['select', 'Select'],
  ['checkbox', 'Checkbox'],
  ['switch', 'Switch'],
  ['radio', 'Radio'],
  ['field', 'Field'],
  ['segmented-control', 'Segmented Control'],
  ['toggle-row', 'Toggle Row'],
  ['kbd', 'Kbd']
] as const;

const state = (page: Page, label: string) =>
  page
    .getByRole('figure')
    .filter({ has: page.locator('figcaption', { hasText: new RegExp(`^${label}$`) }) });

for (const [name, title] of pages) {
  test(`${title}: fits, and every control shows focus`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await gotoDocs(page, `/components/forms/${name}`);
    await expect(page.getByRole('heading', { level: 1, name: title, exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Copy usage' })).toBeVisible();
    await expectNoOverflow(page);
    await expectAllFocusable(page, page.getByRole('main'));
    expect(errors).toEqual([]);
  });
}

test('Checkbox toggles with Space', async ({ page }) => {
  await gotoDocs(page, '/components/forms/checkbox');
  const box = state(page, 'Default').getByRole('checkbox');
  await box.focus();
  await page.keyboard.press('Space');
  await expect(box).toBeChecked();
  await page.keyboard.press('Space');
  await expect(box).not.toBeChecked();
  await state(page, 'Default').getByText('Deploy pull requests').click();
  await expect(box).toBeChecked();
  await expect(state(page, 'Disabled').getByRole('checkbox')).toBeDisabled();
});

test('Switch toggles with Space and Enter', async ({ page }) => {
  await gotoDocs(page, '/components/forms/switch');
  const toggle = state(page, 'Off').getByRole('switch');
  await toggle.focus();
  await page.keyboard.press('Space');
  await expect(toggle).toBeChecked();
  await page.keyboard.press('Enter');
  await expect(toggle).not.toBeChecked();
});

test('ToggleRow switches from its label', async ({ page }) => {
  await gotoDocs(page, '/components/forms/toggle-row');
  const row = state(page, 'On');
  await expect(row.getByRole('switch')).toHaveAccessibleDescription('Deploys every push to main');
  await row.getByText('Auto deploy').click();
  await expect(row.getByRole('switch')).not.toBeChecked();
});

test('Radio is one tab stop and moves with the arrows', async ({ page }) => {
  await gotoDocs(page, '/components/forms/radio');
  const group = state(page, 'Default');
  await group.getByRole('radio', { name: 'On failure' }).focus();
  await page.keyboard.press('ArrowDown');
  await expect(group.getByRole('radio', { name: 'Never' })).toBeChecked();
  await expect(group.getByRole('radio', { name: 'Never' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(group.getByRole('radio', { name: 'Always' })).toBeChecked();
  await page.keyboard.press('Tab');
  await expect(group.locator(':focus')).toHaveCount(0);
});

test('Select changes with the keyboard', async ({ page }) => {
  await gotoDocs(page, '/components/forms/select');
  const select = state(page, 'Default').getByRole('combobox');
  await expect(select).toHaveValue('hel');
  await select.focus();
  await page.keyboard.type('Fra');
  await expect(select).toHaveValue('fra');
});

test('SelectTrigger clears its value', async ({ page }) => {
  await gotoDocs(page, '/components/forms/select');
  const trigger = state(page, 'Clearable');
  await trigger.getByRole('button', { name: 'Clear' }).focus();
  await page.keyboard.press('Enter');
  await expect(trigger.getByText('Any region')).toBeVisible();
  await expect(trigger.getByRole('button', { name: 'Clear' })).toHaveCount(0);
});

test('SegmentedControl moves with arrows, Home and End', async ({ page }) => {
  await gotoDocs(page, '/components/forms/segmented-control');
  const group = state(page, 'Default');
  const option = (name: string) => group.getByRole('radio', { name });
  await option('Week').focus();
  await page.keyboard.press('ArrowRight');
  await expect(option('Month')).toBeFocused();
  await expect(option('Month')).toBeChecked();
  await page.keyboard.press('ArrowRight');
  await expect(option('Day')).toBeChecked();
  await page.keyboard.press('End');
  await expect(option('Month')).toBeChecked();
  await page.keyboard.press('Home');
  await expect(option('Day')).toBeChecked();
  await page.keyboard.press('Tab');
  await expect(group.locator(':focus')).toHaveCount(0);
});

test('SegmentedControl explains an unavailable option and does not pick it', async ({ page }) => {
  await gotoDocs(page, '/components/forms/segmented-control');
  const group = state(page, 'Options disabled');
  await group.getByRole('radio', { name: 'Day' }).focus();
  await page.keyboard.press('ArrowRight');
  const month = group.getByRole('radio', { name: 'Month' });
  await expect(month).toBeFocused();
  await expect(month).not.toBeChecked();
  await expect(group.getByRole('tooltip')).toBeVisible();
  await expect(month).toHaveAccessibleDescription('Needs a month of data');
});

test('IconButton shows its label on keyboard focus', async ({ page }) => {
  await gotoDocs(page, '/components/forms/icon-button');
  const ghost = state(page, 'Ghost');
  await expect(ghost.getByRole('tooltip')).toBeHidden();
  await page.getByRole('button', { name: 'Restart' }).first().focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await expect(ghost.getByRole('tooltip')).toBeVisible();
  await expect(ghost.getByRole('tooltip')).toHaveText('Restart');
});

test('Field announces an error and clears it', async ({ page }) => {
  await gotoDocs(page, '/components/forms/field');
  const field = state(page, 'Error');
  const input = field.getByLabel('App name');
  await expect(input).toHaveAttribute('aria-invalid', 'true');
  await expect(input).toHaveAccessibleDescription('Use lowercase letters, numbers and dashes');
  await input.fill('storefront');
  await expect(input).not.toHaveAttribute('aria-invalid', 'true');
  await expect(input).toHaveAccessibleDescription('Part of the address');
});
