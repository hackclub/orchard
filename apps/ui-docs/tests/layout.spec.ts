import { resolve } from 'node:path';
import { expect, type Page } from '@playwright/test';
import { test } from '../e2e/helpers';
import { COMPONENTS, PAGES, SCREENS, open, shards } from './pages';
import { apart, placesMoved, shiftsOf, throttle, watchPlaces, watchShifts } from './shifts';

const WORDMARK = resolve(
  import.meta.dirname,
  '../../../packages/ui/src/tokens/fonts/Plus_Jakarta_Sans/PlusJakartaSans-VariableFont_wght.woff2'
);
const WIDTHS = [1440, 1024, 768, 390];
const BETWEEN = [1180, 1024, 900, 768, 375, 320];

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
    const cut = (flow: string, near: number, far: number, from: number, to: number) =>
      /^(hidden|clip)$/.test(flow) &&
      far > from &&
      near < to &&
      (near < from - 1.5 || far > to + 1.5);
    const trimmed = (el: Element, own: Box, text: boolean) => {
      let box = own;
      for (let up = text ? el : el.parentElement; up && up !== main; up = up.parentElement) {
        const style = getComputedStyle(up);
        const at = up.getBoundingClientRect();
        if (at.width <= 1 && at.height <= 1) return;
        if (style.maskImage !== 'none' || /auto|scroll/.test(style.overflowX + style.overflowY)) {
          box = {
            left: Math.max(box.left, at.left),
            top: Math.max(box.top, at.top),
            right: Math.min(box.right, at.right),
            bottom: Math.min(box.bottom, at.bottom)
          };
          if (box.right - box.left < 2 || box.bottom - box.top < 2) return;
          continue;
        }
        const clamped = style.webkitLineClamp !== 'none' || style.textOverflow === 'ellipsis';
        if (
          (!(text && clamped) && cut(style.overflowX, box.left, box.right, at.left, at.right)) ||
          (!(text && style.webkitLineClamp !== 'none') &&
            cut(style.overflowY, box.top, box.bottom, at.top, at.bottom))
        ) {
          found.add(`${text ? 'text ' : ''}${name(el)} is cut by ${name(up).split(' "')[0]}`);
          return;
        }
        if (text && clamped) return;
      }
    };
    const drawn = (svg: Element): Box => {
      const marks = [...svg.children]
        .filter((el) => !el.matches('defs, title, style'))
        .map((el) => el.getBoundingClientRect());
      return {
        left: Math.min(...marks.map(({ left }) => left)),
        top: Math.min(...marks.map(({ top }) => top)),
        right: Math.max(...marks.map(({ right }) => right)),
        bottom: Math.max(...marks.map(({ bottom }) => bottom))
      };
    };
    const meant = (el: Element) =>
      !el.closest(
        '[inert], [data-decorative], [data-overlap-ok], [popover], [aria-hidden="true"]:not(svg, img)'
      ) && el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    for (const el of main.querySelectorAll(
      `${PARTS}, svg, img, [data-tile], .ui-badge, .sb, .badge`
    )) {
      if (el.matches('svg, img') ? !meant(el) : !shown(el)) continue;
      const box = el.matches('svg') ? drawn(el) : el.getBoundingClientRect();
      if (box.right - box.left >= 2 && box.bottom - box.top >= 2) trimmed(el, box, false);
    }
    const words = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
    while (words.nextNode()) {
      const node = words.currentNode as Text;
      const el = node.parentElement!;
      if (!node.data.trim() || el.closest('svg, option, .sr-only') || !shown(el)) continue;
      if (el.clientWidth === 1 && el.clientHeight === 1) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const size = parseFloat(getComputedStyle(el).fontSize);
      for (const line of range.getClientRects()) {
        const middle = (line.top + line.bottom) / 2;
        const box = {
          left: line.left,
          right: line.right,
          top: middle - size * 0.36,
          bottom: middle + size * 0.36
        };
        if (line.width > 1) trimmed(el, box, true);
      }
    }
    return [...found];
  });
}

