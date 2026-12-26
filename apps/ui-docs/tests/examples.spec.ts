import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { expect, type Page } from '@playwright/test';
import {
  everyMode,
  expectAllFocusable,
  expectNoOverflow,
  gotoDocs,
  isNarrow,
  test
} from '../e2e/helpers';

const ROOT = resolve(import.meta.dirname, '../src/routes/examples');
const SCREENS = ['dashboard', 'databases', 'settings'];

test.use({ refined: true });

const show = (page: Page, state: string) =>
  page
    .getByRole('radiogroup', { name: 'Screen state' })
    .getByRole('radio', { name: state })
    .click();

async function expectSound(page: Page) {
  await expectNoOverflow(page);
  await expectAllFocusable(page, page.locator('main'));
}

async function watchText(page: Page, selector: string) {
  await page.evaluate((target) => {
    const seen = new Set<string>();
    const look = () =>
      document
        .querySelectorAll(target)
        .forEach((el) => el.textContent && seen.add(el.textContent.trim()));
    look();
    new MutationObserver(look).observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true
    });
    Object.assign(window, { seenText: seen });
  }, selector);
  return () => page.evaluate(() => [...(window as unknown as { seenText: Set<string> }).seenText]);
}

async function openSettings(page: Page, name: string) {
  const back = page.getByRole('button', { name: 'All settings' });
  if (await back.isVisible()) await back.click();
  await page
    .locator('main')
    .getByRole('navigation', { name: 'Settings' })
    .getByRole('button', { name })
    .click();
}

