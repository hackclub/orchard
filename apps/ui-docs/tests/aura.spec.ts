import { expect, type Locator, type Page } from '@playwright/test';
import { bothThemes, gotoDocs, test } from '../e2e/helpers';

const executablePath = process.env.PW_CHROMIUM_PATH;

test.use({
  launchOptions: {
    args: [
      '--font-render-hinting=none',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist'
    ],
    ...(executablePath ? { executablePath } : {})
  }
});

const open = (page: Page) => gotoDocs(page, '/components/shell/aura');
const aura = (page: Page) => page.locator('main .aura').first();

const picture = (el: Locator) =>
  el.locator('canvas').evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL());

const range = (el: Locator) =>
  el.locator('canvas').evaluate((canvas: HTMLCanvasElement) => {
    const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
    const spans = [0, 1, 2].map((channel) => {
      let low = 255;
      let high = 0;
      for (let i = channel; i < data.length; i += 4) {
        low = Math.min(low, data[i]);
        high = Math.max(high, data[i]);
      }
      return high - low;
    });
    return Math.max(...spans);
  });

async function expectNoneFlat(page: Page) {
  const all = page.locator('main .aura');
  await expect(page.locator('main .aura:not(.aura--ready)')).toHaveCount(0);
  expect(await all.count()).toBeGreaterThan(6);
  for (const each of await all.all()) await expect.poll(() => range(each)).toBeGreaterThan(24);
}

async function countContexts(page: Page) {
  await page.addInitScript(() => {
    const seen = new Set<HTMLCanvasElement>();
    const get = HTMLCanvasElement.prototype.getContext;
    Object.assign(window, { webglCanvases: seen });
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      ...args: unknown[]
    ) {
      const made = Reflect.apply(get, this, args);
      if (args[0] === 'webgl2' && made) seen.add(this);
      return made;
    } as typeof get;
  });
  return () =>
    page.evaluate(() => (window as unknown as { webglCanvases: Set<unknown> }).webglCanvases.size);
}

test('every aura draws a gradient from one WebGL context', async ({ page }) => {
  const contexts = await countContexts(page);
  await open(page);
  await expectNoneFlat(page);
  expect(await contexts()).toBe(1);
});

test('an aura moves on screen and holds still off screen', async ({ page }) => {
  await open(page);
  const first = aura(page);
  await expect(first).toHaveClass(/aura--ready/);
  const shown = await picture(first);
  await expect.poll(() => picture(first)).not.toBe(shown);
  await page.locator('main .aura').last().scrollIntoViewIfNeeded();
  await expect(first).not.toBeInViewport();
  await page.waitForTimeout(300);
  const held = await picture(first);
  await page.waitForTimeout(500);
  expect(await picture(first)).toBe(held);
});

test('an aura stops in a hidden tab and carries on after', async ({ page }) => {
  await open(page);
  const first = aura(page);
  await expect(first).toHaveClass(/aura--ready/);
  const hide = (hidden: boolean) =>
    page.evaluate((on) => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => on });
      document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);
  const shown = await picture(first);
  await expect.poll(() => picture(first)).not.toBe(shown);
  await hide(true);
  const held = await picture(first);
  await page.waitForTimeout(500);
  expect(await picture(first)).toBe(held);
  await hide(false);
  await expect.poll(() => picture(first)).not.toBe(held);
});

test('an aura holds one frame with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  await expectNoneFlat(page);
  const held = await picture(aura(page));
  await page.waitForTimeout(500);
  expect(await picture(aura(page))).toBe(held);
});

test('picking a picture changes the colours', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  await expect(aura(page)).toHaveClass(/aura--ready/);
  const before = await picture(aura(page));
  await page.getByRole('radio', { name: 'Reef' }).click();
  await expect.poll(() => picture(aura(page))).not.toBe(before);
  await page.waitForTimeout(300);
  expect(await range(aura(page))).toBeGreaterThan(24);
});

test('a picture that cannot be read gives way to the colours of the name', async ({ page }) => {
  await page.route('**/screens/terra-banner.webp', (route) => route.abort());
  await open(page);
  await expect(aura(page)).toHaveClass(/aura--ready/);
  await expect.poll(() => range(aura(page))).toBeGreaterThan(24);
});

test('a picture that never arrives gives way to the colours of the name', async ({ page }) => {
  let answer = () => {};
  const waiting = new Promise<void>((done) => (answer = done));
  await page.route('**/screens/terra-banner.webp', async (route) => {
    await waiting;
    await route.continue();
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/components/shell/aura', { waitUntil: 'domcontentloaded' });
  await expect(aura(page)).toHaveClass(/aura--ready/);
  await expect.poll(() => range(aura(page))).toBeGreaterThan(24);
  const named = await picture(aura(page));
  answer();
  await expect.poll(() => picture(aura(page))).not.toBe(named);
});

test('without WebGL2 an aura is still a gradient', async ({ page }) => {
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      ...args: unknown[]
    ) {
      return args[0] === 'webgl2' ? null : Reflect.apply(get, this, args);
    } as typeof get;
  });
  await open(page);
  await expectNoneFlat(page);
});

test('the project spotlight shows a gradient when a project has no picture', async ({ page }) => {
  await gotoDocs(page, '/components/shell/project-spotlight');
  const art = page.locator('main .shelf .aura').first();
  await expect(art).toHaveClass(/aura--ready/);
  await expect.poll(() => range(art)).toBeGreaterThan(24);
});

test('an aura sits on the pressed ground, shaded only in dark', bothThemes, async ({ page }) => {
  await open(page);
  const first = aura(page);
  await expect(first).toHaveClass(/aura--ready/);
  const seen = await first.evaluate((el) => {
    const probe = document.createElement('span');
    probe.style.backgroundColor = 'var(--bg-active)';
    el.appendChild(probe);
    const ground = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return {
      dark: document.documentElement.classList.contains('dark'),
      ground,
      own: getComputedStyle(el).backgroundColor,
      cover: getComputedStyle(el, '::after').backgroundColor,
      shade: getComputedStyle(el, '::before').backgroundColor,
      canvas: getComputedStyle(el.querySelector('canvas')!).inset
    };
  });
  expect(seen.own).toBe(seen.ground);
  expect(seen.cover).toBe(seen.ground);
  expect(seen.canvas).toBe('0px');
  if (seen.dark) expect(seen.shade).not.toBe('rgba(0, 0, 0, 0)');
  else expect(seen.shade).toBe('rgba(0, 0, 0, 0)');
  await expect
    .poll(() => first.evaluate((el) => getComputedStyle(el, '::after').opacity))
    .toBe('0');
});
