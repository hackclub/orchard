import { expect, type Page } from '@playwright/test';
import { bothWidths, gotoDocs, isNarrow, test } from '../e2e/helpers';
import { globSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, type Page } from '@playwright/test';
import { ENTRANCE, STATIC } from '../src/lib/still';
import { bothWidths, gotoDocs, test } from '../e2e/helpers';

const replayOf = (page: Page) => page.getByRole('button', { name: 'Replay motion' }).first();
const stageOf = (page: Page) => page.locator('.sheet--stage').first();

const root = fileURLToPath(new URL('../src/routes/components/', import.meta.url));
const folders = (path: string) =>
  readdirSync(path, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map(({ name }) => name);
const groups = folders(root).map((group) => ({ group, names: folders(root + group) }));

const TRAVEL =
  /^(style|transform|translate|scale|rotate|offsetPath|width|height|clipPath|strokeDashoffset|top|left|right|bottom)$/;

async function replay(page: Page, long: boolean) {
  await page.evaluate(
    ({ ms, entrance }) => {
      const old = new Set(document.getAnimations());
      const seen = new Set<string>();
      let shift = 0;
      let staged = false;
      const pose = (name: string, value: string) => {
        if (name === 'transform' && /^(none|(translate|scale)\w*\([\d.,px -]*\) ?)+$/.test(value))
          return String(new DOMMatrix(value));
        if (name === 'scale' && value === 'none') return '1';
        if (name === 'translate' && value === 'none') return '0px';
        return value;
      };
      const observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries() as (PerformanceEntry & {
          value: number;
          hadRecentInput: boolean;
        })[])
          if (!entry.hadRecentInput) shift += entry.value;
      });
      observer.observe({ type: 'layout-shift' });
      const button = [...document.querySelectorAll('button')].find(
        (el) => el.getAttribute('aria-label') === 'Replay motion'
      );
      const bar = document.querySelector('header');
      const box = button!.closest('.frame-box')!;
      const elsewhere = (target: Element) => {
        const frame = target.closest('.frame-box, figure');
        return !!frame && frame !== box && !box.contains(frame);
      };
      const poses = new Map<Element, Set<string>>();
      const watch = (el: Element, now: string, name: string, least: number) => {
        const all = poses.get(el) ?? new Set();
        poses.set(el, all.add(now));
        if (all.size > least) seen.add(name);
      };
      window.e2eReplay = new Promise((done) => {
        const start = performance.now();
        const look = () => {
          for (const animation of document.getAnimations()) {
            const { effect } = animation;
            if (old.has(animation) || !(effect instanceof KeyframeEffect)) continue;
            if (animation.id === entrance) {
              staged = true;
              continue;
            }
            if (!effect.target || elsewhere(effect.target)) continue;
            if (button?.contains(effect.target) || bar?.contains(effect.target)) continue;
            if (effect.target.closest('[role="tooltip"]')?.textContent?.includes('Replay motion'))
              continue;
            if (Number(effect.getTiming().duration) < 1) continue;
            if (animation instanceof CSSAnimation && animation.animationName.endsWith('spin'))
              continue;
            const frames = effect.getKeyframes();
            for (const name of Object.keys(frames[0] ?? {})) {
              const values = frames.map((frame) => pose(name, String(frame[name])));
              if (new Set(values).size > 1) seen.add(name);
            }
          }
          for (const el of box.querySelectorAll<HTMLElement>('.sheet [style]'))
            watch(el, el.style.cssText.replace(/(opacity|--tint|--lift): [^;]+;/g, ''), 'style', 5);
          for (const canvas of box.querySelectorAll('canvas'))
            watch(canvas, canvas.toDataURL(), 'canvas', 3);
          for (const name of ['offset', 'computedOffset']) seen.delete(name);
          if (performance.now() - start < (seen.size || staged ? ms : 3000))
            return requestAnimationFrame(look);
          observer.disconnect();
          done({ moved: [...seen], shift, staged });
        };
        requestAnimationFrame(look);
      });
    },
    { ms: long ? 1500 : 450, entrance: ENTRANCE }
  );
  await replayOf(page).click();
  return page.evaluate(() => window.e2eReplay!);
}

declare global {
  interface Window {
    e2eReplay?: Promise<{ moved: string[]; shift: number; staged: boolean }>;
  }
}

