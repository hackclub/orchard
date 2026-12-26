import { expect, type Locator, type Page } from '@playwright/test';
import { bothThemes, everyMode, expectNoOverflow, gotoDocs, test } from './helpers';

const clipboard = (page: Page) => page.evaluate(() => navigator.clipboard.readText());
const search = (page: Page) => page.getByRole('dialog', { name: 'Search components' });

test.describe('home', () => {
  test(
    'has a drawn preview for every component, and a tile opens its page',
    everyMode,
    async ({ warmPage: page }) => {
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
    }
  );

  test('the install command copies', async ({ warmPage: page }) => {
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await gotoDocs(page, '/');
    await page.getByRole('button', { name: 'Copy install command' }).click();
    await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible();
    expect(await clipboard(page)).toBe('pnpm add @orchardlabs/ui --workspace');
  });
});

const NARROW_TO_WIDE = [320, 360, 390, 640, 768, 1024, 1440];

test.describe('home fits', () => {
  test('no preview is cut off by its tile', everyMode, async ({ warmPage: page }) => {
    await gotoDocs(page, '/');
    for (const width of NARROW_TO_WIDE) {
      await page.setViewportSize({ width, height: 900 });
      const cut = await page.locator('.canvas').evaluateAll((all) =>
        all.flatMap((canvas) => {
          const frame = canvas.getBoundingClientRect();
          const name = canvas.parentElement!.querySelector(':scope > a')!.textContent!.trim();
          const clipped = (el: Element) => {
            for (let p = el.parentElement; p && p !== canvas; p = p.parentElement)
              if (getComputedStyle(p).overflowX !== 'visible') return true;
            return false;
          };
          const draws = (el: Element) => {
            const style = getComputedStyle(el);
            return (
              !el.childElementCount ||
              parseFloat(style.borderTopWidth) > 0 ||
              style.boxShadow !== 'none' ||
              style.backgroundColor !== 'rgba(0, 0, 0, 0)'
            );
          };
          const over = [...canvas.querySelectorAll('*')].some((el) => {
            const box = el.getBoundingClientRect();
            if (box.width <= 1 || box.height <= 1 || !draws(el) || clipped(el)) return false;
            return (
              box.left < frame.left ||
              box.right > frame.right ||
              box.top < frame.top ||
              box.bottom > frame.bottom
            );
          });
          return over ? [name] : [];
        })
      );
      expect(cut, `${width}px`).toEqual([]);
      await expectNoOverflow(page);
    }
  });

  test(
    'the install command stays clear of its copy button',
    everyMode,
    async ({ warmPage: page }) => {
      await gotoDocs(page, '/');
      const button = page.getByRole('button', { name: 'Copy install command' });
      const command = page.locator('code', { hasText: 'pnpm add' });
      for (const width of NARROW_TO_WIDE) {
        await page.setViewportSize({ width, height: 900 });
        const [text, copy] = [(await command.boundingBox())!, (await button.boundingBox())!];
        expect(text.x + text.width, `${width}px`).toBeLessThanOrEqual(copy.x);
        expect(copy.x + copy.width, `${width}px`).toBeLessThan(width);
        const reach = await command.evaluate((el) => {
          el.scrollLeft = el.scrollWidth;
          const range = document.createRange();
          range.selectNodeContents(el);
          return range.getBoundingClientRect().right - el.getBoundingClientRect().right;
        });
        expect(reach, `${width}px`).toBeLessThanOrEqual(1);
      }
    }
  );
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
      page.getByRole('button', { name: 'Copy install command' })
    ])
      expect(await reach(control), await control.getAttribute('aria-label')).toBe(true);
    await page.getByRole('button', { name: 'Accent colour' }).click();
    const picker = page.getByRole('dialog', { name: 'Accent colour' });
    for (const swatch of await picker.getByRole('button', { name: 'Accent preset' }).all())
      await expect
        .poll(() => reach(swatch), { message: (await swatch.getAttribute('aria-label'))! })
        .toBe(true);
    const slider = picker.getByRole('slider');
    await expect
      .poll(async () => Math.round((await slider.boundingBox())!.height))
      .toBeGreaterThanOrEqual(44);
  });

  test('header controls sit 12px apart and menu rows are 48px', everyMode, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await gotoDocs(page, '/');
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
  test(
    'Code shows the example without moving the page, and copies it',
    everyMode,
    async ({ warmPage: page }) => {
      await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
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
    }
  );

  test('the primary button follows the accent live', bothThemes, async ({ warmPage: page }) => {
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
      await page.getByRole('button', { name: 'Accent preset Green' }).click();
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
