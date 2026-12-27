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

for (const opener of ['Rename project', 'Edit settings', 'Finish setup', 'Delete deployment']) {
  test(`dialog "${opener}" traps focus and gives it back`, async ({ warmPage: page }) => {
    await gotoDocs(page, at('dialog'));
    await expectFocusTrap(page, {
      opener: button(page, opener),
      dialog: page.locator('dialog[open]')
    });
  });
}

for (const opener of ['Open details', 'Open filters', 'Open share options']) {
  test(`sheet "${opener}" traps focus and gives it back`, async ({ warmPage: page }) => {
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
  test(`menu "${opener}" traps focus and gives it back`, async ({ warmPage: page }) => {
    await gotoDocs(page, at('menu'));
    await expectFocusTrap(page, {
      opener: button(page, opener),
      dialog: page.getByRole('menu', { name: label, exact: true })
    });
  });
}

for (const opener of [
  'Search',
  'Browse everything',
  'Search a new project',
  'Open before it loads',
  'Open after it fails',
  'Open after part of it fails'
]) {
  test(`palette "${opener}" traps focus and gives it back`, async ({ warmPage: page }) => {
    await gotoDocs(page, at('command-palette'));
    await expectFocusTrap(page, {
      opener: page.getByRole('main').getByRole('button', { name: opener, exact: true }),
      dialog: page.getByRole('dialog', { name: 'Command palette' })
    });
  });
}

test('popover takes focus, closes on Escape and gives focus back', async ({ warmPage: page }) => {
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

test('open overlays stay inside the window', everyMode, async ({ warmPage: page }) => {
  await gotoDocs(page, at('dialog'));
  await button(page, 'Edit settings').click();
  const dialog = page.locator('dialog[open]');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Save settings' })).toBeInViewport({ ratio: 1 });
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
  await button(page, 'Browse everything').click();
  const palette = page.getByRole('dialog', { name: 'Command palette' });
  await expect(palette).toBeInViewport({ ratio: 1 });
  await expect(palette.getByText(/results/).last()).toBeInViewport({ ratio: 1 });
});

test('menu moves with the arrow keys and opens on the first row', async ({ warmPage: page }) => {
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

test('menu opened with the mouse still opens on the first row by keyboard', async ({
  warmPage: page
}) => {
  await gotoDocs(page, at('menu'));
  const opener = button(page, 'Actions');
  const menu = page.getByRole('menu', { name: 'Deployment actions' });
  await opener.click();
  await expect(menu).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(opener).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(menu.getByRole('menuitem', { name: 'Edit' })).toBeFocused();
});

test('dropdown with nothing to pick says it is loading', async ({ warmPage: page }) => {
  await gotoDocs(page, at('dropdown'));
  await page.getByRole('button', { name: /^Repository/ }).click();
  await expect(page.getByRole('listbox', { name: 'Repository' })).toContainText('Loading');
});

test('dropdown picks with the keyboard', async ({ warmPage: page }) => {
  await gotoDocs(page, at('dropdown'));
  const opener = page.getByRole('button', { name: /^Size/ }).first();
  await opener.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('listbox', { name: 'Size' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('listbox', { name: 'Size' })).toBeHidden();
  await expect(opener).toContainText(/Small|Medium/);
  await expect(opener).toBeFocused();
});

test('a dialog that must be answered ignores Escape', async ({ warmPage: page }) => {
  await gotoDocs(page, at('dialog'));
  await button(page, 'Show recovery code').click();
  const dialog = page.locator('dialog[open]');
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Hide code' }).click();
  await expect(dialog).toBeHidden();
});

test('a typed confirm stays off until the name matches', async ({ warmPage: page }) => {
  await gotoDocs(page, at('dialog'));
  await button(page, 'Delete project').first().click();
  const dialog = page.locator('dialog[open]');
  await expect(dialog.getByRole('heading', { name: 'Delete riverside' })).toBeVisible();
  const confirm = dialog.getByRole('button', { name: 'Delete project' });
  await expect(confirm).toBeDisabled();
  await dialog.getByRole('textbox').fill('riverside');
  await confirm.click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText('Project deleted')).toBeVisible();
});

test('a destructive confirm starts on Cancel', async ({ warmPage: page }) => {
  await gotoDocs(page, at('dialog'));
  const opener = button(page, 'Delete deployment');
  await opener.focus();
  await page.keyboard.press('Enter');
  const dialog = page.locator('dialog[open]');
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
});

test('a confirm answers once however fast it is clicked', async ({ warmPage: page }) => {
  await gotoDocs(page, at('dialog'));
  await button(page, 'Restart service').click();
  const dialog = page.locator('dialog[open]');
  await dialog.getByRole('button', { name: 'Restart service' }).dblclick();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('status')).toHaveText('Service restarted');
});

test('side panel fits beside a visible scrollbar', everyMode, async ({ warmPage: page }) => {
  await gotoDocs(page, at('sheet'));
  await page.addStyleTag({
    content: 'html { overflow-y: scroll; } ::-webkit-scrollbar { width: 15px; }'
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await button(page, 'Open details').click();
  const sheet = page.locator('dialog[open]');
  await expect(sheet.getByRole('button', { name: 'Redeploy' })).toBeVisible();
  await expect.poll(async () => (await sheet.boundingBox())?.x).toBeGreaterThanOrEqual(7);
});

test('tooltip shows on focus and Escape hides it', async ({ warmPage: page }) => {
  await gotoDocs(page, at('tooltip'));
  await page
    .getByRole('figure', { name: 'Icon button' })
    .getByRole('button', { name: 'Copy link' })
    .focus();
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

test('dismissing a toast by keyboard moves on, then goes back', async ({ warmPage: page }) => {
  await gotoDocs(page, at('toast'));
  const opener = button(page, 'Show error');
  const dismiss = page.getByRole('region', { name: 'Notifications' }).getByRole('button', {
    name: 'Dismiss'
  });
  await opener.focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(dismiss).toHaveCount(2);
  await page.keyboard.press('F8');
  await expect(dismiss.last()).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(dismiss).toHaveCount(1);
  await expect(dismiss).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(opener).toBeFocused();
});

test('toasts keep leaving after the hovered one is dismissed', async ({ page }) => {
  await gotoDocs(page, at('toast'));
  const region = page.getByRole('region', { name: 'Notifications' });
  await button(page, 'Show error').click();
  await region.getByRole('button', { name: 'Dismiss' }).click();
  await expect(region.getByText('Build failed')).toHaveCount(0);
  await page.mouse.move(5, 5);
  await page.clock.install();
  await button(page, 'Show success').focus();
  await page.keyboard.press('Enter');
  await expect(region.getByText('Deployment is live').first()).toBeVisible();
  await page.clock.runFor(8000);
  await expect(region.getByText('Deployment is live')).toHaveCount(0);
});

test('palette opens with its shortcut, filters, and runs the top result', async ({
  warmPage: page
}) => {
  await gotoDocs(page, at('command-palette'));
  await page.keyboard.press('Control+j');
  const palette = page.getByRole('dialog', { name: 'Command palette' });
  await expect(palette.getByRole('combobox')).toBeFocused();
  await page.keyboard.type('sett');
  await expect(palette.getByRole('option')).toHaveCount(1);
  await page.keyboard.press('Enter');
  await expect(palette).toBeHidden();
  await expect(page.getByText('Chose settings')).toBeVisible();
});

test('palette says when nothing matches and Escape clears first', async ({ warmPage: page }) => {
  await gotoDocs(page, at('command-palette'));
  await button(page, 'Search for zebra').click();
  const palette = page.getByRole('dialog', { name: 'Command palette' });
  await expect(palette.getByText('No matches for “zebra”')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(palette.getByRole('option').first()).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(palette).toBeHidden();
});

test('palette says what failed to load and tries again', async ({ warmPage: page }) => {
  await gotoDocs(page, at('command-palette'));
  await button(page, 'Open after it fails').click();
  const palette = page.getByRole('dialog', { name: 'Command palette' });
  await expect(palette.getByText("Couldn't load your apps.")).toBeVisible();
  await page.keyboard.type('web');
  await expect(palette.getByText('No matches')).toHaveCount(0);
  await palette.getByRole('button', { name: 'Try again' }).click();
  await expect(palette.getByRole('combobox')).toBeFocused();
  await expect(palette.getByText('Loading')).toBeVisible();
  await expect(palette.getByRole('option', { name: 'web' }).first()).toBeVisible();
  await expect(palette.getByText("Couldn't load your apps.")).toHaveCount(0);
});

test('palette keeps what did load beside the error', async ({ warmPage: page }) => {
  await gotoDocs(page, at('command-palette'));
  await button(page, 'Open after part of it fails').click();
  const palette = page.getByRole('dialog', { name: 'Command palette' });
  await expect(palette.getByText("Couldn't load everything.")).toBeVisible();
  await expect(palette.getByRole('option', { name: 'New deployment' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.getByText('Chose web')).toBeVisible();
});

for (const [opener, indented] of [
  ['Pick a region', true],
  ['Pick a flush region', false]
] as const) {
  test(
    `palette "${opener}" ${indented ? 'keeps' : 'drops'} the icon column`,
    everyMode,
    async ({ warmPage: page }) => {
      await gotoDocs(page, at('command-palette'));
      await page.getByRole('button', { name: opener, exact: true }).click();
      const row = page.getByRole('dialog', { name: opener }).getByRole('option').first();
      await expect(row).toHaveText('Amsterdam');
      const [box, name] = [await row.boundingBox(), await row.locator('.name').boundingBox()];
      const inset = name!.x - box!.x;
      if (indented) expect(inset).toBeGreaterThan(24);
      else expect(inset).toBeLessThan(12);
    }
  );
}

test('palette runs the chosen row once', async ({ warmPage: page }) => {
  await gotoDocs(page, at('command-palette'));
  await button(page, 'Search').click();
  const palette = page.getByRole('dialog', { name: 'Command palette' });
  await palette.getByRole('option', { name: 'New deployment' }).dblclick();
  await expect(palette).toBeHidden();
  await expect(page.getByText('Created a deployment')).toBeVisible();
});

test('a plain key opens the palette but still types in it', async ({ warmPage: page }) => {
  await gotoDocs(page, at('command-palette'));
  await page.keyboard.press('/');
  const palette = page.getByRole('dialog', { name: 'Find a project' });
  const field = palette.getByRole('combobox');
  await expect(field).toBeFocused();
  await page.keyboard.press('/');
  await expect(field).toHaveValue('/');
  await expect(palette).toBeVisible();
});

for (const width of [768, 1024, 1100, 1440]) {
  test(
    `dropdown shows whole descriptions at ${width} wide`,
    everyMode,
    async ({ warmPage: page }) => {
      await page.setViewportSize({ width, height: 800 });
      await gotoDocs(page, at('dropdown'));
      await page.getByRole('button', { name: /^Type/ }).click();
      const list = page.getByRole('listbox', { name: 'Type' });
      await expect(list).toBeVisible();
      await expectNoOverflow(page, list);
    }
  );
}

for (const key of ['ArrowDown', 'PageDown', 'Space', 'End']) {
  test(`${key} scrolls an open side panel, not the page behind`, async ({ warmPage: page }) => {
    await gotoDocs(page, at('sheet'));
    await button(page, 'Open logs').focus();
    await page.keyboard.press('Enter');
    const body = page.locator('dialog[open] [data-sheet-body]');
    await expect(body).toBeVisible();
    const behind = await page.evaluate(() => window.scrollY);
    await page.keyboard.press(key);
    await expect.poll(() => body.evaluate((el) => el.scrollTop)).toBeGreaterThan(20);
    expect(await page.evaluate(() => window.scrollY)).toBe(behind);
  });
}

test('a long side panel can be tabbed to and scrolled from its close button', async ({
  warmPage: page
}) => {
  await gotoDocs(page, at('sheet'));
  await button(page, 'Open logs').focus();
  await page.keyboard.press('Enter');
  const body = page.locator('dialog[open] [data-sheet-body]');
  await page.keyboard.press('Tab');
  await expect(page.locator('dialog[open]').getByRole('button', { name: 'Close' })).toBeFocused();
  await page.keyboard.press('PageDown');
  await expect.poll(() => body.evaluate((el) => el.scrollTop)).toBeGreaterThan(20);
  await page.keyboard.press('Tab');
  await expect(body).toBeFocused();
  await page.keyboard.press('Home');
  await expect.poll(() => body.evaluate((el) => el.scrollTop)).toBe(0);
});

test('a long popover scrolls with the keyboard', async ({ warmPage: page }) => {
  await gotoDocs(page, at('popover'));
  await button(page, 'Release notes').focus();
  await page.keyboard.press('Enter');
  const panel = page.getByRole('dialog', { name: 'Release notes' });
  const body = panel.locator('.ui-scroll-body');
  await expect(panel).toBeFocused();
  await page.keyboard.press('PageDown');
  await expect.poll(() => body.evaluate((el) => el.scrollTop)).toBeGreaterThan(20);
  await page.keyboard.press('Tab');
  await expect(body).toBeFocused();
  await expect(panel).toBeVisible();
  await page.keyboard.press('Home');
  await expect.poll(() => body.evaluate((el) => el.scrollTop)).toBe(0);
});

for (const key of ['Tab', 'Escape']) {
  test(`${key} leaves a toast for where you were`, async ({ warmPage: page }) => {
    await gotoDocs(page, at('toast'));
    const opener = button(page, 'Show info');
    await opener.focus();
    await page.keyboard.press('Enter');
    const reload = page.getByRole('region', { name: 'Notifications' }).getByRole('button');
    await expect(reload).toHaveCount(1);
    await page.keyboard.press('F8');
    await expect(reload).toBeFocused();
    await page.keyboard.press(key);
    await expect(opener).toBeFocused();
  });
}

test('an open navigation keeps focus off the page under it', async ({ warmPage: page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await gotoDocs(page, at('menu'));
  await button(page, 'Open navigation').click();
  await page.getByRole('navigation').getByRole('link').last().focus();
  await page.keyboard.press('Tab');
  const hidden = await page.evaluate(() => !!document.activeElement?.closest('main'));
  expect(hidden).toBe(false);
  await page.keyboard.press('Escape');
  await expect(button(page, 'Open navigation')).toBeFocused();
});
