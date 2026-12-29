import { expect, type Locator, type Page } from '@playwright/test';
import { bothThemes, gotoDocs, test } from '../e2e/helpers';
import { apart, placesMoved, shiftsOf, throttle, watchPlaces, watchShifts } from './shifts';

const PATH = '/components/shell/project-spotlight';
const WIDTHS = [240, 280, 319, 320, 360, 390, 479, 480, 560, 639, 640, 720, 860, 1000, 1100];

const room = (page: Page, label: string) =>
  page.locator('.spotlight-room').filter({ has: page.getByLabel(label, { exact: true }) });

async function open(page: Page) {
  await page.addInitScript(() => {
    const held = new CSSStyleSheet();
    held.replaceSync('.fill { animation-play-state: paused !important }');
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, held];
  });
  await gotoDocs(page, PATH);
  await page.mouse.move(0, 0);
}

async function stillAura(page: Page) {
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      ...args: unknown[]
    ) {
      return args[0] === 'webgl2' ? null : Reflect.apply(get, this, args);
    } as typeof get;
  });
}

async function rest(page: Page) {
  await page.evaluate(async () => {
    const running = document.getAnimations().filter((animation) => {
      const { iterations } = animation.effect!.getComputedTiming();
      return iterations !== Infinity && (animation as CSSAnimation).animationName === undefined;
    });
    for (const animation of running) animation.finish();
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  });
}

async function seek(card: Locator, progress: number) {
  await card.locator('.fill').evaluate((fill, at) => {
    for (const animation of fill.getAnimations()) {
      animation.pause();
      animation.currentTime = Number(animation.effect!.getComputedTiming().duration) * at;
    }
  }, progress);
}

async function advance(card: Locator) {
  await card.locator('.fill').evaluate((fill) => {
    for (const animation of fill.getAnimations()) animation.finish();
  });
}

async function setWidth(card: Locator, width: number) {
  await card.evaluate((el, size) => {
    el.style.width = `${size}px`;
    el.style.maxWidth = 'none';
  }, width);
}

test('dots show one clean pill halfway through', bothThemes, async ({ page }) => {
  await open(page);
  const card = room(page, 'Several projects');
  const dots = card.locator('.dots');
  await dots.scrollIntoViewIfNeeded();
  await seek(card, 0.5);
  await rest(page);
  await page.addStyleTag({ content: '.stage .aura { visibility: hidden }' });
  await expect(dots).toHaveScreenshot('dots-halfway.png', {
    animations: 'allow',
    maxDiffPixelRatio: 0.02
  });
});

test('dots sit on the grid and line up with the actions', async ({ page }) => {
  await open(page);
  const card = room(page, 'Several projects');
  await setWidth(card, 760);
  await rest(page);
  const found = await card.evaluate((el) => {
    const box = (node: Element) => node.getBoundingClientRect();
    const middle = (node: Element) => box(node).top + box(node).height / 2;
    const pips = [...el.querySelectorAll('.pip')];
    return {
      targets: pips.map((pip) => [box(pip).width, box(pip).height]),
      dots: pips.map((pip) => {
        const shape = pip.querySelector('.shape')!;
        const right = getComputedStyle(shape).clipPath.match(/inset\(([^)]*?)(?: round.*)?\)/)![1];
        const cut = parseFloat(right.split(' ')[1] ?? right);
        return { left: box(shape).left, width: box(shape).width - cut, height: box(shape).height };
      }),
      offCenter: Math.abs(
        middle(el.querySelector('.dots')!) - middle(el.querySelector('.slide--on .actions')!)
      )
    };
  });
  expect(found.offCenter).toBeLessThanOrEqual(0.5);
  expect(found.dots.map(({ width, height }) => [width, height])).toEqual([
    [24, 8],
    [8, 8],
    [8, 8]
  ]);
  const gaps = found.dots
    .slice(1)
    .map(({ left }, i) => left - found.dots[i].left - found.dots[i].width);
  for (const gap of gaps) expect(gap).toBeCloseTo(16, 1);
  for (const [width, height] of found.targets) {
    expect(width).toBeGreaterThanOrEqual(24);
    expect(height).toBeGreaterThanOrEqual(24);
  }
});

