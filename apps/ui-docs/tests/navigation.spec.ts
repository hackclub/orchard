import { expect, test, type Page } from '@playwright/test';
import { expectAllFocusable, expectNoOverflow, gotoDocs, setScheme } from '../e2e/helpers';

const pages = ['tabs', 'table', 'page-header', 'sidebar', 'nav-item'];
const open = (page: Page, name: string) => gotoDocs(page, `/components/navigation/${name}`);
const isNarrow = (page: Page) => (page.viewportSize()?.width ?? 0) < 768;

test.beforeEach(async ({ page }, info) => {
  await setScheme(page, info.project.name.endsWith('dark') ? 'dark' : 'light');
});

for (const name of pages) {
  test(`${name}: fits and every control shows a focus ring`, async ({ page }) => {
    await open(page, name);
    await expectNoOverflow(page);
    await expectAllFocusable(page, page.locator('main'));
  });
}

test.describe('tabs', () => {
  test('arrow keys, Home and End switch tabs', async ({ page }) => {
    await open(page, 'tabs');
    const list = page.getByRole('tablist', { name: 'People' });
    const tab = (name: string | RegExp) => list.getByRole('tab', { name });
    await tab(/Members/).focus();
    await page.keyboard.press('ArrowRight');
    await expect(tab(/Invites/)).toBeFocused();
    await expect(tab(/Invites/)).toHaveAttribute('aria-selected', 'true');
    await expect(tab(/Members/)).toHaveAttribute('tabindex', '-1');
    await page.keyboard.press('End');
    await expect(tab('Roles')).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('ArrowRight');
    await expect(tab(/Members/)).toBeFocused();
    await page.keyboard.press('ArrowLeft');
    await expect(tab('Roles')).toBeFocused();
    await page.keyboard.press('Home');
    await expect(tab(/Members/)).toHaveAttribute('aria-selected', 'true');
  });

  test('a list takes one Tab stop', async ({ page }) => {
    await open(page, 'tabs');
    await page
      .getByRole('tablist', { name: 'People' })
      .getByRole('tab', { name: /Members/ })
      .focus();
    await page.keyboard.press('Tab');
    await expect(
      page.getByRole('tablist', { name: 'Time range' }).getByRole('tab', { name: '24 hours' })
    ).toBeFocused();
  });

  test('a disabled tab is skipped, cannot be opened and says why', async ({ page }) => {
    await open(page, 'tabs');
    const list = page.getByRole('tablist', { name: 'Organization' });
    const locked = list.getByRole('tab', { name: 'Single sign-on' });
    await locked.hover({ force: true });
    await expect(page.getByRole('tooltip')).toHaveText('Only owners can open this');
    await locked.click({ force: true });
    await expect(locked).toHaveAttribute('aria-selected', 'false');
    await list.getByRole('tab', { name: 'Networking' }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(list.getByRole('tab', { name: 'Billing' })).toBeFocused();
  });

  test('the open tab is scrolled into view when there are many', async ({ page }) => {
    await open(page, 'tabs');
    const list = page.getByRole('tablist', { name: 'Project, pill' });
    await list.getByRole('tab', { name: 'Overview' }).focus();
    await page.keyboard.press('End');
    await expect(list.getByRole('tab', { name: 'Danger zone' })).toBeInViewport({ ratio: 1 });
  });
});

test.describe('table', () => {
  test('header buttons sort and report the direction', async ({ page }) => {
    await open(page, 'table');
    const table = page.getByTestId('sorted');
    const names = () => table.locator('tbody tr td:first-child .text').allTextContents();
    const memory = table.getByRole('columnheader', { name: 'Memory (MB)' });
    const name = table.getByRole('columnheader', { name: 'Name' });
    await expect(memory).toHaveAttribute('aria-sort', 'descending');
    await name.getByRole('button').focus();
    await page.keyboard.press('Enter');
    await expect(name).toHaveAttribute('aria-sort', 'ascending');
    await expect(memory).toHaveAttribute('aria-sort', 'none');
    expect((await names())[0]).toBe('api');
    await page.keyboard.press('Enter');
    await expect(name).toHaveAttribute('aria-sort', 'descending');
    expect((await names())[0]).toBe('web');
    await page.keyboard.press('Enter');
    await expect(name).toHaveAttribute('aria-sort', 'none');
  });

  test('a cut off value is shown in full on hover', async ({ page }) => {
    await open(page, 'table');
    const image = page.getByTestId('sorted').getByText('flavortown/api:9f3c2ab17e4d');
    await image.hover();
    await expect(page.getByRole('tooltip')).toHaveText(
      'registry.example.com/flavortown/api:9f3c2ab17e4d'
    );
    await page.mouse.move(0, 0);
    await expect(page.getByRole('tooltip')).toBeHidden();
  });

  test('a cut off value under a row link is shown too', async ({ page }) => {
    await open(page, 'table');
    const name = page.getByTestId('actions').getByText(/^background-image/);
    await name.hover({ force: true });
    await expect(page.getByRole('tooltip')).toHaveText(
      'background-image-processing-worker-high-priority'
    );
  });

  test('row actions work without opening the row', async ({ page }) => {
    await open(page, 'table');
    const table = page.getByTestId('actions');
    await expect(table.getByRole('row', { selected: true })).toContainText('api');
    await table.getByRole('button', { name: 'Remove web' }).click();
    await expect(table.getByRole('button', { name: 'Open web' })).toHaveCount(0);
    await expect(table.getByRole('row', { selected: true })).toContainText('api');
    await table.getByRole('button', { name: 'Open cron' }).focus();
    await page.keyboard.press('Enter');
    await expect(table.getByRole('row', { selected: true })).toContainText('cron');
  });

  test('the header stays put while the rows scroll', async ({ page }) => {
    await open(page, 'table');
    const frame = page.getByTestId('scrolling').getByRole('group');
    const head = frame.locator('thead tr');
    const before = await head.boundingBox();
    await frame.evaluate((el) => (el.scrollTop = 300));
    await expect(frame.getByText('#412', { exact: true })).not.toBeInViewport();
    expect((await head.boundingBox())?.y).toBeCloseTo(before!.y, 0);
  });

  test('a wide table scrolls inside its own box when narrow', async ({ page }) => {
    test.skip(!isNarrow(page), 'fits at this width');
    await open(page, 'table');
    const frame = page.getByTestId('sorted').getByRole('group');
    expect(await frame.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
    const empty = page.getByTestId('empty');
    const box = (await empty.boundingBox())!;
    const text = (await empty.getByText('No services yet').boundingBox())!;
    expect(text.x + text.width / 2).toBeCloseTo(box.x + box.width / 2, -1);
  });
});

test.describe('page header', () => {
  test('actions move behind a button when there is no room', async ({ page }) => {
    await open(page, 'page-header');
    const header = page.getByTestId('narrow');
    const more = header.getByRole('button', { name: 'Actions' });
    const deploy = header.getByRole('button', { name: 'Deploy' });
    await expect(deploy).toBeHidden();
    await more.focus();
    await page.keyboard.press('Enter');
    await expect(header.getByRole('button', { name: 'View logs' })).toBeFocused();
    await page.keyboard.press('ArrowUp');
    await expect(deploy).toBeFocused();
    await expect(deploy).toBeInViewport({ ratio: 1 });
    await page.keyboard.press('Escape');
    await expect(deploy).toBeHidden();
    await expect(more).toBeFocused();
    await page.keyboard.press('Enter');
    await deploy.click();
    await expect(page.getByText('Deploy pressed')).toBeVisible();
    await expect(deploy).toBeHidden();
  });

  test('actions sit in the row when there is room', async ({ page }) => {
    test.skip(isNarrow(page), 'collapsed at this width');
    await open(page, 'page-header');
    const header = page.getByTestId('actions');
    await expect(header.getByRole('button', { name: 'Deploy' })).toBeVisible();
    await expect(header.getByRole('button', { name: 'Actions' })).toBeHidden();
  });
});

test.describe('sidebar', () => {
  test('arrow keys move along the items and Enter opens one', async ({ page }) => {
    await open(page, 'sidebar');
    const nav = page.getByRole('navigation', { name: 'Open example' });
    const link = (name: string | RegExp) => nav.getByRole('link', { name });
    await link('Projects').focus();
    await page.keyboard.press('ArrowDown');
    await expect(link(/^Jobs/)).toBeFocused();
    await page.keyboard.press('End');
    await expect(link(/terra/)).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(link('Projects')).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(link('Usage')).toHaveAttribute('aria-current', 'page');
    await expect(nav.locator('[aria-current]')).toHaveCount(1);
    await expect(page.getByTestId('open-open')).toHaveText('Usage');
  });

  test('the fold button collapses and expands it', async ({ page }) => {
    await open(page, 'sidebar');
    const nav = page.getByRole('navigation', { name: 'Open example' });
    await nav.getByRole('button', { name: 'Collapse sidebar' }).click();
    await expect.poll(async () => (await nav.boundingBox())!.width).toBeLessThan(72);
    const expand = nav.getByRole('button', { name: 'Expand sidebar' });
    await expect(expand).toBeFocused();
    await page.keyboard.press('Enter');
    await expect.poll(async () => (await nav.boundingBox())!.width).toBeGreaterThan(220);
  });

  test('every collapsed item has a tooltip', async ({ page }) => {
    await open(page, 'sidebar');
    const nav = page.getByRole('navigation', { name: 'Collapsed example' });
    const links = nav.getByRole('link');
    const expected = [
      'Projects',
      'Jobs, 3',
      'Usage',
      'Members',
      'Settings',
      'flavortown, Live',
      'mercury, Down',
      'background-image-processing-pipeline, Live',
      'terra, Paused'
    ];
    await expect(links).toHaveCount(expected.length);
    await links.first().focus();
    for (const [i, text] of expected.entries()) {
      if (i > 0) await page.keyboard.press('ArrowDown');
      await expect(links.nth(i)).toBeFocused();
      await expect(page.getByRole('tooltip')).toHaveText(text);
    }
    await nav.getByRole('button', { name: 'Search' }).hover();
    await expect(page.getByRole('tooltip')).toHaveText('Search');
  });

  test('the organization menu opens, closes on Escape and returns focus', async ({ page }) => {
    await open(page, 'sidebar');
    const nav = page.getByRole('navigation', { name: 'Open example' });
    const org = nav.getByRole('button', { name: /Flavortown Kitchen/ });
    await org.focus();
    await page.keyboard.press('Enter');
    await expect(nav.getByRole('button', { name: 'Switch organization' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(nav.getByRole('button', { name: 'Switch organization' })).toBeHidden();
    await expect(org).toBeFocused();
  });
});
