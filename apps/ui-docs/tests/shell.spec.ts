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
import { cutTitles, small } from './measure';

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
      return outlineStyle === 'solid' && parseFloat(outlineWidth) >= 2;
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
  await expect(page.locator('input:focus')).toHaveCount(1);
  await page.keyboard.type('store');
  await expect(page.getByRole('option').first()).toBeVisible();
});

test('spotlight search finds and clears by keyboard', async ({ warmPage: page }) => {
  await open(page, 'spotlight-search');
  await page.keyboard.press('/');
  await expect(page.locator('input:focus')).toHaveCount(1);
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

const bars = (page: Page) =>
  page.locator('.frame:has(> .side nav[aria-label="Bar frame example"])').last();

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
    for (let i = 0; i < count || side.getAnimations().length; i++) {
      await new Promise(requestAnimationFrame);
      seen.push([side.offsetWidth, content.offsetLeft]);
    }
    return seen;
  }, frames);
}

test('folding the sidebar takes the page with it, frame by frame', async ({ slowPage: page }) => {
  await open(page, 'app-frame');
  const seen = await widths(page, 150);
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

test('on a phone the sidebar slides in from the edge and gives focus back', async ({
  slowPage: page
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, 'app-frame');
  const menu = bars(page).getByRole('button', { name: 'Open navigation' });
  const side = bars(page).locator('.side');
  await menu.focus();
  const lefts = await bars(page).evaluate(async (frame) => {
    frame.querySelector<HTMLElement>('.topbar-menu')!.click();
    const seen: number[] = [];
    const side = frame.querySelector('.side')!;
    for (let i = 0; i < 150 || side.getAnimations().length; i++) {
      await new Promise(requestAnimationFrame);
      const box = side.getBoundingClientRect();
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

test('a focused tile grows from its centre under its ring', async ({ warmPage: page }) => {
  await open(page, 'shelf');
  const art = page.locator('main .shelf a .art').first();
  await page.keyboard.press('Tab');
  await page.locator('main .shelf a').first().focus();
  await expect
    .poll(() => art.evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).a))
    .toBeGreaterThan(1.004);
  const { e, f, origin, middle, ring } = await art.evaluate((el: HTMLElement) => {
    const style = getComputedStyle(el);
    const { e, f } = new DOMMatrix(style.transform);
    return {
      e,
      f,
      origin: style.transformOrigin.split(' ').slice(0, 2).map(parseFloat),
      middle: [el.offsetWidth / 2, el.offsetHeight / 2],
      ring: parseFloat(style.outlineWidth)
    };
  });
  expect([e, f]).toEqual([0, 0]);
  expect(Math.abs(origin[0] - middle[0])).toBeLessThan(1);
  expect(Math.abs(origin[1] - middle[1])).toBeLessThan(1);
  expect(ring).toBeGreaterThan(0);
});

test('turning on reduced motion halfway through a slide stops it', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await open(page, 'project-spotlight');
  const held = () =>
    page.evaluate(() => {
      const slides = document.getAnimations().filter((one) => {
        const effect = one.effect as KeyframeEffect;
        return (
          effect.target?.matches('.art, .slide') &&
          effect
            .getKeyframes()
            .some(({ transform }) => /translateX\(-?[1-9]/.test(String(transform)))
        );
      });
      for (const slide of slides) slide.pause();
      return slides.length;
    });
  await page.locator('main .pip:not(.pip--on)').first().click();
  expect(await held()).toBeGreaterThan(0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(held).toBe(0);
});

test('a new slide still fades in with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, 'project-spotlight');
  await expect(page.locator('html')).toHaveClass(/motion-reduce/);
  const fades = await page
    .locator('main .pip:not(.pip--on)')
    .first()
    .evaluate(async (pip) => {
      (pip as HTMLElement).click();
      await new Promise((next) => requestAnimationFrame(() => requestAnimationFrame(next)));
      const art = pip.closest('section')!.querySelectorAll('.art--on');
      return [...art].flatMap((one) =>
        one.getAnimations().map(({ effect }) => {
          const frames = (effect as KeyframeEffect).getKeyframes();
          return frames.map(({ opacity, transform }) => `${opacity} ${transform}`).join(' to ');
        })
      );
    });
  expect(fades).toContain('0 none to 1 none');
});

test('search reopened while it closes is shown in full motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, 'spotlight-search');
  const html = page.locator('html');
  await expect(html).toHaveClass(/motion-reduce/);
  const field = page.locator('.layer input.field').first();
  const layer = page.locator('.layer:has(input.field)').first();
  const opacity = () => layer.evaluate((el) => Number(getComputedStyle(el).opacity));
  await field.focus();
  await expect.poll(opacity).toBe(1);
  await field.evaluate(async (el: HTMLElement) => {
    const over = el.closest('.layer')!;
    el.blur();
    while (!over.getAnimations().length) await new Promise(requestAnimationFrame);
    for (const one of over.getAnimations()) {
      one.pause();
      one.currentTime = Number(one.effect!.getComputedTiming().endTime) - 1;
    }
  });
  expect(await opacity()).toBeLessThan(0.1);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(html).not.toHaveClass(/motion-reduce/);
  await field.focus();
  await expect(layer).toHaveAttribute('data-floating', 'true');
  await expect.poll(opacity).toBe(1);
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
  await expect(page.locator('input:focus')).toHaveCount(1);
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
  const nav = page.getByRole('navigation', { name: 'Two levels' });
  const gap = await nav.evaluate(
    (el) =>
      el.querySelector('.text')!.getBoundingClientRect().left - el.getBoundingClientRect().left
  );
  expect(Math.abs(gap)).toBeLessThan(1);
});

async function openSheet(page: Page) {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, 'app-frame');
  await bars(page).getByRole('button', { name: 'Open navigation' }).click();
  const side = bars(page).locator('.side');
  await expect
    .poll(async () => {
      const [box, frame] = [await side.boundingBox(), await bars(page).boundingBox()];
      return Math.abs(box!.x - frame!.x);
    })
    .toBeLessThanOrEqual(1);
  return side;
}

test('the phone sidebar lets the page through', everyMode, async ({ warmPage: page }) => {
  const side = await openSheet(page);
  const bar = side.locator('.bar');
  await expect(bar).toHaveAttribute('data-material', 'thick');
  const { blurred, alpha } = await bar.evaluate(ground);
  expect(blurred).toBe(true);
  expect(alpha).toBeGreaterThan(0.5);
  expect(alpha).toBeLessThan(1);
  const solid = await bar.evaluate((el) => {
    const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
    const alphaOf = (color: string) => {
      canvas.clearRect(0, 0, 1, 1);
      canvas.fillStyle = color;
      canvas.fillRect(0, 0, 1, 1);
      return canvas.getImageData(0, 0, 1, 1).data[3] / 255;
    };
    const box = el.getBoundingClientRect();
    const page = el.closest('.frame')!.querySelector('.content')!;
    page.removeAttribute('inert');
    const under = document.elementsFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    const between = under.slice(
      under.indexOf(el) + 1,
      under.findIndex((one) => page.contains(one))
    );
    return {
      reaches: under.some((one) => page.contains(one)),
      solid: between
        .filter((one) => alphaOf(getComputedStyle(one).backgroundColor) > 0.95)
        .map((one) => one.className)
    };
  });
  expect(solid).toEqual({ reaches: true, solid: [] });
});

for (const [name, value] of [
  ['prefers-reduced-transparency', 'reduce'],
  ['prefers-contrast', 'more']
]) {
  test(`the phone sidebar is solid with ${name}`, async ({ page }) => {
    const session = await page.context().newCDPSession(page);
    await session.send('Emulation.setEmulatedMedia', { features: [{ name, value }] });
    const side = await openSheet(page);
    expect(await side.locator('.bar').evaluate(ground)).toEqual({ blurred: false, alpha: 1 });
  });
}

function leaveBusy(page: Page) {
  return page.getByRole('button', { name: 'Finish the check' }).evaluate(async (button) => {
    const step = button.closest('.step')!;
    const read = () => ({
      height: step.getBoundingClientRect().height,
      panes: [...step.querySelectorAll('.pane:has(> .body)')].map((el) =>
        Number(getComputedStyle(el).opacity)
      ),
      fading: [...step.querySelectorAll('.pane:has(> .body)')].filter((el) =>
        el.getAnimations().some((one) => one.playState === 'running')
      ).length
    });
    const seen = [read()];
    (button as HTMLElement).click();
    for (let i = 0; i < 150; i++) {
      await new Promise(requestAnimationFrame);
      seen.push(read());
    }
    return seen;
  });
}

test('a setup step fades and grows out of busy', async ({ slowPage: page }) => {
  await open(page, 'setup-step');
  const seen = await leaveBusy(page);
  expect(Math.max(...seen.map((one) => one.fading))).toBe(2);
  expect(new Set(seen.map((one) => one.height)).size).toBeGreaterThan(2);
  expect(seen.at(-1)!.panes).toEqual([1]);
  await expect(page.getByText('Valid for 90 days')).toBeVisible();
});

test('a setup step only fades with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, 'setup-step');
  const seen = await leaveBusy(page);
  expect(seen.at(-1)!.panes).toEqual([1]);
  expect(new Set(seen.map((one) => one.height)).size).toBeLessThanOrEqual(3);
});

test('shelf tiles move to their new place', async ({ slowPage: page }) => {
  await open(page, 'shelf');
  const lefts = await page
    .getByRole('button', { name: 'Move the first to the end' })
    .evaluate(async (button) => {
      const tile = button.closest('[data-testid]')!.querySelectorAll('.slot')[1];
      const read = () => Math.round(tile.getBoundingClientRect().left);
      const seen = [read()];
      (button as HTMLElement).click();
      for (let i = 0; i < 150; i++) {
        await new Promise(requestAnimationFrame);
        seen.push(read());
      }
      return seen;
    });
  expect(new Set(lefts).size).toBeGreaterThan(5);
});

test('long titles and the open page keep both ends', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, 'resource-header');
  expect(await cutTitles(page, 'h1.rh-name')).toBeGreaterThan(0);
  await open(page, 'breadcrumbs');
  expect(await cutTitles(page, '.crumb--current .mt')).toBeGreaterThan(0);
  await open(page, 'top-bar');
  await cutTitles(page, '.crumb--current .mt');
});

