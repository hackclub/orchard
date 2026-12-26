import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { expectAllFocusable, expectNoOverflow, gotoDocs, setScheme } from '../e2e/helpers';

const ROOT = resolve(import.meta.dirname, '../src/routes/examples');
const SCREENS = ['dashboard', 'databases', 'settings'];

test.beforeEach(async ({ page }, info) => {
  await setScheme(page, info.project.name.endsWith('dark') ? 'dark' : 'light');
});

const narrow = (page: Page) => page.viewportSize()!.width < 768;

const show = (page: Page, state: string) =>
  page
    .getByRole('radiogroup', { name: 'Screen state' })
    .getByRole('radio', { name: state })
    .click();

async function expectSound(page: Page) {
  await expectNoOverflow(page);
  await expectAllFocusable(page, page.locator('main'));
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
  test(`${screen} fits and is reachable by keyboard in every state`, async ({ page }) => {
    test.setTimeout(90_000);
    await gotoDocs(page, `/examples/${screen}`);
    await expect(page.locator('main h1').filter({ visible: true }).first()).toBeVisible();
    await expectSound(page);
    for (const state of ['Loading', 'Empty', 'Error']) {
      await show(page, state);
      await expectSound(page);
    }
  });

  test(`${screen} recovers from its error`, async ({ page }) => {
    await gotoDocs(page, `/examples/${screen}`);
    await show(page, 'Error');
    await expect(page.getByRole('alert')).toContainText('did not load');
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByRole('radio', { name: 'Filled' })).toBeChecked();
    await expect(page.getByRole('alert')).toHaveCount(0);
  });
}

test('dashboard opens an app and creates one', async ({ page }) => {
  await gotoDocs(page, '/examples/dashboard');
  await page.getByRole('button', { name: 'allergen-label-generator-and-print-service' }).click();
  const sheet = page.getByRole('dialog');
  await expect(sheet).toContainText('riverside/kitchen-label-printing-tools');
  await expect(sheet.getByRole('button', { name: 'Restart app' })).toBeInViewport({ ratio: 1 });
  await expectNoOverflow(page, sheet);
  await sheet.getByRole('button', { name: 'Close' }).last().click();
  await expect(sheet).toHaveCount(0);

  await page.getByRole('button', { name: 'Create app' }).click();
  const dialog = page.getByRole('dialog', { name: 'Create app' });
  await dialog.getByRole('button', { name: 'Create app' }).click();
  await expect(dialog.getByRole('alert')).toContainText('Start with a letter');
  await expect(dialog.getByLabel('Name')).toBeFocused();
  await dialog.getByLabel('Name').fill('seed-library');
  await dialog.getByRole('button', { name: 'Create app' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'seed-library' })).toBeVisible();

  await page.getByRole('searchbox', { name: 'Search apps' }).fill('zzz');
  await expect(page.getByText('No apps match “zzz”')).toBeVisible();
  await expectSound(page);
});

test('databases shows each tab of a long name and deletes it', async ({ page }) => {
  const name = 'harvest-festival-volunteer-registration';
  await gotoDocs(page, '/examples/databases');
  await page.getByRole('button', { name }).click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
  for (const tab of ['Overview', 'Backups', 'Connect']) {
    await page.getByRole('tab', { name: tab }).click();
    await expectSound(page);
  }

  await page.getByRole('button', { name: 'More' }).click();
  await page.getByRole('menuitem', { name: 'Delete database' }).click();
  const confirm = page.getByRole('button', { name: 'Delete database' });
  await expect(confirm).toBeDisabled();
  await page.getByRole('dialog').getByRole('textbox').fill(name);
  await confirm.click();
  await expect(page.getByRole('button', { name })).toHaveCount(0);
});

test('settings shows every section and saves one', async ({ page }) => {
  test.setTimeout(90_000);
  await gotoDocs(page, '/examples/settings');
  const sections = page.locator('main').getByRole('navigation', { name: 'Settings' });
  for (const name of ['Notifications', 'Members', 'Access', 'Delete workspace', 'General']) {
    await sections.getByRole('button', { name }).click();
    await expectSound(page);
    if (narrow(page)) {
      await page.getByRole('button', { name: 'All settings' }).click();
      await expect(sections).toBeVisible();
    }
  }
  if (narrow(page)) await sections.getByRole('button', { name: 'General' }).click();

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
