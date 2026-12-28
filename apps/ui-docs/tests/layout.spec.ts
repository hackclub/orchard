import { expect, type Page } from '@playwright/test';
import { test } from '../e2e/helpers';
import { COMPONENTS, PAGES, open, shards } from './pages';

const WIDTHS = [1440, 1024, 768, 390];

async function settled(page: Page) {
  await page.evaluate(async () => {
    const frame = () => new Promise((done) => requestAnimationFrame(done));
    await frame();
    await frame();
    const until = performance.now() + 1500;
    while (performance.now() < until) {
      const moving = document
        .getAnimations()
        .some(
          ({ playState, effect }) =>
            playState === 'running' && Number(effect?.getComputedTiming().endTime) < 3000
        );
      if (!moving) return;
      await frame();
    }
  });
}

function collisions(page: Page) {
  return page.evaluate(() => {
    const PARTS =
      'a[href], button, input:not([type=hidden]), select, textarea, [role="button"], [role="tab"], [role="switch"], [role="slider"]';
    const main = document.querySelector('main, [data-page]')!;
    const name = (el: Element) => {
      const parts: string[] = [];
      for (let up: Element | null = el; up && parts.length < 3; up = up.parentElement)
        parts.unshift(
          up.localName +
            ([...up.classList].find((at) => !at.startsWith('s-'))
              ? `.${[...up.classList].find((at) => !at.startsWith('s-'))}`
              : '')
        );
      return `${parts.join('>')} "${(el.textContent ?? '').trim().slice(0, 20)}"`;
    };
    type Box = { left: number; top: number; right: number; bottom: number };
    type Part = { el: Element; box: Box; kind: 'control' | 'text' };
    const shown = (el: Element) =>
      !el.closest('[inert], [aria-hidden="true"], [data-overlap-ok], [popover]') &&
      el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    const cover = (el: Element) =>
      getComputedStyle(el).position === 'absolute' &&
      !el.textContent?.trim() &&
      !el.querySelector('svg, img');
    const visibleBox = (el: Element, own: Box): Box | null => {
      let { left, top, right, bottom } = own;
      for (let up: Element | null = el; up && up !== document.body; up = up.parentElement) {
        const style = getComputedStyle(up);
        if (style.overflowX === 'visible' && style.overflowY === 'visible') {
          if (style.position === 'fixed') break;
          continue;
        }
        const at = up.getBoundingClientRect();
        if (style.overflowX !== 'visible')
          [left, right] = [Math.max(left, at.left), Math.min(right, at.right)];
        if (style.overflowY !== 'visible')
          [top, bottom] = [Math.max(top, at.top), Math.min(bottom, at.bottom)];
      }
      return right - left > 1 && bottom - top > 1 ? { left, top, right, bottom } : null;
    };
    const above = (el: Element) => {
      for (let up: Element | null = el; up && up !== main; up = up.parentElement) {
        const { position, backdropFilter } = getComputedStyle(up);
        if (/absolute|sticky|fixed/.test(position) && backdropFilter !== 'none') return up;
      }
      return null;
    };
    const faded = (el: Element) => {
      for (let up: Element | null = el; up && up !== main; up = up.parentElement)
        if (getComputedStyle(up).maskImage !== 'none') return true;
      return false;
    };
    const parts: Part[] = [];
    for (const el of main.querySelectorAll(PARTS)) {
      if (!shown(el) || cover(el)) continue;
      const box = visibleBox(el, el.getBoundingClientRect());
      if (box) parts.push({ el, box, kind: 'control' });
    }
    const walk = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const node = walk.currentNode as Text;
      const el = node.parentElement!;
      if (!node.data.trim() || el.closest('svg, pre, option') || !shown(el)) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const size = parseFloat(getComputedStyle(el).fontSize);
      for (const line of range.getClientRects()) {
        const middle = (line.top + line.bottom) / 2;
        const box = visibleBox(el, {
          left: line.left,
          right: line.right,
          top: middle - size * 0.36,
          bottom: middle + size * 0.36
        });
        if (box) parts.push({ el, box, kind: 'text' });
      }
    }
    parts.sort((a, b) => a.box.top - b.box.top);
    const found = new Set<string>();
    for (let i = 0; i < parts.length; i++) {
      const a = parts[i];
      for (let j = i + 1; j < parts.length && parts[j].box.top < a.box.bottom - 1.5; j++) {
        const b = parts[j];
        if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el)) continue;
        const x = Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left);
        const y = Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top);
        if (x <= 1.5 || y <= 1.5) continue;
        const inside = (one: Box, two: Box) =>
          one.left >= two.left - 1 &&
          one.right <= two.right + 1 &&
          one.top >= two.top - 1 &&
          one.bottom <= two.bottom + 1;
        const whole = inside(a.box, b.box) || inside(b.box, a.box);
        if (whole && (a.kind === 'control' || b.kind === 'control')) continue;
        if (above(a.el) !== above(b.el)) continue;
        if ((a.kind === 'text' && faded(a.el)) || (b.kind === 'text' && faded(b.el))) continue;
        found.add(`${name(a.el)} meets ${name(b.el)} by ${x.toFixed(0)}x${y.toFixed(0)}`);
      }
    }
    for (const el of main.querySelectorAll(PARTS)) {
      if (!shown(el)) continue;
      const box = el.getBoundingClientRect();
      if (box.width < 2 || box.height < 2) continue;
      for (let up = el.parentElement; up && up !== main; up = up.parentElement) {
        const style = getComputedStyle(up);
        const at = up.getBoundingClientRect();
        const cut = (flow: string, near: number, far: number, from: number, to: number) =>
          /^(hidden|clip)$/.test(flow) &&
          far > from &&
          near < to &&
          (near < from - 1.5 || far > to + 1.5);
        if (
          cut(style.overflowX, box.left, box.right, at.left, at.right) ||
          cut(style.overflowY, box.top, box.bottom, at.top, at.bottom)
        ) {
          found.add(`${name(el)} is cut by ${name(up).split(' "')[0]}`);
          break;
        }
        if (/auto|scroll/.test(style.overflowX + style.overflowY)) break;
      }
    }
    return [...found];
  });
}