test.describe('on touch', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test('breadcrumb links take a 44px touch', async ({ page }) => {
    for (const name of ['breadcrumbs', 'top-bar']) {
      await open(page, name);
      expect(await small(page, '.crumb--link')).toEqual([]);
    }
  });
});

test('the open page sits on one line with the links before it', async ({ warmPage: page }) => {
  await open(page, 'breadcrumbs');
  const lines = await page.locator('main nav.crumbs').evaluateAll((all) =>
    all.map((nav) => {
      const baseline = (el: Element) => {
        const mark = document.createElement('span');
        mark.style.cssText = 'display:inline-block;width:0;height:0';
        el.append(mark);
        const { bottom } = mark.getBoundingClientRect();
        mark.remove();
        return bottom;
      };
      const link = baseline(nav.querySelector('.crumb--link .text')!);
      return {
        mono: nav.classList.contains('crumbs--mono'),
        off: [...nav.querySelectorAll('.crumb--current :is(.head, .end)')].map((el) =>
          Math.abs(baseline(el) - link)
        )
      };
    })
  );
  expect(new Set(lines.map((one) => one.mono)).size).toBe(2);
  for (const { off } of lines) {
    expect(off.length).toBeGreaterThan(0);
    expect(Math.max(...off)).toBeLessThan(0.1);
  }
});
