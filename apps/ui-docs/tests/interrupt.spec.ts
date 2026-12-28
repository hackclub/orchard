import { readdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { gotoDocs } from '../e2e/helpers';

const pages = readdirSync(new URL('../src/routes/components', import.meta.url), {
  recursive: true,
  encoding: 'utf8'
})
  .filter((path) => path.endsWith('+page.svelte') && path.split('/').length === 3)
  .map((path) => path.replace('/+page.svelte', ''));

test.describe.configure({ mode: 'parallel', retries: 1 });

type Pose = Record<string, string>;

const TIMER = 5000;
const STILL = 0.001;

const MOVES = ['transform', 'translate', 'scale', 'rotate', 'width', 'height', 'clipPath'];

const PRESSABLE = [
  'button:not([aria-label^="Color wheel"])',
  'a[href]',
  'label',
  '[role="tab"]',
  '[role="radio"]',
  '[role="switch"]',
  '[role="checkbox"]'
].join(', ');

async function record(page: Page) {
  await page.evaluate((moves) => {
    const seen = { all: new Set<string>(), moving: new Set<string>() };
    const stage = document.querySelector('.sheet--stage')!;
    let frame = 0;
    const read = () => {
      for (const animation of document.getAnimations()) {
        const { effect } = animation;
        if (!(effect instanceof KeyframeEffect) || !effect.target) continue;
        const { target } = effect;
        if (target.closest('.sheet--stage') !== stage && !target.closest('[popover], dialog'))
          continue;
        if (target.closest('[data-motion="progress"]')) continue;
        const { duration, delay = 0 } = effect.getTiming();
        if (Number(duration) + delay < 2) continue;
        const frames = effect.getKeyframes();
        for (const name of Object.keys(frames[0] ?? {})) {
          if (['offset', 'computedOffset', 'easing', 'composite'].includes(name)) continue;
          const values = frames.map((frame) =>
            String(frame[name] ?? 'none').replace(/^0px$/, 'none')
          );
          if (new Set(values).size < 2) continue;
          seen.all.add(name);
          if (moves.includes(name)) seen.moving.add(`${target.className} ${name}`);
        }
      }
      frame = requestAnimationFrame(read);
    };
    frame = requestAnimationFrame(read);
    Object.assign(window, {
      e2eMotion: () => {
        cancelAnimationFrame(frame);
        return { all: [...seen.all], moving: [...seen.moving] };
      }
    });
  }, MOVES);
  return () =>
    page.evaluate(() =>
      (window as unknown as { e2eMotion: () => { all: string[]; moving: string[] } }).e2eMotion()
    );
}

async function shiftsOf(page: Page) {
  await page.addInitScript(() => {
    const seen = { shifts: 0, long: [] as number[], since: 0 };
    Object.assign(window, { e2eSeen: seen });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as (PerformanceEntry & {
        value: number;
        hadRecentInput: boolean;
      })[])
        if (!entry.hadRecentInput && entry.startTime > seen.since) seen.shifts += entry.value;
    }).observe({ type: 'layout-shift' });
    new PerformanceObserver((list) => {
      for (const { startTime, duration } of list.getEntries())
        if (startTime > seen.since) seen.long.push(Math.round(duration));
    }).observe({ type: 'longtask' });
  });
}

const seen = (page: Page) =>
  page.evaluate(
    () => (window as unknown as { e2eSeen: { shifts: number; long: number[] } }).e2eSeen
  );

const forget = (page: Page) =>
  page.evaluate(() =>
    Object.assign((window as unknown as { e2eSeen: object }).e2eSeen, {
      shifts: 0,
      long: [],
      since: performance.now()
    })
  );

async function calm(page: Page) {
  const pause = page
    .locator('.sheet--stage')
    .first()
    .getByRole('button', { name: 'Pause the demo' });
  if (await pause.count()) await pause.click();
  await page.mouse.move(0, 0);
}

async function settled(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForLoadState('networkidle');
  await page
    .locator('.sheet--stage')
    .first()
    .evaluate(async (stage) => {
      let size = '';
      let still = 0;
      while (still < 12) {
        await new Promise(requestAnimationFrame);
        const now = `${stage.scrollHeight} ${document.documentElement.scrollHeight}`;
        still = now === size ? still + 1 : 0;
        size = now;
      }
    });
}

const unsettled = (page: Page) =>
  page.evaluate((timer) => {
    const stage = document.querySelector('.sheet--stage')!;
    return document
      .getAnimations()
      .filter(({ effect, playState }) => {
        if (playState !== 'running' || !(effect instanceof KeyframeEffect)) return false;
        const { iterations, duration } = effect.getTiming();
        if (iterations === Infinity || Number(duration) > timer) return false;
        return stage.contains(effect.target);
      })
      .map(({ effect }) => {
        const { target } = effect as KeyframeEffect;
        const names = Object.keys((effect as KeyframeEffect).getKeyframes()[0] ?? {});
        return `${target?.className} ${names.join()}`;
      });
  }, TIMER);