const CARDS = [
  'activity/live-island',
  'activity/island-pill',
  'activity/needs-attention',
  'activity/recent-builds',
  'activity/activity-row',
  'activity/feature-hero',
  'content/card',
  'content/alert',
  'content/empty-state',
  'content/badge',
  'layout/stat-group',
  'metrics/capacity-list',
  'metrics/metric-group',
  'metrics/overview',
  'metrics/progress',
  'metrics/range-picker',
  'metrics/sparkline',
  'metrics/stat',
  'metrics/metric-panel',
  'metrics/top-list',
  'metrics/latency-bars',
  'jobs/job-card',
  'jobs/step-pipeline',
  'lists/item-card',
  'lists/item-group',
  'lists/list',
  'lists/widget',
  'settings/dns-record',
  'settings/settings-list',
  'shell/setup-card',
  'shell/project-spotlight',
  'shell/resource-header',
  'navigation/tabs'
];

const clipped = () =>
  [...document.querySelectorAll('body *')]
    .filter((el) => getComputedStyle(el).maskImage.includes('svg'))
    .flatMap((el) => {
      const box = el.getBoundingClientRect();
      return [...el.querySelectorAll('*')]
        .filter((child) => {
          const at = child.getBoundingClientRect();
          if (!at.width || child.closest('svg')) return false;
          const past = [box.left - at.left, box.top - at.top, at.right - box.right];
          return Math.max(...past, at.bottom - box.bottom) > 1;
        })
        .map((child) => `${child.localName}.${child.className} is cut by ${el.className}`);
    });

for (const [i, paths] of shards(COMPONENTS, 8).entries())
  test(`nothing meets or is cut on a component page, ${i + 1} of 8 (R-LAYOUT-10)`, async ({
    page
  }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const found: string[] = [];
    for (const path of paths) {
      await page.setViewportSize({ width: WIDTHS[0], height: 900 });
      await open(page, path);
      found.push(...(await page.evaluate(clipped)).map((one) => `${path}: ${one}`));
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 900 });
        await settled(page);
        found.push(...(await collisions(page)).map((one) => `${width} ${path}: ${one}`));
      }
    }
    expect(found).toEqual([]);
  });

const past = (width: number) =>
  [...document.querySelectorAll<HTMLElement>('main .sample')].flatMap((sample) => {
    const limit = sample.getBoundingClientRect().left + 24 + width;
    const held = (el: Element) => {
      for (let up = el.parentElement; up && up !== sample.parentElement; up = up.parentElement)
        if (/hidden|clip|auto|scroll/.test(getComputedStyle(up).overflowX)) return true;
      return false;
    };
    return [...sample.querySelectorAll<HTMLElement>('*')]
      .filter((el) => {
        const box = el.getBoundingClientRect();
        const bleed = Math.min(0, parseFloat(getComputedStyle(el).marginRight));
        const [wide, right] = [box.width, box.right + bleed];
        if (!wide || right <= limit + 8 || el.closest('svg')) return false;
        return el.checkVisibility({ opacityProperty: true }) && el.textContent && !held(el);
      })
      .map(
        (el) =>
          `${el.localName}.${el.classList[0]} +${Math.round(el.getBoundingClientRect().right - limit)}`
      );
  });

test('every card walked at narrow widths is a page', () => {
  expect(CARDS.filter((path) => !COMPONENTS.includes(`/components/${path}`))).toEqual([]);
});

for (const [i, paths] of shards(CARDS, 4).entries())
  test(`a card holds its content at 240, 320 and 375, ${i + 1} of 4 (R-LAYOUT-10)`, async ({
    page
  }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 1000, height: 900 });
    const found: string[] = [];
    for (const path of paths) {
      await open(page, `/components/${path}`);
      const style = await page.addStyleTag({ content: '.sample {}' });
      for (const width of [240, 320, 375]) {
        await style.evaluate((el: HTMLElement, room) => {
          el.textContent = `main .sample { width: ${room}px !important; max-width: none !important; box-sizing: border-box; padding: 24px !important } main .sample > * { max-width: 100% }`;
        }, width + 48);
        await settled(page);
        const over = await page.evaluate(past, width);
        found.push(...over.map((one) => `${width} ${path}: ${one}`));
      }
    }
    expect(found).toEqual([]);
  });

for (const [i, paths] of shards(SCREENS, 7).entries())
  test(`nothing meets or is cut on a full screen, ${i + 1} of 7 (R-LAYOUT-10)`, async ({
    page
  }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const found: string[] = [];
    for (const path of paths) {
      await page.setViewportSize({ width: BETWEEN[0], height: 900 });
      await open(page, path);
      await page.getByRole('button', { name: 'Full screen' }).click();
      found.push(...(await page.evaluate(clipped)).map((one) => `${path}: ${one}`));
      for (const width of BETWEEN) {
        await page.setViewportSize({ width, height: 900 });
        await settled(page);
        const over = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth
        );
        if (over > 0) found.push(`${width} ${path}: the page is ${over} too wide`);
        found.push(...(await collisions(page)).map((one) => `${width} ${path}: ${one}`));
      }
    }
    expect(found).toEqual([]);
  });

