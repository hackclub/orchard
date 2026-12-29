import { expect, type Locator, type Page } from '@playwright/test';
import {
  ACCENT_KEY,
  bothThemes,
  bothWidths,
  everyMode,
  expectAllFocusable,
  expectNoOverflow,
  gotoDocs,
  isNarrow,
  slowly,
  test
} from './helpers';

type Frame = {
  pose: string;
  opacity: number;
  left: number;
  top: number;
  width: number;
  height: number;
};

declare global {
  interface Window {
    e2eFrames?: Promise<Frame[]>;
    e2eDone?: (el?: Element) => boolean;
  }
}

const accent = (page: Page) =>
  page.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue('--accent-7').trim()
  );

const CHECKBOX = '/components/forms/checkbox';

const NARROW = { width: 390, height: 844 };

type Part = [selector: string, pseudo?: string];

type Surface = { blur: string; alpha: number };

const surface = (page: Page, [selector, pseudo]: Part) =>
  page
    .locator(selector)
    .first()
    .evaluate((el, layer): Surface => {
      const { backdropFilter, backgroundColor } = getComputedStyle(el, layer);
      const pen = document.createElement('canvas').getContext('2d')!;
      pen.fillStyle = backgroundColor;
      pen.fillRect(0, 0, 1, 1);
      return { blur: backdropFilter, alpha: pen.getImageData(0, 0, 1, 1).data[3] / 255 };
    }, pseudo);

