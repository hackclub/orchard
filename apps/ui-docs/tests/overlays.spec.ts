import { expect, test, type Page } from '@playwright/test';
import {
  expectAllFocusable,
  expectFocusTrap,
  expectNoOverflow,
  gotoDocs,
  setScheme
} from '../e2e/helpers';

const PAGES = [
  'menu',
  'dropdown',
  'dialog',
  'sheet',
  'popover',
  'tooltip',
  'toast',
  'command-palette'
];

const at = (name: string) => `/components/overlays/${name}`;
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

test.beforeEach(async ({ page }, info) => {
  await setScheme(page, info.project.name.endsWith('dark') ? 'dark' : 'light');
});

for (const name of PAGES) {
  test(`${name} page fits and every control takes focus`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await gotoDocs(page, at(name));
    await expectNoOverflow(page);
    await expectAllFocusable(page, page.getByRole('main'));
    expect(errors).toEqual([]);
  });
}

for (const opener of ['Rename project', 'Edit settings', 'Finish setup', 'Delete deployment']) {
  test(`dialog "${opener}" traps focus and gives it back`, async ({ page }) => {
    await gotoDocs(page, at('dialog'));
    await expectFocusTrap(page, {
      opener: button(page, opener),
      dialog: page.locator('dialog[open]')
    });
  });
}

for (const opener of ['Open details', 'Open filters', 'Open share options']) {
  test(`sheet "${opener}" traps focus and gives it back`, async ({ page }) => {
    await gotoDocs(page, at('sheet'));
    await expectFocusTrap(page, {
      opener: button(page, opener),
      dialog: page.locator('dialog[open]')
    });
  });
}

for (const [opener, label] of [
  ['Actions', 'Deployment actions'],
  ['More actions', 'More actions'],
  ['View', 'View options']
]) {
  test(`menu "${opener}" traps focus and gives it back`, async ({ page }) => {
    await gotoDocs(page, at('menu'));
    await expectFocusTrap(page, {
      opener: button(page, opener),
      dialog: page.getByRole('menu', { name: label, exact: true })
    });
  });
}

for (const opener of ['Search', 'Open long list', 'Open empty', 'Open loading']) {
  test(`palette "${opener}" traps focus and gives it back`, async ({ page }) => {
    await gotoDocs(page, at('command-palette'));
    await expectFocusTrap(page, {
      opener: page.getByRole('main').getByRole('button', { name: opener, exact: true }),
      dialog: page.getByRole('dialog', { name: 'Command palette' })
    });
  });
}