for (const width of [1440, 390])
  for (const [i, paths] of shards(PAGES, 24).entries())
    test(`nothing shifts while a page loads slowly at ${width}, ${i + 1} of 24 (R-LAYOUT-11)`, async ({
      browser,
      baseURL
    }) => {
      test.setTimeout(150_000);
      const found: string[] = [];
      const tried = new Set<string>();
      const context = await browser.newContext({ baseURL, viewport: { width, height: 900 } });
      const page = await context.newPage();
      await throttle(page);
      await watchShifts(page);
      for (const path of paths) {
        await open(page, path);
        await page.addStyleTag({ content: '.fill { animation-play-state: paused !important }' });
        for (const pause of await page.getByRole('button', { name: 'Pause the demo' }).all())
          await pause.click();
        await page.waitForTimeout(150);
        await settled(page);
        const fresh = await page.evaluate(
          (known) => {
            const kinds = new Set(known);
            const added: string[] = [];
            document
              .querySelectorAll<HTMLElement>(
                'main :is(button, a[href], input, select, textarea, summary, [role="tab"], [data-lift], tr, .row)'
              )
              .forEach((el) => {
                const names = (at: Element | null) =>
                  [...(at?.classList ?? [])].filter((name) => !name.startsWith('s-')).join('.');
                const kind = `${el.localName}.${names(el)} in ${names(el.parentElement)}`;
                if (kinds.has(kind) || el.closest('[inert]')) return;
                if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
                  return;
                kinds.add(kind);
                el.dataset.tried = String(added.push(kind) - 1);
              });
            return added;
          },
          [...tried]
        );
        fresh.forEach((kind) => tried.add(kind));
        await watchPlaces(page);
        for (const i of fresh.keys()) {
          const own = `[data-tried="${i}"]`;
          await page
            .locator(own)
            .scrollIntoViewIfNeeded({ timeout: 1000 })
            .catch(() => {});
          await apart(page, own);
          await page
            .locator(own)
            .hover({ force: true, timeout: 1000 })
            .catch(() => {});
          await page.waitForTimeout(120);
          await page
            .locator(own)
            .focus({ timeout: 1000 })
            .catch(() => {});
          await page.waitForTimeout(120);
        }
        found.push(...(await placesMoved(page)).map((one) => `${path}: ${one}`));
        const shifts = await shiftsOf(page);
        found.push(...shifts.map((shift) => `${path}: ${shift}`));
      }
      await context.close();
      expect(found).toEqual([]);
    });

for (const path of [
  '/motion',
  '/foundations/typography',
  '/components/shell/setup-scene',
  '/components/shell/auth-shell'
])
  test(`a font that comes too late never moves ${path} (R-LAYOUT-11)`, async ({ page }) => {
    let release = () => {};
    const held = new Promise<void>((done) => (release = done));
    await page.route('**/*.woff2', async (route) => {
      await held;
      await route.continue();
    });
    await watchShifts(page);
    await page.goto(path, { waitUntil: 'commit' });
    await expect(page.locator('html[data-ready]')).toBeAttached();
    await expect(page.locator('h1').first()).toBeVisible();
    await page.waitForTimeout(500);
    release();
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    await page.waitForTimeout(500);
    expect(await shiftsOf(page)).toEqual([]);
  });