test('the examples are built only from @orchardlabs/ui', () => {
  const files = readdirSync(ROOT, { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.(svelte|ts|js|css)$/.test(file))
    .map((file) => join(ROOT, file));
  expect(files.filter((file) => file.endsWith('+page.svelte'))).toHaveLength(SCREENS.length);

  const offenders = files.flatMap((file) => {
    const source = readFileSync(file, 'utf8');
    const name = relative(ROOT, file);
    const specifiers = [
      ...source.matchAll(/(?:\bfrom|\bimport|@import)\s*\(?\s*['"]([^'"]+)['"]/g)
    ].map((match) => match[1]);
    const outside = specifiers.filter((specifier) => {
      if (specifier === '@orchardlabs/ui') return false;
      if (!specifier.startsWith('.')) return true;
      return !files.includes(resolve(dirname(file), specifier));
    });
    const styled = /<style|\sstyle[:=]/.test(source) ? ['its own CSS'] : [];
    return [...outside, ...styled].map((what) => `${name}: ${what}`);
  });
  expect(offenders).toEqual([]);
});

for (const screen of SCREENS) {
  test(
    `${screen} fits and is reachable by keyboard in every state`,
    everyMode,
    async ({ warmPage: page }) => {
      test.setTimeout(90_000);
      await gotoDocs(page, `/examples/${screen}`);
      await expect(page.locator('main h1').filter({ visible: true }).first()).toBeVisible();
      await expectSound(page);
      for (const state of ['Loading', 'Empty', 'Error']) {
        await show(page, state);
        await expectSound(page);
      }
    }
  );

  test(`${screen} recovers from its error`, async ({ warmPage: page }) => {
    await gotoDocs(page, `/examples/${screen}`);
    await show(page, 'Error');
    await expect(page.getByRole('alert')).toContainText('did not load');
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByRole('radio', { name: 'Filled' })).toBeChecked();
    await expect(page.getByRole('alert')).toHaveCount(0);
  });
}

test(
  'dashboard fits with an app open and when a search finds nothing',
  everyMode,
  async ({ warmPage: page }) => {
    await gotoDocs(page, '/examples/dashboard');
    await page.getByRole('button', { name: 'allergen-label-generator-and-print-service' }).click();
    const sheet = page.getByRole('dialog');
    await expect(sheet.getByRole('button', { name: 'Restart app' })).toBeInViewport({ ratio: 1 });
    await expectNoOverflow(page, sheet);
    await sheet.getByRole('button', { name: 'Close' }).last().click();
    await expect(sheet).toHaveCount(0);

    await page.getByRole('searchbox', { name: 'Search apps' }).fill('zzz');
    await expect(page.getByText('No apps match “zzz”')).toBeVisible();
    await expectSound(page);

    await page
      .getByRole('radiogroup', { name: 'Filter by status' })
      .getByRole('radio', { name: 'Failing' })
      .click();
    await expect(page.getByText('No apps match “zzz” with this status')).toBeVisible();
    await expectSound(page);
  }
);

test('dashboard opens an app and creates one', async ({ warmPage: page }) => {
  await gotoDocs(page, '/examples/dashboard');
  await page.getByRole('button', { name: 'allergen-label-generator-and-print-service' }).click();
  const sheet = page.getByRole('dialog');
  await expect(sheet).toContainText('riverside/kitchen-label-printing-tools');
  await sheet.getByRole('button', { name: 'Close' }).last().click();
  await expect(sheet).toHaveCount(0);

  await page.getByRole('button', { name: 'Create app' }).click();
  const dialog = page.getByRole('dialog', { name: 'Create app' });
  await dialog.getByRole('button', { name: 'Create app' }).click();
  await expect(dialog.getByRole('alert')).toContainText('Start with a letter');
  await expect(dialog.getByLabel('Name')).toBeFocused();
  for (const [name, error] of [
    ['seed-', 'End with a letter or a number'],
    ['s'.repeat(64), 'Use at most 63 characters'],
    ['web', 'Another app already uses this name']
  ]) {
    await dialog.getByLabel('Name').fill(name);
    await expect(dialog.getByRole('alert')).toContainText(error);
  }
  await dialog.getByLabel('Name').fill('seed-library');
  await expect(dialog.getByRole('alert')).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Create app' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText('App created')).toBeVisible();
  await expect(page.getByRole('button', { name: 'seed-library' })).toBeVisible();

  await page.getByRole('searchbox', { name: 'Search apps' }).fill('zzz');
  await expect(page.getByText('No apps match “zzz”')).toBeVisible();
  await page.getByRole('button', { name: 'Clear search' }).click();
  await expect(page.getByRole('button', { name: 'seed-library' })).toBeVisible();
});

test('dashboard shows no name error while the create dialog closes', async ({ warmPage: page }) => {
  await gotoDocs(page, '/examples/dashboard');
  await page.getByRole('button', { name: 'Create app' }).click();
  const dialog = page.getByRole('dialog', { name: 'Create app' });
  await dialog.getByLabel('Name').fill('seed-library');
  const seen = await watchText(page, 'dialog h2, dialog [role=alert]');
  await dialog.getByRole('button', { name: 'Create app' }).click();
  await expect(dialog).toHaveCount(0);
  expect(await seen()).toEqual(['Create app']);
});

test('dashboard creates one app when the form is submitted twice', async ({ warmPage: page }) => {
  await gotoDocs(page, '/examples/dashboard');
  await page.getByRole('button', { name: 'Create app' }).click();
  const dialog = page.getByRole('dialog', { name: 'Create app' });
  await dialog.getByLabel('Name').fill('seed-library');
  const seen = await watchText(page, 'dialog h2, dialog [role=alert]');
  await dialog.getByRole('button', { name: 'Create app' }).dblclick();
  await page.evaluate(() => document.querySelector<HTMLFormElement>('#new-app')?.requestSubmit());
  await expect(dialog).toHaveCount(0);
  expect(await seen()).toEqual(['Create app']);
  await expect(page.getByText('App created')).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'seed-library' })).toHaveCount(1);
});

test('dashboard accepts a name from the full view while it is empty', async ({
  warmPage: page
}) => {
  await gotoDocs(page, '/examples/dashboard');
  await show(page, 'Empty');
  await page.getByRole('button', { name: 'Create app' }).click();
  const dialog = page.getByRole('dialog', { name: 'Create app' });
  await dialog.getByLabel('Name').fill('web');
  await dialog.getByRole('button', { name: 'Create app' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'web', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'menu-planner' })).toHaveCount(0);
  await expect(page.getByText('of 1 app', { exact: true })).toBeVisible();

  const failing = page
    .getByRole('radiogroup', { name: 'Filter by status' })
    .getByRole('radio', { name: 'Failing' });
  const search = page.getByRole('searchbox', { name: 'Search apps' });
  await failing.click();
  await search.fill('  ');
  await expect(page.getByText('No apps with this status')).toBeVisible();
  await page.getByRole('button', { name: 'Show all apps' }).click();
  await expect(page.getByRole('button', { name: 'web', exact: true })).toBeVisible();

  await failing.click();
  await search.fill('web ');
  await expect(page.getByText('No apps match “web” with this status')).toBeVisible();
  await page.getByRole('button', { name: 'Clear search and filter' }).click();
  await expect(search).toHaveValue('');
  await expect(page.getByRole('button', { name: 'web', exact: true })).toBeVisible();
});

