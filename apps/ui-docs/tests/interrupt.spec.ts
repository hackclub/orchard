import { readdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { gotoDocs } from '../e2e/helpers';

const pages = readdirSync(new URL('../src/routes/components', import.meta.url), {
  recursive: true,
  encoding: 'utf8'
})
  .filter((path) => path.endsWith('/Preview.svelte') && path.split('/').length === 3)
  .map((path) => path.replace('/Preview.svelte', ''));

test.describe.configure({ mode: 'parallel' });

type Pose = Record<string, string>;

const TIMER = 5000;
const IDLE = 1000;
const CALM_READS = 4;
const STILL = 0.001;
const FRAME = 50;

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
    (window as unknown as { e2eStop?: () => void }).e2eStop?.();
    const seen = { all: new Set<string>(), moving: new Set<string>() };
    const stage = document.querySelector('.sheet--stage')!;
    const old = new Set(document.getAnimations());
    const styles = new Map<Element, Set<string>>();
    let frame = 0;
    const read = () => {
      for (const animation of document.getAnimations()) {
        const { effect } = animation;
        if (!(effect instanceof KeyframeEffect) || !effect.target) continue;
        const { target } = effect;
        if (target.closest('.sheet--stage') !== stage && !target.closest('[popover], dialog'))
          continue;
        if (target.closest('[data-motion="progress"]')) {
          if (!old.has(animation)) seen.all.add('progress');
          continue;
        }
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
      for (const el of stage.querySelectorAll<HTMLElement>('[style]')) {
        const all = styles.get(el) ?? new Set();
        styles.set(el, all.add(el.style.cssText));
        if (all.size > 5) seen.all.add('style');
      }
      frame = requestAnimationFrame(read);
    };
    frame = requestAnimationFrame(read);
    Object.assign(window, {
      e2eMotion: () => ({ all: [...seen.all], moving: [...seen.moving] }),
      e2eStop: () => cancelAnimationFrame(frame)
    });
  }, MOVES);
  return () =>
    page.evaluate(() =>
      (window as unknown as { e2eMotion: () => { all: string[]; moving: string[] } }).e2eMotion()
    );
}

async function shiftsOf(page: Page) {
  await page.addInitScript(() => {
    const seen = { shifts: 0, since: 0 };
    Object.assign(window, { e2eSeen: seen });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as (PerformanceEntry & {
        value: number;
        hadRecentInput: boolean;
      })[])
        if (!entry.hadRecentInput && entry.startTime > seen.since) seen.shifts += entry.value;
    }).observe({ type: 'layout-shift' });
  });
}

const seen = (page: Page) =>
  page.evaluate(() => (window as unknown as { e2eSeen: { shifts: number } }).e2eSeen);

const forget = (page: Page) =>
  page.evaluate(() =>
    Object.assign((window as unknown as { e2eSeen: object }).e2eSeen, {
      shifts: 0,
      since: performance.now()
    })
  );

type Traced = {
  name: string;
  ph: string;
  pid: number;
  tid: number;
  tdur?: number;
  args: { name?: string };
};