for (const { group, names } of groups) {
  test(`replay moves every ${group} component without shifting the page`, async ({ page }) => {
    for (const name of names) {
      const where = `${group}/${name}`;
      await gotoDocs(page, `/components/${where}`);
      const { moved, shift, staged } = await replay(page, name === 'live-island');
      const still = STATIC.includes(where);
      expect.soft(staged, where).toBe(still);
      if (!still) expect.soft(moved, where).not.toEqual([]);
      expect.soft(shift, where).toBeLessThan(0.001);
    }
  });

  test(`replay only fades ${group} components with reduced motion`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const name of names) {
      const where = `${group}/${name}`;
      await gotoDocs(page, `/components/${where}`);
      const { moved } = await replay(page, name === 'live-island');
      expect
        .soft(
          moved.filter((property) => TRAVEL.test(property)),
          where
        )
        .toEqual([]);
    }
  });
}

const folders = (path: string) =>
  readdirSync(path, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map(({ name }) => name);
const groups = folders(`${root}/`).map((group) => ({ group, names: folders(`${root}/${group}`) }));

const TRAVEL =
  /^(style|transform|translate|scale|rotate|offsetPath|width|height|clipPath|strokeDashoffset|top|left|right|bottom)$/;

async function replayed(page: Page, long: boolean) {
  await page.evaluate(
    ({ ms }) => {
      const old = new Set(document.getAnimations());
      const seen = new Set<string>();
      let shift = 0;
      const pose = (name: string, value: string) => {
        if (name === 'transform' && /^(none|(translate|scale)\w*\([\d.,px -]*\) ?)+$/.test(value))
          return String(new DOMMatrix(value));
        if (name === 'scale' && value === 'none') return '1';
        if (name === 'translate' && value === 'none') return '0px';
        return value;
      };
      const observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries() as (PerformanceEntry & {
          value: number;
          hadRecentInput: boolean;
        })[])
          if (!entry.hadRecentInput) shift += entry.value;
      });
      observer.observe({ type: 'layout-shift' });
      const button = [...document.querySelectorAll('button')].find(
        (el) => el.getAttribute('aria-label') === 'Replay motion'
      );
      const bar = document.querySelector('header');
      const box = button!.closest('.frame-box')!;
      const elsewhere = (target: Element) => {
        const frame = target.closest('.frame-box, figure');
        return !!frame && frame !== box && !box.contains(frame);
      };
      const poses = new Map<Element, Set<string>>();
      const watch = (el: Element, now: string, name: string, least: number) => {
        const all = poses.get(el) ?? new Set();
        poses.set(el, all.add(now));
        if (all.size > least) seen.add(name);
      };
      window.e2eReplay = new Promise((done) => {
        const start = performance.now();
        const look = () => {
          for (const animation of document.getAnimations()) {
            const { effect } = animation;
            if (old.has(animation) || !(effect instanceof KeyframeEffect)) continue;
            if (!effect.target || elsewhere(effect.target)) continue;
            if (button?.contains(effect.target) || bar?.contains(effect.target)) continue;
            if (Number(effect.getTiming().duration) < 1) continue;
            if (animation instanceof CSSAnimation && animation.animationName.endsWith('spin'))
              continue;
            const frames = effect.getKeyframes();
            for (const name of Object.keys(frames[0] ?? {})) {
              const values = frames.map((frame) => pose(name, String(frame[name])));
              if (new Set(values).size > 1) seen.add(name);
            }
          }
          for (const el of box.querySelectorAll<HTMLElement>('.sheet [style]'))
            watch(el, el.style.cssText.replace(/(opacity|--tint|--lift): [^;]+;/g, ''), 'style', 5);
          for (const canvas of box.querySelectorAll('canvas'))
            watch(canvas, canvas.toDataURL(), 'canvas', 3);
          for (const name of ['offset', 'computedOffset']) seen.delete(name);
          if (performance.now() - start < (seen.size ? ms : 3000))
            return requestAnimationFrame(look);
          observer.disconnect();
          done({ moved: [...seen], shift });
        };
        requestAnimationFrame(look);
      });
    },
    { ms: long ? 1500 : 450 }
  );
  await page.getByRole('button', { name: 'Replay motion' }).click();
  return page.evaluate(() => window.e2eReplay!);
}

declare global {
  interface Window {
    e2eReplay?: Promise<{ moved: string[]; shift: number }>;
  }
}

