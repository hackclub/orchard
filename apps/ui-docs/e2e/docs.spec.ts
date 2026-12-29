import { expect, type Locator, type Page } from '@playwright/test';
import { bothThemes, everyMode, expectNoOverflow, gotoDocs, test } from './helpers';

const clipboard = (page: Page) => page.evaluate(() => navigator.clipboard.readText());
const search = (page: Page) => page.getByRole('dialog', { name: 'Search components' });

const installTab = (page: Page) => page.getByRole('tab', { name: 'Install', exact: true }).click();

test.describe('home', () => {
  test('shows variations of every component', everyMode, async ({ warmPage: page }) => {
    await gotoDocs(page, '/components?view=all');
    const parts = page.locator('main article.part');
    const hrefs = await parts
      .locator('h3 a')
      .evaluateAll((all) => all.map((a) => a.getAttribute('href')));
    const documented = await page
      .locator('nav[aria-label="Documentation"] a[href^="/components/"]')
      .evaluateAll((all) => all.map((a) => a.getAttribute('href')));
    expect(hrefs).toEqual(documented);
    expect(hrefs.length).toBeGreaterThan(30);
    const bare = await parts.evaluateAll((all) =>
      all.filter((part) => !part.querySelector('figure, section')).map((part) => part.id)
    );
    expect(bare).toEqual([]);
  });

  test('shows the rules, and copies them all', everyMode, async ({ warmPage: page }) => {
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await gotoDocs(page, '/');
    const rules = page.getByRole('region', { name: 'Rules', exact: true });
    await expect(rules).toContainText('Highlights never touch');
    await rules.getByRole('button', { name: 'Copy rules' }).click();
    await expect(rules.getByRole('button', { name: 'Copied' })).toBeVisible();
    const copied = await clipboard(page);
    await gotoDocs(page, '/rules');
    const ids = await page
      .locator('main li[id^="R-"]')
      .evaluateAll((all) => all.map((li) => li.id));
    expect(ids.length).toBeGreaterThan(80);
    expect(ids.filter((id) => !copied.includes(`**${id}**`))).toEqual([]);
    await expectNoOverflow(page);
  });

  test('an agent can read the guide and the rules as text', async ({ request }) => {
    for (const path of ['/AGENTS.md', '/docs/rules.md']) {
      const response = await request.get(path);
      expect(response.headers()['content-type']).toContain('text/markdown');
      expect(await response.text()).toMatch(/^# /);
    }
    expect((await request.get('/docs/missing.md')).status()).toBe(404);
  });

  test('the install command copies', async ({ warmPage: page }) => {
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await gotoDocs(page, '/');
    await installTab(page);
    await page.getByRole('button', { name: 'Copy install command' }).click();
    await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible();
    expect(await clipboard(page)).toBe('pnpm add @orchardlabs/ui --workspace');
  });

  test('fits every width', everyMode, async ({ warmPage: page }) => {
    await gotoDocs(page, '/components?view=all');
    for (const width of [320, 390, 640, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      const size = await page.evaluate(() => [
        document.documentElement.scrollWidth,
        document.documentElement.clientWidth
      ]);
      expect(size[0], `${width}px`).toBeLessThanOrEqual(size[1]);
    }
  });
});

test.describe('copying', () => {
  for (const [name, stub] of [
    ['missing', undefined],
    ['refused', 'reject']
  ] as const) {
    test(`says so when the clipboard is ${name}`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await page.addInitScript((kind) => {
        const writeText = () => Promise.reject(new DOMException('Denied', 'NotAllowedError'));
        Object.defineProperty(navigator, 'clipboard', {
          value: kind ? { writeText } : undefined,
          configurable: true
        });
      }, stub);
      await gotoDocs(page, '/');
      await installTab(page);
      await page.getByRole('button', { name: 'Copy install command' }).click();
      await expect(page.getByRole('button', { name: 'Copy failed' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Copied' })).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'Copy install command' })).toBeVisible();
      expect(errors).toEqual([]);
    });
  }
});

test.describe('touch', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  const reach = (control: Locator) =>
    control.evaluate((el) => {
      const box = el.getBoundingClientRect();
      const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
      return [
        [x - 21, y],
        [x + 21, y],
        [x, y - 21],
        [x, y + 21]
      ].every(([px, py]) => el.contains(document.elementFromPoint(px, py)));
    });

  test('header, copy and accent controls take a 44px touch', everyMode, async ({ page }) => {
    await gotoDocs(page, '/');
    expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true);
    for (const control of [
      ...(await page.getByRole('banner').getByRole('button').all()),
      page.getByRole('button', { name: 'Copy prompt' })
    ])
      expect(await reach(control), await control.getAttribute('aria-label')).toBe(true);
    await page.getByRole('button', { name: 'Open navigation' }).click();
    const accent = page.getByRole('button', { name: 'Accent colour' });
    const close = page.getByRole('button', { name: 'Close navigation' });
    for (const control of [accent, close])
      await expect
        .poll(() => reach(control), { message: (await control.getAttribute('aria-label'))! })
        .toBe(true);
    await accent.click();
    const picker = page.getByRole('dialog', { name: 'Accent colour' });
    await expect(picker.getByRole('radio')).toHaveCount(5);
    for (const swatch of await picker.getByRole('radio').all())
      await expect
        .poll(() => reach(swatch), { message: (await swatch.getAttribute('aria-label'))! })
        .toBe(true);
    const slider = picker.getByRole('slider');
    await expect.poll(() => reach(slider), { message: 'Accent hue' }).toBe(true);
  });

  test('header controls sit 12px apart and menu rows are 48px', everyMode, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await gotoDocs(page, '/tokens');
    await expectNoOverflow(page);
    const boxes = await Promise.all(
      (await page.getByRole('banner').getByRole('button').all()).map((b) => b.boundingBox())
    );
    for (const [i, box] of boxes.slice(1).entries())
      expect(box!.x - boxes[i]!.x - boxes[i]!.width).toBeGreaterThanOrEqual(12);
    await page.getByRole('button', { name: 'Open navigation' }).click();
    const rows = page.getByRole('navigation', { name: 'Documentation' }).getByRole('link');
    const heights = await rows.evaluateAll((all) =>
      all.map((el) => (el as HTMLElement).offsetHeight)
    );
    expect(new Set(heights)).toEqual(new Set([48]));
  });
});

test.describe('search', () => {
  test('the shortcut opens it and Enter jumps to a component', async ({ warmPage: page }) => {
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

  test(
    'the button opens it and it lists every component',
    everyMode,
    async ({ warmPage: page }) => {
      await gotoDocs(page, '/');
      const tiles = await page
        .locator('nav[aria-label="Documentation"] a[href^="/components/"]')
        .count();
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
      const dark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
      const command = dark ? 'light theme' : 'dark theme';
      await page.keyboard.type(command);
      await expect(listed.first()).toHaveText(new RegExp(command, 'i'));
      expect(await inset(command)).toBeGreaterThan(24);
      await page.keyboard.press('Escape');
      await page.keyboard.press('Escape');
      await expect(page.getByRole('button', { name: 'Search components' })).toBeFocused();
    }
  );

  test('it switches the theme and the accent', bothThemes, async ({ warmPage: page }) => {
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
  test('Show code opens the source, and it copies', everyMode, async ({ warmPage: page }) => {
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await gotoDocs(page, '/components/forms/button');
    const example = page.getByRole('region', { name: 'Preview', exact: true });
    await example.getByRole('button', { name: /^Show code/ }).click();
    const code = example.getByRole('region', { name: 'Preview code' });
    await expect(code).toContainText('<Button');
    await example.getByRole('button', { name: 'Copy code' }).click();
    await expect(example.getByRole('button', { name: 'Copied' })).toBeVisible();
    const copied = await clipboard(page);
    expect(copied).toContain("from '@orchardlabs/ui'");
    expect(copied.replace(/\s+/g, '')).toBe((await code.innerText()).replace(/\s+/g, ''));
  });

  test('the primary button follows the accent live', bothThemes, async ({ warmPage: page }) => {
    await gotoDocs(page, '/components/forms/button');
    const primary = page.getByRole('main').getByRole('button', { name: 'Deploy' }).first();
    const paint = () => primary.evaluate((el) => getComputedStyle(el).backgroundColor);
    const before = await paint();
    await page.getByRole('button', { name: 'Accent colour' }).click();
    await page.getByRole('radio', { name: 'Green' }).click();
    await expect.poll(paint).not.toBe(before);
  });
});

test.describe('tokens', () => {
  test(
    'light and dark sit side by side and both follow the accent',
    bothThemes,
    async ({ warmPage: page }) => {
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
      await page.getByRole('radio', { name: 'Green' }).click();
      await expect.poll(() => read('light', '--accent')).not.toBe(light);
      await expect.poll(() => read('dark', '--accent')).not.toBe(dark);
    }
  );

  test('the motion demo plays again on each press', async ({ warmPage: page }) => {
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

test('the mobile menu opens a page and comes back to where you are', async ({ warmPage: page }) => {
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

test.describe('app frame', () => {
  test('opens a page at its top and goes back to where it was', async ({ warmPage: page }) => {
    await gotoDocs(page, '/components/shell/app-frame');
    const example = page.getByRole('figure', { name: 'With a sidebar' });
    const nav = example.getByRole('navigation', { name: 'Frame example' });
    const frame = example.getByRole('main');
    const top = () => frame.evaluate((el) => el.scrollTop);
    await frame.evaluate((el) => el.firstElementChild!.setAttribute('style', 'min-height: 2000px'));
    await nav.getByRole('link', { name: 'Projects' }).click();
    await frame.evaluate((el) => el.scrollTo(0, 300));
    await expect.poll(top).toBe(300);
    const moved = await page.evaluateHandle(() => ({
      done: new Promise<void>((next) =>
        addEventListener('hashchange', () => next(), { once: true })
      )
    }));
    await nav.getByRole('link', { name: 'Jobs' }).click();
    await moved.evaluate((one) => one.done);
    await expect.poll(top).toBe(0);
    await page.goBack();
    await expect.poll(top).toBe(300);
    await nav.getByRole('link', { name: 'Jobs' }).click();
    await expect.poll(top).toBe(0);
    await nav.getByRole('link', { name: 'Projects' }).click();
    await expect.poll(top).toBe(0);
    await nav.getByRole('link', { name: 'Jobs' }).click();
    await page.goBack();
    await page.waitForTimeout(200);
    expect(await top()).toBe(0);
  });
});

test.describe('table', () => {
  test('drops columns to fit, before any script runs', async ({ browser, baseURL }) => {
    const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
    const page = await context.newPage();
    const heads = page.getByTestId('stepped').locator('th:visible');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/components/navigation/table');
    await expect(heads).toHaveText(['Name', 'Memory (MB)']);
    await page.setViewportSize({ width: 1440, height: 900 });
    await expect(heads).toHaveText(['Name', 'Memory (MB)', 'Region', 'Updated']);
    await context.close();
  });

  test('drops cells a custom row marks', async ({ warmPage: page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await gotoDocs(page, '/components/navigation/table');
    const cell = page.getByTestId('stepped').locator('tbody td').first();
    await cell.evaluate((el) => {
      const own = document.createElement('td');
      own.dataset.from = 'sm';
      own.textContent = 'Own cell';
      el.after(own);
    });
    await expect(page.getByText('Own cell')).toBeHidden();
  });
});

test('a small dialog opens without a resize loop', async ({ warmPage: page }) => {
  await page.addInitScript(() => {
    addEventListener('error', (event) => (document.title += ` ${event.message}`));
  });
  await gotoDocs(page, '/components/overlays/dialog');
  await page.getByRole('button', { name: 'Delete database' }).click();
  await expect(page.getByRole('alertdialog').or(page.getByRole('dialog'))).toBeVisible();
  await page.waitForTimeout(600);
  expect(await page.title()).not.toContain('ResizeObserver');
});

test('pasting names into tags keeps the draft whole', async ({ warmPage: page }) => {
  await gotoDocs(page, '/components/pickers/tag-input');
  const tags = page.getByRole('group', { name: 'Reviewers' });
  const input = tags.getByRole('textbox');
  await input.fill('Ali');
  await input.evaluate((el) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData('text', 'ce Park, Bo Lind');
    el.dispatchEvent(
      new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true })
    );
  });
  await expect(tags.getByText('Alice Park', { exact: true })).toBeVisible();
  await expect(tags.getByText('Bo Lind', { exact: true })).toBeVisible();
});

test('a nested corner follows its parent with no gap, no unit or no radius', async ({
  warmPage: page
}) => {
  await gotoDocs(page, '/tokens');
  const corners = await page.evaluate(() => {
    const styles = {
      gap: '--concentric-radius: 18px; --concentric-gap: 6px',
      zero: '--concentric-radius: 18px; --concentric-gap: 0',
      unset: '--concentric-radius: 18px',
      noRadius: '--concentric-gap: 6px',
      neither: '',
      square: '--concentric-radius: 0; --concentric-gap: 0'
    };
    const scale = Number(
      getComputedStyle(document.documentElement).getPropertyValue('--corner-scale')
    );
    const outer = document.createElement('div');
    outer.className = 'concentric';
    outer.style.cssText = styles.gap;
    document.body.append(outer);
    const corner = (parent: Element, style: string) => {
      const surface = document.createElement('div');
      surface.className = 'concentric';
      surface.style.cssText = style;
      const child = document.createElement('div');
      child.className = 'rounded-inner';
      surface.append(child);
      parent.append(surface);
      return (
        Math.round((parseFloat(getComputedStyle(child).borderTopLeftRadius) / scale) * 100) / 100
      );
    };
    const found = Object.fromEntries(
      Object.entries(styles).map(([name, style]) => [name, corner(document.body, style)])
    );
    return { ...found, nested: corner(outer, '--concentric-radius: 12px') };
  });
  expect(corners).toEqual({
    gap: 12,
    zero: 18,
    unset: 18,
    noRadius: 18,
    neither: 24,
    square: 0,
    nested: 12
  });
});