async function lateFigures(page: Page) {
  let release = () => {};
  const held = new Promise<void>((done) => (release = done));
  await page.route('**/*.woff2', async (route) => {
    await held;
    await route.continue();
  });
  await page.addInitScript(() => {
    const replays: string[] = [];
    Object.assign(window, { replays });
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (frames, timing) {
      if (this.classList.contains('roll')) replays.push(JSON.stringify(frames));
      return animate.call(this, frames, timing);
    };
  });
  await page.goto('/components/activity/notifier', { waitUntil: 'commit' });
  await expect(page.locator('html[data-ready]')).toBeAttached();
  for (const pause of await page.getByRole('button', { name: 'Pause the demo' }).all())
    await pause.click();
  const figures = page.locator('main .roll:not(.roll--plain) .text');
  await expect(figures.first()).toBeVisible();
  const widths = () =>
    figures.evaluateAll((all) => all.map((el) => el.getBoundingClientRect().width.toFixed(1)));
  const early = await widths();
  expect(early.length).toBeGreaterThan(0);
  const replays = () =>
    page.evaluate(async () => {
      const frame = () => new Promise((done) => requestAnimationFrame(done));
      await document.fonts.ready;
      await frame();
      await frame();
      return (window as unknown as { replays: string[] }).replays.length;
    });
  const land = async () => {
    release();
    await expect.poll(widths).not.toEqual(early);
    return replays();
  };
  const change = (at: number, act: 'longer' | 'spaced') =>
    page.evaluate(
      async ([at, act]) => {
        const figure = [
          ...document.querySelectorAll<HTMLElement>('main .roll:not(.roll--plain) .text')
        ].filter((el) => /^\d\ds$/.test(el.textContent ?? ''))[at as number];
        await Promise.all(figure.parentElement!.getAnimations().map((one) => one.finished));
        if (act === 'longer') figure.firstChild!.nodeValue = '1:23:45';
        else figure.style.letterSpacing = '3px';
      },
      [at, act] as const
    );
  return { land, replays, change };
}

test('a font that lands after the page is live never replays a number (R-LAYOUT-11)', async ({
  page
}) => {
  const { land, replays, change } = await lateFigures(page);
  expect(await land()).toBe(0);
  await change(0, 'longer');
  const longer = await replays();
  expect(longer).toBeGreaterThan(0);
  await change(1, 'spaced');
  expect(await replays()).toBeGreaterThan(longer);
});

test('a number that ticks as its font lands never replays its width (R-LAYOUT-11)', async ({
  page
}) => {
  const { land, replays, change } = await lateFigures(page);
  const waiting = await page.evaluate(() => {
    const figure = [...document.querySelectorAll('main .roll:not(.roll--plain) .text')].find(
      (el) => el.textContent === '59s'
    )!;
    const ticks: string[] = [];
    Object.assign(window, { ticks });
    const faces = [...document.fonts].filter(
      ({ family, status }) => family.includes('Allo') && status === 'loading'
    );
    const pending = new Set(faces);
    const watch = () => {
      for (const face of pending) {
        if (face.status !== 'loaded') continue;
        pending.delete(face);
        figure.firstChild!.nodeValue = ticks.length % 2 ? '38s' : '47s';
        ticks.push(figure.textContent!);
      }
      if (pending.size) requestAnimationFrame(watch);
    };
    requestAnimationFrame(watch);
    return faces.length;
  });
  expect(waiting).toBeGreaterThan(0);
  expect(await land()).toBe(0);
  expect(
    await page.evaluate(() => (window as unknown as { ticks: string[] }).ticks.length)
  ).toBeGreaterThan(0);
  await change(0, 'longer');
  expect(await replays()).toBeGreaterThan(0);
});

for (const path of ['/components/metrics/overview', '/components/metrics/stat'])
  test(`a browser hours ahead of the server never moves ${path} (R-LAYOUT-11)`, async ({
    page
  }) => {
    await page.clock.setFixedTime(Date.now() + 12.3 * 3_600_000);
    await watchShifts(page);
    await open(page, path);
    const [sent, shown] = await page.evaluate(async () => {
      const figures = (root: Document) =>
        [...root.querySelectorAll('.stat')].map((stat) => stat.textContent);
      const html = await (await fetch(location.href)).text();
      return [figures(new DOMParser().parseFromString(html, 'text/html')), figures(document)];
    });
    expect(shown.length).toBeGreaterThan(0);
    expect(shown).toEqual(sent);
    expect(await shiftsOf(page)).toEqual([]);
  });