async function busy(page: Page, act: () => Promise<void>) {
  const browser = page.context().browser()!;
  await browser.startTracing(page, { categories: ['toplevel'] });
  try {
    await act();
  } finally {
    const { traceEvents } = JSON.parse(String(await browser.stopTracing())) as {
      traceEvents: Traced[];
    };
    const mains = traceEvents
      .filter(({ name, args }) => name === 'thread_name' && args.name === 'CrRendererMain')
      .map(({ pid, tid }) => `${pid} ${tid}`);
    const tasks = traceEvents.filter(
      ({ name, tdur, pid, tid }) =>
        name.endsWith('RunTask') && tdur !== undefined && mains.includes(`${pid} ${tid}`)
    );
    expect(tasks.length).toBeGreaterThan(0);
    const slow = tasks.map(({ tdur }) => Math.round(tdur! / 1000)).filter((ms) => ms > FRAME);
    expect.soft(slow).toEqual([]);
  }
}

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
  page.evaluate((timer) => {
    const stage = document.querySelector('.sheet--stage')!;
    const looping = stage
      .getAnimations({ subtree: true })
      .filter(({ effect }) => {
        const { iterations, duration } = effect!.getTiming();
        return iterations === Infinity || Number(duration) > timer;
      })
      .map(({ effect }) => (effect as KeyframeEffect).target!);
    const loops = (el: Element) =>
      looping.some((one) => one.contains(el) || (el instanceof SVGGElement && el.contains(one)));
    const from = stage.getBoundingClientRect();
    const read = (el: Element): Pose => {
      const { transform, scale, translate, opacity, filter } = getComputedStyle(el);
      const { left, top, width, height } = el.getBoundingClientRect();
      const box = [left - from.left, top - from.top, width, height]
        .map((n) => Math.round(n * 2) / 2)
        .join(' ');
      const name = `${el.tagName} ${el.classList[0]}`;
      return { name, transform, scale, translate, opacity, filter, box };
    };
    return [stage, ...stage.querySelectorAll('*')]
      .filter((el) => !loops(el))
      .filter((el) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
      .filter((el) => el.getBoundingClientRect().width > 0)
      .map(read);
  }, TIMER);

async function timed(page: Page) {
  await page.addInitScript(
    ({ timer, idle }) => {
      const late = async () => {
        await new Promise(requestAnimationFrame);
        const stage = document.querySelector('.sheet--stage')!;
        return stage.getAnimations({ subtree: true }).flatMap(({ effect, currentTime }) => {
          if (!(effect instanceof KeyframeEffect)) return [];
          const { iterations, duration, endTime } = effect.getComputedTiming();
          if (iterations === Infinity || Number(duration) > timer) return [];
          const left = Math.round(Number(endTime) - Number(currentTime ?? 0));
          if (left <= idle) return [];
          const names = Object.keys(effect.getKeyframes()[0] ?? {});
          return [`${effect.target?.getAttribute('class')} ${names.join()} ${left}ms`];
        });
      };
      Object.assign(window, { e2eLate: late });
    },
    { timer: TIMER, idle: IDLE }
  );
}

type Timed = { e2eLate: () => Promise<string[]> };

const late = (page: Page) => page.evaluate(() => (window as unknown as Timed).e2eLate());

async function atRest(page: Page, before: Pose[]) {
  await expect(async () => {
    for (let read = 0; read < CALM_READS; read++) {
      expect(await unsettled(page)).toEqual([]);
      await page.waitForTimeout(80);
    }
  }).toPass({ timeout: 4000, intervals: [50] });
  await expect.poll(() => poses(page), { timeout: 2000 }).toEqual(before);
}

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
    await expect.poll(async () => (await full()).all, { timeout: 2000 }).not.toEqual([]);
    expect((await seen(page)).shifts).toBeLessThan(STILL);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('html')).toHaveClass(/motion-reduce/);
    await expect.poll(() => unsettled(page), { timeout: 5000 }).toEqual([]);
    if (path === 'shell/spotlight-search') await page.keyboard.press('Escape');
    const reduced = await record(page);
    await replay.click();
    await page.waitForTimeout(500);
    expect((await reduced()).moving).toEqual([]);
  });

  test(`${name} comes to rest where it started after being hurried`, async ({ page }) => {
    await shiftsOf(page);
    await timed(page);
    await gotoDocs(page, href);
    await page.addStyleTag({ content: '.fill { animation-play-state: paused !important }' });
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
        .map(({ x, y }) => ({ x, y }));
    }, PRESSABLE);
    const box = page.locator('.frame-box').filter({ has: stage });
    const code = box.getByRole('button', { name: /^Show code/ });
    const preview = box.getByRole('button', { name: /^Show preview/ });
    const size = page.viewportSize()!;
    if (spots[0]) await page.mouse.move(spots[0].x, spots[0].y);
    await code.click();
    await page.waitForTimeout(40);
    await page.setViewportSize({ width: size.width - 300, height: size.height });
    await page.waitForTimeout(40);
    await preview.click();
    await page.setViewportSize(size);
    await page.mouse.move(1, 1);
    expect(await late(page)).toEqual([]);
    await atRest(page, before);
    let left: string[] = [];
    const hurry = async () => {
      for (const button of [code, preview, code, preview]) {
        await button.click();
        await page.waitForTimeout(40);
      }
      await page.waitForTimeout(600);
      await box.evaluate(async (frame) => {
        const height = () => frame.getBoundingClientRect().height;
        for (let still = 0, last = 0; still < 12;) {
          await new Promise(requestAnimationFrame);
          still = height() === last ? still + 1 : 0;
          last = height();
        }
      });
      await forget(page);
      await box.locator('.tools button').last().focus();
      const scrolled = await stage.evaluateHandle((root) =>
        [...root.querySelectorAll('*')].map((el) => ({
          el,
          left: el.scrollLeft,
          top: el.scrollTop
        }))
      );
      for (let i = 0; i < Math.min(12, spots.length + 1); i++) {
        await page.keyboard.press('Tab');
        await page.waitForTimeout(20);
      }
      await scrolled.evaluate((all) => {
        (document.activeElement as HTMLElement | null)?.blur();
        for (const { el, left, top } of all) el.scrollTo({ left, top, behavior: 'instant' });
      });
      for (const { x, y } of spots) {
        for (let i = 0; i < 2; i++) {
          await page.mouse.move(x, y);
          await page.waitForTimeout(16);
          await page.mouse.move(1, 1);
          await page.waitForTimeout(16);
        }
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.waitForTimeout(24);
        await page.mouse.move(x, y + 60);
        await page.mouse.up();
        await page.mouse.move(1, 1);
      }
      left = await stage.evaluate(async (root) => {
        const { e2eLate } = window as unknown as Timed;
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
        const toggle = pick(
          '[role="switch"], [role="checkbox"], [aria-pressed], [aria-expanded]'
        )[0];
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
        const left = await e2eLate();
        await wait(200);
        document.activeElement?.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
        );
        left.push(...(await e2eLate()));
        await wait(200);
        if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
        return [...left, ...(await e2eLate())];
      });
    };
    await busy(page, hurry);
    expect(left).toEqual([]);
    await atRest(page, before);
    expect((await seen(page)).shifts).toBeLessThan(STILL);
  });
}

test('blocks below a preview move on their own layer while it resizes', async ({ page }) => {
  await gotoDocs(page, '/components/shell/shelf');
  await calm(page);
  await settled(page);
  const box = page.locator('.frame-box').filter({ has: page.locator('.sheet--stage') });
  const layers = page.evaluate(async () => {
    const view = document.querySelector('.sheet--stage')!.closest('.view')!;
    const block = view.closest('section')!;
    const below = [...block.parentElement!.children].slice(
      [...block.parentElement!.children].indexOf(block) + 1
    );
    const read = () => below.map((el) => getComputedStyle(el).willChange);
    while (!view.matches('[data-resizing]')) await new Promise(requestAnimationFrame);
    const during = read();
    while (view.matches('[data-resizing]')) await new Promise(requestAnimationFrame);
    return { during, after: read() };
  });
  await box.getByRole('button', { name: /^Show code/ }).click();
  const { during, after } = await layers;
  expect(during.length).toBeGreaterThan(2);
  expect(new Set(during)).toEqual(new Set(['transform']));
  expect(new Set(after)).toEqual(new Set(['auto']));
});