test(
  'databases fits on each tab of a long name and with no backups',
  everyMode,
  async ({ warmPage: page }) => {
    const name = 'harvest-festival-volunteer-registration';
    await gotoDocs(page, '/examples/databases');
    await page.getByRole('button', { name }).click();
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
    for (const tab of ['Overview', 'Backups', 'Connect']) {
      await page.getByRole('tab', { name: tab }).click();
      await expectSound(page);
    }
    if (isNarrow(page)) await page.getByRole('button', { name: 'All databases' }).click();
    await page.getByRole('button', { name: 'session-cache' }).click();
    await page.getByRole('tab', { name: 'Backups' }).click();
    await expect(page.getByText('No backups yet')).toBeVisible();
    await expectSound(page);
  }
);

test('databases deletes one with a long name', async ({ warmPage: page }) => {
  const name = 'harvest-festival-volunteer-registration';
  await gotoDocs(page, '/examples/databases');
  await page.getByRole('button', { name }).click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
  await page.getByRole('tab', { name: 'Connect' }).click();

  await page.getByRole('button', { name: 'More' }).click();
  await page.getByRole('menuitem', { name: 'Delete database' }).click();
  const confirm = page.getByRole('button', { name: 'Delete database' });
  await expect(confirm).toBeDisabled();
  await page.getByRole('dialog').getByRole('textbox').fill(name);
  await expect(page.getByRole('dialog', { name: `Delete ${name}` })).toBeVisible();
  const seen = await watchText(page, 'dialog h2');
  await confirm.click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await seen()).toEqual([`Delete ${name}`]);
  await expect(page.getByText('Database deleted')).toBeVisible();
  await expect(page.getByRole('button', { name })).toHaveCount(0);
});

test('databases backs up one at a time and shows the right address', async ({ page }) => {
  const list = page.getByRole('navigation', { name: 'Databases' });
  await gotoDocs(page, '/examples/databases');
  await expect(list.getByRole('button', { name: 'orders' })).toContainText('Running');
  await list.getByRole('button', { name: 'session-cache' }).click();
  await page.getByRole('tab', { name: 'Connect' }).click();
  await expect(page.getByText('session-cache.db.riverside.internal:6379')).toBeVisible();

  await page.getByRole('tab', { name: 'Backups' }).click();
  await expect(page.getByText('No backups yet')).toBeVisible();
  await page.clock.install();
  await page.clock.pauseAt(Date.now() + 60_000);
  const backUp = page.getByRole('button', { name: 'Back up now' });
  await backUp.click();
  await expect(backUp).toBeDisabled();
  await list.getByRole('button', { name: 'orders' }).click();
  await expect(backUp).toBeEnabled();
  await list.getByRole('button', { name: 'session-cache' }).click();
  await page.clock.runFor(1500);
  await page.clock.resume();
  await expect(page.getByText('Backup finished')).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Just now' })).toBeVisible();
});

test('databases shows the address when it cannot be copied', async ({ warmPage: page }) => {
  await gotoDocs(page, '/examples/databases');
  await page.evaluate(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error('NotAllowedError'));
  });
  await page
    .getByRole('navigation', { name: 'Databases' })
    .getByRole('button', { name: 'orders' })
    .click();
  await page.getByRole('button', { name: 'More' }).click();
  await page.getByRole('menuitem', { name: 'Copy address' }).click();
  await expect(page.getByText('Address not copied')).toBeVisible();
  await expect(page.getByText('orders.db.riverside.internal:5432')).toBeVisible();
});

test('settings fits in every section', everyMode, async ({ warmPage: page }) => {
  test.setTimeout(90_000);
  await gotoDocs(page, '/examples/settings');
  const sections = page.locator('main').getByRole('navigation', { name: 'Settings' });
  for (const name of ['Notifications', 'Members', 'Access', 'Delete workspace', 'General']) {
    await sections.getByRole('button', { name }).click();
    await expectSound(page);
    if (isNarrow(page)) {
      await page.getByRole('button', { name: 'All settings' }).click();
      await expect(sections).toBeVisible();
    }
  }
});

