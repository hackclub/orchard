import { readdirSync } from 'node:fs';
import { expect, type Page } from '@playwright/test';
import {
  bothWidths,
  everyMode,
  expectAllFocusable,
  expectNoOverflow,
  gotoDocs,
  test
} from '../e2e/helpers';

const pages = readdirSync(new URL('../src/routes/components/shell', import.meta.url), {
  withFileTypes: true
})
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);
const open = (page: Page, name: string) => gotoDocs(page, `/components/shell/${name}`);

const ownFocus = ['shelf', 'spotlight-search'];

test('every shell component has a page', () => {
  expect(pages.length).toBe(27);
});

for (const name of pages) {
  test(
    `${name}: fits and every control shows a focus ring`,
    everyMode,
    async ({ warmPage: page }) => {
      await open(page, name);
      await expectNoOverflow(page);
      if (!ownFocus.includes(name)) await expectAllFocusable(page, page.locator('main').first());
    }
  );
}

test('shelf rings the picture of the focused item', everyMode, async ({ warmPage: page }) => {
  await open(page, 'shelf');
  const tile = page.locator('main .shelf a').first();
  const ring = () =>
    tile.locator('.art').evaluate((el) => {
      const { outlineStyle, outlineWidth } = getComputedStyle(el);
      return outlineStyle === 'solid' && outlineWidth === '2px';
    });
  expect(await ring()).toBe(false);
  await page.keyboard.press('Tab');
  await tile.focus();
  await expect.poll(ring).toBe(true);
});

test('spotlight search takes typing when Tab reaches it', async ({ warmPage: page }) => {
  await open(page, 'spotlight-search');
  const floating = page.locator('[data-floating]');
  await page.locator('main button').first().focus();
  for (let i = 0; i < 5 && !(await floating.count()); i++) await page.keyboard.press('Tab');
  await expect(floating).toHaveCount(1);
  await page.keyboard.type('store');
  await expect(page.getByRole('option').first()).toBeVisible();
});

test('spotlight search finds and clears by keyboard', async ({ warmPage: page }) => {
  await open(page, 'spotlight-search');
  await page.keyboard.press('/');
  await page.keyboard.type('store');
  await expect(page.getByRole('option').first()).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('option')).toHaveCount(0);
});