const collisions = (card: Locator) =>
  card.evaluate((el) => {
    const shelf = el.querySelector('.shelf')!.getBoundingClientRect();
    const parts = [
      ...el.querySelectorAll(
        '.slide--on .copy--on :is(.byline-icon, .owner, .name, .description, .status, .lead, .open, .button, .app, .more), .layer--on :is(.open, .button), .pip'
      )
    ]
      .filter((node) => getComputedStyle(node).visibility === 'visible')
      .map((node) => ({ name: node.className, box: node.getBoundingClientRect() }))
      .filter(({ box }) => box.width > 0 && box.height > 0);
    const out: string[] = [];
    parts.forEach((a, i) => {
      if (
        a.box.left < shelf.left ||
        a.box.top < shelf.top ||
        a.box.right > shelf.right ||
        a.box.bottom > shelf.bottom
      )
        out.push(`${a.name} is cut`);
      for (const b of parts.slice(i + 1)) {
        const x = Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left);
        const y = Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top);
        if (x > 0.5 && y > 0.5) out.push(`${a.name} over ${b.name}`);
      }
    });
    for (const apps of el.querySelectorAll('.slide--on .copy--on .apps')) {
      const row = apps.querySelector('.apps-row')!.getBoundingClientRect();
      if (row.width > apps.getBoundingClientRect().width + 0.5) out.push('apps are cut');
    }
    return out;
  });

for (const label of [
  'Several projects',
  'One project',
  'Own button',
  'Extremes',
  'Long, with tools',
  'Long banner'
])
  test(`nothing meets or is cut at any width: ${label}`, async ({ page }) => {
    test.slow();
    await stillAura(page);
    await open(page);
    const card = room(page, label);
    const found: string[] = [];
    const count = await card.locator('.slide').count();
    for (let i = 0; i < count; i++) {
      for (const width of WIDTHS) {
        await setWidth(card, width);
        await rest(page);
        found.push(...(await collisions(card)).map((line) => `${i} at ${width}: ${line}`));
      }
      if (i < count - 1) {
        await advance(card);
        await expect(card.locator('.slide').nth(i + 1)).toHaveClass(/slide--on/);
      }
    }
    expect(found).toEqual([]);
  });

