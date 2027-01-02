import { readdirSync } from 'node:fs';
import { expect, type Locator, type Page } from '@playwright/test';
import {
  bothThemes,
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

const frameOfFrame = (page: Page, label: string) =>
  page.locator(`.frame:has(> .side nav[aria-label="${label}"])`).last();

async function scrolledBars(page: Page) {
  await open(page, 'app-frame');
  const frame = frameOfFrame(page, 'Bar frame example');
  expect(await frame.locator('.topbar').evaluate(ground)).toEqual({ blurred: false, alpha: 0 });
  await expect(frame.locator('.topbar')).not.toHaveAttribute('data-material');
  await frame.locator(':scope > .content').evaluate((el) => {
    (el as HTMLElement).style.paddingBottom = '100vh';
    el.scrollTo(0, 40);
  });
  await expect(frame.locator('.topbar')).toHaveClass(/topbar--raised/);
  await expect(frame.locator('.topbar')).toHaveAttribute('data-material', 'chrome');
  await expect
    .poll(async () => (await frame.locator('.topbar').evaluate(ground)).alpha)
    .toBeGreaterThan(0.5);
  return frame;
}

test(
  'the sidebar and a scrolled top bar let the page through',
  everyMode,
  async ({ warmPage: page }) => {
    const frame = await scrolledBars(page);
    for (const part of ['.bar', '.topbar']) {
      const { blurred, alpha } = await frame.locator(part).evaluate(ground);
      expect(blurred).toBe(true);
      expect(alpha).toBeLessThan(1);
      expect(alpha).toBeGreaterThan(0.5);
    }
  }
);

for (const [name, value] of [
  ['prefers-reduced-transparency', 'reduce'],
  ['prefers-contrast', 'more']
]) {
  test(`the sidebar and a scrolled top bar are solid with ${name}`, async ({ page }) => {
    const session = await page.context().newCDPSession(page);
    await session.send('Emulation.setEmulatedMedia', { features: [{ name, value }] });
    const frame = await scrolledBars(page);
    expect(await frame.locator('.topbar').evaluate(ground)).toEqual({ blurred: false, alpha: 1 });
    expect(await frame.locator('.bar').evaluate(ground)).toEqual({ blurred: false, alpha: 1 });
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

const lookFrame = (part: Locator, props: string[]) =>
  part.evaluate((el, names) => {
    const style = getComputedStyle(el);
    return Object.fromEntries(names.map((name) => [name, style.getPropertyValue(name)]));
  }, props);

const alphaFrame = (part: Locator) =>
  part.evaluate((el) => {
    const canvas = document.createElement('canvas').getContext('2d')!;
    canvas.fillStyle = getComputedStyle(el).backgroundColor;
    canvas.fillRect(0, 0, 1, 1);
    return canvas.getImageData(0, 0, 1, 1).data[3] / 255;
  });

test('the frame floats its sidebar and runs the page to the edge', async ({ warmPage: page }) => {
  await open(page, 'app-frame');
  const frame = frameOfFrame(page, 'Frame example');
  expect(await lookFrame(frame, ['padding', 'column-gap'])).toEqual({
    padding: '10px',
    'column-gap': '12px'
  });
  const at = await frame.evaluate((el) => {
    const frame = el as HTMLElement;
    const side = frame.querySelector<HTMLElement>(':scope > .side')!;
    const content = frame.querySelector<HTMLElement>(':scope > .content')!;
    return {
      side: [side.offsetLeft, side.offsetTop, side.offsetWidth],
      bottom: frame.clientHeight - side.offsetTop - side.offsetHeight,
      content: [content.offsetLeft, content.offsetTop],
      end: frame.clientWidth - content.offsetLeft - content.offsetWidth,
      tall: frame.clientHeight - content.offsetHeight,
      radius: getComputedStyle(content).borderRadius
    };
  });
  expect(at.side).toEqual([10, 10, 256]);
  expect(at.bottom).toBe(10);
  expect(at.content).toEqual([278, 0]);
  expect(at.end).toBe(0);
  expect(at.tall).toBe(0);
  expect(at.radius).toBe('0px');
});

test('a collapsed frame keeps the same edge around its rail', async ({ warmPage: page }) => {
  await open(page, 'app-frame');
  const at = await frameOfFrame(page, 'Collapsed frame example').evaluate((frame) => {
    const side = frame.querySelector<HTMLElement>(':scope > .side')!;
    const content = frame.querySelector<HTMLElement>(':scope > .content')!;
    return [side.offsetLeft, side.offsetWidth, content.offsetLeft];
  });
  expect(at).toEqual([10, 52, 74]);
});

test(
  'the top bar is a square 44px strip with no ground at rest',
  bothThemes,
  async ({ warmPage: page }) => {
    await open(page, 'top-bar');
    const bar = page.locator('.topbar:not(.topbar--raised)').first();
    expect(
      await lookFrame(bar, [
        'height',
        'padding',
        'margin',
        'border-radius',
        'box-shadow',
        'backdrop-filter',
        'column-gap'
      ])
    ).toEqual({
      height: '44px',
      padding: '0px 4px',
      margin: '0px',
      'border-radius': '0px',
      'box-shadow': 'none',
      'backdrop-filter': 'none',
      'column-gap': '4px'
    });
    expect(await alphaFrame(bar)).toBe(0);
  }
);

test(
  'a scrolled top bar turns to glass over a hairline',
  bothThemes,
  async ({ warmPage: page }) => {
    await open(page, 'top-bar');
    const bar = page.locator('.topbar.topbar--raised').first();
    const style = await lookFrame(bar, [
      'backdrop-filter',
      'box-shadow',
      'border-radius',
      'height'
    ]);
    expect(style['backdrop-filter']).toContain('blur(');
    expect(style['box-shadow']).toMatch(/ 0px (0\.5|1)px 0px 0px$/);
    expect(style['border-radius']).toBe('0px');
    expect(style.height).toBe('44px');
    const ground = await alphaFrame(bar);
    expect(ground).toBeGreaterThan(0.5);
    expect(ground).toBeLessThan(1);
  }
);

test(
  'top bar buttons are bare 44px marks in the accent',
  bothThemes,
  async ({ warmPage: page }) => {
    await open(page, 'top-bar');
    const bar = page.locator('.topbar').first();
    const accent = await bar.evaluate((el) => {
      const probe = el.appendChild(document.createElement('i'));
      probe.style.color = 'var(--accent)';
      const color = getComputedStyle(probe).color;
      probe.remove();
      return color;
    });
    for (const button of await bar.locator('.topbar-btn').all()) {
      expect(await lookFrame(button, ['width', 'height', 'color', 'box-shadow'])).toEqual({
        width: '44px',
        height: '44px',
        color: accent,
        'box-shadow': 'none'
      });
      expect(await alphaFrame(button)).toBe(0);
      expect(await button.locator('svg').evaluate((svg) => svg.getBoundingClientRect().width)).toBe(
        19
      );
    }
  }
);

test('the top bar names the organization in the middle once scrolled', async ({
  warmPage: page
}) => {
  await open(page, 'top-bar');
  const rest = page.locator('.topbar:not(.topbar--raised)').first();
  const raised = page.locator('.topbar.topbar--raised').first();
  expect(await lookFrame(rest.locator('.topbar-title'), ['opacity'])).toEqual({ opacity: '0' });
  await expect(rest.locator('.topbar-title')).toHaveAttribute('aria-hidden', 'true');
  const title = raised.locator('.topbar-title');
  await expect(title).toHaveCSS('opacity', '1');
  await expect(title).toHaveAttribute('aria-hidden', 'false');
  const [box, frame] = [await title.boundingBox(), await raised.boundingBox()];
  expect(box!.x + box!.width / 2).toBeCloseTo(frame!.x + frame!.width / 2, 0);
  expect(await lookFrame(raised.locator('.topbar-org-avatar'), ['width', 'height'])).toEqual({
    width: '20px',
    height: '20px'
  });
  expect(
    await lookFrame(raised.locator('.topbar-org-name'), ['font-size', 'line-height', 'font-weight'])
  ).toEqual({ 'font-size': '15px', 'line-height': '20px', 'font-weight': '650' });
});

test('a top bar too narrow for the trail shows only where you are', async ({ warmPage: page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await open(page, 'top-bar');
  const trail = page.getByRole('navigation', { name: 'Top bar example' });
  const place = page.locator('.topbar-place').filter({ has: trail });
  expect((await place.boundingBox())!.width).toBeLessThan(112);
  await expect(trail.locator('.crumb--link')).toBeHidden();
  await expect(trail.locator('.sep')).toBeHidden();
  const head = trail.locator('.crumb--current .head');
  await expect(head).toHaveText('storefront');
  expect(await head.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  await page.setViewportSize({ width: 390, height: 800 });
  await expect(trail.locator('.crumb--link')).toBeVisible();
  expect(
    await trail.locator('.crumb--link .text').evaluate((el) => el.clientWidth)
  ).toBeGreaterThanOrEqual(20);
});

test('breadcrumbs keep 6px of room and a 14px arrow', async ({ warmPage: page }) => {
  await open(page, 'breadcrumbs');
  const trail = page.getByRole('navigation', { name: 'Breadcrumb' }).first();
  const link = trail.locator('.crumb--link').first();
  expect(
    await lookFrame(link, [
      'height',
      'padding',
      'margin-left',
      'column-gap',
      'font-size',
      'font-weight'
    ])
  ).toEqual({
    height: '28px',
    padding: '0px 6px',
    'margin-left': '-6px',
    'column-gap': '6px',
    'font-size': '14px',
    'font-weight': '450'
  });
  const sep = trail.locator('.sep').first();
  expect(await lookFrame(sep, ['margin', 'opacity'])).toEqual({
    margin: '0px 2px',
    opacity: '1'
  });
  expect(await sep.locator('svg').evaluate((svg) => getComputedStyle(svg).width)).toBe('14px');
  expect(await lookFrame(trail.locator('.crumb--current'), ['font-weight', 'padding'])).toEqual({
    'font-weight': '550',
    padding: '0px 6px'
  });
  const glyph = page.locator('nav .crumb > svg').first();
  expect(await glyph.evaluate((svg) => getComputedStyle(svg).width)).toBe('14px');
});

test('a page keeps 32px gutters, a 24px gap under its title and a centred measure', async ({
  warmPage: page
}) => {
  await open(page, 'page');
  const frame = page.locator('[data-stage] .frame').first();
  expect(await lookFrame(frame, ['padding', 'max-width'])).toEqual({
    padding: '32px 32px 64px',
    'max-width': '1088px'
  });
  expect(await lookFrame(frame.locator('.head'), ['margin-bottom', 'column-gap'])).toEqual({
    'margin-bottom': '24px',
    'column-gap': '16px'
  });
  expect(
    await lookFrame(frame.locator('.title'), ['font-size', 'line-height', 'font-weight'])
  ).toEqual({
    'font-size': '32px',
    'line-height': '38px',
    'font-weight': '650'
  });
  expect(await lookFrame(frame.locator('.desc'), ['font-size', 'line-height'])).toEqual({
    'font-size': '15px',
    'line-height': '22px'
  });
  const narrow = page.locator('[data-stage] .frame--narrow').first();
  const sides = await narrow.evaluate((el) => {
    const style = getComputedStyle(el);
    return [style.marginLeft, style.marginRight, style.maxWidth];
  });
  expect(sides[0]).toBe(sides[1]);
  expect(sides[2]).toBe('768px');
});

test('a page aside sticks 32px under the top', async ({ warmPage: page }) => {
  await open(page, 'page');
  const aside = page.locator('[data-stage] .aside').first();
  expect(await lookFrame(aside, ['position', 'top', 'row-gap'])).toEqual({
    position: 'sticky',
    top: '32px',
    'row-gap': '24px'
  });
});

const specimenHeader = (page: Page, label: string) =>
  page.locator('figure[data-specimen]').filter({
    has: page.locator('figcaption', { hasText: new RegExp(`^${label}$`, 'i') })
  });
const lookHeader = (at: Locator, ...names: string[]) =>
  at.first().evaluate((el, props) => {
    const style = getComputedStyle(el);
    return props.map((name) => style.getPropertyValue(name));
  }, names);
const tokenShadowHeader = (page: Page, token: string) =>
  page.evaluate((name) => {
    const probe = document.body.appendChild(document.createElement('div'));
    probe.style.boxShadow = `var(${name})`;
    const shadow = getComputedStyle(probe).boxShadow;
    probe.remove();
    return shadow;
  }, token);

test('a resource header with an icon has an even 12px inset and a 20px gap', async ({
  warmPage: page
}) => {
  await gotoDocs(page, '/components/shell/resource-header');
  const header = specimenHeader(page, 'Everything').locator('.rh');
  expect(await lookHeader(header, 'padding', 'column-gap')).toEqual(['12px', '20px']);
  expect(
    await lookHeader(header.locator('.rh-facts'), 'padding-top', 'row-gap', 'column-gap')
  ).toEqual(['6px', '8px', '24px']);
  expect(await lookHeader(header, 'box-shadow')).toEqual([
    await tokenShadowHeader(page, '--shadow-raised')
  ]);
});

test('a resource header without an icon insets its name 24px and its facts 12px', async ({
  warmPage: page
}) => {
  await gotoDocs(page, '/components/shell/resource-header');
  const header = specimenHeader(page, 'No icon').locator('.rh');
  expect(await lookHeader(header, 'padding')).toEqual(['12px']);
  expect(await lookHeader(header.locator('.rh-main'), 'padding')).toEqual(['0px 0px 8px 12px']);
  const box = (await header.boundingBox())!;
  const name = (await header.locator('.rh-name').boundingBox())!;
  const facts = (await header.locator('.rh-facts').boundingBox())!;
  expect(name.x - box.x).toBeCloseTo(24, 0);
  expect(box.y + box.height - (facts.y + facts.height)).toBeCloseTo(20, 0);
  expect(
    await lookHeader(header.locator('.rh-facts'), 'padding-top', 'font-size', 'line-height')
  ).toEqual(['12px', '13px', '18px']);
});

test('a resource header with buttons and no icon says its uneven inset is meant', async ({
  warmPage: page
}) => {
  await gotoDocs(page, '/components/shell/resource-header');
  const header = specimenHeader(page, 'No icon, with buttons').locator('.rh');
  await expect(header).toHaveAttribute('data-asymmetric', '');
  const box = (await header.boundingBox())!;
  const actions = (await header.locator('.rh-actions').boundingBox())!;
  const facts = (await header.locator('.rh-facts').boundingBox())!;
  expect(actions.y - box.y).toBeCloseTo(12, 0);
  expect(box.x + box.width - (actions.x + actions.width)).toBeCloseTo(12, 0);
  expect(box.y + box.height - (facts.y + facts.height)).toBeCloseTo(20, 0);
  for (const label of ['Everything', 'No icon'])
    await expect(specimenHeader(page, label).locator('.rh')).not.toHaveAttribute('data-asymmetric');
});

test('a resource header sets its name in the first title size, semibold', async ({
  warmPage: page
}) => {
  await gotoDocs(page, '/components/shell/resource-header');
  const header = specimenHeader(page, 'Everything').locator('.rh');
  expect(
    await lookHeader(header.locator('.rh-name'), 'font-size', 'line-height', 'font-weight')
  ).toEqual(['24px', '30px', '650']);
  expect(await lookHeader(header.locator('.rh-identity'), 'flex-basis', 'column-gap')).toEqual([
    '256px',
    '12px'
  ]);
  const name = (await header.locator('.rh-name').boundingBox())!;
  const badge = (await header.locator('.rh-identity > :nth-child(2)').boundingBox())!;
  const actions = (await header.locator('.rh-actions').boundingBox())!;
  const box = (await header.boundingBox())!;
  expect(badge.x - (name.x + name.width)).toBeCloseTo(12, 0);
  expect(box.x + box.width - (actions.x + actions.width)).toBeCloseTo(12, 0);
  expect(await lookHeader(header.locator('.rh-actions'), 'column-gap')).toEqual(['8px']);
});

test('on a phone a short button sits beside the name and a long row wraps under it', async ({
  warmPage: page
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoDocs(page, '/components/shell/resource-header');
  const rows = async (label: string) => {
    const header = specimenHeader(page, label).locator('.rh');
    const name = (await header.locator('.rh-name').boundingBox())!;
    const actions = (await header.locator('.rh-actions').boundingBox())!;
    const box = (await header.boundingBox())!;
    return { name, actions, box };
  };
  const short = await rows('One short button');
  expect(short.actions.y).toBeLessThan(short.name.y + short.name.height);
  expect(short.actions.x).toBeGreaterThan(short.name.x + short.name.width);
  expect(
    short.box.x + short.box.width - (short.actions.x + short.actions.width)
  ).toBeGreaterThanOrEqual(12);
  const long = await rows('Several buttons');
  expect(long.actions.y).toBeGreaterThanOrEqual(long.name.y + long.name.height);
  expect(long.actions.x + long.actions.width).toBeLessThanOrEqual(long.box.x + long.box.width);
  expect(
    await lookHeader(specimenHeader(page, 'Several buttons').locator('.rh-identity'), 'flex-basis')
  ).toEqual(['auto']);
});

test('a product poster is 128px with a 28px gap and a soft deep shadow', async ({
  warmPage: page
}) => {
  await gotoDocs(page, '/components/shell/product-header');
  const header = specimenHeader(page, 'Poster').locator('.product');
  expect(await lookHeader(header, 'column-gap')).toEqual(['28px']);
  expect(await lookHeader(header.locator('.poster'), 'width', 'height')).toEqual([
    '128px',
    '128px'
  ]);
  expect(await lookHeader(header.locator('.poster-img'), 'box-shadow')).toEqual([
    await tokenShadowHeader(page, '--shadow-glass')
  ]);
  const letter = specimenHeader(page, 'No picture').locator('.letter');
  expect(await lookHeader(letter, 'font-size', 'font-weight')).toEqual(['48px', '650']);
});

test('a product header stacks its text 6px apart with buttons 14px below', async ({
  warmPage: page
}) => {
  await gotoDocs(page, '/components/shell/product-header');
  const header = specimenHeader(page, 'Poster').locator('.product');
  expect(await lookHeader(header.locator('.copy'), 'row-gap')).toEqual(['6px']);
  expect(
    await lookHeader(header.locator('.title'), 'font-size', 'line-height', 'font-weight')
  ).toEqual(['24px', '30px', '650']);
  expect(
    await lookHeader(header.locator('.description'), 'max-width', 'font-size', 'line-height')
  ).toEqual(['640px', '15px', '20px']);
  expect(await lookHeader(header.locator('.meta'), 'margin-top', 'column-gap')).toEqual([
    '4px',
    '8px'
  ]);
  expect(await lookHeader(header.locator('.actions'), 'margin-top', 'column-gap')).toEqual([
    '14px',
    '8px'
  ]);
});

const specimenProject = (page: Page, label: string) =>
  page.locator('figure[data-specimen]').filter({
    has: page.locator('figcaption', { hasText: new RegExp(`^${label}$`, 'i') })
  });
const lookProject = (at: Locator, ...names: string[]) =>
  at.first().evaluate((el, props) => {
    const style = getComputedStyle(el);
    return props.map((name) => style.getPropertyValue(name));
  }, names);
const resolvedProject = (page: Page, property: string, value: string) =>
  page.evaluate(
    ([name, text]) => {
      const probe = document.body.appendChild(document.createElement('div'));
      probe.style.setProperty(name, text);
      const found = getComputedStyle(probe).getPropertyValue(name);
      probe.remove();
      return found;
    },
    [property, value]
  );
const boxProject = async (at: Locator) => (await at.first().boundingBox())!;
const pxProject = (value: string) => Math.round(parseFloat(value) * 100) / 100;

test('project spotlight has the height, glass shadow and rim it has on main', async ({
  warmPage: page
}) => {
  await gotoDocs(page, '/components/shell/project-spotlight');
  const large = specimenProject(page, 'Several projects').getByRole('region');
  const medium = specimenProject(page, 'One project, medium').getByRole('region');
  const banner = specimenProject(page, 'Banner').getByRole('region');
  expect((await boxProject(large)).height).toBe(352);
  expect((await boxProject(medium)).height).toBe(248);
  expect((await boxProject(banner)).height).toBe(144);
  const glass = await resolvedProject(page, 'box-shadow', 'var(--shadow-glass)');
  for (const shelf of [large, medium, banner])
    expect(await lookProject(shelf, 'box-shadow')).toEqual([glass]);
  const rim = await large.evaluate((el) => {
    const { padding, backgroundImage } = getComputedStyle(el, '::after');
    return { padding, drawn: backgroundImage.includes('gradient') };
  });
  expect(rim).toEqual({ padding: '1.25px', drawn: true });
});

test('project spotlight sets the name in main display type', async ({ warmPage: page }) => {
  await gotoDocs(page, '/components/shell/project-spotlight');
  const name = (label: string) =>
    specimenProject(page, label).locator('.slide--on .copy--on .name');
  const type = async (label: string) => {
    const [size, weight, height, track] = await lookProject(
      name(label),
      'font-size',
      'font-weight',
      'line-height',
      'letter-spacing'
    );
    return { size: pxProject(size), weight, height: pxProject(height), track: pxProject(track) };
  };
  expect(await type('Several projects')).toEqual({
    size: 48,
    weight: '650',
    height: 48,
    track: -0.58
  });
  expect(await type('One project, medium')).toEqual({
    size: 36.8,
    weight: '650',
    height: 37,
    track: -0.44
  });
  expect(await type('Banner')).toEqual({ size: 24, weight: '650', height: 24, track: -0.24 });
});

test('project spotlight spaces its copy as on main', async ({ warmPage: page }) => {
  await gotoDocs(page, '/components/shell/project-spotlight');
  const shelf = specimenProject(page, 'Several projects').getByRole('region');
  const copy = shelf.locator('.slide--on .copy--spotlight');
  expect(await lookProject(copy.locator('.byline'), 'column-gap')).toEqual(['10px']);
  expect(await lookProject(copy.locator('.text'), 'row-gap')).toEqual(['24px']);
  expect(await lookProject(copy.locator('.heading'), 'row-gap')).toEqual(['12px']);
  expect(await lookProject(copy.locator('.actions'), 'column-gap', 'margin-top')).toEqual([
    '8px',
    '4px'
  ]);
  const plain = specimenProject(page, 'With a picture').getByRole('region');
  expect(await lookProject(plain.locator('.slide--on .copy--spotlight .text'), 'row-gap')).toEqual([
    '18px'
  ]);
  const outer = await boxProject(shelf);
  const byline = await boxProject(copy.locator('.byline-icon'));
  const actions = await boxProject(copy.locator('.actions'));
  expect(byline.x - outer.x).toBe(32);
  expect(byline.y - outer.y).toBe(32);
  expect(outer.y + outer.height - (actions.y + actions.height)).toBe(32);
  const lone = await boxProject(specimenProject(page, 'One project, medium').getByRole('region'));
  const inset = await boxProject(
    specimenProject(page, 'One project, medium').locator('.slide--on .copy--spotlight .byline-icon')
  );
  expect(inset.x - lone.x).toBe(28);
});

test('project spotlight buttons are the size they are on main', async ({ warmPage: page }) => {
  await gotoDocs(page, '/components/shell/project-spotlight');
  const shelf = specimenProject(page, 'Several projects').getByRole('region');
  const open = shelf.locator('.slide--on .copy--spotlight .open');
  expect(
    await lookProject(open, 'height', 'padding', 'column-gap', 'font-size', 'font-weight')
  ).toEqual(['36px', '0px 14px 0px 16px', '6px', '14px', '650']);
  expect(await lookProject(open, 'box-shadow')).toEqual([
    await resolvedProject(page, 'box-shadow', 'var(--on-media-shadow)')
  ]);
  expect(
    await lookProject(shelf.locator('.slide--on .copy--spotlight .actions .button'), 'height')
  ).toEqual(['36px']);
  const side = specimenProject(page, 'Banner').locator('.side .open');
  expect(await lookProject(side, 'height', 'padding', 'column-gap', 'font-size')).toEqual([
    '28px',
    '0px 10px 0px 12px',
    '5px',
    '13px'
  ]);
  const tools = specimenProject(page, 'Own button and tools');
  const outer = await boxProject(tools.getByRole('region'));
  const placed = await boxProject(tools.locator('.tools'));
  expect(placed.y - outer.y).toBe(24);
  expect(outer.x + outer.width - (placed.x + placed.width)).toBe(24);
  await expect(tools.getByRole('region')).toHaveAttribute('data-asymmetric', '');
  await expect(shelf).not.toHaveAttribute('data-asymmetric');
});

test('a banner with several projects stays 9rem tall with its buttons in the middle', async ({
  warmPage: page
}) => {
  await gotoDocs(page, '/components/shell/project-spotlight');
  const shelf = specimenProject(page, 'Long names in a banner').getByRole('region');
  const outer = await boxProject(shelf);
  const side = await boxProject(shelf.locator('.side'));
  const lead = await boxProject(shelf.locator('.slide--on .copy--banner .lead'));
  const dots = await boxProject(shelf.locator('.dots'));
  expect(outer.height).toBe(144);
  expect(side.y + side.height / 2 - outer.y).toBeCloseTo(72, 0);
  expect(lead.y + lead.height / 2 - outer.y).toBeCloseTo(72, 0);
  expect(outer.x + outer.width - (dots.x + dots.width)).toBe(24);
  expect(outer.y + outer.height - (dots.y + dots.height / 2)).toBeCloseTo(18, 0);
  await expect(shelf).toHaveAttribute('data-asymmetric', '');
  await expect(specimenProject(page, 'Banner').getByRole('region')).not.toHaveAttribute(
    'data-asymmetric'
  );
});

test('shelf spaces its cards and sizes its icons as on main', async ({ warmPage: page }) => {
  await gotoDocs(page, '/components/shell/shelf');
  const wide = specimenProject(page, 'Templates').locator('.shelf');
  expect(await lookProject(wide, 'row-gap')).toEqual(['16px']);
  expect(await lookProject(wide.locator('.tile'), 'row-gap')).toEqual(['14px']);
  expect(await lookProject(wide.locator('.track'), 'column-gap')).toEqual(['16px']);
  expect((await boxProject(wide.locator('.art-icon'))).width).toBeCloseTo(56, 0);
  const compact = specimenProject(page, 'Compact, with status').locator('.shelf');
  expect(await lookProject(compact.locator('.tile'), 'column-gap')).toEqual(['12px']);
  expect(await lookProject(compact.locator('.caption'), 'row-gap', 'padding-block')).toEqual([
    '4px',
    '0px'
  ]);
  expect((await boxProject(compact.locator('.art'))).width).toBe(56);
  expect((await boxProject(compact.locator('.art-icon'))).width).toBeCloseTo(30.8, 0);
});

test('shelf lifts a hovered card by 3% over a deep shadow', async ({ warmPage: page }) => {
  await gotoDocs(page, '/components/shell/shelf');
  const tile = specimenProject(page, 'Templates').locator('.tile').first();
  const art = tile.locator('.art');
  const before = await boxProject(art);
  await tile.hover();
  await expect
    .poll(async () => (await boxProject(art)).width / before.width, { timeout: 5000 })
    .toBeCloseTo(1.03, 2);
  const shadow = () =>
    art.evaluate((el) => {
      const { boxShadow, opacity } = getComputedStyle(el, '::after');
      return { deep: boxShadow.includes('18px 32px -14px'), opacity };
    });
  await expect.poll(shadow, { timeout: 5000 }).toEqual({ deep: true, opacity: '1' });
});

test('spotlight search rests on the quiet fill it has on main', async ({ warmPage: page }) => {
  await gotoDocs(page, '/components/shell/spotlight-search');
  const slot = specimenProject(page, 'Search a home page').locator('.slot');
  expect(await lookProject(slot, 'height')).toEqual(['32px']);
  expect(await lookProject(slot.locator('.plate'), 'background-color')).toEqual([
    await resolvedProject(
      page,
      'background-color',
      'color-mix(in oklab, var(--neutral-10) 6%, transparent)'
    )
  ]);
  expect(await lookProject(slot.locator('.slash'), 'font-size')).toEqual(['11px']);
});

test('spotlight search opens rows 40px tall under a soft shadow', async ({ warmPage: page }) => {
  await gotoDocs(page, '/components/shell/spotlight-search');
  await specimenProject(page, 'Search a home page').locator('.slot').click();
  await page.locator('input:focus').fill('a');
  const option = page.getByRole('option').first();
  await expect(option).toBeVisible();
  expect(await lookProject(option, 'height', 'column-gap')).toEqual(['40px', '10px']);
  expect(await lookProject(page.locator('[data-floating] .hl'), 'height')).toEqual(['40px']);
  const halo = await lookProject(page.locator('[data-floating] .halo--cap'), 'box-shadow');
  expect(halo[0]).toContain('20px 40px');
  expect(halo[0].match(/\dpx \d+px \d+px/g)).toHaveLength(2);
  const [scrim] = await lookProject(page.locator('[data-floating] .scrim'), 'background-color');
  expect(Number(scrim.match(/[\d.]+(?=\)$)/)?.[0])).toBeCloseTo(0.14, 3);
});

const openSetup = (page: Page, name: string) => gotoDocs(page, `/components/shell/${name}`);
const setupStyle = (target: Locator, ...names: string[]) =>
  target.evaluate(
    (el, wanted) => wanted.map((name) => getComputedStyle(el).getPropertyValue(name)),
    names
  );

test('the setup card has its paper depth and padding', async ({ warmPage: page }) => {
  await openSetup(page, 'setup-card');
  const card = page.locator('main .setup-card').first();
  await expect(card).toBeVisible();
  const [top, side, bottom, shadow] = await setupStyle(
    card,
    'padding-top',
    'padding-left',
    'padding-bottom',
    'box-shadow'
  );
  expect([top, side, bottom]).toEqual(['40px', '36px', '36px']);
  expect(shadow).toBe(
    'rgba(255, 255, 255, 0.9) 0px 1px 0px 0px inset, rgba(84, 30, 38, 0.26) 0px 24px 56px -30px'
  );
  const dots = page.locator('main .setup-dots').first();
  expect(await setupStyle(dots, 'column-gap', 'margin-bottom')).toEqual(['8px', '32px']);
});

test('a setup step spaces its text, fields and buttons', async ({ warmPage: page }) => {
  await openSetup(page, 'setup-step');
  const step = page.locator('main .step').filter({ hasText: 'Organization name' }).first();
  await expect(step).toBeVisible();
  expect(await setupStyle(step.locator('h2'), 'font-size', 'font-weight', 'line-height')).toEqual([
    '20px',
    '650',
    '26px'
  ]);
  const line = step.locator('p.line').first();
  expect(await setupStyle(line, 'font-size', 'margin-top')).toEqual(['14px', '8px']);
  const measure = await line.evaluate((el) => {
    const probe = document.createElement('span');
    probe.style.cssText = 'position:absolute;visibility:hidden;width:29ch';
    el.append(probe);
    const width = probe.getBoundingClientRect().width;
    probe.remove();
    return [parseFloat(getComputedStyle(el).maxWidth), width];
  });
  expect(measure[0]).toBeCloseTo(measure[1], 1);
  expect(await setupStyle(step.locator('.body.fields'), 'row-gap', 'margin-top')).toEqual([
    '12px',
    '28px'
  ]);
  expect(await setupStyle(step.locator('.acts'), 'row-gap', 'margin-top')).toEqual(['4px', '32px']);
});

test('a setup address sits in a soft box', async ({ warmPage: page }) => {
  await openSetup(page, 'setup-step');
  const address = page.locator('main .step .address').first();
  await expect(address).toBeVisible();
  expect(
    await setupStyle(address, 'padding-top', 'padding-left', 'font-size', 'background-color')
  ).toEqual(['12px', '12px', '13px', 'rgba(255, 255, 255, 0.55)']);
});

test('the setup checklist marks each line with a status dot', async ({ warmPage: page }) => {
  await openSetup(page, 'setup-checklist');
  const list = page.locator('main [role="list"]').first();
  await expect(list).toBeVisible();
  const rows = list.locator('.row');
  await expect(rows).toHaveCount(3);
  for (const [index, name] of ['Done', 'Needs attention', 'To do'].entries()) {
    const dot = rows.nth(index).locator('.leading .dot');
    await expect(dot).toHaveAttribute('aria-label', name);
    const core = (await dot.locator('.core').boundingBox())!;
    expect([core.width, core.height]).toEqual([8, 8]);
  }
  await expect(list.locator('.mark')).toHaveCount(0);
  const [done, todo] = await Promise.all(
    [0, 2].map((index) => setupStyle(rows.nth(index).locator('.face'), 'box-shadow'))
  );
  expect(done).toEqual(todo);
});

test('the setup checklist seats its rows evenly in the card', async ({ warmPage: page }) => {
  await openSetup(page, 'setup-checklist');
  const card = page.locator('main section.section:has([role="list"] a.hit)').first();
  const gaps = await card.evaluate((el) => {
    const box = el.getBoundingClientRect();
    const hit = [...el.querySelectorAll('.row a.hit')].at(-1)!.getBoundingClientRect();
    return [hit.left - box.left, box.right - hit.right, box.bottom - hit.bottom];
  });
  expect(Math.max(...gaps) - Math.min(...gaps)).toBeLessThanOrEqual(2);
  expect(Math.min(...gaps)).toBeGreaterThanOrEqual(4);
});

const lookAuth = (el: Locator, names: string[]) =>
  el.evaluate((node, wanted) => {
    const style = getComputedStyle(node);
    return Object.fromEntries(wanted.map((name) => [name, style.getPropertyValue(name)]));
  }, names);

const tokenAuth = (el: Locator, property: string, value: string) =>
  el.evaluate(
    (node, [name, wanted]) => {
      const probe = document.createElement('span');
      probe.style.setProperty(name, wanted);
      node.appendChild(probe);
      const resolved = getComputedStyle(probe).getPropertyValue(name);
      probe.remove();
      return resolved;
    },
    [property, value]
  );

const signInStates = [
  'With a headline',
  'Card alone',
  'Brand colour, tagline and flowers',
  'Signed in'
];
const signInAuth = (page: Page, label: string) =>
  page.locator('main figure[data-specimen] .auth').nth(signInStates.indexOf(label));

test(
  'the sign in card has the size, padding and depth it has in the app',
  bothThemes,
  async ({ warmPage: page }) => {
    await open(page, 'auth-shell');
    for (const label of ['With a headline', 'Card alone']) {
      const sheet = signInAuth(page, label).locator('.sheet');
      expect(await lookAuth(sheet, ['width', 'padding', 'background-color', 'box-shadow'])).toEqual(
        {
          width: '376px',
          padding: '28px',
          'background-color': await tokenAuth(sheet, 'background-color', 'var(--bg-surface)'),
          'box-shadow': await tokenAuth(sheet, 'box-shadow', 'var(--shadow-glass)')
        }
      );
      expect(
        await lookAuth(signInAuth(page, label).locator('.foot'), ['max-width', 'font-size'])
      ).toEqual({
        'max-width': '376px',
        'font-size': '12px'
      });
    }
  }
);

test('the coloured side of sign in keeps its padding and type', async ({ warmPage: page }) => {
  await open(page, 'auth-shell');
  const hero = signInAuth(page, 'With a headline').locator('.hero');
  expect(await lookAuth(hero, ['padding'])).toEqual({ padding: '36px 48px' });
  expect(await lookAuth(hero.locator('.wordmark'), ['column-gap', 'height'])).toEqual({
    'column-gap': '10px',
    height: '32px'
  });
  const headline = hero.locator('.headline');
  const size = (page.viewportSize()!.width * 2.7) / 100;
  const type = await lookAuth(headline, ['font-size', 'font-weight', 'line-height']);
  expect(parseFloat(type['font-size'])).toBeCloseTo(Math.min(42, Math.max(28, size)), 1);
  expect(type['font-weight']).toBe(
    await tokenAuth(headline, 'font-weight', 'var(--weight-medium)')
  );
  expect(parseFloat(type['line-height']) / parseFloat(type['font-size'])).toBeCloseTo(1.18, 2);
  expect(await lookAuth(headline.locator('em'), ['font-style', 'font-weight'])).toEqual({
    'font-style': 'italic',
    'font-weight': await tokenAuth(headline, 'font-weight', 'var(--weight-display)')
  });
  const tagline = signInAuth(page, 'Brand colour, tagline and flowers').locator('.tagline');
  expect(await lookAuth(tagline, ['font-size', 'line-height'])).toEqual({
    'font-size': '15px',
    'line-height': '20px'
  });
});

test('signed in, the card shrinks to its greeting', async ({ warmPage: page }) => {
  await open(page, 'auth-shell');
  const sheet = signInAuth(page, 'Signed in').locator('.sheet');
  expect(await lookAuth(sheet, ['width', 'padding'])).toEqual({ width: '376px', padding: '28px' });
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(sheet).toHaveClass(/sheet--landed/);
  await expect
    .poll(() => lookAuth(sheet, ['width', 'padding']))
    .toEqual({
      width: '256px',
      padding: '24px'
    });
});

test('on a phone the sign in card drops its surface and keeps its padding', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, 'auth-shell');
  const alone = signInAuth(page, 'Card alone');
  expect(await lookAuth(alone.locator('.stage'), ['padding'])).toEqual({
    padding: '72px 8px 160px'
  });
  expect(await lookAuth(alone.locator('.sheet'), ['padding', 'box-shadow'])).toEqual({
    padding: '20px',
    'box-shadow': 'none'
  });
});

const specimenTile = (page: Page, label: string) =>
  page.locator('main figure[data-specimen]').filter({
    has: page.locator('figcaption', { hasText: new RegExp(`^${label}$`, 'i') })
  });

const squaresTile = (page: Page, label: string, tile: string) =>
  specimenTile(page, label)
    .locator(tile)
    .evaluateAll((all) =>
      all.map((el) => {
        const { width, height } = el.getBoundingClientRect();
        return [width, height];
      })
    );

test('an app icon is 20, 24, 36 or 44px with a glyph to match', async ({ warmPage: page }) => {
  await open(page, 'app-icon');
  expect(await squaresTile(page, 'Sizes', '[data-tile]')).toEqual([
    [20, 20],
    [24, 24],
    [36, 36],
    [44, 44]
  ]);
  const glyphs = await specimenTile(page, 'Sizes')
    .locator('[data-tile] svg')
    .evaluateAll((all) =>
      all.map((svg) => [
        svg.getBoundingClientRect().width,
        parseFloat(getComputedStyle(svg).strokeWidth)
      ])
    );
  expect(glyphs).toEqual([
    [11, 2],
    [13, 2],
    [17, 2],
    [21, 2]
  ]);
  const cut = await specimenTile(page, 'Sizes')
    .locator('[data-tile]')
    .evaluateAll((all) => all.every((el) => getComputedStyle(el).maskImage.includes('svg')));
  expect(cut).toBe(true);
});

test('a monogram is 18, 24 or 32px', async ({ warmPage: page }) => {
  await open(page, 'monogram');
  expect(await squaresTile(page, 'Sizes', '[data-tile]')).toEqual([
    [18, 18],
    [24, 24],
    [32, 32]
  ]);
  const type = await specimenTile(page, 'Sizes')
    .locator('[data-tile]')
    .evaluateAll((all) => all.map((el) => getComputedStyle(el).fontSize));
  expect(type.slice(1)).toEqual(['12px', '14px']);
});

test('a tone tile is as big as it is asked to be', async ({ warmPage: page }) => {
  await open(page, 'tone-tile');
  expect(await squaresTile(page, 'Sizes', '.ui-tone-tile')).toEqual([
    [24, 24],
    [32, 32],
    [44, 44]
  ]);
  expect(await squaresTile(page, 'Named for screen readers', '.ui-tone-tile')).toEqual([[36, 36]]);
});

test('a solid tone tile is lit from above over a soft shadow', async ({ warmPage: page }) => {
  await open(page, 'tone-tile');
  const tiles = specimenTile(page, 'Solid').locator('.ui-tone-tile');
  const looks = await tiles.evaluateAll((all) =>
    all.map((el) => {
      const style = getComputedStyle(el);
      const probe = document.createElement('i');
      el.append(probe);
      const paint = (value: string) => {
        probe.style.color = value;
        return getComputedStyle(probe).color;
      };
      const found = {
        shadow: style.boxShadow,
        ink: style.color,
        ground: style.backgroundColor,
        onAccent: paint('var(--text-on-accent)'),
        warning: paint('var(--status-warning-solid)')
      };
      probe.remove();
      return found;
    })
  );
  expect(looks).toHaveLength(6);
  for (const look of looks) {
    expect(look.shadow).toMatch(/inset/);
    expect(look.shadow.split(/,(?![^(]*\))/)).toHaveLength(2);
    expect(look.shadow).toMatch(/0px 1px 2px 0px/);
  }
  expect(looks[1].ink).toBe(looks[1].onAccent);
  expect(looks[4].ground).toBe(looks[4].warning);
});

test('relative time counts in short units', async ({ warmPage: page }) => {
  await open(page, 'relative-time');
  const said = (label: string) => specimenTile(page, label).locator('time');
  await expect(said('Minutes')).toHaveText('12m ago');
  await expect(said('Hours')).toHaveText('5h ago');
  await expect(said('Days')).toHaveText('4d ago');
  await expect(said('Weeks')).toHaveText('20d ago');
  await expect(said('Months')).toHaveText(/\d{1,2}/);
  await expect(said('Months')).not.toHaveText(/\d{4}|ago/);
});

test(
  'a product poster without a picture stands on its own ground',
  bothThemes,
  async ({ warmPage: page }) => {
    await gotoDocs(page, '/components/shell/product-header');
    const poster = specimenHeader(page, 'No picture').locator('.poster-img');
    const grounds = await page.locator('main').evaluate((main) => {
      const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
      const paint = (color: string) => {
        pen.clearRect(0, 0, 1, 1);
        pen.fillStyle = color;
        pen.fillRect(0, 0, 1, 1);
        return [...pen.getImageData(0, 0, 1, 1).data];
      };
      return [...main.querySelectorAll('.poster-img')]
        .filter((el) => el.localName !== 'img' && !el.querySelector('img'))
        .map((el) => {
          let under: Element | null = el.parentElement;
          while (under && paint(getComputedStyle(under).backgroundColor)[3] === 0)
            under = under.parentElement;
          return {
            poster: paint(getComputedStyle(el).backgroundColor),
            under: paint(getComputedStyle(under ?? document.body).backgroundColor)
          };
        });
    });
    expect(grounds.length).toBeGreaterThanOrEqual(3);
    expect(new Set(grounds.map((one) => one.under.join())).size).toBeGreaterThan(1);
    const dark = test.info().project.name.includes('dark');
    for (const one of grounds) {
      expect(one.poster[3]).toBe(255);
      if (dark) expect(one.poster.slice(0, 3)).not.toEqual(one.under.slice(0, 3));
    }
    expect(grounds[0].poster.slice(0, 3)).not.toEqual(grounds[0].under.slice(0, 3));
    for (const tile of await page.locator('main .product--poster .poster-img').all())
      expect(await lookHeader(tile, 'box-shadow')).toEqual([
        await tokenShadowHeader(page, '--shadow-glass')
      ]);
    expect(await lookHeader(poster, 'box-shadow')).toEqual([
      await tokenShadowHeader(page, '--shadow-glass')
    ]);
  }
);

test('see all ends on the edge of a shelf with nothing to page', async ({ warmPage: page }) => {
  await gotoDocs(page, '/components/shell/shelf');
  const shelf = specimenProject(page, 'Everything fits').locator('.shelf');
  await shelf.hover();
  const link = shelf.getByRole('link', { name: 'See all' });
  const [edge, end] = await Promise.all([shelf.boundingBox(), link.boundingBox()]);
  await expect(shelf.locator('.pager')).toBeHidden();
  expect((await shelf.locator('.pager').boundingBox())?.width ?? 0).toBe(0);
  expect(Math.abs(edge!.x + edge!.width - (end!.x + end!.width))).toBeLessThanOrEqual(1);
  const paged = specimenProject(page, 'Several pages').locator('.shelf');
  await paged.hover();
  await expect(paged.getByRole('button', { name: 'Next' })).toBeVisible();
  const [wide, last] = await Promise.all([
    paged.boundingBox(),
    paged.locator('.pager').boundingBox()
  ]);
  expect(Math.abs(wide!.x + wide!.width - (last!.x + last!.width))).toBeLessThanOrEqual(1);
});

test('paging a shelf to its end by keyboard leaves focus on the other arrow', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await gotoDocs(page, '/components/shell/shelf');
  const shelf = specimenProject(page, 'Several pages').locator('.shelf');
  const next = shelf.getByRole('button', { name: 'Next' });
  const previous = shelf.getByRole('button', { name: 'Previous' });
  await next.focus();
  for (let press = 0; press < 12 && (await next.isEnabled()); press++) {
    await page.keyboard.press('Enter');
    await page.waitForTimeout(120);
  }
  await expect(next).toBeDisabled();
  await expect(previous).toBeFocused();
  for (let press = 0; press < 12 && (await previous.isEnabled()); press++) {
    await page.keyboard.press('Enter');
    await page.waitForTimeout(120);
  }
  await expect(previous).toBeDisabled();
  await expect(next).toBeFocused();
});

test(
  'hero actions wrap inside the header when they do not fit',
  bothWidths,
  async ({ warmPage: page }) => {
    await gotoDocs(page, '/components/shell/product-header');
    const header = specimenHeader(page, 'Hero, many actions').locator('.product');
    await header.scrollIntoViewIfNeeded();
    const frame = (await header.boundingBox())!;
    const buttons = header.locator('.actions button');
    await expect(buttons).toHaveCount(4);
    for (const button of await buttons.all()) {
      const box = (await button.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(frame.x - 0.5);
      expect(box.x + box.width).toBeLessThanOrEqual(frame.x + frame.width + 0.5);
      await expect(button).toBeInViewport({ ratio: 1 });
    }
  }
);

test('a loading setup checklist has a placeholder for every part of its three rows', async ({
  warmPage: page
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await gotoDocs(page, '/components/shell/setup-checklist');
  const loading = page.locator('main figure', { hasText: 'Loading' }).first();
  await loading.scrollIntoViewIfNeeded();
  const bones = loading.locator('[data-bone]');
  await expect(bones).toHaveCount(10);
  for (const bone of await bones.all()) {
    await expect(bone).toBeVisible();
    await expect(bone).toHaveCSS('opacity', '1');
  }
  const rows = await bones.evaluateAll((all) => {
    const tops = all.map((bone) => bone.getBoundingClientRect());
    const card = all[0].closest('[data-shape]')!.getBoundingClientRect();
    return {
      inside: tops.every(
        (box) =>
          box.width >= 8 && box.height >= 4 && box.top >= card.top && box.bottom <= card.bottom
      ),
      parts: [1, 4, 7].map((from) => {
        const [dot, title, subtitle] = tops.slice(from, from + 3);
        return (
          dot.right <= title.left && subtitle.top >= title.bottom && subtitle.width > dot.width
        );
      })
    };
  });
  expect(rows).toEqual({ inside: true, parts: [true, true, true] });
});
