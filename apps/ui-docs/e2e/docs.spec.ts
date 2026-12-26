import { expect, test, type Page } from '@playwright/test';
import { gotoDocs } from './helpers';

const clipboard = (page: Page) => page.evaluate(() => navigator.clipboard.readText());
const search = (page: Page) => page.getByRole('dialog', { name: 'Search components' });

test.describe('home', () => {
  test('has a drawn preview for every component, and a tile opens its page', async ({ page }) => {
    await gotoDocs(page, '/');
    const tiles = page
      .getByRole('main')
      .getByRole('listitem')
      .filter({ has: page.locator('.canvas') });
    const hrefs = await tiles
      .locator('> a')
      .evaluateAll((all) => all.map((a) => a.getAttribute('href')));
    const documented = await page
      .locator('nav[aria-label="Documentation"] a[href^="/components/"]')
      .evaluateAll((all) => all.map((a) => a.getAttribute('href')));
    expect(hrefs).toEqual(documented);
    expect(hrefs.length).toBeGreaterThan(30);
    const blank = await tiles.evaluateAll((all) =>
      all
        .filter((tile) => {
          const drawn = tile.querySelector('.canvas > *')?.getBoundingClientRect();
          return !drawn || drawn.width < 4 || drawn.height < 4;
        })
        .map((tile) => tile.textContent?.trim())
    );
    expect(blank).toEqual([]);
    await tiles
      .filter({ has: page.getByRole('link', { name: 'Dialog', exact: true }) })
      .click({ position: { x: 20, y: 20 } });
    await expect(page).toHaveURL(/\/components\/overlays\/dialog$/);
  });

  test('the install command copies', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await gotoDocs(page, '/');
    await page.getByRole('button', { name: 'Copy install command' }).click();
    await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible();
    expect(await clipboard(page)).toBe('pnpm add @orchardlabs/ui --workspace');
  });
});

test.describe('search', () => {
  test('the shortcut opens it and Enter jumps to a component', async ({ page }) => {
    await gotoDocs(page, '/');
    await page.keyboard.press('Control+k');
    await expect(search(page).getByRole('combobox')).toBeFocused();
    await page.keyboard.type('seg');
    await expect(search(page).getByRole('option').first()).toHaveText('Segmented control');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/components\/forms\/segmented-control$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Segmented control' })).toBeVisible();
    await expect(search(page)).toBeHidden();
  });

  test('the button opens it and it lists every component', async ({ page }) => {
    await gotoDocs(page, '/');
    const tiles = await page.getByRole('main').locator('.canvas').count();
    await page.getByRole('button', { name: 'Search components' }).click();
    const listed = search(page).getByRole('option');
    await expect(listed.first()).toBeVisible();
    expect(await listed.count()).toBeGreaterThanOrEqual(tiles);
    const inset = async (name: string) => {
      const row = listed.filter({ hasText: name }).first();
      const [box, text] = [await row.boundingBox(), await row.locator('.name').boundingBox()];
      return text!.x - box!.x;
    };
    expect(await inset('Checkbox')).toBeLessThan(12);
    await page.keyboard.type('theme');
    await expect(listed.first()).toHaveText(/theme/);
    expect(await inset('theme')).toBeGreaterThan(24);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: 'Search components' })).toBeFocused();
  });

  test('it switches the theme and the accent', async ({ page }) => {
    await gotoDocs(page, '/');
    const dark = () => page.evaluate(() => document.documentElement.classList.contains('dark'));
    const before = await dark();
    await page.keyboard.press('Control+k');
    await page.keyboard.type(before ? 'light theme' : 'dark theme');
    await page.keyboard.press('Enter');
    await expect.poll(dark).toBe(!before);
    await expect(search(page)).toBeHidden();
    const accent = () =>
      page.evaluate(() =>
        getComputedStyle(document.documentElement).getPropertyValue('--accent-7')
      );
    const was = await accent();
    await page.keyboard.press('Control+k');
    await page.keyboard.type('violet');
    await page.keyboard.press('Enter');
    await expect.poll(accent).not.toBe(was);
  });
});