for (const width of [1440, 390])
  test(`the setup opening never moves the page at ${width} (R-LAYOUT-11)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await watchShifts(page);
    await open(page, '/components/shell/setup-scene');
    await page.getByRole('button', { name: 'Play again' }).scrollIntoViewIfNeeded();
    await expect(page.getByText('Add a passkey')).toBeVisible();
    await page
      .locator('main .setup-scene')
      .evaluateAll((scenes) =>
        Promise.all(
          scenes.flatMap((el) => el.getAnimations().map((animation) => animation.finished))
        )
      );
    expect(await shiftsOf(page)).toEqual([]);
  });

async function lateWordmark(page: Page) {
  let release = () => {};
  const held = new Promise<void>((done) => (release = done));
  await page.route('**/late-wordmark.woff2', async (route) => {
    await held;
    await route.fulfill({ path: WORDMARK, contentType: 'font/woff2' });
  });
  await page.addInitScript(() => {
    const fades: string[] = [];
    Object.assign(window, { fades });
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (frames, timing) {
      const list = Array.isArray(frames) ? frames : [frames ?? {}];
      if (this.classList.contains('setup-lockup') && list.some((frame) => 'opacity' in frame))
        fades.push(this.className);
      return animate.call(this, frames, timing);
    };
    const style = document.createElement('style');
    style.textContent = `@font-face { font-family: 'Late Wordmark'; src: url('/late-wordmark.woff2') format('woff2'); font-weight: 200 800; font-display: swap } :root { --font-setup: 'Late Wordmark' }`;
    new MutationObserver((_, watch) => {
      if (!document.head) return;
      document.head.append(style);
      watch.disconnect();
    }).observe(document, { childList: true, subtree: true });
  });
  await page.clock.install();
  await page.clock.pauseAt(Date.now() + 1000);
  await watchShifts(page);
  await page.goto('/components/shell/setup-scene', { waitUntil: 'commit' });
  await expect(page.locator('html[data-ready]')).toBeAttached();
  await page.getByRole('button', { name: 'Play again' }).scrollIntoViewIfNeeded();
  const lockups = page.locator('main .setup-lockup');
  const widths = () =>
    page
      .locator('main .setup-word')
      .evaluateAll((all: HTMLElement[]) => all.map((el) => el.offsetWidth));
  const fades = () => page.evaluate(() => (window as unknown as { fades: string[] }).fades);
  const shown = async () => {
    for (const lockup of await lockups.all()) await expect(lockup).toBeVisible();
  };
  const deliver = async () => {
    release();
    await page.evaluate(() =>
      document.fonts.load("600 96px 'Late Wordmark'").then(() => undefined)
    );
    expect(await page.evaluate(() => document.fonts.check("600 96px 'Late Wordmark'"))).toBe(true);
  };
  const land = async () => {
    expect(await lockups.count()).toBeGreaterThan(0);
    for (const lockup of await lockups.all()) await expect(lockup).toBeHidden();
    await deliver();
    await shown();
  };
  return { lockups, widths, fades, land, deliver, shown };
}

test('a wordmark font that lands mid-opening never moves the page (R-LAYOUT-11)', async ({
  page
}) => {
  const { widths, fades, land } = await lateWordmark(page);
  const early = await widths();
  await land();
  expect((await fades()).length).toBeGreaterThan(0);
  await page.clock.resume();
  await expect(page.getByText('Add a passkey')).toBeVisible();
  await page
    .locator('main .setup-scene')
    .evaluateAll((scenes) =>
      Promise.all(scenes.flatMap((el) => el.getAnimations().map((animation) => animation.finished)))
    );
  const late = await widths();
  expect(late.length).toBeGreaterThan(0);
  for (const [i, width] of late.entries()) expect(width).not.toBe(early[i]);
  expect(await shiftsOf(page)).toEqual([]);
});

test('a late wordmark font shows the lockup at once with reduced motion (R-LAYOUT-11)', async ({
  page
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const { lockups, widths, fades, land } = await lateWordmark(page);
  const early = await widths();
  await land();
  expect(await fades()).toEqual([]);
  expect(
    await lockups.evaluateAll(
      (all) =>
        all.flatMap((el) => el.getAnimations()).filter(({ playState }) => playState === 'running')
          .length
    )
  ).toBe(0);
  await page.clock.resume();
  await expect(page.getByText('Add a passkey')).toBeVisible();
  const late = await widths();
  for (const [i, width] of late.entries()) expect(width).not.toBe(early[i]);
  expect(await shiftsOf(page)).toEqual([]);
});

test('a wordmark font slower than the wait never moves the page (R-LAYOUT-11)', async ({
  page
}) => {
  const { lockups, widths, deliver, shown } = await lateWordmark(page);
  for (const lockup of await lockups.all()) await expect(lockup).toBeHidden();
  await page.clock.runFor(3000);
  await shown();
  const early = await widths();
  expect(early.length).toBeGreaterThan(0);
  await deliver();
  await page.clock.resume();
  await expect(page.getByText('Add a passkey')).toBeVisible();
  await page
    .locator('main .setup-scene')
    .evaluateAll((scenes) =>
      Promise.all(scenes.flatMap((el) => el.getAnimations().map((animation) => animation.finished)))
    );
  expect(await widths()).toEqual(early);
  expect(await shiftsOf(page)).toEqual([]);
});
