import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { expect, type Page } from '@playwright/test';
import { everyMode, expectAllFocusable, expectNoOverflow, gotoDocs, test } from '../e2e/helpers';

const ROOT = resolve(import.meta.dirname, '../src/routes/screens');
const SCREENS = readdirSync(ROOT, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);

const stage = (page: Page) => page.locator('[data-screen]');
const open = async (page: Page, screen: string) => {
  await gotoDocs(page, `/screens/${screen}`);
  await page.addStyleTag({
    content: '[data-screen] .backdrop { display: none }'
  });
};
const show = (page: Page, state: string) =>
  page
    .getByRole('radiogroup', { name: 'Screen state' })
    .getByRole('radio', { name: state })
    .click();

async function expectSound(page: Page) {
  await expect(page.getByRole('tooltip').filter({ visible: true })).toHaveCount(0);
  await expectNoOverflow(page);
  const controls = stage(page).locator('a[href], button:not(:disabled), input:not(:disabled)');
  if (await controls.filter({ visible: true }).count()) await expectAllFocusable(page, stage(page));
}

async function eachTab(page: Page, list: string) {
  const tabs = stage(page).getByRole('tablist', { name: list }).getByRole('tab');
  for (const tab of await tabs.all()) {
    await tab.click();
    await expect(tab).toHaveAttribute('aria-selected', 'true');
    await expectSound(page);
  }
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

test('the screens are built only from @orchardlabs/ui', () => {
  const files = readdirSync(ROOT, { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.(svelte|ts|js|css)$/.test(file) && !file.endsWith('+page.svelte'))
    .map((file) => join(ROOT, file));
  expect(SCREENS).toHaveLength(14);

  const offenders = files.flatMap((file) => {
    const source = readFileSync(file, 'utf8');
    const specifiers = [
      ...source.matchAll(/^\s*(?:import\b[^'"\n]*|\}\s*from\s*|@import\s*)['"]([^'"]+)['"]/gm)
    ].map((match) => match[1]);
    const outside = specifiers.filter((specifier) => {
      if (['@orchardlabs/ui', 'lucide-svelte', 'svelte'].includes(specifier)) return false;
      if (!specifier.startsWith('.')) return true;
      return !files.includes(resolve(dirname(file), specifier));
    });
    const styled = /^<style|<[a-zA-Z][^>]*\sstyle(?::[\w-]+)?=/m.test(source)
      ? ['its own CSS']
      : [];
    const remote = /https?:\/\/[^\s'"`]+\.(?:png|webp|jpe?g|gif|svg)/.test(source)
      ? ['a picture from another host']
      : [];
    return [...outside, ...styled, ...remote].map((what) => `${relative(ROOT, file)}: ${what}`);
  });
  expect(offenders).toEqual([]);
});

for (const screen of SCREENS) {
  test(
    `${screen} fits and is reachable by keyboard in every state`,
    everyMode,
    async ({ warmPage: page }) => {
      test.setTimeout(90_000);
      await open(page, screen);
      for (const state of ['Filled', 'Loading', 'Empty', 'Error']) {
        await show(page, state);
        await expect(
          stage(page).getByRole('heading', { level: 1 }).filter({ visible: true }).first()
        ).toBeVisible();
        await expectSound(page);
      }
    }
  );

  test(`${screen} recovers from its error and shows its code`, async ({ warmPage: page }) => {
    await open(page, screen);
    await show(page, 'Error');
    await expect(stage(page).getByRole('alert')).toContainText("Couldn't load");
    await stage(page).getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByRole('radio', { name: 'Filled' })).toBeChecked();
    await expect(stage(page).getByRole('alert').filter({ hasText: "Couldn't load" })).toHaveCount(
      0
    );
    await page.getByRole('button', { name: 'Show code' }).click();
    await expect(page.getByRole('region', { name: / source$/ })).toContainText('@orchardlabs/ui');
  });
}

test('every screen is in the sidebar and in search', async ({ warmPage: page }) => {
  await open(page, 'jobs');
  const nav = page.getByRole('navigation', { name: 'Documentation' });
  for (const screen of SCREENS) {
    await expect(nav.locator(`a[href="/screens/${screen}"]`)).toHaveCount(1);
  }
  await page.keyboard.press('Control+k');
  await page.keyboard.type('user settings');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/screens\/user-settings$/);
});

test('Show code opens the page and the shell, and each copies', async ({ warmPage: page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  const copied = () => page.evaluate(() => navigator.clipboard.readText());
  await open(page, 'jobs');
  await page.getByRole('button', { name: 'Show code' }).click();
  const code = page.getByRole('region', { name: 'Jobs code' });
  await code.getByRole('button', { name: 'Copy code' }).click();
  await expect.poll(copied).toBe(readFileSync(join(ROOT, 'jobs/Jobs.svelte'), 'utf8'));
  await code.getByRole('radio', { name: 'Shell' }).click();
  await code.getByRole('button', { name: /Copy code|Copied/ }).click();
  await expect.poll(copied).toBe(readFileSync(join(ROOT, 'Shell.svelte'), 'utf8'));
  await page.getByRole('button', { name: 'Hide code' }).click();
  await expect(stage(page)).toBeVisible();
});

test('full screen gives the page the whole window', async ({ warmPage: page }) => {
  await open(page, 'jobs');
  await page.getByRole('button', { name: 'Full screen', exact: true }).click();
  await expect
    .poll(() => stage(page).evaluate((el) => el.getBoundingClientRect().width))
    .toBe(await page.evaluate(() => document.documentElement.clientWidth));
  await page.getByRole('button', { name: 'Exit full screen' }).click();
  await expect(page.getByRole('navigation', { name: 'Documentation' })).toBeVisible();
});

test('the sidebar goes from screen to screen', async ({ warmPage: page }) => {
  await open(page, 'your-apps');
  await stage(page).getByRole('link', { name: 'Jobs' }).first().click();
  await expect(page).toHaveURL(/\/screens\/jobs$/);
  await stage(page).getByRole('link', { name: 'Usage' }).first().click();
  await expect(page).toHaveURL(/\/screens\/usage$/);
});

test(
  'your apps fits when a search finds nothing, and clears it',
  everyMode,
  async ({ warmPage: page }) => {
    await open(page, 'your-apps');
    const search = stage(page).getByRole('searchbox', { name: 'Search apps' });
    await search.fill('zzz');
    await expect(page.getByText('No apps match “zzz”')).toBeVisible();
    await expectSound(page);
    await page.getByRole('button', { name: 'Clear search' }).last().click();
    await expect(search).toHaveValue('');
    await expect(page.getByRole('article', { name: 'web' }).first()).toBeVisible();
  }
);

for (const [screen, list] of [
  ['usage', 'Usage sections'],
  ['database', 'Database sections']
]) {
  test(`${screen} fits on every tab`, everyMode, async ({ warmPage: page }) => {
    test.setTimeout(90_000);
    await open(page, screen);
    await eachTab(page, list);
  });
}

for (const [screen, ready] of [
  ['app', 'Overview'],
  ['project', 'Overview'],
  ['job', 'Overview']
]) {
  test(`${screen} fits on every tab`, everyMode, async ({ warmPage: page }) => {
    test.setTimeout(90_000);
    await open(page, screen);
    const list = stage(page)
      .getByRole('tablist')
      .filter({ has: page.getByRole('tab', { name: ready }) });
    for (const tab of await list.getByRole('tab').all()) {
      await tab.click();
      await expect(tab).toHaveAttribute('aria-selected', 'true');
      await expectSound(page);
    }
  });
}

test('project is deleted only once its name is typed', async ({ warmPage: page }) => {
  await open(page, 'project');
  await stage(page).getByRole('tab', { name: 'Settings' }).click();
  await stage(page).getByRole('button', { name: 'Delete', exact: true }).click();
  const dialog = page.getByRole('dialog');
  const confirm = dialog.getByRole('button', { name: 'Delete project' });
  await expect(confirm).toBeDisabled();
  await dialog.getByRole('textbox').fill('terra');
  const title = await dialog.getByRole('heading').textContent();
  const seen = await watchText(page, 'dialog h2');
  await confirm.click();
  await expect(dialog).toHaveCount(0);
  expect(await seen()).toEqual([title!.trim()]);
  await expect(page.getByText('This project was deleted')).toBeVisible();
});

test('project brings a removed member back', async ({ warmPage: page }) => {
  await open(page, 'project');
  await stage(page).getByRole('tab', { name: 'Members' }).click();
  const remove = stage(page).getByRole('button', { name: 'Remove Kai Nakamura' });
  await remove.click();
  await expect(remove).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(remove).toHaveCount(1);
});

test('database is deleted, and comes back', async ({ warmPage: page }) => {
  await open(page, 'database');
  await stage(page).getByRole('button', { name: 'More actions' }).click();
  await page.getByRole('menuitem', { name: 'Delete database' }).click();
  const dialog = page.getByRole('dialog', { name: 'Delete postgres' });
  const confirm = dialog.getByRole('button', { name: 'Delete database' });
  await expect(confirm).toBeDisabled();
  await dialog.getByRole('textbox').fill('postgres');
  await confirm.click();
  await expect(dialog).toHaveCount(0);
  await stage(page).getByRole('button', { name: 'Bring it back' }).click();
  await expect(stage(page).getByRole('button', { name: 'Connect' })).toBeVisible();
});

test('database console opens with its actions in place', async ({ warmPage: page }) => {
  await open(page, 'database');
  await show(page, 'Loading');
  const actions = stage(page).locator('.toolbar .tools');
  await expect(actions).toHaveCount(0);
  const seen = await page.evaluate(async () => {
    const sets = new Set<string>();
    const look = () => {
      const tools = document.querySelector('[data-screen] .toolbar .tools');
      if (!tools) return;
      const names = [...tools.querySelectorAll('button')].map(
        (el) => el.getAttribute('aria-label') ?? el.textContent!.trim()
      );
      sets.add(names.join(', '));
    };
    const watch = new MutationObserver(look);
    watch.observe(document.body, { subtree: true, childList: true });
    [...document.querySelectorAll<HTMLElement>('[role="radio"]')]
      .find((el) => el.textContent?.trim() === 'Empty')!
      .click();
    for (let frame = 0; frame < 20; frame++) {
      await new Promise(requestAnimationFrame);
      look();
    }
    watch.disconnect();
    return [...sets];
  });
  expect(seen).toHaveLength(1);
  expect(seen[0]).toContain('Download');
  expect(seen[0]).not.toContain('More');
});

test('database takes its first backup', async ({ warmPage: page }) => {
  await open(page, 'database');
  await show(page, 'Empty');
  await stage(page).getByRole('tab', { name: 'Backups' }).click();
  await stage(page).getByRole('button', { name: 'Back up now' }).first().click();
  await expect(
    stage(page)
      .getByRole('button', { name: /^More for / })
      .first()
  ).toBeVisible();
});

test('jobs creates one job when the form is submitted twice', async ({ warmPage: page }) => {
  await open(page, 'jobs');
  await stage(page).getByRole('button', { name: 'New job' }).click();
  const dialog = page.getByRole('dialog', { name: 'New job' });
  const create = dialog.getByRole('button', { name: 'Create job' });
  await create.click();
  await expect(dialog.getByRole('alert').first()).toBeVisible();
  await expect(dialog.getByRole('textbox', { name: 'Name' })).toBeFocused();
  await dialog.getByRole('textbox', { name: 'Name' }).fill('seed-library');
  await dialog.getByRole('textbox', { name: 'Command' }).fill('bin/seed');
  await expect(dialog.getByRole('alert')).toHaveCount(0);
  const seen = await watchText(page, 'dialog h2, dialog [role=alert]');
  await create.dblclick();
  await expect(dialog).toHaveCount(0);
  expect(await seen()).toEqual(['New job']);
  await expect(page.getByText('Created "seed-library"')).toHaveCount(1);
  await expect(stage(page).getByRole('button', { name: 'Actions for seed-library' })).toHaveCount(
    1
  );
});

test('members rejects a bad address and keeps one entry per person', async ({ warmPage: page }) => {
  await open(page, 'members');
  await stage(page).getByRole('button', { name: 'Invite', exact: true }).click();
  const email = page.getByRole('textbox', { name: 'Email' });
  const invite = async (address: string) => {
    await email.fill(address);
    await email.press('Enter');
  };
  const alert = page.getByRole('alert').and(page.locator(':not([inert])'));
  await invite('nobody');
  await expect(alert).toContainText('name@company.com');
  await invite('KAI@example.test');
  await expect(alert).toContainText('already a member');
  await invite('New-Hire@example.test');
  await expect(alert).toContainText('already has an invitation');
  await invite('priya@example.test');
  await expect(page.getByText('Invitation sent to priya@example.test')).toBeVisible();
  await expect(
    stage(page).getByRole('button', { name: 'Resend the invitation to priya@example.test' })
  ).toHaveCount(1);
});

test('organization settings fits in every section', everyMode, async ({ warmPage: page }) => {
  test.setTimeout(90_000);
  await open(page, 'org-settings');
  const sections = stage(page).getByRole('navigation', { name: 'Organization settings' });
  for (const name of [
    'Registry credentials',
    'Backups',
    'Status page',
    'SSO',
    'SCIM',
    'Audit log'
  ]) {
    await sections.getByRole('link', { name }).filter({ visible: true }).click();
    await expectSound(page);
  }
});

test('organization settings points at a blank name, then saves', async ({ warmPage: page }) => {
  await open(page, 'org-settings');
  await stage(page).getByRole('button', { name: 'Edit organization' }).click();
  const dialog = page.getByRole('dialog');
  const name = dialog.getByRole('textbox', { name: 'Name' });
  await name.fill('   ');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog.getByRole('alert')).toBeVisible();
  await expect(name).toBeFocused();
  await name.fill('North Pier');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(stage(page).getByRole('heading', { level: 1, name: 'North Pier' })).toBeVisible();
});

test('user settings fits in every section', everyMode, async ({ warmPage: page }) => {
  test.setTimeout(90_000);
  await open(page, 'user-settings');
  const sections = stage(page).getByRole('navigation', { name: 'Account settings sections' });
  const links = await sections.getByRole('link').all();
  expect(links).toHaveLength(8);
  for (const link of links) {
    await link.click();
    await expect(link).toHaveAttribute('aria-current', 'page');
    await expectSound(page);
  }
});

test('user settings shows a new token once', async ({ warmPage: page }) => {
  await open(page, 'user-settings');
  await stage(page).getByRole('link', { name: 'API tokens' }).click();
  await stage(page).getByRole('button', { name: 'New token' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox').first().fill('deploy key');
  await dialog.getByRole('button', { name: 'Create token' }).click();
  await expect(page.getByRole('button', { name: 'Copy the token' })).toBeVisible();
});

test('your apps shows the address when it cannot be copied', async ({ warmPage: page }) => {
  await open(page, 'your-apps');
  await page.evaluate(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error('NotAllowedError'));
  });
  const web = stage(page).getByRole('article', { name: 'web' }).first();
  await web.hover();
  await web.getByRole('button', { name: 'More actions' }).click();
  await page.getByRole('menuitem', { name: 'Copy URL' }).click();
  await expect(page.getByRole('alert', { name: 'URL not copied' })).toContainText(
    'https://something.hackclub.com'
  );
});

test('new app points at each missing field, then deploys', async ({ warmPage: page }) => {
  await open(page, 'new-app');
  const deploy = stage(page).getByRole('button', { name: 'Deploy', exact: true });
  await deploy.click();
  await expect(page.getByText('Choose a repository', { exact: true }).last()).toBeVisible();
  await expect(page.getByText('Enter an app name')).toBeVisible();
  await stage(page).getByRole('radio', { name: 'Image' }).click();
  await stage(page).getByRole('textbox', { name: 'Image' }).fill('ghcr.io/hackclub/web:1');
  const name = stage(page).getByRole('textbox', { name: 'Name', exact: true });
  await name.fill('No Spaces');
  await deploy.click();
  await expect(page.getByText('Use lowercase letters, numbers and hyphens')).toBeVisible();
  await expect(name).toBeFocused();
  await name.fill('seed-library');
  await deploy.click();
  await expect(page).toHaveURL(/\/screens\/app$/);
});

test('new app skips a missing field that is on its way out', async ({ warmPage: page }) => {
  await open(page, 'new-app');
  await stage(page).getByRole('button', { name: 'Deploy', exact: true }).click();
  await expect(page.getByText('Enter an app name')).toBeVisible();
  const leaving = await stage(page).evaluate(async (root) => {
    const press = (selector: string, name: string) =>
      [...root.querySelectorAll<HTMLElement>(selector)]
        .find((el) => el.textContent?.trim() === name)!
        .click();
    press('[role="radio"]', 'Image');
    await new Promise(requestAnimationFrame);
    const faults = root.querySelectorAll('[data-leaving] [data-fault="true"]').length;
    press('button', 'Deploy');
    return faults;
  });
  expect(leaving).toBe(1);
  await expect(stage(page).getByRole('textbox', { name: 'Image' })).toBeFocused();
});

test('sign in takes the code that was sent and no other', async ({ warmPage: page }) => {
  await open(page, 'sign-in');
  await stage(page).getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Enter the email address');
  await stage(page).getByRole('textbox', { name: 'Email' }).fill('sam@example.test');
  await stage(page).getByRole('button', { name: 'Continue', exact: true }).click();
  await stage(page).getByText('Email me a code').click();
  const code = stage(page).getByRole('textbox').first();
  await code.fill('111111');
  await expect(page.getByRole('alert')).toBeVisible();
  await code.fill('424242');
  await expect(page).toHaveURL(/\/screens\/your-apps$/);
});

const undoFromPile = (page: Page, title: string) =>
  expect(async () => {
    const pile = page.getByRole('region', { name: 'Notifications' });
    const front = pile.locator('.toast:not([data-behind], [data-exiting], [data-tucked])').last();
    const toast = pile.getByRole('group', { name: title });
    await front.hover({ timeout: 1000 });
    await expect(toast).not.toHaveAttribute('data-behind', { timeout: 500 });
    await toast.hover({ timeout: 1000 });
    await expect(toast.locator('.content')).toHaveAttribute('data-visible', { timeout: 500 });
    await toast.getByRole('button', { name: 'Undo' }).press('Enter', { timeout: 1000 });
  }).toPass({ timeout: 15_000 });

test('jobs keeps one entry when a deleted job is made again', async ({ warmPage: page }) => {
  await open(page, 'jobs');
  const actions = stage(page).getByRole('button', { name: 'Actions for nightly-sync' });
  await actions.click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  await expect(actions).toHaveCount(0);
  await stage(page).getByRole('button', { name: 'New job' }).click();
  const dialog = page.getByRole('dialog', { name: 'New job' });
  await dialog.getByRole('textbox', { name: 'Name' }).fill('nightly-sync');
  await dialog.getByRole('textbox', { name: 'Command' }).fill('bin/sync');
  await dialog.getByRole('button', { name: 'Create job' }).click();
  await expect(actions).toHaveCount(1);
  await undoFromPile(page, 'Deleted "nightly-sync"');
  await expect(page.getByText('Deleted "nightly-sync"')).toHaveCount(0);
  await expect(actions).toHaveCount(1);
  await expect(stage(page).getByText('bin/sync')).toBeVisible();
});

test('jobs accepts a name from the full view while it is empty', async ({ warmPage: page }) => {
  await open(page, 'jobs');
  await show(page, 'Empty');
  await stage(page).getByRole('button', { name: 'New job' }).last().click();
  const dialog = page.getByRole('dialog', { name: 'New job' });
  await dialog.getByRole('textbox', { name: 'Name' }).fill('weekly-digest');
  await dialog.getByRole('textbox', { name: 'Command' }).fill('bin/digest');
  await dialog.getByRole('button', { name: 'Create job' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(stage(page).getByRole('button', { name: /^Actions for / })).toHaveCount(1);
});

test('members keeps one entry when a canceled invitation is sent again', async ({
  warmPage: page
}) => {
  await open(page, 'members');
  const resend = stage(page).getByRole('button', {
    name: /^Resend the invitation to new-hire@example\.test$/i
  });
  await stage(page)
    .getByRole('button', { name: 'Cancel the invitation to new-hire@example.test' })
    .click();
  await expect(resend).toHaveCount(0);
  await stage(page).getByRole('button', { name: 'Invite', exact: true }).click();
  const email = page.getByRole('textbox', { name: 'Email' });
  await email.fill('New-Hire@example.test');
  await email.press('Enter');
  await expect(resend).toHaveCount(1);
  await undoFromPile(page, 'Invitation canceled');
  await expect(page.getByText('Invitation canceled')).toHaveCount(0);
  await expect(resend).toHaveCount(1);
});

test('members offers an invitation while there is nobody else', async ({ warmPage: page }) => {
  await open(page, 'members');
  await show(page, 'Empty');
  await stage(page)
    .getByRole('button', { name: /^Invite/ })
    .last()
    .click();
  await expect(page.getByRole('textbox', { name: 'Email' })).toBeFocused();
});

test('database backs up one at a time', async ({ warmPage: page }) => {
  await open(page, 'database');
  await stage(page).getByRole('tab', { name: 'Backups' }).click();
  const save = stage(page).getByRole('button', { name: 'Save a point' });
  const backup = page.getByRole('menuitem', { name: 'Backup' });
  await save.click();
  await backup.click();
  await save.click();
  await expect(backup).toBeDisabled();
  await expect(page.getByText('Backup finished')).toBeVisible();
  await expect(backup).toBeEnabled();
});

test('project still shows its other states once it is deleted', async ({ warmPage: page }) => {
  await open(page, 'project');
  await stage(page).getByRole('tab', { name: 'Settings' }).click();
  await stage(page).getByRole('button', { name: 'Delete', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox').fill('terra');
  await dialog.getByRole('button', { name: 'Delete project' }).click();
  const gone = page.getByText('This project was deleted');
  await expect(gone).toBeVisible();
  await show(page, 'Loading');
  await expect(gone).toHaveCount(0);
  await expect(stage(page).getByRole('status', { name: 'Loading terra' })).toBeVisible();
  await show(page, 'Filled');
  await expect(stage(page).getByRole('tab', { name: 'Overview' })).toBeVisible();
});

test('organization settings saves the sign-in page only when it changed', async ({
  warmPage: page
}) => {
  await open(page, 'org-settings');
  await stage(page).getByRole('link', { name: 'SSO' }).filter({ visible: true }).click();
  const logo = stage(page).getByRole('textbox', { name: 'Logo' });
  const form = stage(page)
    .locator('form')
    .filter({ has: page.locator('#brand-logo') });
  const save = form.getByRole('button', { name: 'Save' });
  await expect(save).toBeDisabled();
  await logo.fill('acme');
  await save.click();
  await expect(form.getByRole('alert')).toContainText('starts with https://');
  await expect(logo).toBeFocused();
  await logo.fill('https://acme.example/logo.svg');
  await save.click();
  await expect(page.getByText('Sign-in page saved')).toBeVisible();
  await expect(save).toBeDisabled();
});

for (const tab of ['overview', 'observe', 'network', 'settings'])
  test(`opening anything on the app ${tab} tab moves nothing around it`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await gotoDocs(page, `/screens/app?tab=${tab}`);
    if (tab === 'observe') await stage(page).getByRole('tab', { name: 'Errors' }).click();
    const spots = () =>
      stage(page).evaluate((root) =>
        [...root.querySelectorAll('button, a[href], h1, h2, h3, [data-surface]')]
          .filter((el) => !el.closest('[popover], dialog'))
          .map((el) => {
            const { left, top, width, height } = el.getBoundingClientRect();
            return [left, top + root.scrollTop, width, height].map(Math.round).join(' ');
          })
      );
    const openers = stage(page).locator(
      ':is(main, .content) [aria-haspopup]:visible:not([popover] *, dialog *)'
    );
    const count = Math.min(await openers.count(), 14);
    expect(count).toBeGreaterThan(0);
    for (let i = 0; i < count; i++) {
      const opener = openers.nth(i);
      await opener.scrollIntoViewIfNeeded();
      const before = await spots();
      await opener.click({ force: true });
      const float = page.locator('dialog[open], [popover]:popover-open').first();
      const name = await opener.evaluate((el) => el.ariaLabel || el.textContent!.trim());
      await expect(float, name).toBeVisible();
      expect(await spots(), name).toEqual(before);
      await page.keyboard.press('Escape');
      await expect(float).toBeHidden();
    }
  });
