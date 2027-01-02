import { expect, type Locator, type Page } from '@playwright/test';
import {
  bothThemes,
  everyMode,
  expectNoOverflow,
  gotoDocs,
  paceOf,
  slowMotion,
  test
} from '../e2e/helpers';

type Pose = { transform: string; scale: string; translate: string; opacity: number };
type Sample = { at: number; value: number };

declare global {
  interface Window {
    e2eMotion?: { samples: Sample[]; stop: () => void };
    e2eWatch?: Record<string, { samples: Sample[]; stop: () => void }>;
    e2eHold?: { names: string[]; release: () => void };
  }
}

const tiles = (page: Page) => page.locator('#lift .tiles .tile');
const rows = (page: Page) => page.locator('#lists .vars > li:not([data-leaving])');
const popover = (page: Page) => page.getByRole('dialog', { name: 'Preview link' });

const pose = (target: Locator) =>
  target.evaluate((el): Pose => {
    const style = getComputedStyle(el);
    return {
      transform: style.transform,
      scale: style.scale === 'none' ? '1' : style.scale,
      translate: style.translate === 'none' ? '0px' : style.translate,
      opacity: Number(style.opacity)
    };
  });

const size = (target: Locator) =>
  target.evaluate((el) => {
    const [a = 1] = getComputedStyle(el)
      .transform.replace(/^matrix\(|\)$/g, '')
      .split(',')
      .map(Number);
    return Number.isFinite(a) ? a : 1;
  });

const shadow = (target: Locator) =>
  target.evaluate((el) => {
    const style = getComputedStyle(el, '::after');
    return { opacity: Number(style.opacity), shadow: style.boxShadow };
  });