test.describe('component pages', () => {
  test('Code shows the example without moving the page, and copies it', async ({
    page,
    context
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await gotoDocs(page, '/components/forms/button');
    const example = page.getByRole('region', { name: 'Preview', exact: true });
    const before = await example.boundingBox();
    await expect(example.getByRole('tabpanel', { name: 'Preview demo' })).toBeVisible();
    await example.getByRole('tab', { name: 'Code' }).click();
    const code = example.getByRole('tabpanel', { name: 'Preview code' });
    await expect(code).toContainText('<Button');
    await expect(example.getByRole('tabpanel', { name: 'Preview demo' })).toBeHidden();
    expect(await example.boundingBox()).toEqual(before);
    await example.getByRole('button', { name: 'Copy code' }).click();
    await expect(example.getByRole('button', { name: 'Copied' })).toBeVisible();
    const copied = await clipboard(page);
    expect(copied).toContain("from '@orchardlabs/ui'");
    expect(copied.replace(/\s+/g, '')).toBe((await code.innerText()).replace(/\s+/g, ''));
    await example.getByRole('tab', { name: 'Preview' }).click();
    await expect(example.getByRole('tabpanel', { name: 'Preview demo' })).toBeVisible();
  });

  test('the primary button follows the accent live', async ({ page }) => {
    await gotoDocs(page, '/components/forms/button');
    const primary = page.getByRole('main').getByRole('button', { name: 'Deploy' }).first();
    const paint = () => primary.evaluate((el) => getComputedStyle(el).backgroundColor);
    const before = await paint();
    await page.getByRole('button', { name: 'Accent colour' }).click();
    await page.getByRole('button', { name: 'Accent preset Green' }).click();
    await expect.poll(paint).not.toBe(before);
  });
});

test.describe('tokens', () => {
  test('light and dark sit side by side and both follow the accent', async ({ page }) => {
    await gotoDocs(page, '/tokens');
    const read = (scheme: string, name: string) =>
      page
        .locator(`main [data-scheme=${scheme}]`)
        .first()
        .evaluate((el, prop) => {
          const probe = document.createElement('i');
          probe.style.color = `var(${prop})`;
          el.append(probe);
          const color = getComputedStyle(probe).color;
          probe.remove();
          return color;
        }, name);
    expect(await read('light', '--bg-app')).not.toBe(await read('dark', '--bg-app'));
    const light = await read('light', '--accent');
    const dark = await read('dark', '--accent');
    await page.getByRole('button', { name: 'Accent colour' }).click();
    await page.getByRole('button', { name: 'Accent preset Green' }).click();
    await expect.poll(() => read('light', '--accent')).not.toBe(light);
    await expect.poll(() => read('dark', '--accent')).not.toBe(dark);
  });

  test('the motion demo plays again on each press', async ({ page }) => {
    await gotoDocs(page, '/tokens');
    const puck = page.getByTestId('puck-dur-base');
    const x = async () => (await puck.boundingBox())!.x;
    await puck.scrollIntoViewIfNeeded();
    const start = await x();
    await page.getByRole('button', { name: 'Play motion' }).click();
    await expect.poll(x).toBeGreaterThan(start + 20);
    await page.getByRole('button', { name: 'Play motion' }).click();
    await expect.poll(x).toBeLessThan(start + 1);
  });
});

test('the mobile menu opens a page and comes back to where you are', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoDocs(page, '/');
  await page.getByRole('button', { name: 'Open navigation' }).click();
  const nav = page.getByRole('navigation', { name: 'Documentation' });
  await nav.getByRole('link', { name: 'Table', exact: true }).click();
  await expect(page).toHaveURL(/\/components\/navigation\/table$/);
  await expect(nav).toBeHidden();
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await expect(nav.locator('[aria-current=page]')).toHaveText('Table');
  await expect(nav.locator('[aria-current=page]')).toBeInViewport();
});