test('popover takes focus, closes on Escape and gives focus back', async ({ page }) => {
  await gotoDocs(page, at('popover'));
  const opener = button(page, 'Share');
  await opener.click();
  const panel = page.getByRole('dialog', { name: 'Share' });
  await expect(panel).toBeVisible();
  await expect.poll(() => panel.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(opener).toBeFocused();
});

test('open overlays stay inside the window', async ({ page }) => {
  await gotoDocs(page, at('dialog'));
  await button(page, 'Edit settings').click();
  const dialog = page.locator('dialog[open]');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Save' })).toBeInViewport({ ratio: 1 });
  await expectNoOverflow(page, dialog);

  await gotoDocs(page, at('sheet'));
  await button(page, 'Open details').click();
  await expect(dialog.getByRole('button', { name: 'Redeploy' })).toBeInViewport({ ratio: 1 });
  await expectNoOverflow(page, dialog);

  await gotoDocs(page, at('menu'));
  await button(page, 'Frankfurt').click();
  const menu = page.getByRole('menu', { name: 'Region' });
  await expect(menu).toBeInViewport({ ratio: 0.99 });
  await expectNoOverflow(page, menu);

  await gotoDocs(page, at('command-palette'));
  await button(page, 'Open long list').click();
  const palette = page.getByRole('dialog', { name: 'Command palette' });
  await expect(palette).toBeInViewport({ ratio: 1 });
  await expect(palette.getByText(/results/).last()).toBeInViewport({ ratio: 1 });
});

test('menu moves with the arrow keys and opens on the first row', async ({ page }) => {
  await gotoDocs(page, at('menu'));
  const opener = button(page, 'Actions');
  await opener.focus();
  await page.keyboard.press('Enter');
  const menu = page.getByRole('menu', { name: 'Deployment actions' });
  await expect(menu.getByRole('menuitem', { name: 'Edit' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(menu.getByRole('menuitem', { name: 'Duplicate' })).toBeFocused();
  await page.keyboard.press('End');
  await expect(menu.getByRole('menuitem', { name: 'Delete' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(menu).toBeHidden();
  await expect(opener).toBeFocused();
});

test('dropdown picks with the keyboard', async ({ page }) => {
  await gotoDocs(page, at('dropdown'));
  const opener = page.getByRole('button', { name: /^Size/ });
  await opener.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('listbox', { name: 'Size' })).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('listbox', { name: 'Size' })).toBeHidden();
  await expect(opener).toContainText(/Small|Medium/);
  await expect(opener).toBeFocused();
});

test('a dialog that must be answered ignores Escape', async ({ page }) => {
  await gotoDocs(page, at('dialog'));
  await button(page, 'Show recovery code').click();
  const dialog = page.locator('dialog[open]');
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'I saved it' }).click();
  await expect(dialog).toBeHidden();
});

test('a typed confirm stays off until the name matches', async ({ page }) => {
  await gotoDocs(page, at('dialog'));
  await button(page, 'Delete project').click();
  const dialog = page.locator('dialog[open]');
  const confirm = dialog.getByRole('button', { name: 'Delete project' });
  await expect(confirm).toBeDisabled();
  await dialog.getByRole('textbox').fill('riverside');
  await confirm.click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText('Project deleted')).toBeVisible();
});

test('tooltip shows on focus and Escape hides it', async ({ page }) => {
  await gotoDocs(page, at('tooltip'));
  await page.getByRole('main').getByRole('button', { name: 'Copy link', exact: true }).focus();
  const tip = page.getByRole('tooltip').filter({ hasText: 'Copy link' });
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await expect(tip).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(tip).toBeHidden();
});

test('errors stay in a polite region until dismissed', async ({ page }) => {
  await page.clock.install();
  await gotoDocs(page, at('toast'));
  const region = page.getByRole('region', { name: 'Notifications' });
  await expect(region).toHaveAttribute('aria-live', 'polite');
  await button(page, 'Show success').click();
  await button(page, 'Show error').click();
  await expect(region.getByText('Build failed').first()).toBeVisible();
  await page.mouse.move(5, 5);
  await button(page, 'Show error').blur();
  await page.clock.runFor(60_000);
  await expect(region.getByText('Deployment is live')).toHaveCount(0);
  await expect(region.getByText('Build failed').first()).toBeVisible();
  await region.getByRole('button', { name: 'Dismiss' }).click();
  await page.clock.runFor(2000);
  await expect(region.getByText('Build failed')).toHaveCount(0);
});

test('palette opens with its shortcut, filters, and runs the top result', async ({ page }) => {
  await gotoDocs(page, at('command-palette'));
  await page.keyboard.press('Control+k');
  const palette = page.getByRole('dialog', { name: 'Command palette' });
  await expect(palette.getByRole('combobox')).toBeFocused();
  await page.keyboard.type('sett');
  await expect(palette.getByRole('option')).toHaveCount(1);
  await page.keyboard.press('Enter');
  await expect(palette).toBeHidden();
  await expect(page.getByText('Chose settings')).toBeVisible();
});

test('palette says when nothing matches and Escape clears first', async ({ page }) => {
  await gotoDocs(page, at('command-palette'));
  await button(page, 'Open no matches').click();
  const palette = page.getByRole('dialog', { name: 'Command palette' });
  await expect(palette.getByText('No matches for “zebra”')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(palette.getByRole('option').first()).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(palette).toBeHidden();
});