for (const { group, names } of groups) {
  test(`replay moves every ${group} component without shifting the page`, async ({ page }) => {
    for (const name of names) {
      const where = `${group}/${name}`;
      await gotoDocs(page, `/components/${where}`);
      const { moved, shift } = await replayed(page, name === 'live-island');
      expect.soft(moved, where).not.toEqual([]);
      expect.soft(shift, where).toBeLessThan(0.001);
    }
  });

  test(`replay only fades ${group} components with reduced motion`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const name of names) {
      const where = `${group}/${name}`;
      await gotoDocs(page, `/components/${where}`);
      const { moved } = await replayed(page, name === 'live-island');
      expect
        .soft(
          moved.filter((property) => TRAVEL.test(property)),
          where
        )
        .toEqual([]);
    }
  });
}

test('the island cycles by itself, and pauses', async ({ page }) => {
  await gotoDocs(page, '/components/activity/live-island');
  const stage = page.locator('.frame-box').first();
  for (const text of ['Queued', 'Building', 'Blog is ready', 'Blog failed'])
    await expect(stage.locator('.face-row').last()).toContainText(text, { timeout: 15_000 });
  const open = stage.getByRole('dialog');
  await expect(open).toContainText('Blog');
  await expect(open.locator('.sheet-clock')).toBeVisible();
  await expect(open.locator('.track')).toBeVisible();
  await stage.getByRole('button', { name: 'Pause the demo' }).click();
  await expect(stage.getByRole('button', { name: 'Play the demo' })).toBeVisible();
});

test('the tooltip example starts and ends open however often replay is pressed', async ({
  page
}) => {
  await gotoDocs(page, '/components/overlays/tooltip');
  const tip = page.getByRole('tooltip', { name: 'Switch branch', includeHidden: true });
  const again = replayOf(page);
  await expect(tip).toHaveAttribute('data-open', '');
  await again.click();
  await expect(tip).not.toHaveAttribute('data-open', '');
  await expect(tip).toHaveAttribute('data-open', '');
  await again.click({ clickCount: 5, delay: 40 });
  await expect(tip).not.toHaveAttribute('data-open', '');
  await expect(tip).toHaveAttribute('data-open', '');
  await page.waitForTimeout(800);
  await expect(tip).toBeVisible();
});

for (const viewport of [
  { width: 1280, height: 800 },
  { width: 390, height: 844 }
])
  test.describe(`at ${viewport.width} wide`, () => {
    test.use({ viewport });

    test('the motion control sets the same classes as Orchard', bothWidths, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await gotoDocs(page, '/components/content/progress');
      const html = page.locator('html');
      const narrow = isNarrow(page);
      await expect(html).toHaveClass(/motion-reduce/);
      const bar = page.getByRole('banner');
      const opener = bar.getByRole('button', { name: /^Motion/ });
      const option = (name: string) =>
        narrow
          ? page.getByRole('menuitemcheckbox', { name })
          : bar.getByRole('radio', { name, exact: true });
      const pick = async (name: string) => {
        if (narrow) await opener.click();
        await option(name).click();
        if (narrow) await expect(page.getByRole('menu')).toHaveCount(0);
      };
      if (narrow) await opener.click();
      await expect(
        (narrow ? page.getByRole('menu') : bar).getByText('Following system', { exact: true })
      ).toBeVisible();
      await expect(option('Reduced')).toBeChecked();
      if (narrow) await page.keyboard.press('Escape');
      await pick('Full');
      await expect(html).toHaveClass(/motion-full/);
      await expect(html).not.toHaveClass(/motion-reduce/);
      await pick('Off');
      await expect(html).toHaveClass(/motion-off/);
      await page.reload();
      await expect(html).toHaveClass(/motion-off/);
      await pick('Reduced');
      await expect(html).not.toHaveClass(/motion-off/);
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await expect(html).toHaveClass(/motion-reduce/);
      await pick('Full');
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await expect(html).toHaveClass(/motion-full/);
      await expect(html).not.toHaveClass(/motion-reduce/);
    });
  });

test('the motion control centres each label in its segment', async ({ page }) => {
  await gotoDocs(page, '/components/activity/loading-bar');
  const segments = page
    .getByRole('banner')
    .getByRole('radiogroup', { name: 'Motion' })
    .getByRole('radio');
  await expect(segments).toHaveText(['Full', 'Reduced', 'Off']);
  for (const segment of await segments.all()) {
    const off = () =>
      segment.evaluate((el) => {
        const words = document.createRange();
        words.selectNodeContents(el);
        const text = words.getBoundingClientRect();
        const box = el.getBoundingClientRect();
        return Math.abs(text.left + text.width / 2 - (box.left + box.width / 2));
      });
    await expect.poll(off, { timeout: 3000 }).toBeLessThanOrEqual(0.5);
  }
});