test('dots have 3:1 on the picture', bothThemes, async ({ page }) => {
  await open(page);
  const card = room(page, 'Several projects');
  await card.locator('.dots').scrollIntoViewIfNeeded();
  for (const picture of ['', 'white', 'black', 'gray']) {
    if (picture)
      await card.evaluate((el, color) => {
        el.querySelector<HTMLElement>('.stage')!.style.visibility = 'hidden';
        el.querySelector<HTMLElement>('.shelf')!.style.background = color;
      }, picture);
    await seek(card, 0);
    await rest(page);
    const shot = (await card.locator('.dots').screenshot({ animations: 'allow' })).toString(
      'base64'
    );
    const light = await page.evaluate(async (data) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext('2d')!;
      context.drawImage(image, 0, 0);
      const at = (x: number, y: number) => {
        const [r, g, b] = [...context.getImageData(x, y, 1, 1).data].map((value) => {
          const part = value / 255;
          return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      return { track: at(26, 12), dot: at(52, 12), ground: at(40, 12), fill: at(12, 12) };
    }, shot);
    const ratio = (a: number, b: number) => (a + 0.05) / (b + 0.05);
    const name = picture || 'own picture';
    expect(ratio(light.dot, light.ground), `dot on ${name}`).toBeGreaterThanOrEqual(3);
    expect(ratio(light.track, light.ground), `track on ${name}`).toBeGreaterThanOrEqual(3);
    expect(ratio(light.track, light.dot), `track and dot on ${name}`).toBeGreaterThan(1.25);
    expect(ratio(light.fill, light.track), `fill and track on ${name}`).toBeGreaterThan(1.25);
  }
});

for (const label of ['Several projects', 'Long banner'])
  test(
    `the status dot has 3:1 on any picture, in every tone: ${label}`,
    bothThemes,
    async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await open(page);
      const card = room(page, label);
      await card.scrollIntoViewIfNeeded();
      const dot = card.locator('.slide--on .copy--on .status .dot').first();
      await expect(dot).toBeVisible();
      for (const picture of ['', 'white', 'black', 'gray', '#7a1010', '#f2af48', '#3aa460']) {
        if (picture)
          await card.evaluate((el, color) => {
            el.querySelector<HTMLElement>('.stage')!.style.visibility = 'hidden';
            el.querySelector<HTMLElement>('.shelf')!.style.background = color;
          }, picture);
        for (const tone of [
          'success',
          'warning',
          'error',
          'info',
          'progress',
          'deploy',
          'neutral'
        ]) {
          await dot.evaluate((el, name) => {
            el.className = el.className.replace(/dot--(?!live|fixed)\w+/, `dot--${name}`);
            for (const part of el.querySelectorAll('svg')) part.remove();
            el.classList.remove('dot--live');
          }, tone);
          await rest(page);
          const box = (await dot.locator('.core').boundingBox())!;
          const clip = { x: box.x - 4, y: box.y - 4, width: box.width + 8, height: box.height + 8 };
          const shot = (await page.screenshot({ clip, animations: 'allow' })).toString('base64');
          const ratio = await page.evaluate(async (data) => {
            const image = new Image();
            image.src = `data:image/png;base64,${data}`;
            await image.decode();
            const canvas = document.createElement('canvas');
            canvas.width = image.width;
            canvas.height = image.height;
            const pen = canvas.getContext('2d')!;
            pen.drawImage(image, 0, 0);
            const at = (x: number, y: number) => {
              const [r, g, b] = [...pen.getImageData(x, y, 1, 1).data].map((value) => {
                const part = value / 255;
                return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
              });
              return 0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05;
            };
            const [x, y] = [Math.floor(image.width / 2), Math.floor(image.height / 2)];
            const own = at(x, y);
            return Math.min(
              ...[at(2, y), at(image.width - 3, y), at(x, 2), at(x, image.height - 3)].map(
                (ground) => Math.max(own, ground) / Math.min(own, ground)
              )
            );
          }, shot);
          expect(ratio, `${tone} on ${picture || 'its own picture'}, ${label}`).toBeGreaterThan(3);
        }
      }
    }
  );

const ADVANCING = ['Recent projects', 'Several projects', 'Extremes', 'Long banner', 'Bad'];

test('every spotlight that advances is watched', async ({ page }) => {
  await open(page);
  const labels = await page
    .locator('.spotlight-room [aria-label]:has(.slide:nth-child(2))')
    .evaluateAll((cards) => cards.map((card) => card.getAttribute('aria-label')!));
  expect([...new Set(labels)].sort()).toEqual([...ADVANCING].sort());
});

test('a slow load leaves every spotlight on its first project', async ({ page }) => {
  await page.route('**/screens/terra-banner.webp', async (route) => {
    await page.locator('.fill').first().waitFor({ state: 'attached' });
    await page.waitForTimeout(250);
    await route.continue();
  });
  await open(page);
  const fills = await page
    .locator('.fill')
    .evaluateAll((all) =>
      all.flatMap((fill) =>
        fill.getAnimations().map(({ playState, currentTime }) => ({ playState, currentTime }))
      )
    );
  expect(fills).toEqual(ADVANCING.map(() => ({ playState: 'paused', currentTime: 0 })));
  for (const label of ADVANCING)
    await expect(room(page, label).first().locator('.slide').first()).toHaveClass(/slide--on/);
});

for (const width of [1440, 390])
  for (const label of ADVANCING)
    test(`nothing shifts while ${label} advances at ${width}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      test.setTimeout(60_000);
      await stillAura(page);
      await throttle(page);
      await watchShifts(page);
      await open(page);
      const card = room(page, label).first();
      await card.scrollIntoViewIfNeeded();
      await card.evaluate((el) => el.setAttribute('data-advancing', ''));
      await watchPlaces(page);
      await apart(page, '[data-advancing]');
      const boxes = () =>
        card.evaluate((el) => {
          const top = document.querySelector('main')!.getBoundingClientRect().top;
          const own = el.closest('figure') ?? el;
          const next = own.nextElementSibling ?? own;
          return [el, next].map((node) => {
            const box = node.getBoundingClientRect();
            return [box.left, box.top - top, box.width, box.height];
          });
        });
      const first = await boxes();
      const count = await card.locator('.slide').count();
      expect(count).toBeGreaterThan(1);
      for (let i = 1; i <= count; i++) {
        await advance(card);
        await expect(card.locator('.slide').nth(i % count)).toHaveClass(/slide--on/);
        expect(await boxes()).toEqual(first);
        const actions = card.locator('.slide--on .copy--on :is(a, button), .layer--on > a');
        for (const at of [...Array(await actions.count()).keys()].slice(0, 3)) {
          await actions.nth(at).hover({ force: true });
          await actions.nth(at).focus();
        }
        await rest(page);
        expect(await boxes()).toEqual(first);
        await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
        await page.mouse.move(0, 0);
      }
      expect(await placesMoved(page)).toEqual([]);
      expect(await shiftsOf(page)).toEqual([]);
    });