test('settings saves a section', async ({ warmPage: page }) => {
  await gotoDocs(page, '/examples/settings');
  await openSettings(page, 'General');
  const save = page.getByRole('button', { name: 'Save changes' });
  await expect(save).toBeDisabled();
  await page.getByRole('textbox', { name: 'Address' }).fill('No Spaces');
  await save.click();
  await expect(page.getByRole('alert')).toContainText('lowercase letters');
  await expect(page.getByRole('textbox', { name: 'Address' })).toBeFocused();
  await page.getByRole('textbox', { name: 'Address' }).fill('riverside-east');
  await save.click();
  await expect(page.getByText('General saved')).toBeVisible();
  await expect(save).toBeDisabled();
});

test('settings rejects a blank name and an address that ends in a hyphen', async ({
  warmPage: page
}) => {
  await gotoDocs(page, '/examples/settings');
  await openSettings(page, 'General');
  const name = page.getByRole('textbox', { name: 'Name' });
  const address = page.getByRole('textbox', { name: 'Address' });
  const save = page.getByRole('button', { name: 'Save changes' });
  await name.fill('   ');
  await address.fill('riverside-');
  await expect(page.getByRole('alert').first()).toContainText('Use at least one character');
  await save.click();
  await expect(name).toBeFocused();
  await name.fill('Riverside');
  await expect(page.getByText('Use at least one character')).toHaveCount(0);
  await expect(page.getByRole('alert')).toContainText('Start and end with a letter');
  await save.click();
  await expect(address).toBeFocused();
});

test('settings saves what was submitted while people keep editing', async ({ page }) => {
  await gotoDocs(page, '/examples/settings');
  await openSettings(page, 'General');
  const address = page.getByRole('textbox', { name: 'Address' });
  const save = page.getByRole('button', { name: 'Save changes' });
  await address.fill('riverside-east');
  await page.clock.install();
  await page.clock.pauseAt(Date.now() + 60_000);
  await save.click();
  await address.fill('riverside-west');
  await openSettings(page, 'Notifications');
  await page.clock.runFor(1000);
  await page.clock.resume();
  await expect(page.getByText('General saved')).toBeVisible();
  await expect(page.getByText('Notifications saved')).toHaveCount(0);

  await openSettings(page, 'General');
  await expect(address).toHaveValue('riverside-west');
  await expect(save).toBeEnabled();
  await address.fill('riverside-east');
  await expect(save).toBeDisabled();
});

test('settings keeps one entry when a removed member is invited again', async ({
  warmPage: page
}) => {
  await gotoDocs(page, '/examples/settings');
  await openSettings(page, 'Members');
  const priya = page.getByText(/^priya@riverside\.example$/i);
  await page.getByRole('button', { name: 'Remove Priya Raghunathan' }).click();
  await expect(priya).toHaveCount(0);
  await page.getByRole('textbox', { name: 'Email' }).fill('Priya@riverside.example');
  await page.getByRole('button', { name: 'Send invitation' }).click();
  await expect(priya).toHaveCount(1);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByText('Member removed')).toHaveCount(0);
  await expect(priya).toHaveCount(1);

  await page.getByRole('textbox', { name: 'Email' }).fill('JO@riverside.example');
  await page.getByRole('button', { name: 'Send invitation' }).click();
  await expect(page.getByRole('alert')).toContainText('already a member');
});

test('settings offers an invitation while there is nobody else', async ({ warmPage: page }) => {
  await gotoDocs(page, '/examples/settings');
  await show(page, 'Empty');
  await page.getByRole('button', { name: 'Invite someone' }).click();
  await expect(page.getByRole('textbox', { name: 'Email' })).toBeFocused();
});

test('settings still shows its other states once the workspace is deleted', async ({
  warmPage: page
}) => {
  await gotoDocs(page, '/examples/settings');
  await openSettings(page, 'Delete workspace');
  await page.getByRole('button', { name: 'Delete workspace' }).last().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox').fill('riverside');
  await dialog.getByRole('button', { name: 'Delete workspace' }).click();
  await expect(page.getByText('Workspace deleted')).toBeVisible();
  await show(page, 'Loading');
  await expect(page.getByText('Workspace deleted')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Delete workspace' }).last()).toBeDisabled();
  await show(page, 'Empty');
  await expect(page.getByText('Only you so far')).toBeVisible();
  await show(page, 'Filled');
  await expect(page.getByText('Workspace deleted')).toBeVisible();
});