async function record(target: Locator, read: 'size' | 'top' | 'scale') {
  await target.evaluate((el, what) => {
    const samples: Sample[] = [];
    let frame = 0;
    const value = () => {
      if (what === 'top') return el.getBoundingClientRect().top;
      const style = getComputedStyle(el);
      if (what === 'scale') return style.scale === 'none' ? 1 : parseFloat(style.scale);
      const [a = 1] = style.transform
        .replace(/^matrix\(|\)$/g, '')
        .split(',')
        .map(Number);
      return Number.isFinite(a) ? a : 1;
    };
    const tick = () => {
      samples.push({ at: performance.now(), value: value() });
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    window.e2eMotion = { samples, stop: () => cancelAnimationFrame(frame) };
  }, read);
}

const recorded = (page: Page) =>
  page.evaluate(() => {
    window.e2eMotion?.stop();
    const samples = window.e2eMotion?.samples ?? [];
    delete window.e2eMotion;
    return samples;
  });

type Watched = 'opacity' | 'scale' | 'top' | 'width' | 'height' | 'gap';

async function watch(page: Page, slot: string, selector: string, read: Watched, sticky = true) {
  await page.evaluate(
    ({ slot, selector, read, sticky, rate }) => {
      const samples: Sample[] = [];
      let frame = 0;
      let kept: Element | null = null;
      const value = (el: Element) => {
        const rect = el.getBoundingClientRect();
        if (read === 'top') return rect.top;
        if (read === 'width') return rect.width;
        if (read === 'height') return rect.height;
        if (read === 'gap') {
          const last = [...el.children]
            .filter((child) => !child.hasAttribute('data-leaving'))
            .at(-1);
          return last ? last.getBoundingClientRect().bottom - rect.bottom : 0;
        }
        const style = getComputedStyle(el);
        if (read === 'opacity') return Number(style.opacity);
        return style.scale === 'none' ? 1 : parseFloat(style.scale);
      };
      const tick = (now: number) => {
        const el = sticky
          ? (kept ??= document.querySelector(selector))
          : document.querySelector(selector);
        if (el?.isConnected) samples.push({ at: now / rate, value: value(el) });
        frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
      (window.e2eWatch ??= {})[slot] = { samples, stop: () => cancelAnimationFrame(frame) };
    },
    { slot, selector, read, sticky, rate: paceOf(page) }
  );
}

const watched = (page: Page, slot: string) =>
  page.evaluate((name) => {
    const entry = window.e2eWatch?.[name];
    entry?.stop();
    if (window.e2eWatch) delete window.e2eWatch[name];
    return entry?.samples ?? [];
  }, slot);

const peakAt = (samples: Sample[]) =>
  samples.reduce((best, sample, i) => (sample.value > samples[best].value ? i : best), 0);

const troughAt = (samples: Sample[]) =>
  samples.reduce((best, sample, i) => (sample.value < samples[best].value ? i : best), 0);

const steps = (samples: Sample[]) =>
  samples.slice(1).map((sample, i) => Math.abs(sample.value - samples[i].value));

const paced = (samples: Sample[]) =>
  samples
    .slice(1)
    .map(
      (sample, i) =>
        Math.abs(sample.value - samples[i].value) / Math.max(1, (sample.at - samples[i].at) / 17)
    );

const whenOpacity = (page: Page, selector: string, past: number, act: string) =>
  page.evaluate(
    ({ selector, past, act }) => {
      const rising = past > 0;
      const tick = () => {
        const el = document.querySelector(selector);
        const opacity = el ? Number(getComputedStyle(el).opacity) : rising ? 0 : 1;
        const there = rising ? opacity > past : opacity < -past;
        if (!there) {
          requestAnimationFrame(tick);
          return;
        }
        const target = document.querySelector<HTMLElement>(act)!;
        if (target instanceof HTMLInputElement) {
          target.value = '';
          target.dispatchEvent(new Event('input', { bubbles: true }));
        } else target.click();
        (window as unknown as { e2eActed: boolean }).e2eActed = true;
      };
      requestAnimationFrame(tick);
    },
    { selector, past, act }
  );

const acted = (page: Page) =>
  page.evaluate(() => (window as unknown as { e2eActed?: boolean }).e2eActed === true);

const distinct = (samples: Sample[], from: number, to: number) => {
  const low = Math.min(from, to);
  const high = Math.max(from, to);
  const span = high - low;
  return new Set(
    samples
      .map(({ value }) => value)
      .filter((value) => value > low + span * 0.02 && value < high - span * 0.02)
      .map((value) => value.toFixed(4))
  ).size;
};

async function firstFrame(page: Page, open: () => Promise<void>, panel: Locator) {
  await page.evaluate(() => {
    const hold = () => {
      for (const animation of document.getAnimations()) {
        const target = (animation.effect as KeyframeEffect | null)?.target;
        if (!target?.closest('[data-grow]') || animation.playState === 'paused') continue;
        animation.pause();
        animation.currentTime = 0;
      }
    };
    document.addEventListener('transitionrun', hold, true);
    (window as unknown as { e2eRelease: () => void }).e2eRelease = () => {
      document.removeEventListener('transitionrun', hold, true);
      for (const animation of document.getAnimations()) animation.finish();
    };
  });
  await open();
  await expect(panel).toHaveAttribute('data-open', '');
  await expect.poll(() => panel.evaluate((el) => el.getAnimations().length)).toBeGreaterThan(0);
  const first = await panel.evaluate((el) => {
    const style = getComputedStyle(el);
    const rect = el.getBoundingClientRect();
    return {
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height,
      scale: style.scale === 'none' ? 1 : parseFloat(style.scale.split(' ').at(-1)!),
      shift: parseFloat(style.translate.split(' ')[1]) || 0,
      opacity: Number(style.opacity)
    };
  });
  await page.evaluate(() => (window as unknown as { e2eRelease: () => void }).e2eRelease());
  await expect.poll(() => panel.evaluate((el) => el.getAnimations().length)).toBe(0);
  const last = await panel.evaluate((el) => {
    const rect = el.getBoundingClientRect();
    return { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
  });
  const wide = first.width / last.width;
  const tall = first.height / last.height;
  return {
    first,
    last,
    origin: {
      x: (first.left - wide * last.left) / (1 - wide),
      y: (first.top - first.shift - tall * last.top) / (1 - tall)
    }
  };
}

const middle = async (target: Locator) => {
  const box = (await target.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

async function calm(page: Page, tier: 'media' | 'motion-reduce' | 'motion-off' | null) {
  await page.emulateMedia({ reducedMotion: tier === 'media' ? 'reduce' : 'no-preference' });
  await page.evaluate((name) => {
    document.documentElement.classList.remove('motion-reduce', 'motion-off');
    if (name && name !== 'media') document.documentElement.classList.add(name);
  }, tier);
}

test('motion page fits and shows every piece', everyMode, async ({ warmPage: page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await gotoDocs(page, '/motion');
  await expectNoOverflow(page);
  for (const id of ['lift', 'press', 'group', 'grow', 'lists', 'stagger', 'resize', 'shared'])
    await expect(page.locator(`#${id} .frame-box`)).toBeVisible();
  expect(errors).toEqual([]);
});

test('hovering a tile lifts it, raises its shadow and dims its neighbours', async ({
  warmPage: page
}) => {
  await gotoDocs(page, '/motion');
  const tile = tiles(page).first();
  const neighbour = tiles(page).nth(1).locator('xpath=..');
  await tile.scrollIntoViewIfNeeded();
  const before = {
    tile: await pose(tile),
    shadow: await shadow(tile),
    near: await pose(neighbour)
  };
  expect(before.shadow.opacity).toBe(0);
  expect(before.near.opacity).toBe(1);

  await tile.hover();
  await expect.poll(() => size(tile)).toBeGreaterThan(1.01);
  await expect.poll(async () => (await shadow(tile)).opacity).toBe(1);
  const lifted = await pose(tile);
  expect(lifted.transform).not.toBe(before.tile.transform);
  expect((await shadow(tile)).shadow).not.toBe('none');
  await expect.poll(async () => (await pose(neighbour)).opacity).toBeCloseTo(0.92, 2);
  expect(parseFloat((await pose(neighbour)).scale)).toBeCloseTo(0.99, 2);

  await page.mouse.move(0, 0);
  await expect.poll(() => size(tile)).toBe(1);
  await expect.poll(async () => (await pose(neighbour)).opacity).toBe(1);
});

test('a tile stays where it is while the pointer moves over it', async ({ warmPage: page }) => {
  await gotoDocs(page, '/motion');
  const tile = tiles(page).nth(1);
  await tile.scrollIntoViewIfNeeded();
  const box = (await tile.boundingBox())!;
  const drawn = () =>
    tile.evaluate((el) =>
      [el, ...el.querySelectorAll<HTMLElement>('*')].map((node) => {
        const { transform, translate, rotate } = getComputedStyle(node);
        return [transform, translate, rotate].join(' ');
      })
    );
  await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.2);
  await expect.poll(() => size(tile)).toBeGreaterThan(1.01);
  await tile.evaluate((el) => Promise.all(el.getAnimations().map((each) => each.finished)));
  const first = await drawn();
  for (const [x, y] of [
    [0.5, 0.4],
    [0.8, 0.7]
  ]) {
    await page.mouse.move(box.x + box.width * x, box.y + box.height * y, { steps: 4 });
    expect(await drawn()).toEqual(first);
  }
});

for (const [name, path, find] of [
  ['tile', '/motion', (page: Page) => tiles(page).nth(1)],
  [
    'card',
    '/components/content/card',
    (page: Page) => page.locator('main [data-lift="card"]').first()
  ]
] as const) {
  test(`a hovered ${name} is back at rest within 200ms of the pointer leaving`, async ({
    warmPage: page
  }) => {
    await gotoDocs(page, path);
    const target = find(page);
    await target.scrollIntoViewIfNeeded();
    await page.mouse.move(0, 0);
    const read = () =>
      target.evaluate((el) => {
        const at = getComputedStyle(el);
        const after = getComputedStyle(el, '::after');
        return [at.transform, at.boxShadow, at.scale, after.opacity];
      });
    const rest = await read();
    await target.hover();
    await expect.poll(read).not.toEqual(rest);
    await target.evaluate((el) =>
      Promise.all(el.getAnimations({ subtree: true }).map((each) => each.finished))
    );
    await target.evaluate((el) => {
      Object.assign(window, {
        back: new Promise<number>((done) => {
          el.addEventListener(
            'pointerleave',
            () => {
              requestAnimationFrame(() =>
                done(
                  Math.max(
                    0,
                    ...el
                      .getAnimations({ subtree: true })
                      .map(({ effect }) => Number(effect!.getComputedTiming().endTime))
                  )
                )
              );
            },
            { once: true }
          );
        })
      });
    });
    await page.mouse.move(0, 0);
    const back = page.evaluate(() => (window as unknown as { back: Promise<number> }).back);
    expect(await back).toBeLessThan(200);
    await expect.poll(read).toEqual(rest);
  });
}

test('a disclosure opens over time, turns its chevron 90 degrees and is inert when closed', async ({
  warmPage: page
}) => {
  await gotoDocs(page, '/motion?tempo=4');
  const summary = page.getByRole('button', { name: 'Build settings' });
  const fold = page.locator('#press .fold');
  await summary.scrollIntoViewIfNeeded();
  await expect(fold).toHaveJSProperty('inert', true);
  expect((await fold.boundingBox())!.height).toBe(0);
  await watch(page, 'height', '#press .fold', 'height');
  await summary.click();
  await expect(summary).toHaveAttribute('aria-expanded', 'true');
  await expect(fold).toHaveJSProperty('inert', false);
  await expect
    .poll(() => page.locator('#press').evaluate((el) => el.getAnimations({ subtree: true }).length))
    .toBe(0);
  const height = await watched(page, 'height');
  const full = (await fold.boundingBox())!.height;
  expect(full).toBeGreaterThan(30);
  expect(distinct(height, 0, full)).toBeGreaterThanOrEqual(3);
  expect(
    await page.locator('#press .chevron[data-open]').evaluate((el) => getComputedStyle(el).rotate)
  ).toBe('90deg');
  await summary.click();
  await expect(fold).toHaveJSProperty('inert', true);
  await expect.poll(async () => (await fold.boundingBox())!.height).toBe(0);
});

test('a lifted tile takes no room from what is outside its group', async ({ warmPage: page }) => {
  await gotoDocs(page, '/motion');
  const tile = tiles(page).first();
  const outside = page.locator('#lift .kinds');
  await tile.scrollIntoViewIfNeeded();
  const before = await outside.boundingBox();
  await tile.hover();
  await expect.poll(() => size(tile)).toBeGreaterThan(1.01);
  expect(await outside.boundingBox()).toEqual(before);
  await page.mouse.move(0, 0);
});

test('tabbing to a tile gives it the ring and the lift', async ({ warmPage: page }) => {
  await gotoDocs(page, '/motion');
  const tile = tiles(page).first();
  await tiles(page).nth(1).focus();
  await page.keyboard.press('Shift+Tab');
  await expect(tile).toBeFocused();
  await expect.poll(() => size(tile)).toBeGreaterThan(1.01);
  await expect.poll(async () => (await shadow(tile)).opacity).toBe(1);
  const ring = await tile.evaluate((el) => {
    const style = getComputedStyle(el);
    return { style: style.outlineStyle, width: parseFloat(style.outlineWidth) };
  });
  expect(ring.style).toBe('solid');
  expect(ring.width).toBeGreaterThanOrEqual(2);
  const neighbour = tiles(page).nth(1).locator('xpath=..');
  await expect.poll(async () => (await pose(neighbour)).opacity).toBeCloseTo(0.92, 2);
  await tile.blur();
  await expect.poll(() => size(tile)).toBe(1);
});

test('removing a row moves the rows below over time', async ({ slowPage: page }) => {
  await gotoDocs(page, '/motion');
  const below = page.locator(
    `#lists [data-row="${await rows(page).nth(1).getAttribute('data-row')}"]`
  );
  await below.scrollIntoViewIfNeeded();
  const first = (await rows(page).first().boundingBox())!;
  const from = (await below.boundingBox())!.y;
  await record(below, 'top');
  await rows(page).first().getByRole('button').click();
  await expect(rows(page)).toHaveCount(3);
  await expect.poll(async () => (await below.boundingBox())!.y).toBeCloseTo(first.y, 0);
  await page.waitForTimeout(100);
  const samples = await recorded(page);
  expect(distinct(samples, from, first.y)).toBeGreaterThanOrEqual(3);
  expect(Math.max(...steps(samples))).toBeLessThan((from - first.y) * 0.6);
});

test('removing a row closes the list once, without a step back', async ({ slowPage: page }) => {
  await gotoDocs(page, '/motion');
  const list = page.locator('#lists .vars');
  const count = page.locator('#lists .count');
  await list.scrollIntoViewIfNeeded();
  const from = (await count.boundingBox())!.y;
  await record(count, 'top');
  await rows(page).first().getByRole('button').click();
  await expect(page.locator('#lists .vars > li')).toHaveCount(3);
  await expect.poll(() => list.evaluate((el) => el.getAnimations().length)).toBe(0);
  const to = (await count.boundingBox())!.y;
  const samples = await recorded(page);
  expect(to).toBeLessThan(from - 40);
  expect(distinct(samples, from, to)).toBeGreaterThanOrEqual(3);
  expect(samples.slice(1).every(({ value }, i) => value <= samples[i].value + 0.5)).toBe(true);
});

test('adding a row makes room for it over time', async ({ slowPage: page }) => {
  await gotoDocs(page, '/motion');
  const list = page.locator('#lists .vars');
  const count = page.locator('#lists .count');
  await list.scrollIntoViewIfNeeded();
  const from = (await count.boundingBox())!.y;
  await record(count, 'top');
  await page.getByRole('button', { name: 'Add variable' }).click();
  await expect(rows(page)).toHaveCount(5);
  await expect.poll(async () => (await count.boundingBox())!.y).toBeGreaterThan(from + 40);
  await expect.poll(() => list.evaluate((el) => el.getAnimations().length)).toBe(0);
  const to = (await count.boundingBox())!.y;
  const samples = await recorded(page);
  expect(distinct(samples, from, to)).toBeGreaterThanOrEqual(3);
});

test('a popover starts at the button that opened it', async ({ warmPage: page }) => {
  await gotoDocs(page, '/motion');
  const trigger = page.getByRole('button', { name: 'Preview link' });
  await trigger.scrollIntoViewIfNeeded();
  const at = await middle(trigger);
  const { first, origin } = await firstFrame(page, () => trigger.click(), popover(page));
  expect(first.opacity).toBeLessThan(0.05);
  expect(first.scale).toBeCloseTo(0.92, 2);
  expect(Math.abs(origin.x - at.x)).toBeLessThan(1.5);
  expect(Math.abs(origin.y - at.y)).toBeLessThan(1.5);
  await page.keyboard.press('Escape');
  await expect(popover(page)).toBeHidden();
});

test('a sheet starts at its button, and at its own centre from the keyboard', async ({
  warmPage: page
}) => {
  await gotoDocs(page, '/motion');
  const trigger = page.getByRole('button', { name: /deployment details/i });
  const sheet = page.getByRole('dialog', { name: 'Deployment details' });
  await trigger.scrollIntoViewIfNeeded();
  const at = await middle(trigger);
  const clicked = await firstFrame(page, () => trigger.click(), sheet);
  expect(clicked.first.scale).toBeCloseTo(0.94, 2);
  expect(Math.abs(clicked.origin.x - at.x)).toBeLessThan(1.5);
  expect(Math.abs(clicked.origin.y - at.y)).toBeLessThan(1.5);
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();

  await trigger.blur();
  const keyed = await firstFrame(page, () => page.keyboard.press('d'), sheet);
  expect(Math.abs(keyed.origin.x - (keyed.last.left + keyed.last.width / 2))).toBeLessThan(1.5);
  expect(Math.abs(keyed.origin.y - (keyed.last.top + keyed.last.height / 2))).toBeLessThan(1.5);
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
});

test('leaving a tile in the middle of its lift does not jump', async ({ warmPage: page }) => {
  await gotoDocs(page, '/motion');
  const tile = tiles(page).nth(2);
  await tile.scrollIntoViewIfNeeded();
  const at = await middle(tile);
  await tile.evaluate((el) => {
    const lift = () => {
      const { scale, transform } = getComputedStyle(el);
      const grown = scale === 'none' ? 1 : parseFloat(scale);
      return grown * new DOMMatrix(transform === 'none' ? '' : transform).a;
    };
    const turn = new Promise((done) => {
      const watch = () => {
        if (lift() <= 1.004) return requestAnimationFrame(watch);
        el.addEventListener(
          'pointerleave',
          () => {
            const left = lift();
            requestAnimationFrame(() => {
              const back = el
                .getAnimations()
                .filter((each) =>
                  /scale|transform/.test((each as CSSTransition).transitionProperty)
                );
              for (const each of back) {
                each.pause();
                each.currentTime = 0;
              }
              const start = lift();
              for (const each of back) each.currentTime = 40;
              const middle = lift();
              for (const each of back) each.finish();
              done({ left, start, middle, moving: back.length });
            });
          },
          { once: true }
        );
        Object.assign(window, { lifted: true });
      };
      requestAnimationFrame(watch);
    });
    Object.assign(window, { turn });
  });
  await page.mouse.move(at.x, at.y);
  await page.waitForFunction(() => 'lifted' in window);
  await page.mouse.move(0, 0);
  const turn = await page.evaluate(
    () =>
      (
        window as unknown as {
          turn: Promise<Record<'left' | 'start' | 'middle' | 'moving', number>>;
        }
      ).turn
  );
  expect(turn.moving).toBeGreaterThan(0);
  expect(turn.left).toBeGreaterThan(1.004);
  expect(turn.left).toBeLessThan(1.0155);
  expect(Math.abs(turn.start - turn.left)).toBeLessThan(0.003);
  expect(turn.middle).toBeGreaterThan(1);
  expect(turn.middle).toBeLessThan(turn.start);
  await expect.poll(() => size(tile)).toBe(1);
});

test('closing a popover while it opens does not jump', async ({ slowPage: page }) => {
  await gotoDocs(page, '/motion');
  const trigger = page.getByRole('button', { name: 'Preview link' });
  const panel = page.locator('#grow [data-grow="popover"]');
  await trigger.scrollIntoViewIfNeeded();
  const turn = await panel.evaluate(
    async (el, button) => {
      const tall = () => {
        const [wide = 1, high = wide] = getComputedStyle(el).scale.split(' ').map(Number);
        return Number.isFinite(high) ? high : 1;
      };
      const scaling = () =>
        el
          .getAnimations()
          .filter(
            (animation): animation is CSSTransition =>
              animation instanceof CSSTransition && animation.transitionProperty === 'scale'
          );
      const until = async (done: () => boolean) => {
        for (let hop = 0; hop < 200 && !done(); hop++) await Promise.resolve();
        return done();
      };
      const rest = tall();
      (button as HTMLElement).click();
      const opened = await until(() => el.hasAttribute('data-open'));
      void tall();
      const opening = scaling();
      for (const animation of el.getAnimations()) {
        animation.pause();
        animation.currentTime = 40;
      }
      const before = tall();
      (button as HTMLElement).click();
      const closed = await until(() => !el.hasAttribute('data-open'));
      const after = tall();
      const closing = scaling().filter((animation) => !opening.includes(animation));
      const path: { at: number; value: number }[] = [];
      for (const animation of closing) {
        const length = Number(animation.effect?.getComputedTiming().endTime);
        animation.pause();
        for (let at = 0; at < 48; at++) {
          animation.currentTime = (length * at) / 48;
          path.push({ at: (length * at) / 48, value: tall() });
        }
        animation.finish();
        path.push({ at: length, value: tall() });
      }
      for (const animation of el.getAnimations()) animation.finish();
      return {
        rest,
        opened,
        closed,
        before,
        after,
        path,
        opening: opening.length,
        closing: closing.length
      };
    },
    await trigger.elementHandle()
  );
  expect(turn.opened).toBe(true);
  expect(turn.closed).toBe(true);
  expect(turn.opening).toBe(1);
  expect(turn.closing).toBe(1);
  expect(turn.rest).toBeLessThan(0.93);
  expect(turn.before).toBeGreaterThan(0.93);
  expect(turn.before).toBeLessThan(1);
  expect(Math.abs(turn.after - turn.before)).toBeLessThan(0.005);
  expect(Math.abs(turn.path[0].value - turn.before)).toBeLessThan(0.005);
  expect(Math.max(...steps(turn.path))).toBeLessThan(0.06);
  expect(distinct(turn.path, turn.rest, turn.before)).toBeGreaterThanOrEqual(2);
  expect(turn.path.at(-1)!.value).toBeCloseTo(turn.rest, 3);
  await expect(popover(page)).toBeHidden();
});

for (const tier of ['media', 'motion-reduce', 'motion-off'] as const) {
  test(`reduced motion (${tier}) changes no transform`, async ({ warmPage: page }) => {
    await gotoDocs(page, '/motion');
    await calm(page, tier);
    try {
      const tile = tiles(page).first();
      const neighbour = tiles(page).nth(1).locator('xpath=..');
      await tile.scrollIntoViewIfNeeded();
      const still = { tile: await pose(tile), near: await pose(neighbour) };
      expect((await shadow(tile)).opacity).toBe(0);
      await tile.hover();
      await expect.poll(async () => (await shadow(tile)).opacity).toBe(1);
      await page.waitForTimeout(200);
      const hovered = { tile: await pose(tile), near: await pose(neighbour) };
      expect(hovered.tile.transform).toBe(still.tile.transform);
      expect(hovered.near.scale).toBe(still.near.scale);
      expect(hovered.near.translate).toBe(still.near.translate);
      expect(
        await tile.evaluate((el) =>
          [el, ...el.querySelectorAll('*')].every((node) =>
            ['none', 'matrix(1, 0, 0, 1, 0, 0)'].includes(getComputedStyle(node).transform)
          )
        )
      ).toBe(true);
      await page.mouse.move(0, 0);

      await rows(page).first().scrollIntoViewIfNeeded();
      await page.evaluate(() => {
        const seen: string[] = [];
        const list = document.querySelector('#lists .vars')!;
        const note = () => {
          for (const animation of list.getAnimations({ subtree: true }))
            for (const frame of (animation.effect as KeyframeEffect).getKeyframes())
              for (const name of ['transform', 'translate', 'scale', 'rotate'])
                if (name in frame && !['none', '1', '0px', '0px 0px'].includes(String(frame[name])))
                  seen.push(`${name}: ${String(frame[name])}`);
          (window as unknown as { e2eSeen: string[] }).e2eSeen = seen;
          requestAnimationFrame(note);
        };
        note();
      });
      await rows(page).first().getByRole('button').click();
      await expect(rows(page)).toHaveCount(3);
      await page.waitForTimeout(250);
      expect(
        await page.evaluate(() => (window as unknown as { e2eSeen: string[] }).e2eSeen)
      ).toEqual([]);

      const trigger = page.getByRole('button', { name: 'Preview link' });
      await trigger.scrollIntoViewIfNeeded();
      await record(page.locator('#grow [data-grow="popover"]'), 'scale');
      await trigger.click();
      await expect(popover(page)).toBeVisible();
      await page.waitForTimeout(200);
      await page.keyboard.press('Escape');
      await expect(popover(page)).toBeHidden();
      const samples = await recorded(page);
      expect(samples.every(({ value }) => value === 1)).toBe(true);
    } finally {
      await calm(page, null);
    }
  });
}

test('touch presses but does not lift on hover', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  try {
    await gotoDocs(page, '/motion');
    const tile = tiles(page).first();
    await tile.scrollIntoViewIfNeeded();
    const at = await middle(tile);
    await page.mouse.move(at.x, at.y);
    await page.waitForTimeout(250);
    expect(await size(tile)).toBe(1);
    expect((await shadow(tile)).opacity).toBe(0);

    await page.mouse.down();
    await expect.poll(() => size(tile)).toBeLessThan(0.995);
    expect((await shadow(tile)).opacity).toBe(0);
    await page.mouse.up();
    await expect.poll(() => size(tile)).toBe(1);
  } finally {
    await context.close();
  }
});

test('an app icon travels from the list to its page', async ({ warmPage: page }) => {
  await gotoDocs(page, '/motion');
  const row = page.locator('#shared .app').first();
  await row.scrollIntoViewIfNeeded();
  const from = (await row.locator('.icon').boundingBox())!;
  await row.click();
  const icon = page.locator('#shared .detail .icon');
  await expect(icon).toBeVisible();
  const early = (await icon.boundingBox())!;
  expect(early.width).toBeLessThan(60);
  expect(Math.abs(early.x - from.x)).toBeLessThan(24);
  await expect.poll(async () => (await icon.boundingBox())!.width).toBeCloseTo(64, 0);
  await page.getByRole('link', { name: 'All apps' }).click();
  await expect(page.locator('#shared .app')).toHaveCount(3);
});

const apart = (page: Page, one: Buffer, other: Buffer) =>
  page.evaluate(
    async (shots) => {
      const [a, b] = await Promise.all(
        shots.map(async (shot) => {
          const bytes = Uint8Array.from(atob(shot), (char) => char.charCodeAt(0));
          const image = await createImageBitmap(new Blob([bytes]));
          const pen = new OffscreenCanvas(image.width, image.height).getContext('2d')!;
          pen.drawImage(image, 0, 0);
          return pen.getImageData(0, 0, image.width, image.height).data;
        })
      );
      if (a.length !== b.length) return 255;
      return a.reduce((most, value, i) => Math.max(most, Math.abs(value - b[i])), 0);
    },
    [one.toString('base64'), other.toString('base64')]
  );

test(
  'opening an app fades only the page body and shows one copy of the icon',
  bothThemes,
  async ({ warmPage: page }) => {
    await gotoDocs(page, '/motion');
    const row = page.locator('#shared .app').nth(1);
    await row.scrollIntoViewIfNeeded();
    await page.mouse.move(700, 20);
    const frame = (await page.locator('#shared .frame-box').boundingBox())!;
    const side = { x: 0, y: 80, width: 220, height: 400 };
    const ground = { x: frame.x - 40, y: frame.y, width: 32, height: frame.height };
    const edge = {
      x: frame.x + frame.width - 220,
      y: frame.y + frame.height - 30,
      width: 200,
      height: 40
    };
    const title = (await page.locator('#shared h2').first().boundingBox())!;
    const views = (await page.locator('#shared .views').boundingBox())!;
    const clips = {
      side,
      ground,
      edge,
      bar: { x: 260, y: 0, width: 600, height: 52 },
      title: { x: title.x, y: title.y, width: title.width, height: title.height },
      blank: { x: views.x + views.width / 2 - 60, y: views.y + 8, width: 120, height: 8 }
    };
    type Patch = keyof typeof clips;
    const shoot = async () => {
      const shots = {} as Record<Patch, Buffer>;
      for (const name of Object.keys(clips) as Patch[]) {
        shots[name] = await page.screenshot({ clip: clips[name] });
      }
      return shots;
    };
    let before = await shoot();
    await expect(async () => {
      const last = before;
      before = await shoot();
      for (const name of Object.keys(clips) as Patch[])
        expect(before[name].equals(last[name]), name).toBe(true);
    }).toPass();
    await page.evaluate(() => {
      const names: string[] = [];
      let on = true;
      const hold = () => {
        for (const animation of document.getAnimations()) {
          const effect = animation.effect as KeyframeEffect | null;
          const pseudo = effect?.pseudoElement ?? '';
          if (!pseudo.startsWith('::view-transition') || animation.playState === 'paused') continue;
          animation.pause();
          animation.currentTime = Number(effect!.getComputedTiming().duration) / 2;
          names.push(pseudo);
        }
        if (on) requestAnimationFrame(hold);
      };
      requestAnimationFrame(hold);
      window.e2eHold = {
        names,
        release: () => {
          on = false;
          for (const animation of document.getAnimations()) {
            const effect = animation.effect as KeyframeEffect | null;
            if (effect?.pseudoElement?.startsWith('::view-transition')) animation.finish();
          }
        }
      };
    });
    await row.evaluate((el: HTMLElement) => el.click());
    await expect
      .poll(() => page.evaluate(() => window.e2eHold!.names))
      .toContain('::view-transition-old(shared-page)');
    const held = await page.evaluate(() => window.e2eHold!.names);
    expect(held).toContain('::view-transition-new(shared-page)');
    expect(held.filter((name) => name.includes('(root)'))).toEqual([]);
    const during = await shoot();
    for (const name of Object.keys(clips) as Patch[]) {
      expect(await apart(page, during[name], before[name]), name).toBeLessThanOrEqual(1);
    }
    const layer = await page.evaluate(() => {
      const root = document.documentElement;
      const box = document.querySelector('#shared .views')!.getBoundingClientRect();
      const group = getComputedStyle(root, '::view-transition-group(shared-page)');
      return {
        width: parseFloat(group.width),
        height: parseFloat(group.height),
        box: { width: box.width, height: box.height },
        tall: document.querySelector('main')!.getBoundingClientRect().height
      };
    });
    expect(Math.abs(layer.width - layer.box.width)).toBeLessThanOrEqual(1);
    expect(layer.height).toBeLessThan(layer.tall / 4);

    const icon = page.locator('#shared .detail .icon');
    const copies = await icon.evaluate((el: HTMLElement) => {
      const name = el.style.getPropertyValue('view-transition-name');
      const root = document.documentElement;
      return {
        name,
        fresh: getComputedStyle(root, `::view-transition-new(${name})`).opacity
      };
    });
    expect(copies.name).toMatch(/^shared-part-/);
    expect(copies.fresh).toBe('1');
    expect(held).not.toContain(`::view-transition-old(${copies.name})`);
    expect(held.some((name) => /old\(shared-part-/.test(name))).toBe(true);

    await page.evaluate(() => window.e2eHold!.release());
    await expect.poll(async () => (await icon.boundingBox())!.width).toBeCloseTo(64, 0);
    await page.getByRole('link', { name: 'All apps' }).click();
    await expect(page.locator('#shared .app')).toHaveCount(3);
  }
);

const keepsRealTime = async (page: Page) => {
  await watch(page, 'clock', '#lists .vars', 'top');
  const { sampled, real } = await page.evaluate(async () => {
    const frame = () => new Promise(requestAnimationFrame);
    const { samples } = window.e2eWatch!.clock;
    while (!samples.length) await frame();
    const first = samples.at(-1)!.at;
    const started = performance.now();
    for (let i = 0; i < 60; i++) await frame();
    return { sampled: samples.at(-1)!.at - first, real: performance.now() - started };
  });
  await watched(page, 'clock');
  expect(sampled / real).toBeGreaterThan(0.7);
  expect(sampled / real).toBeLessThan(1.4);
};

test('samples keep real time at the slowMotion rate', async ({ warmPage: page }) => {
  await gotoDocs(page, '/motion');
  await slowMotion(page);
  await keepsRealTime(page);
});

test('samples keep real time at the slowPage rate', async ({ slowPage: page }) => {
  await gotoDocs(page, '/motion');
  await keepsRealTime(page);
});

test('turning back halfway through opening an app does not jump', async ({ slowPage: page }) => {
  await gotoDocs(page, '/motion');
  const row = page.locator('#shared .app').nth(2);
  await row.scrollIntoViewIfNeeded();
  const part = '#shared [data-shared="app-icon-mailer"]';
  const home = (await page.locator(part).boundingBox())!;
  await watch(page, 'top', part, 'top', false);
  await watch(page, 'width', part, 'width', false);
  await row.evaluate((el: HTMLElement) => el.click());
  await expect(page.locator('#shared .detail')).toBeVisible();
  await expect
    .poll(async () => (await page.locator(part).boundingBox())!.width, { intervals: [5] })
    .toBeGreaterThan(48);
  await page.evaluate(() => history.back());
  await expect(page.locator('#shared .app')).toHaveCount(3);
  await expect
    .poll(async () => (await page.locator(part).boundingBox())!.width)
    .toBeCloseTo(home.width, 0);
  await expect.poll(async () => (await page.locator(part).boundingBox())!.y).toBeCloseTo(home.y, 0);
  const tops = await watched(page, 'top');
  const widths = await watched(page, 'width');
  const widest = Math.max(...widths.map(({ value }) => value));
  const travel = Math.max(...tops.map(({ value }) => Math.abs(value - home.y)));
  expect(widest).toBeGreaterThan(40);
  expect(widest).toBeLessThan(63.5);
  expect(travel).toBeGreaterThan(20);
  expect(Math.max(...steps(widths))).toBeLessThan(12);
  expect(Math.max(...paced(tops))).toBeLessThan(travel * 0.45);
});

test('removing a row while it arrives does not jump', async ({ warmPage: page }) => {
  await gotoDocs(page, '/motion');
  await slowMotion(page);
  const list = page.locator('#lists .vars');
  await list.scrollIntoViewIfNeeded();
  const fresh = '#lists .vars > li[data-row="101"]';
  await watch(page, 'opacity', fresh, 'opacity');
  await watch(page, 'scale', fresh, 'scale');
  await whenOpacity(page, fresh, 0.3, `${fresh} button`);
  await page.getByRole('button', { name: 'Add variable' }).click();
  await expect.poll(() => acted(page)).toBe(true);
  await expect(page.locator(fresh)).toHaveCount(0);
  const opacity = await watched(page, 'opacity');
  const scale = await watched(page, 'scale');
  const top = peakAt(opacity);
  expect(opacity[top].value).toBeGreaterThan(0.3);
  expect(opacity[top].value).toBeLessThan(0.97);
  expect(Math.max(...paced(opacity))).toBeLessThan(0.12);
  expect(
    opacity.slice(top).every(({ value }, i, rest) => i === 0 || value <= rest[i - 1].value + 0.01)
  ).toBe(true);
  const largest = peakAt(scale);
  expect(scale[largest].value).toBeLessThan(0.9995);
  expect(Math.max(...paced(scale))).toBeLessThan(0.006);
  expect(
    scale
      .slice(largest)
      .every(({ value }, i, rest) => i === 0 || value <= rest[i - 1].value + 0.001)
  ).toBe(true);
});

test('bringing a row back while it leaves does not restart it', async ({ warmPage: page }) => {
  await gotoDocs(page, '/motion?tempo=4');
  const list = page.locator('#lists .vars');
  await list.scrollIntoViewIfNeeded();
  const port = '#lists .vars > li[data-row="3"]';
  await page.locator(port).evaluate((el) => el.setAttribute('data-e2e-same', ''));
  await watch(page, 'opacity', port, 'opacity');
  await watch(page, 'scale', port, 'scale');
  await expect(page.getByRole('button', { name: 'Undo' })).toBeDisabled();
  await whenOpacity(page, port, -0.75, '#lists [data-actions] button:nth-of-type(3)');
  await page.locator(`${port} button`).evaluate((el: HTMLElement) => el.click());
  await expect.poll(() => acted(page)).toBe(true);
  await expect(rows(page)).toHaveCount(4);
  await expect(page.getByRole('button', { name: 'Undo' })).toBeDisabled();
  expect(await rows(page).nth(2).getAttribute('data-row')).toBe('3');
  await expect
    .poll(() => page.locator(port).evaluate((el) => Number(getComputedStyle(el).opacity)))
    .toBe(1);
  await expect
    .poll(() => list.evaluate((el) => el.getAnimations({ subtree: true }).length))
    .toBe(0);
  await expect(page.locator(port)).toHaveAttribute('data-e2e-same', '');
  const opacity = await watched(page, 'opacity');
  const scale = await watched(page, 'scale');
  const low = troughAt(opacity);
  expect(opacity[low].value).toBeLessThan(0.75);
  expect(opacity[low].value).toBeGreaterThan(0.02);
  expect(Math.max(...paced(opacity))).toBeLessThan(0.12);
  expect(
    opacity.slice(low).every(({ value }, i, rest) => i === 0 || value >= rest[i - 1].value - 0.01)
  ).toBe(true);
  expect(Math.max(...paced(scale))).toBeLessThan(0.012);
});

test('a removed row never cuts off the last row', async ({ warmPage: page }) => {
  await gotoDocs(page, '/motion');
  await slowMotion(page);
  const list = page.locator('#lists .vars');
  await list.scrollIntoViewIfNeeded();
  const height = (await list.boundingBox())!.height;
  await watch(page, 'gap', '#lists .vars', 'gap');
  await rows(page).first().getByRole('button').click();
  await expect(page.locator('#lists .vars > li')).toHaveCount(3);
  await expect
    .poll(() => list.evaluate((el) => el.getAnimations({ subtree: true }).length))
    .toBe(0);
  const gap = await watched(page, 'gap');
  expect((await list.boundingBox())!.height).toBeLessThan(height - 40);
  expect(gap.length).toBeGreaterThan(5);
  expect(Math.max(...gap.map(({ value }) => value))).toBeLessThanOrEqual(1);
});

test('removing a row only ever moves the ones below it, and only up', async ({
  warmPage: page
}) => {
  await gotoDocs(page, '/motion');
  await slowMotion(page);
  const list = page.locator('#lists .vars');
  await list.scrollIntoViewIfNeeded();
  const row = (id: number) => `#lists .vars > li[data-row="${id}"]`;
  const at = async (id: number) => (await page.locator(row(id)).boundingBox())!.y;
  const from = { above: await at(2), gone: await at(3), below: await at(4) };
  await watch(page, 'above', row(2), 'top');
  await watch(page, 'below', row(4), 'top');
  await page.locator(row(3)).getByRole('button').click();
  await expect(page.locator('#lists .vars > li')).toHaveCount(3);
  await expect
    .poll(() => list.evaluate((el) => el.getAnimations({ subtree: true }).length))
    .toBe(0);
  const above = await watched(page, 'above');
  const below = await watched(page, 'below');
  expect(Math.max(...above.map(({ value }) => Math.abs(value - from.above)))).toBeLessThan(1);
  expect(Math.max(...below.map(({ value }) => value))).toBeLessThan(from.below + 1);
  expect(below.at(-1)!.value).toBeCloseTo(from.gone, 0);
});

test('putting a row back at once leaves every row where it was', async ({ warmPage: page }) => {
  await gotoDocs(page, '/motion');
  await slowMotion(page);
  await page.locator('#lists .vars').scrollIntoViewIfNeeded();
  const furthest = await page.evaluate(async () => {
    const kept = [1, 2, 4].map((id) =>
      document.querySelector<HTMLElement>(`#lists .vars > li[data-row="${id}"]`)!
    );
    const tops = () => kept.map((row) => row.getBoundingClientRect().top);
    const frame = () => new Promise(requestAnimationFrame);
    const press = (target: string) => document.querySelector<HTMLElement>(target)!.click();
    const from = tops();
    let off = 0;
    press('#lists .vars > li[data-row="3"] button');
    await frame();
    await frame();
    press('#lists [data-actions] button:nth-of-type(3)');
    for (let i = 0; i < 40; i++) {
      await frame();
      off = Math.max(off, ...tops().map((top, j) => Math.abs(top - from[j])));
    }
    return off;
  });
  await expect(rows(page)).toHaveCount(4);
  expect(furthest).toBeLessThan(30);
});

test('removing several rows at once starts each where it was', async ({ slowPage: page }) => {
  await gotoDocs(page, '/motion');
  const list = page.locator('#lists .vars');
  await list.scrollIntoViewIfNeeded();
  const row = (id: number) => `#lists .vars > li[data-row="${id}"]`;
  const at = async (id: number) => (await page.locator(row(id)).boundingBox())!.y;
  const from = { first: await at(1), second: await at(2), third: await at(3) };
  await watch(page, 'first', row(1), 'top');
  await watch(page, 'second', row(2), 'top');
  await watch(page, 'third', row(3), 'top');
  await page.evaluate(
    (targets) => {
      for (const target of targets) document.querySelector<HTMLElement>(target)!.click();
    },
    [`${row(1)} button`, `${row(2)} button`]
  );
  await expect
    .poll(() => page.locator('#lists .vars > li[data-leaving]').count())
    .toBeGreaterThanOrEqual(1);
  await expect(rows(page)).toHaveCount(2);
  await expect(page.locator('#lists .vars > li')).toHaveCount(2);
  await expect.poll(() => at(3)).toBeCloseTo(from.first, 0);
  await expect
    .poll(() => list.evaluate((el) => el.getAnimations({ subtree: true }).length))
    .toBe(0);
  const first = await watched(page, 'first');
  const second = await watched(page, 'second');
  const third = await watched(page, 'third');
  expect(first.length).toBeGreaterThan(3);
  expect(second.length).toBeGreaterThan(3);
  expect(Math.max(...first.map(({ value }) => Math.abs(value - from.first)))).toBeLessThanOrEqual(
    1
  );
  const slipped = second.map(({ value }) => value - from.second);
  expect(Math.max(...slipped)).toBeLessThanOrEqual(1);
  expect(Math.min(...slipped)).toBeGreaterThan(-48);
  expect(distinct(third, from.third, from.first)).toBeGreaterThanOrEqual(3);
  expect(Math.max(...steps(third))).toBeLessThan((from.third - from.first) * 0.6);
});

test('a row removed, put back and removed again leaves the same way', async ({
  warmPage: page
}) => {
  await gotoDocs(page, '/motion');
  await slowMotion(page);
  const list = page.locator('#lists .vars');
  await list.scrollIntoViewIfNeeded();
  const port = '#lists .vars > li[data-row="3"]';
  const last = '#lists .vars > li[data-row="4"]';
  const from = (await page.locator(port).boundingBox())!.y;
  const below = (await page.locator(last).boundingBox())!.y;
  await watch(page, 'opacity', port, 'opacity', true);
  await watch(page, 'top', port, 'top', true);
  await watch(page, 'below', last, 'top');
  await page.evaluate(
    ({ port, undo }) => {
      const row = document.querySelector<HTMLElement>(port)!;
      const seen: { stage: number; leaving: boolean[]; position: string[]; rose: number } = {
        stage: 0,
        leaving: [],
        position: [],
        rose: 0
      };
      (window as unknown as { e2eAgain: typeof seen }).e2eAgain = seen;
      const opacity = () => Number(getComputedStyle(row).opacity);
      let low = 1;
      const tick = () => {
        const now = opacity();
        if (seen.stage === 0 && now < 0.75) {
          document.querySelector<HTMLElement>(undo)!.click();
          low = now;
          seen.stage = 1;
        } else if (seen.stage === 1 && now > low + 0.05 && !('leaving' in row.dataset)) {
          seen.rose = now;
          row.querySelector<HTMLElement>('button')!.click();
          seen.stage = 2;
        } else if (seen.stage >= 2 && seen.stage < 5) {
          seen.leaving.push('leaving' in row.dataset);
          seen.position.push(row.style.position);
          seen.stage += 1;
        }
        if (seen.stage < 5) requestAnimationFrame(tick);
      };
      row.querySelector<HTMLElement>('button')!.click();
      requestAnimationFrame(tick);
    },
    { port, undo: '#lists [data-actions] button:nth-of-type(3)' }
  );
  type Again = { stage: number; leaving: boolean[]; position: string[]; rose: number };
  const again = () => page.evaluate(() => (window as unknown as { e2eAgain: Again }).e2eAgain);
  await expect.poll(async () => (await again()).stage).toBe(5);
  await expect(page.locator(port)).toHaveCount(0);
  await expect
    .poll(() => list.evaluate((el) => el.getAnimations({ subtree: true }).length))
    .toBe(0);
  const seen = await again();
  expect(seen.rose).toBeLessThan(1);
  expect(seen.leaving).toEqual([true, true, true]);
  expect(seen.position).toEqual(['absolute', 'absolute', 'absolute']);
  const opacity = await watched(page, 'opacity');
  const top = await watched(page, 'top');
  const moved = await watched(page, 'below');
  expect(Math.max(...paced(opacity))).toBeLessThan(0.12);
  const slipped = top.map(({ value }) => value - from);
  expect(Math.max(...slipped)).toBeLessThanOrEqual(1);
  expect(Math.min(...slipped)).toBeGreaterThan(-48);
  expect(Math.max(...steps(top))).toBeLessThan(6);
  expect(distinct(moved, below, from)).toBeGreaterThanOrEqual(3);
  await expect.poll(async () => (await page.locator(last).boundingBox())!.y).toBeCloseTo(from, 0);
  await expect(rows(page)).toHaveCount(3);
});

test('a highlight placed while its menu opens fits its row', async ({ warmPage: page }) => {
  await gotoDocs(page, '/motion');
  const trigger = page.getByRole('button', { name: 'Actions' });
  const menu = page.getByRole('menu', { name: 'Actions' });
  await trigger.scrollIntoViewIfNeeded();
  await trigger.focus();
  await page.keyboard.press('Enter');
  const item = menu.getByRole('menuitem').first();
  await expect(item).toBeFocused();
  const plate = menu.locator('[data-group-plate]');
  await expect(plate).toHaveAttribute('data-on', '');
  await expect.poll(() => menu.evaluate((el) => el.getAnimations().length)).toBe(0);
  await expect
    .poll(async () => {
      const a = (await plate.boundingBox())!;
      const b = (await item.boundingBox())!;
      return Math.max(
        Math.abs(a.x - b.x),
        Math.abs(a.y - b.y),
        Math.abs(a.width - b.width),
        Math.abs(a.height - b.height)
      );
    })
    .toBeLessThanOrEqual(1);
  const next = menu.getByRole('menuitem').nth(1);
  const jumped = await next.evaluate(async (el: HTMLElement) => {
    el.focus();
    await new Promise((done) => requestAnimationFrame(done));
    const mark = el.parentElement!.querySelector('[data-group-plate]')!;
    return Math.abs(mark.getBoundingClientRect().top - el.getBoundingClientRect().top);
  });
  expect(jumped).toBeLessThanOrEqual(1);
  await expect(next).toBeFocused();
  await menu.getByRole('menuitem').last().focus();
  await page.keyboard.press('Tab');
  await expect(menu).toBeHidden();
  await trigger.focus();
  await page.keyboard.press('Enter');
  await expect(item).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
});

test('below 768 px a popover rises from the bottom on the sheet spring', async ({
  warmPage: page
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoDocs(page, '/motion');
  const trigger = page.getByRole('button', { name: 'Preview link' });
  const panel = page.locator('#grow [data-grow="popover"]');
  await trigger.scrollIntoViewIfNeeded();
  const springs = () =>
    panel.evaluate((el) => {
      const root = getComputedStyle(document.documentElement);
      const own = getComputedStyle(el);
      const flat = (value: string) => value.replace(/\s+/g, '');
      return {
        curve: flat(own.getPropertyValue('--_grow-curve')),
        time: flat(own.getPropertyValue('--_grow-time')),
        sheet: flat(root.getPropertyValue('--spring-sheet')),
        sheetTime: flat(root.getPropertyValue('--spring-sheet-duration')),
        exit: flat(root.getPropertyValue('--spring-sheet-exit')),
        exitTime: flat(root.getPropertyValue('--spring-sheet-exit-duration'))
      };
    });
  const { first, last } = await firstFrame(page, () => trigger.click(), popover(page));
  expect(first.scale).toBe(1);
  expect(first.top).toBeGreaterThanOrEqual(844 - 1);
  expect(Math.round(last.top + last.height)).toBe(844);
  const open = await springs();
  expect(open.curve).toBe(open.sheet);
  expect(open.time).toBe(open.sheetTime);
  await page.keyboard.press('Escape');
  const closing = await springs();
  expect(closing.curve).toBe(closing.exit);
  expect(closing.time).toBe(closing.exitTime);
  await expect(popover(page)).toBeHidden();
});

test('a disabled card inside a list item neither dims nor makes others dim', async ({
  warmPage: page
}) => {
  await gotoDocs(page, '/motion');
  const cards = page.locator('#group .cards > li');
  const off = cards.nth(2);
  await expect(off.getByRole('button')).toBeDisabled();
  await off.scrollIntoViewIfNeeded();
  const at = await middle(off);
  await page.mouse.move(at.x, at.y);
  await page.waitForTimeout(300);
  expect((await pose(cards.nth(0))).opacity).toBe(1);
  expect((await pose(cards.nth(1))).opacity).toBe(1);
  expect(await size(off.getByRole('button'))).toBe(1);
  await page.mouse.down();
  await page.waitForTimeout(200);
  expect((await pose(cards.nth(0))).opacity).toBe(1);
  expect(await size(off.getByRole('button'))).toBe(1);
  await page.mouse.up();

  await cards.nth(0).getByRole('button').hover();
  await expect.poll(async () => (await pose(cards.nth(1))).opacity).toBeCloseTo(0.92, 2);
  expect((await pose(off)).opacity).toBe(1);
  expect((await pose(off)).scale).toBe('1');
  await page.mouse.move(0, 0);
  await expect.poll(async () => (await pose(cards.nth(1))).opacity).toBe(1);
});

test('a popover with no room below opens above, inside the window', async ({ warmPage: page }) => {
  await gotoDocs(page, '/motion');
  const trigger = page.getByRole('button', { name: 'Preview link' });
  await trigger.evaluate((el) => {
    const rect = el.getBoundingClientRect();
    window.scrollBy(0, rect.bottom - (window.innerHeight - 20));
  });
  const view = page.viewportSize()!;
  expect((await trigger.boundingBox())!.y + 32).toBeGreaterThan(view.height - 30);
  const { first, last, origin } = await firstFrame(page, () => trigger.click(), popover(page));
  const box = (await trigger.boundingBox())!;
  const at = await middle(trigger);
  expect(box.y + box.height).toBeGreaterThan(view.height - 60);
  expect(first.scale).toBeCloseTo(0.92, 2);
  expect(last.top).toBeGreaterThanOrEqual(8);
  expect(last.left).toBeGreaterThanOrEqual(8);
  expect(last.top + last.height).toBeLessThanOrEqual(view.height - 8);
  expect(last.left + last.width).toBeLessThanOrEqual(view.width - 8);
  expect(box.y - (last.top + last.height)).toBeGreaterThanOrEqual(8);
  expect(box.y - (last.top + last.height)).toBeLessThan(9);
  expect(Math.abs(origin.x - at.x)).toBeLessThan(1.5);
  expect(Math.abs(origin.y - at.y)).toBeLessThan(1.5);
  await page.keyboard.press('Escape');
  await expect(popover(page)).toBeHidden();
});

test('an open panel places itself once when it moves', async ({ page }) => {
  await gotoDocs(page, '/motion');
  await page.getByRole('button', { name: 'Preview link' }).click();
  await expect(popover(page)).toBeVisible();
  const panel = page.locator('#grow [data-grow="popover"][data-open]');
  const reads = await panel.evaluate(async (el: HTMLElement) => {
    const read = el.getBoundingClientRect.bind(el);
    let count = 0;
    el.getBoundingClientRect = () => {
      const box = read();
      count += 1;
      return new DOMRect(box.x + (count < 100 ? (count % 2) * 4 : 0), box.y, box.width, box.height);
    };
    el.style.setProperty('--moved', '1');
    await new Promise((done) => setTimeout(done, 200));
    return count;
  });
  expect(reads).toBeGreaterThan(0);
  expect(reads).toBeLessThan(20);
});
