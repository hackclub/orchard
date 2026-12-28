import { expect, type Locator, type Page } from '@playwright/test';
import { everyMode, expectNoOverflow, gotoDocs, test } from '../e2e/helpers';

type Pose = { transform: string; scale: string; translate: string; opacity: number };
type Sample = { at: number; value: number };

declare global {
  interface Window {
    e2eMotion?: { samples: Sample[]; stop: () => void };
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
    const tick = (at: number) => {
      samples.push({ at, value: value() });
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

const steps = (samples: Sample[]) =>
  samples.slice(1).map((sample, i) => Math.abs(sample.value - samples[i].value));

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
      scale: style.scale === 'none' ? 1 : parseFloat(style.scale),
      opacity: Number(style.opacity)
    };
  });
  await page.evaluate(() => (window as unknown as { e2eRelease: () => void }).e2eRelease());
  await expect.poll(() => panel.evaluate((el) => el.getAnimations().length)).toBe(0);
  const last = await panel.evaluate((el) => {
    const rect = el.getBoundingClientRect();
    return { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
  });
  const k = first.width / last.width;
  return {
    first,
    last,
    origin: {
      x: (first.left - k * last.left) / (1 - k),
      y: (first.top - k * last.top) / (1 - k)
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

test('removing a row moves the rows below over time', async ({ warmPage: page }) => {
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

test('removing a row closes the list once, without a step back', async ({ warmPage: page }) => {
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

test('adding a row makes room for it over time', async ({ warmPage: page }) => {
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
  expect(first.scale).toBeCloseTo(0.9, 2);
  expect(Math.abs(origin.x - at.x)).toBeLessThan(1.5);
  expect(Math.abs(origin.y - at.y)).toBeLessThan(1.5);
  await page.keyboard.press('Escape');
  await expect(popover(page)).toBeHidden();
});

test('a sheet starts at its button, and at its own centre from the keyboard', async ({
  warmPage: page
}) => {
  await gotoDocs(page, '/motion');
  const trigger = page.getByRole('button', { name: /Deployment details/ });
  const sheet = page.getByRole('dialog', { name: 'Deployment details' });
  await trigger.scrollIntoViewIfNeeded();
  const at = await middle(trigger);
  const clicked = await firstFrame(page, () => trigger.click(), sheet);
  expect(clicked.first.scale).toBeCloseTo(0.9, 2);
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
  await record(tile, 'size');
  await page.mouse.move(at.x, at.y);
  await expect.poll(() => size(tile), { intervals: [10] }).toBeGreaterThan(1.004);
  await page.mouse.move(0, 0);
  await expect.poll(() => size(tile)).toBe(1);
  const samples = await recorded(page);
  const peak = Math.max(...samples.map(({ value }) => value));
  expect(peak).toBeGreaterThan(1.004);
  expect(peak).toBeLessThan(1.0195);
  expect(Math.max(...steps(samples))).toBeLessThan((peak - 1) * 0.6);
  const after = samples.slice(samples.findIndex(({ value }) => value === peak));
  expect(distinct(after, 1, peak)).toBeGreaterThanOrEqual(3);
});

test('closing a popover while it opens does not jump', async ({ warmPage: page }) => {
  await gotoDocs(page, '/motion');
  const trigger = page.getByRole('button', { name: 'Preview link' });
  const panel = page.locator('#grow [data-grow="popover"]');
  await trigger.scrollIntoViewIfNeeded();
  await record(panel, 'scale');
  await trigger.click();
  await expect
    .poll(() => panel.evaluate((el) => parseFloat(getComputedStyle(el).scale)), { intervals: [10] })
    .toBeGreaterThan(0.93);
  await trigger.click();
  await expect(popover(page)).toBeHidden();
  const samples = await recorded(page);
  const peak = Math.max(...samples.map(({ value }) => value));
  expect(peak).toBeGreaterThan(0.93);
  expect(Math.max(...steps(samples))).toBeLessThan(0.06);
  const after = samples.slice(samples.findIndex(({ value }) => value === peak));
  expect(distinct(after, 0.9, peak)).toBeGreaterThanOrEqual(2);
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
