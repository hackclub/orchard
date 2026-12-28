import { expect, test, type Page } from '@playwright/test';
import { gotoDocs } from '../e2e/helpers';
import { globSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../src/routes/components', import.meta.url));
const PAGES = globSync('*/*/Preview.svelte', { cwd: root })
  .map((file) => file.replaceAll('\\', '/').replace('/Preview.svelte', ''))
  .sort();
const SHARDS = 12;
const LAYOUT =
  /^(width|height|minWidth|minHeight|maxWidth|maxHeight|top|left|right|bottom|margin.*|padding.*|flex.*|fontSize)$/;
const RESIZES = /^(height on (fold|body)|width on bar|padding(Right|Top) on foot|bottom on fold)\b/;
const MOVES = /transform|scale|translate|rotate|clipPath|strokeDash|filter|width|height/i;

const FOLDS = /^(padding|bottom)/;
const RESIZING = new Set(['navigation/sidebar', 'shell/app-frame']);

type Seen = { props: string[]; layout: string[]; shift: number };

async function watch(page: Page) {
  await page.addInitScript(() => {
    const seen = { props: new Set<string>(), layout: new Set<string>(), shift: 0 };
    const skip = new Set(['offset', 'easing', 'composite', 'computedOffset']);
    const rest = (value: string) => value.replace(/^(none|0px|0px 0px|1)$/, 'rest');
    const kept = new WeakSet<Animation>();
    const look = () => {
      for (const animation of document.getAnimations()) {
        const effect = animation.effect;
        if (kept.has(animation) || !(effect instanceof KeyframeEffect)) continue;
        kept.add(animation);
        const target = effect.target;
        if (!target?.closest('.sheet--stage, [data-floating], [popover], [role="dialog"]'))
          continue;
        if (target.closest('[data-motion="progress"], .spin, .animate-spin')) continue;
        const { duration } = effect.getComputedTiming();
        if (Number(duration) < 1) continue;
        const frames = effect.getKeyframes();
        for (const name of Object.keys(frames[0] ?? {})) {
          if (skip.has(name)) continue;
          if (new Set(frames.map((frame) => rest(String(frame[name])))).size < 2) continue;
          seen.props.add(name);
          seen.layout.add(`${name} on ${target.className || target.tagName}`);
        }
      }
      requestAnimationFrame(look);
    };
    const FRAMES = 4;
    const poses = new WeakMap<Element, Record<string, string>>();
    new MutationObserver((records) => {
      for (const { target } of records) {
        if (!(target instanceof HTMLElement || target instanceof SVGElement)) continue;
        if (!target.closest('.sheet--stage')) continue;
        const before = poses.get(target) ?? {};
        const now: Record<string, string> = {
          transform: target.style.transform,
          clipPath: target.style.clipPath
        };
        poses.set(target, now);
        for (const [name, value] of Object.entries({ ...now }))
          if (before[name] && value && before[name] !== value) {
            const id = `${name}:turns`;
            now[id] = String(Number(before[id] ?? 0) + 1);
            if (Number(now[id]) > FRAMES) seen.props.add(name);
          } else if (before[`${name}:turns`]) now[`${name}:turns`] = before[`${name}:turns`];
      }
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ['style'] });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as (PerformanceEntry & {
        value: number;
        hadRecentInput: boolean;
      })[])
        if (!entry.hadRecentInput) seen.shift += entry.value;
    }).observe({ type: 'layout-shift' });
    Object.assign(window, {
      seenStart: () => {
        for (const animation of document.getAnimations()) kept.add(animation);
        seen.props.clear();
        seen.layout.clear();
        seen.shift = 0;
        look();
      },
      seenRead: () => ({ props: [...seen.props], layout: [...seen.layout], shift: seen.shift })
    });
  });
}

async function replay(page: Page, path: string): Promise<Seen> {
  await gotoDocs(page, `/components/${path}`);
  await page.waitForTimeout(250);
  await page.evaluate(() => (window as unknown as { seenStart: () => void }).seenStart());
  await page.getByRole('button', { name: 'Replay motion' }).click();
  await page.waitForTimeout(1500);
  return page.evaluate(() => (window as unknown as { seenRead: () => Seen }).seenRead());
}

const share = (shard: number) => PAGES.filter((_, i) => i % SHARDS === shard);

for (let shard = 0; shard < SHARDS; shard++) {
  test(`replay moves every component, part ${shard + 1}`, async ({ page }) => {
    await watch(page);
    for (const path of share(shard)) {
      const { props, layout, shift } = await replay(page, path);
      expect
        .soft(
          props.some((name) => MOVES.test(name) || (RESIZING.has(path) && FOLDS.test(name))),
          `${path} moves: ${props}`
        )
        .toBe(true);
      expect.soft(shift, `${path} shifts the page`).toBeLessThan(RESIZING.has(path) ? 0.1 : 0.005);
      const pushes = layout.filter(
        (name) => LAYOUT.test(name.split(' ')[0]) && !RESIZES.test(name)
      );
      expect.soft(pushes, `${path} animates layout`).toEqual([]);
    }
  });

  test(`reduced motion only fades, part ${shard + 1}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await watch(page);
    for (const path of share(shard)) {
      const { props } = await replay(page, path);
      expect
        .soft(
          props.filter((name) => MOVES.test(name)),
          `${path} moves`
        )
        .toEqual([]);
    }
  });
}