const poses = (page: Page) =>
  page.evaluate((selector) => {
    const stage = document.querySelector('.sheet--stage')!;
    const from = stage.getBoundingClientRect();
    const read = (el: Element): Pose => {
      const { transform, scale, translate, opacity, filter } = getComputedStyle(el);
      const { left, top, width, height } = el.getBoundingClientRect();
      const box = [left - from.left, top - from.top, width, height]
        .map((n) => Math.round(n * 2) / 2)
        .join(' ');
      return { transform, scale, translate, opacity, filter, box };
    };
    return [stage, ...stage.querySelectorAll(selector)]
      .filter((el) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
      .filter((el) => el.getBoundingClientRect().width > 0)
      .map(read);
  }, PRESSABLE);

for (const path of pages) {
  const href = `/components/${path}`;
  const name = path.replace('/', ' ');

  test(`${name} moves on replay, and only fades with reduced motion`, async ({ page }) => {
    await shiftsOf(page);
    await gotoDocs(page, href);
    const replay = page.getByRole('button', { name: 'Replay motion' }).first();
    await calm(page);
    await settled(page);
    const full = await record(page);
    await forget(page);
    await replay.click();
    await page.waitForTimeout(500);
    expect((await full()).all).not.toEqual([]);
    expect((await seen(page)).shifts).toBeLessThan(STILL);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('html')).toHaveClass(/motion-reduce/);
    await expect.poll(() => unsettled(page), { timeout: 5000 }).toEqual([]);
    const reduced = await record(page);
    await replay.click();
    await page.waitForTimeout(500);
    expect((await reduced()).moving).toEqual([]);
  });

  test(`${name} comes to rest where it started after being hurried`, async ({ page }) => {
    await shiftsOf(page);
    await gotoDocs(page, href);
    const stage = page.locator('.sheet--stage').first();
    await stage.scrollIntoViewIfNeeded();
    await calm(page);
    await settled(page);
    await expect.poll(() => unsettled(page), { timeout: 3000 }).toEqual([]);
    const before = await poses(page);
    const spots = await stage.evaluate((root, selector) => {
      const top = (x: number, y: number) => document.elementFromPoint(x, y);
      return [...root.querySelectorAll(selector)]
        .map((el) => {
          const box = el.getBoundingClientRect();
          return { el, x: box.left + box.width / 2, y: box.top + box.height / 2 };
        })
        .filter(({ el, x, y }) => el.contains(top(x, y)))
        .slice(0, 4)
        .map(({ x, y }) => ({ x, y }));
    }, PRESSABLE);
    await forget(page);
    for (const { x, y } of spots) {
      for (let i = 0; i < 3; i++) {
        await page.mouse.move(x, y);
        await page.waitForTimeout(30);
        await page.mouse.move(1, 1);
        await page.waitForTimeout(30);
      }
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.waitForTimeout(30);
      await page.mouse.move(x, y + 60);
      await page.mouse.up();
      await page.mouse.move(1, 1);
    }
    await stage.evaluate(async (root) => {
      const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
      const usable = (el: HTMLElement) =>
        !el.closest('[inert], [aria-hidden="true"]') &&
        !el.matches(':disabled, [aria-disabled="true"], a');
      const pick = (selector: string) =>
        [...root.querySelectorAll<HTMLElement>(selector)].filter(usable);
      const chosen = pick('[role="tab"], [role="radio"]').filter((el) =>
        el.matches('[aria-selected="true"], [aria-checked="true"]')
      );
      for (const [choice, on] of [
        ['[role="tab"]', 'aria-selected'],
        ['[role="radio"]', 'aria-checked']
      ]) {
        const from = pick(choice).find((el) => el.getAttribute(on) === 'true');
        const group = from?.closest('[role="tablist"], [role="radiogroup"]');
        const to = pick(choice).find((el) => el !== from && group?.contains(el));
        if (!from || !to) continue;
        for (let i = 0; i < 6; i++) {
          (i % 2 ? from : to).click();
          await wait(40);
        }
      }
      const toggle = pick('[role="switch"], [role="checkbox"], [aria-pressed], [aria-expanded]')[0];
      for (let i = 0; toggle && i < 6; i++) {
        toggle.click();
        await wait(40);
        if (usable(toggle)) continue;
        document.activeElement?.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
        );
        await wait(40);
      }
      for (const el of chosen)
        if (!el.matches('[aria-selected="true"], [aria-checked="true"]')) el.click();
      await wait(200);
      document.activeElement?.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
      );
      await wait(200);
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    });
    await expect.poll(() => poses(page), { timeout: 1000 }).toEqual(before);
    await expect.poll(() => unsettled(page), { timeout: 1000 }).toEqual([]);
    const { shifts, long } = await seen(page);
    expect(shifts).toBeLessThan(STILL);
    const drawn = await stage.locator('canvas').count();
    const overlay = await stage.locator('[aria-haspopup]').count();
    const limit = overlay ? 100 : 50;
    if (!drawn) expect(long.filter((ms) => ms > limit)).toEqual([]);
  });
}