async function capture(page: Page, selector: string) {
  await page.evaluate((target) => {
    const frames: Frame[] = [];
    window.e2eDone = undefined;
    window.e2eFrames = new Promise((resolve) => {
      const tick = () => {
        const el = [...document.querySelectorAll(target)].find(
          (found) => found.getBoundingClientRect().width
        );
        if (el) {
          const rect = el.getBoundingClientRect();
          const { transform, scale, translate, opacity } = getComputedStyle(el);
          frames.push({
            pose: `${transform} ${scale} ${translate.replace(/^0%$/, '0px')}`,
            opacity: Number(opacity),
            left: rect.left,
            top: rect.top,
            width: rect.width,
            height: rect.height
          });
        }
        if (window.e2eDone?.(el)) resolve(frames);
        else requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }, selector);
}

async function record(
  page: Page,
  selector: string,
  act: () => Promise<unknown>,
  ms = 900,
  path?: string
) {
  await capture(page, selector);
  await act();
  return page.evaluate(
    ({ time, to }) => {
      let end = to ? 0 : performance.now() + time;
      window.e2eDone = () => {
        if (!end && location.pathname === to) end = performance.now() + time;
        return end > 0 && performance.now() >= end;
      };
      return window.e2eFrames!;
    },
    { time: ms, to: path }
  );
}

async function recordTravel(page: Page, selector: string, path: string, link: Locator) {
  await capture(page, selector);
  await link.click();
  return page.evaluate((to) => {
    window.e2eDone = (el) =>
      !!el &&
      location.pathname === to &&
      !('sharedNav' in document.documentElement.dataset) &&
      !el.closest('[data-shared-moving]');
    return window.e2eFrames!;
  }, path);
}

const poses = (frames: Frame[]) => new Set(frames.map(({ pose }) => pose)).size;

test.describe('frame', () => {
  test(
    'the sidebar and the top bar are glass, and solid when asked',
    everyMode,
    async ({ page }) => {
      if (isNarrow(page)) await page.setViewportSize(NARROW);
      await gotoDocs(page, '/');
      const parts: Part[] = isNarrow(page)
        ? [['header[data-material]']]
        : [['header[data-material]'], ['aside .top', '::before']];
      if (!isNarrow(page))
        await page.locator('aside .list').evaluate((el) => {
          el.scrollTop = 120;
        });
      await expect.poll(async () => (await surface(page, parts.at(-1)!)).blur).toContain('blur(');
      const session = await page.context().newCDPSession(page);
      for (const part of parts) {
        const { blur, alpha } = await surface(page, part);
        expect(blur, part[0]).toContain('blur(');
        expect(alpha, part[0]).toBeLessThan(1);
        expect(alpha, part[0]).toBeGreaterThan(0.5);
      }
      for (const feature of [
        { name: 'prefers-reduced-transparency', value: 'reduce' },
        { name: 'prefers-contrast', value: 'more' }
      ]) {
        await session.send('Emulation.setEmulatedMedia', { features: [feature] });
        for (const part of parts)
          expect(await surface(page, part), `${part[0]}, ${feature.name}`).toEqual({
            blur: 'none',
            alpha: 1
          });
      }
    }
  );

  test('the sidebar list scrolls under its header', async ({ warmPage: page }) => {
    await gotoDocs(page, '/');
    const list = page.locator('aside .list');
    const first = list.getByRole('link').first();
    const top = async () => (await first.boundingBox())!.y;
    expect(await top()).toBeGreaterThan(48);
    await list.evaluate((el) => el.scrollTo({ top: 64, behavior: 'instant' }));
    expect(await top()).toBeLessThan(48);
    const { alpha } = await surface(page, ['aside[data-material]']);
    expect(alpha).toBeGreaterThan(0.5);
    expect(alpha).toBeLessThan(1);
  });

  test('going straight back shows the page in the address', async ({ warmPage: page }) => {
    await gotoDocs(page, '/components/content/card');
    await page.evaluate(async () => {
      scrollTo({ top: 400, behavior: 'instant' });
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      document.querySelector<HTMLElement>('main a[href="/components/metrics/progress"]')!.click();
      while (location.pathname.endsWith('card')) await new Promise((r) => setTimeout(r));
      history.back();
    });
    await expect(page).toHaveURL(/\/content\/card$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Card');
    await page.waitForTimeout(500);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Card');
    expect(await page.evaluate(() => scrollY)).toBe(400);
  });

  test('the page scrolls under the top bar', everyMode, async ({ warmPage: page }) => {
    await gotoDocs(page, '/rules');
    await page.evaluate(() => scrollTo({ top: 600, behavior: 'instant' }));
    const bar = await page.locator('header[data-material]').boundingBox();
    expect(bar!.y).toBe(0);
    const covered = await page.locator('main li').evaluateAll((all) =>
      all.some((li) => {
        const { top, bottom } = li.getBoundingClientRect();
        return top < 48 && bottom > 0;
      })
    );
    expect(covered).toBe(true);
  });

  test('every top bar control has a name', everyMode, async ({ warmPage: page }) => {
    await gotoDocs(page, '/tokens');
    const names = await page
      .getByRole('banner')
      .locator('button:visible')
      .evaluateAll((all) =>
        all.map((el) => el.getAttribute('aria-label') ?? el.textContent!.trim())
      );
    const theme = expect.stringMatching(/^Switch to (light|dark) theme$/);
    expect(names).toEqual(
      isNarrow(page)
        ? ['Open navigation', 'Search components', 'Show alignment', 'Motion: full', theme]
        : ['Search components', 'Show alignment', 'Motion: full', theme, 'Accent colour']
    );
    const sizes = await page
      .getByRole('banner')
      .locator('button:visible:not([role=radio]), [role=radiogroup]:visible')
      .evaluateAll((all) => all.map((el) => Math.round(el.getBoundingClientRect().height)));
    expect(new Set(sizes)).toEqual(new Set([32]));
  });

  test('the menu slides in from its own side', everyMode, async ({ warmPage: page }) => {
    test.skip(!isNarrow(page), 'the sidebar is always open on a wide window');
    await page.setViewportSize(NARROW);
    await gotoDocs(page, '/tokens');
    const button = page.getByRole('button', { name: 'Open navigation' });
    const opening = () =>
      slowly(page, () => record(page, 'dialog[data-material]', () => button.click(), 3600));
    const frames = await opening();
    const [first, last] = [frames[0], frames.at(-1)!];
    expect(first.left).toBeLessThan(-last.width / 2);
    expect(Math.min(...frames.map(({ opacity }) => opacity))).toBe(1);
    for (const { top, width, height } of frames)
      expect([top, width, height].map(Math.round)).toEqual([0, 256, 844]);
    expect(last).toMatchObject({ left: 0, top: 0, width: 256, height: 844, opacity: 1 });
    expect(poses(frames)).toBeGreaterThan(4);
    await page.getByRole('button', { name: 'Close navigation' }).click();
    await expect(page.locator('dialog[data-material]')).toHaveCount(0);
    await expect(button).toBeFocused();

    await page.emulateMedia({ reducedMotion: 'reduce' });
    const calm = await opening();
    expect(calm[0].opacity).toBeLessThan(0.5);
    expect(calm.at(-1)!.opacity).toBe(1);
    expect(new Set(calm.map(({ left }) => left))).toEqual(new Set([0]));
  });

  test(
    "an example screen's menu slides in from its own side",
    everyMode,
    async ({ warmPage: page }) => {
      test.skip(!isNarrow(page), 'the sidebar is always open on a wide window');
      await page.setViewportSize({ width: 1440, height: 844 });
      await gotoDocs(page, '/screens/jobs');
      const screen = page.locator('[data-screen]');
      const side = screen.locator('aside');
      const usage = side.getByText('Usage', { exact: true });
      await side.getByRole('button', { name: 'Collapse sidebar' }).click();
      await expect.poll(async () => (await side.boundingBox())!.width).toBeLessThan(100);

      await page.setViewportSize(NARROW);
      await expect(side).toBeHidden();
      const button = screen.getByRole('button', { name: 'Open navigation' });
      const frames = await slowly(page, () =>
        record(page, '[data-screen] aside', () => button.click(), 3600)
      );
      const [first, last] = [frames[0], frames.at(-1)!];
      const stage = (await screen.boundingBox())!;
      expect(first.left).toBeLessThan(-last.width / 2);
      for (const { top, width, height, opacity } of frames)
        expect([top, width, height, opacity].map(Math.round)).toEqual([
          Math.round(stage.y),
          256,
          Math.round(stage.height),
          1
        ]);
      expect(last.left).toBe(0);
      expect(poses(frames)).toBeGreaterThan(4);
      await expect(usage).toBeVisible();
      expect((await usage.boundingBox())!.width).toBeGreaterThan(30);

      await page.keyboard.press('Escape');
      await expect(side).toBeHidden();
      await expect(button).toBeFocused();

      await button.click();
      await side.getByRole('button', { name: /YSWS/ }).click();
      await expect(page.getByRole('menuitem', { name: 'Members' })).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.getByRole('menuitem', { name: 'Members' })).toBeHidden();
      await expect(side).toBeVisible();

      await side.getByRole('button', { name: /alfd/ }).click();
      await expect(page.getByRole('menuitem', { name: 'Sign out' })).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.getByRole('menuitem', { name: 'Sign out' })).toBeHidden();

      await side.getByRole('button', { name: /^Search/ }).click();
      await expect(side).toBeHidden();
      await expect(
        page.getByRole('dialog', { name: 'Search Orchard' }).getByRole('combobox')
      ).toBeFocused();
    }
  );

  test('the highlight glides to the page you pick', async ({ warmPage: page }) => {
    await gotoDocs(page, '/?tempo=1.5');
    const nav = page.getByRole('navigation', { name: 'Documentation' });
    const link = nav.getByRole('link', { name: 'Switch', exact: true });
    const frames = await record(
      page,
      'aside nav .plate',
      () => link.click(),
      2000,
      '/components/forms/switch'
    );
    const tops = frames.map(({ top }) => top);
    const [start, end] = [tops[0], tops.at(-1)!];
    expect(tops.filter((top) => top > start + 1 && top < end - 1).length).toBeGreaterThan(3);
    const row = await link.boundingBox();
    await expect.poll(() => page.locator('aside nav .plate').boundingBox()).toEqual(row);
  });

  test('the sidebar keeps its place between pages', async ({ warmPage: page }) => {
    await gotoDocs(page, '/');
    const list = page.locator('aside nav .list');
    await list.evaluate((el) => el.scrollTo(0, 700));
    await page
      .getByRole('navigation', { name: 'Documentation' })
      .getByRole('link', { name: 'Tooltip', exact: true })
      .click();
    await expect(page.getByRole('heading', { level: 1, name: 'Tooltip' })).toBeVisible();
    expect(await list.evaluate((el) => el.scrollTop)).toBe(700);
  });

  test('On this page follows the scroll', async ({ warmPage: page }) => {
    await gotoDocs(page, '/tokens');
    const list = page.getByRole('navigation', { name: 'On this page' });
    const current = list.locator('[aria-current]');
    await expect(current).toHaveText('Colour scales');
    const box = (await list.boundingBox())!;
    expect([box.x, box.width]).toEqual([1104, 208]);
    const frames = await record(page, 'nav[aria-labelledby="on-this-page"] .marker', () =>
      list.getByRole('link', { name: 'Corners' }).click()
    );
    expect(poses(frames)).toBeGreaterThan(4);
    await expect(current).toHaveText('Corners');
    await expect(page.getByRole('heading', { name: 'Corners' })).toBeInViewport();
    await expect(page).toHaveURL(/#radius$/);
    await page.mouse.move(600, 500);
    await expect
      .poll(async () => {
        await page.mouse.wheel(0, -4000);
        return current.textContent();
      })
      .toBe('Colour scales');
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(list).toBeHidden();
  });

  test('On this page follows a scroll with no wheel, touch or key', async ({ warmPage: page }) => {
    await gotoDocs(page, '/tokens');
    const list = page.getByRole('navigation', { name: 'On this page' });
    const current = list.locator('[aria-current]');
    const jump = (top: number) =>
      page.evaluate(
        (to) =>
          new Promise<void>((done) => {
            const there = scrollY === to;
            if (!there) addEventListener('scrollend', () => done(), { once: true });
            scrollTo({ top: to, behavior: 'instant' });
            if (there) done();
          }),
        top
      );
    const pick = async (name: string) => {
      const settled = page.evaluate(
        () =>
          new Promise<void>((done) => addEventListener('scrollend', () => done(), { once: true }))
      );
      await list.getByRole('link', { name }).click();
      await settled;
      await page.waitForFunction(() => {
        const at = document.querySelector('nav [aria-current=location]')?.getAttribute('href');
        const target = at && document.getElementById(at.slice(1));
        if (!target) return false;
        const inset = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
        return Math.abs(target.getBoundingClientRect().top - inset) < 2;
      });
      await page.waitForTimeout(100);
      await expect(current).toHaveText(name);
    };
    await pick('Corners');
    await jump(0);
    await expect(current).toHaveText('Colour scales');

    await list.getByRole('link', { name: 'Colour scales' }).click();
    await jump(0);
    await pick('Corners');
    const there = await page.evaluate(() => scrollY);
    await list.getByRole('link', { name: 'Corners' }).click();
    expect(await page.evaluate(() => scrollY)).toBe(there);
    await jump(0);
    await expect(current).toHaveText('Colour scales');

    await list.getByRole('link', { name: 'Focus ring' }).click();
    await page.waitForFunction(() => scrollY > 50);
    await jump(0);
    await expect(current).toHaveText('Colour scales');
  });

  test('a short last section stays marked after its click', async ({ warmPage: page }) => {
    await gotoDocs(page, '/tokens');
    const list = page.getByRole('navigation', { name: 'On this page' });
    const current = list.locator('[aria-current]');
    const names = await list.getByRole('link').allTextContents();
    for (const name of names.slice(-2).reverse()) {
      await list.getByRole('link', { name }).click();
      await expect
        .poll(() =>
          page.evaluate(() => document.documentElement.scrollHeight - innerHeight - scrollY)
        )
        .toBeLessThan(2);
      await page.waitForTimeout(200);
      await expect(current).toHaveText(name);
    }
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    await expect(current).toHaveText(names[0]);
  });

  test('a gallery preview travels into its page', async ({ page }) => {
    const open = async () => {
      await gotoDocs(page, '/components?tempo=2');
      const tile = page.locator('.tiles > li').filter({ hasText: 'Checkbox' }).first();
      const from = (await tile.locator('.art > *').first().boundingBox())!;
      const link = tile.getByRole('link', { name: 'Checkbox' });
      const frames = await recordTravel(page, 'main .sheet--stage > *', CHECKBOX, link);
      return { from, first: frames[0], last: frames.at(-1)!, frames };
    };
    const full = await open();
    const away = Math.hypot(full.last.left - full.from.x, full.last.top - full.from.y);
    expect(away).toBeGreaterThan(60);
    expect(Math.hypot(full.first.left - full.from.x, full.first.top - full.from.y)).toBeLessThan(
      away / 3
    );
    expect(poses(full.frames)).toBeGreaterThan(4);

    await page.emulateMedia({ reducedMotion: 'reduce' });
    const still = await open();
    expect(poses(still.frames)).toBe(1);
    expect(new Set(still.frames.map(({ left, top }) => `${left} ${top}`)).size).toBe(1);
  });

  test('a gallery title travels into its page', async ({ warmPage: page }) => {
    await gotoDocs(page, '/components');
    const tile = page.locator('.tiles').getByRole('link', { name: 'Checkbox' });
    const frames = await recordTravel(page, 'main h1 span', CHECKBOX, tile);
    const title = page.getByRole('heading', { level: 1, name: 'Checkbox' }).locator('span');
    await expect.poll(async () => (await title.boundingBox())!.x).toBe(288);
    const { y } = (await title.boundingBox())!;
    expect(frames.some(({ top }) => top > y + 20)).toBe(true);
  });

  test('code takes the place of the preview and the panel follows', async ({ warmPage: page }) => {
    await gotoDocs(page, '/components/forms/button?tempo=1.5');
    const example = page.getByRole('region', { name: 'Preview', exact: true });
    const frames = await slowly(page, () =>
      record(
        page,
        'main .frame-box',
        () => example.getByRole('button', { name: /^Show code/ }).click(),
        3600
      )
    );
    expect(new Set(frames.map(({ height }) => Math.round(height))).size).toBeGreaterThan(3);
    await expect(example.getByRole('button', { name: 'Deploy app' })).toBeHidden();
    await example.getByRole('button', { name: /^Show preview/ }).click();
    await expect(example.getByRole('button', { name: 'Deploy app' })).toBeVisible();
    await expect(example.getByRole('region', { name: 'Preview code' })).toBeHidden();
  });

  test('the code switch jumps in the reduced motion setting', async ({ page }) => {
    await gotoDocs(page, '/components/forms/button');
    const flip = async (name: RegExp) => {
      const frames = await record(page, 'main .frame-box .thumb', () =>
        page
          .getByRole('region', { name: 'Preview', exact: true })
          .getByRole('button', { name })
          .click()
      );
      return new Set(frames.map(({ left }) => left)).size;
    };
    expect(await flip(/^Show code/)).toBeGreaterThan(3);
    await page.evaluate(() => document.documentElement.classList.add('motion-reduce'));
    expect(await flip(/^Show preview/)).toBe(2);
    expect(await flip(/^Show code/)).toBe(2);
  });

  test('nothing travels with reduced motion', everyMode, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    if (isNarrow(page)) {
      await page.setViewportSize(NARROW);
      await gotoDocs(page, '/');
      const open = page.getByRole('button', { name: 'Open navigation' });
      const frames = await record(page, 'dialog[data-material]', () => open.click());
      expect(poses(frames)).toBe(1);
      expect(frames[0]).toMatchObject({ left: 0, top: 0, width: 256, height: 844 });
      return;
    }
    await gotoDocs(page, '/components');
    const nav = page.getByRole('navigation', { name: 'Documentation' });
    const jump = await record(
      page,
      'aside nav .plate',
      () => nav.getByRole('link', { name: 'Motion', exact: true }).click(),
      2000,
      '/motion'
    );
    expect(poses(jump)).toBeLessThanOrEqual(2);
    await gotoDocs(page, '/components');
    const tile = page.locator('.tiles').getByRole('link', { name: 'Checkbox' });
    const title = await recordTravel(page, 'main h1 span', CHECKBOX, tile);
    expect(poses(title)).toBe(1);
  });
});

test.describe('docs shell', () => {
  test('home loads with a title', async ({ warmPage: page }) => {
    await gotoDocs(page, '/');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Orchard Design System' })
    ).toBeVisible();
  });

  test('navigation is present', bothWidths, async ({ warmPage: page }) => {
    await gotoDocs(page, '/');
    const narrow = isNarrow(page);
    if (narrow) {
      await expect(page.getByRole('navigation', { name: 'Documentation' })).toBeHidden();
      await page.getByRole('button', { name: 'Open navigation' }).click();
    }
    const nav = page.getByRole('navigation', { name: 'Documentation' });
    await expect(nav).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Introduction' })).toBeVisible();
    await nav.getByRole('link', { name: 'Tokens' }).click();
    await expect(page).toHaveURL(/\/tokens$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Tokens' })).toBeVisible();
    if (narrow) await expect(nav).toBeHidden();
  });

  test('theme toggle flips and persists', bothThemes, async ({ warmPage: page }) => {
    await gotoDocs(page, '/');
    const html = page.locator('html');
    const before = await html.evaluate((el) => el.classList.contains('dark'));
    await page.getByTestId('scheme-toggle').click();
    await expect(html).toHaveClass(before ? /^(?!.*\bdark\b)/ : /\bdark\b/);
    await page.reload();
    await page.locator('html[data-ready]:not(.font-wait)').waitFor({ state: 'attached' });
    expect(await html.evaluate((el) => el.classList.contains('dark'))).toBe(!before);
  });

  test('accent control changes and resets the accent', bothThemes, async ({ warmPage: page }) => {
    await gotoDocs(page, '/');
    const initial = await accent(page);
    await page.getByRole('button', { name: 'Accent colour' }).click();
    await page.getByRole('radio', { name: 'Blue' }).click();
    await expect.poll(() => accent(page)).not.toBe(initial);
    await page.reload();
    await page.locator('html[data-ready]:not(.font-wait)').waitFor({ state: 'attached' });
    await expect.poll(() => accent(page)).not.toBe(initial);
    expect(await page.evaluate((k) => localStorage.getItem(k), ACCENT_KEY)).not.toBeNull();
    await page.getByRole('button', { name: 'Accent colour' }).click();
    await page.getByRole('button', { name: 'Reset accent' }).click();
    await expect.poll(() => accent(page)).toBe(initial);
  });

  test(
    'shell chrome is keyboard reachable with a visible focus ring',
    everyMode,
    async ({ warmPage: page }) => {
      await gotoDocs(page, '/');
      await expectAllFocusable(page, page.getByRole('banner'));
      if (isNarrow(page)) await page.getByRole('button', { name: 'Open navigation' }).click();
      await expectAllFocusable(page, page.getByRole('navigation', { name: 'Documentation' }));
      await page.getByRole('button', { name: 'Accent colour' }).click();
      await expectAllFocusable(page, page.getByRole('dialog', { name: 'Accent colour' }));
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog', { name: 'Accent colour' })).toBeHidden();
    }
  );

  test('Escape closes the accent picker before the navigation', async ({ warmPage: page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await gotoDocs(page, '/');
    await page.getByRole('button', { name: 'Open navigation' }).click();
    const nav = page.getByRole('navigation', { name: 'Documentation' });
    const picker = page.getByRole('dialog', { name: 'Accent colour' });
    await page.getByRole('button', { name: 'Accent colour' }).click();
    await picker.getByRole('slider').focus();
    await page.keyboard.press('Escape');
    await expect(picker).toBeHidden();
    await expect(nav).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(nav).toBeHidden();
    await expect(page.getByRole('button', { name: 'Open navigation' })).toBeFocused();
  });

  test('open navigation keeps focus off the page behind it', async ({ warmPage: page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await gotoDocs(page, '/components/forms/button');
    await page.getByRole('button', { name: 'Open navigation' }).click();
    const nav = page.getByRole('navigation', { name: 'Documentation' });
    await nav.getByRole('link').last().focus();
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => !!document.activeElement?.closest('main'))).toBe(false);
    await page.setViewportSize({ width: 1024, height: 800 });
    await expect(page.locator('dialog[open]')).toHaveCount(0);
    await page
      .getByRole('button', { name: /^Show code/ })
      .first()
      .click();
  });

  test('prop descriptions are on screen', everyMode, async ({ warmPage: page }) => {
    await gotoDocs(page, '/components/forms/button');
    const box = await page
      .getByText('One primary per view. Media sits on images.')
      .filter({ visible: true })
      .boundingBox();
    expect(box!.x + box!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  });

  for (const path of [
    '/',
    '/components',
    '/components?view=all',
    '/rules',
    '/patterns',
    '/motion',
    '/tokens'
  ]) {
    test(`no overflow on ${path}`, everyMode, async ({ warmPage: page }) => {
      await gotoDocs(page, path);
      await expectNoOverflow(page);
    });
  }
});
