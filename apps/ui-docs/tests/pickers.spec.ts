import { expect, type Page } from '@playwright/test';
import {
  everyMode,
  expectAllFocusable,
  expectFocusTrap,
  expectNoOverflow,
  gotoDocs,
  test
} from '../e2e/helpers';

const PAGES = [
  'access-menu',
  'combobox',
  'command-menu',
  'liquid-new-button',
  'multi-select',
  'search-field',
  'search-picker',
  'tag-input'
];

const at = (name: string) => `/components/pickers/${name}`;
const button = (page: Page, name: string) =>
  page.getByRole('main').getByRole('button', { name, exact: true });

for (const name of PAGES) {
  test(`${name} page fits and every control takes focus`, everyMode, async ({ warmPage: page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await gotoDocs(page, at(name));
    await expectNoOverflow(page);
    await expectAllFocusable(page, page.getByRole('main'));
    expect(errors).toEqual([]);
  });
}

test('access menu traps focus and gives it back', async ({ warmPage: page }) => {
  await gotoDocs(page, at('access-menu'));
  await expectFocusTrap(page, {
    opener: button(page, 'Slow projects'),
    dialog: page.getByRole('menu', { name: 'Slow projects' })
  });
});

test('access menu revokes with the keyboard and keeps focus', async ({ warmPage: page }) => {
  await gotoDocs(page, at('access-menu'));
  const opener = button(page, '24 sites');
  await opener.focus();
  await page.keyboard.press('Enter');
  const menu = page.getByRole('menu', { name: 'Many sites' });
  await menu.getByRole('textbox', { name: 'Search sites' }).focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  const revoke = menu.getByRole('menuitem', { name: /^Revoke / });
  await expect(revoke.first()).toBeFocused();
  const next = await revoke.nth(1).getAttribute('aria-label');
  await page.keyboard.press('Enter');
  await expect(revoke).toHaveCount(23);
  await expect(menu.getByRole('menuitem', { name: next!, exact: true })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(button(page, '23 sites')).toBeFocused();
});

test('access menu search clears before the menu closes', async ({ warmPage: page }) => {
  await gotoDocs(page, at('access-menu'));
  await button(page, '24 sites').click();
  const menu = page.getByRole('menu', { name: 'Many sites' });
  const search = menu.getByRole('textbox', { name: 'Search sites' });
  await search.fill('greenhouse');
  await expect(menu).toContainText('Nothing found for “greenhouse”');
  await page.keyboard.press('Escape');
  await expect(search).toHaveValue('');
  await expect(menu).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(button(page, '24 sites')).toBeFocused();
});

test.describe('on touch', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test('access menu shows a full size Revoke in every row', async ({ page }) => {
    await gotoDocs(page, at('access-menu'));
    await button(page, 'Long names').tap();
    const menu = page.getByRole('menu', { name: 'Long projects' });
    await expect(menu).toBeInViewport({ ratio: 0.99 });
    const revoke = menu.getByRole('menuitem', { name: /^Revoke / });
    const count = await revoke.count();
    for (const each of await revoke.all()) {
      await expect
        .poll(async () => (await each.boundingBox())!.height)
        .toBeGreaterThanOrEqual(43.99);
      expect((await each.boundingBox())!.width).toBeGreaterThanOrEqual(44);
    }
    await revoke.first().tap();
    await expect(revoke).toHaveCount(count - 1);
  });
});

test('multi select ticks many without closing', async ({ warmPage: page }) => {
  await gotoDocs(page, at('multi-select'));
  const opener = page.getByRole('button', { name: /^Alerts for: / });
  await opener.focus();
  await page.keyboard.press('Enter');
  const list = page.getByRole('listbox', { name: 'Alerts for' });
  await expect(page.getByRole('combobox', { name: 'Search' })).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(list.getByRole('option', { selected: true })).toHaveCount(2);
  await expect(opener).toContainText('storefront, menu-planner');
  await page.keyboard.press('Enter');
  await expect(list.getByRole('option', { selected: true })).toHaveCount(1);
  await page.keyboard.type('greenhouse');
  await expect(list.getByRole('option')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(list.getByRole('option')).toHaveCount(10);
  await page.keyboard.press('Escape');
  await expect(list).toBeHidden();
  await expect(opener).toBeFocused();
});

test('search picker picks the first match and gives focus back', async ({ warmPage: page }) => {
  await gotoDocs(page, at('search-picker'));
  const opener = page.getByRole('main').locator('button[aria-haspopup]').first();
  await opener.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('combobox').last()).toBeFocused();
  await page.keyboard.type('stock');
  await page.keyboard.press('Enter');
  await expect(opener).toContainText('stock-sync');
  await expect(opener).toBeFocused();
});

test('combobox picks with the keyboard', async ({ warmPage: page }) => {
  await gotoDocs(page, at('combobox'));
  const field = page.getByRole('combobox', { name: 'Archive' });
  await field.fill('greenhouse');
  await expect(page.getByText('No matches for “greenhouse”')).toBeVisible();
  await field.fill('stock');
  await page.keyboard.press('Enter');
  await expect(field).toHaveValue('stock-sync');
});

test('tag input adds, removes and clears', async ({ warmPage: page }) => {
  await gotoDocs(page, at('tag-input'));
  const field = page.getByRole('textbox', { name: 'Labels', exact: true });
  await field.focus();
  await page.keyboard.type('web,kitchen ');
  const remove = page.getByRole('button', { name: /^Remove (web|kitchen)$/ });
  const before = await remove.count();
  await page.keyboard.press('Backspace');
  await expect(remove).toHaveCount(before - 1);
  await page.keyboard.type('half');
  await page.keyboard.press('Escape');
  await expect(field).toHaveValue('');
});

test('new button moves with the arrow keys and gives focus back', async ({ warmPage: page }) => {
  await gotoDocs(page, at('liquid-new-button'));
  const opener = button(page, 'Create');
  await opener.focus();
  await page.keyboard.press('Enter');
  const rows = page.getByRole('menu', { name: 'Create' }).getByRole('menuitem');
  await expect(rows.first()).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(rows.nth(1)).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(rows).toHaveCount(0);
  await expect(opener).toBeFocused();
});