for (const [i, paths] of shards(COMPONENTS, 6).entries())
  test(`nothing meets or is cut on a component page, ${i + 1} of 6 (R-LAYOUT-10)`, async ({
    page
  }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const found: string[] = [];
    for (const path of paths) {
      await page.setViewportSize({ width: WIDTHS[0], height: 900 });
      await open(page, path);
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 900 });
        await settled(page);
        found.push(...(await collisions(page)).map((one) => `${width} ${path}: ${one}`));
      }
    }
    expect(found).toEqual([]);
  });

const SLOW = {
  offline: false,
  latency: 120,
  downloadThroughput: 1_250_000,
  uploadThroughput: 250_000
};

async function watchShifts(page: Page) {
  await page.addInitScript(() => {
    const shifts: string[] = [];
    Object.assign(window, { shifts });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const { value, sources } = entry as PerformanceEntry & {
          value: number;
          sources: { node: Node | null; previousRect: DOMRect; currentRect: DOMRect }[];
        };
        const at = sources.slice(0, 2).map(({ node, previousRect: a, currentRect: b }) => {
          const el = node instanceof Element ? node : node?.parentElement;
          const up = el?.parentElement;
          return `${up?.localName}.${up?.classList[0]}>${el?.localName}.${el?.classList[0]} ${[a.x, a.y, a.width, a.height].map(Math.round)} to ${[b.x, b.y, b.width, b.height].map(Math.round)}`;
        });
        shifts.push(`${value.toFixed(4)} ${at.join('; ')}`);
      }
    }).observe({ type: 'layout-shift', buffered: true });
  });
}

const shiftsOf = (page: Page) =>
  page.evaluate(() => (window as unknown as { shifts: string[] }).shifts);

for (const width of [1440, 390])
  for (const [i, paths] of shards(PAGES, 6).entries())
    test(`nothing shifts while a page loads slowly at ${width}, ${i + 1} of 6 (R-LAYOUT-11)`, async ({
      browser,
      baseURL
    }) => {
      test.setTimeout(150_000);
      const found: string[] = [];
      const context = await browser.newContext({ baseURL, viewport: { width, height: 900 } });
      const page = await context.newPage();
      const link = await context.newCDPSession(page);
      await link.send('Network.enable');
      await link.send('Network.emulateNetworkConditions', SLOW);
      await link.send('Emulation.setCPUThrottlingRate', { rate: 2 });
      await watchShifts(page);
      for (const path of paths) {
        await open(page, path);
        await page.waitForTimeout(150);
        const controls = page.locator('main :is(button, a[href], [role="tab"]):visible');
        for (const at of [0, 3, 6]) {
          const control = controls.nth(at);
          if (!(await control.count())) break;
          await control.hover({ force: true, timeout: 1000 }).catch(() => {});
          await control.focus({ timeout: 1000 }).catch(() => {});
        }
        await page.waitForTimeout(100);
        const shifts = await shiftsOf(page);
        found.push(...shifts.map((shift) => `${path}: ${shift}`));
      }
      await context.close();
      expect(found).toEqual([]);
    });

for (const path of ['/motion', '/components/shell/setup-scene', '/components/shell/auth-shell'])
  test(`a font that comes too late never moves ${path} (R-LAYOUT-11)`, async ({ page }) => {
    let release = () => {};
    const held = new Promise<void>((done) => (release = done));
    await page.route('**/*.woff2', async (route) => {
      await held;
      await route.continue();
    });
    await watchShifts(page);
    await page.goto(path, { waitUntil: 'commit' });
    await expect(page.locator('html[data-ready].font-late:not(.font-wait)')).toBeAttached();
    release();
    await page.waitForTimeout(500);
    expect(await shiftsOf(page)).toEqual([]);
  });