test('project spotlight moves between projects with the arrow keys', async ({ warmPage: page }) => {
  await open(page, 'project-spotlight');
  const shelf = page.getByRole('region', { name: 'Recent projects' }).last();
  await shelf.getByRole('button', { name: 'Show North Pier' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(shelf.getByRole('button', { name: 'Show Riverside' })).toHaveAttribute(
    'aria-current',
    'true'
  );
});

test(
  'the last breadcrumb stays in view when names are long',
  everyMode,
  async ({ warmPage: page }) => {
    await open(page, 'breadcrumbs');
    const trail = page.getByRole('navigation', { name: 'Breadcrumb' });
    for (const nav of await trail.all()) {
      const last = nav.locator('[aria-current="page"]');
      const [box, frame] = [await last.boundingBox(), await nav.boundingBox()];
      expect(box!.width).toBeGreaterThan(24);
      expect(box!.x + box!.width).toBeLessThanOrEqual(frame!.x + frame!.width + 8);
    }
  }
);

const bars = (page: Page) => page.locator('.frame:has(nav[aria-label="Bar frame example"])');

function ground(el: Element) {
  const style = getComputedStyle(el);
  const canvas = document.createElement('canvas').getContext('2d')!;
  canvas.fillStyle = style.backgroundColor;
  canvas.fillRect(0, 0, 1, 1);
  return {
    blurred: style.backdropFilter !== 'none',
    alpha: canvas.getImageData(0, 0, 1, 1).data[3] / 255
  };
}

test('the sidebar and top bar let the page through', everyMode, async ({ warmPage: page }) => {
  await open(page, 'app-frame');
  for (const part of ['.bar', '.topbar']) {
    const { blurred, alpha } = await bars(page).locator(part).evaluate(ground);
    expect(blurred).toBe(true);
    expect(alpha).toBeLessThan(1);
    expect(alpha).toBeGreaterThan(0.5);
  }
});

for (const [name, value] of [
  ['prefers-reduced-transparency', 'reduce'],
  ['prefers-contrast', 'more']
]) {
  test(`the sidebar and top bar are solid with ${name}`, async ({ page }) => {
    const session = await page.context().newCDPSession(page);
    await session.send('Emulation.setEmulatedMedia', { features: [{ name, value }] });
    await open(page, 'app-frame');
    for (const part of ['.bar', '.topbar'])
      expect(await bars(page).locator(part).evaluate(ground)).toEqual({ blurred: false, alpha: 1 });
  });
}

test('the bars end on one line and every edge is on the grid', async ({ warmPage: page }) => {
  await open(page, 'app-frame');
  const at = await bars(page).evaluate((frame) => {
    const size = (selector: string) => frame.querySelector<HTMLElement>(selector)!;
    const bottom = (selector: string) => size(selector).getBoundingClientRect().bottom;
    return {
      lines: [bottom('.bar .top'), bottom('.topbar')],
      sizes: [
        size('.side').offsetWidth,
        size('.topbar').offsetHeight,
        size('.content').offsetLeft,
        parseFloat(getComputedStyle(size('.content .frame')).paddingLeft)
      ]
    };
  });
  expect(at.lines[0]).toBeCloseTo(at.lines[1], 1);
  expect(at.sizes.slice(0, 3)).toEqual([256, 48, 256]);
  for (const size of at.sizes) expect(size % 4).toBe(0);
});

async function widths(page: Page, frames: number) {
  return bars(page).evaluate(async (frame, count) => {
    const side = frame.querySelector<HTMLElement>('.side')!;
    const content = frame.querySelector<HTMLElement>('.content')!;
    frame.querySelector<HTMLElement>('.fold')!.click();
    const seen: number[][] = [];
    for (let i = 0; i < count; i++) {
      await new Promise(requestAnimationFrame);
      seen.push([side.offsetWidth, content.offsetLeft]);
    }
    return seen;
  }, frames);
}

test('folding the sidebar takes the page with it, frame by frame', async ({ warmPage: page }) => {
  await open(page, 'app-frame');
  const seen = await widths(page, 60);
  expect(seen.at(-1)).toEqual([52, 52]);
  for (const [side, content] of seen) expect(Math.abs(side - content)).toBeLessThanOrEqual(1);
  expect(new Set(seen.map(([side]) => side)).size).toBeGreaterThan(6);
  expect(seen[0][0]).toBeGreaterThan(200);
});

test('folding does not slide with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, 'app-frame');
  const seen = await widths(page, 6);
  expect(seen.at(-1)).toEqual([52, 52]);
  expect(new Set(seen.map(([side]) => side)).size).toBeLessThanOrEqual(2);
});

test('on a phone the sidebar slides in from the edge and gives focus back', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, 'app-frame');
  const menu = bars(page).getByRole('button', { name: 'Open navigation' });
  const side = bars(page).locator('.side');
  await menu.focus();
  const lefts = await bars(page).evaluate(async (frame) => {
    frame.querySelector<HTMLElement>('.topbar-menu')!.click();
    const seen: number[] = [];
    for (let i = 0; i < 40; i++) {
      await new Promise(requestAnimationFrame);
      const box = frame.querySelector('.side')!.getBoundingClientRect();
      seen.push(Math.round(box.left - frame.getBoundingClientRect().left));
    }
    return seen;
  });
  expect(Math.min(...lefts)).toBeLessThan(-100);
  expect(new Set(lefts).size).toBeGreaterThan(5);
  expect(Math.abs(lefts.at(-1)!)).toBeLessThanOrEqual(1);
  await expect(side.getByRole('link', { name: 'Projects' })).toBeVisible();
  await expect(side.locator('.fold')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(side).toBeHidden();
  await expect(menu).toBeFocused();
});

const lifted = (el: Element) => getComputedStyle(el).transform;

test('a focused tile lifts under its ring', async ({ warmPage: page }) => {
  await open(page, 'shelf');
  const art = page.locator('main .shelf a .art').first();
  await page.keyboard.press('Tab');
  await page.locator('main .shelf a').first().focus();
  const height = () => art.evaluate((el) => new DOMMatrix(getComputedStyle(el).transform));
  await expect.poll(async () => (await height()).a).toBeGreaterThan(1.004);
  await expect.poll(async () => (await height()).f).toBeLessThan(-1);
});

test('a focused tile stays put with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, 'shelf');
  const art = page.locator('main .shelf a .art').first();
  await page.keyboard.press('Tab');
  const before = await art.evaluate(lifted);
  await page.locator('main .shelf a').first().focus();
  await page.waitForTimeout(300);
  expect(await art.evaluate(lifted)).toBe(before);
  await expect(art).toHaveCSS('outline-style', 'solid');
});

test('search results do not move while someone types', async ({ warmPage: page }) => {
  await open(page, 'spotlight-search');
  await page.keyboard.press('/');
  await expect(page.locator('[data-floating]')).toHaveCount(1);
  await page.keyboard.type('s');
  await expect(page.getByRole('option').first()).toBeVisible();
  await page.waitForTimeout(700);
  await page.keyboard.type('t');
  const moving = await page.getByRole('option').evaluateAll(
    (rows) =>
      rows
        .flatMap((row) => row.getAnimations())
        .flatMap((one) => (one.effect as KeyframeEffect).getKeyframes())
        .filter((frame) => 'transform' in frame || 'translate' in frame).length
  );
  expect(moving).toBe(0);
});

test('breadcrumbs line up with what is under them', bothWidths, async ({ warmPage: page }) => {
  await open(page, 'breadcrumbs');
  const nav = page.getByRole('navigation', { name: 'Breadcrumb' }).first();
  const gap = await nav.evaluate(
    (el) =>
      el.querySelector('.text')!.getBoundingClientRect().left - el.getBoundingClientRect().left
  );
  expect(Math.abs(gap)).toBeLessThan(1);
});
