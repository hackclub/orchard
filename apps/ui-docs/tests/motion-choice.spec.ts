import { expect, type Page } from '@playwright/test';
import { everyMode, gotoDocs, isNarrow, test } from '../e2e/helpers';

const PAGE = '/components/activity/loading-bar';

const classes = (page: Page) =>
  page.evaluate(() =>
    [...document.documentElement.classList].filter((name) => name.startsWith('motion-')).sort()
  );

async function choose(page: Page, level: 'Full' | 'Reduced' | 'Off') {
  if (!isNarrow(page)) return page.getByRole('banner').getByRole('radio', { name: level }).click();
  await page.getByRole('button', { name: /^Motion/ }).click();
  await page.getByRole('menuitemcheckbox', { name: level }).click();
  await expect(page.getByRole('menu')).toHaveCount(0);
}

async function shown(page: Page, level: 'Full' | 'Reduced' | 'Off') {
  if (!isNarrow(page))
    return expect(page.getByRole('banner').getByRole('radio', { name: level })).toBeChecked();
  await page.getByRole('button', { name: /^Motion/ }).click();
  await expect(page.getByRole('menuitemcheckbox', { name: level })).toBeChecked();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menu')).toHaveCount(0);
}

type Seen = { name: string; duration: number }[];

function watched(page: Page, press: string, frames = 40): Promise<Seen> {
  return page.evaluate(
    async ([name, count]) => {
      const seen = new Map<string, number>();
      const button = [...document.querySelectorAll('button')].find(
        (one) => (one.getAttribute('aria-label') ?? one.textContent!.trim()) === name
      )!;
      button.click();
      for (let i = 0; i < Number(count); i++) {
        await new Promise(requestAnimationFrame);
        for (const { effect } of document.getAnimations()) {
          if (!(effect instanceof KeyframeEffect)) continue;
          const duration = Number(effect.getComputedTiming().duration);
          const frames = effect.getKeyframes();
          for (const key of Object.keys(frames[0] ?? {}))
            if (!/^(offset|easing|composite|computedOffset)$/.test(key))
              if (new Set(frames.map((frame) => String(frame[key]))).size > 1)
                seen.set(key, Math.max(seen.get(key) ?? 0, duration));
        }
      }
      return [...seen].map(([key, duration]) => ({ name: key, duration }));
    },
    [press, frames] as const
  );
}

const MOVES = /transform|scale|translate|rotate|clipPath|height|width|padding|margin/i;

test('each motion choice sets its classes and survives a reload', everyMode, async ({ page }) => {
  await gotoDocs(page, PAGE);
  expect(await classes(page)).toEqual([]);
  for (const [level, expected] of [
    ['Reduced', ['motion-reduce']],
    ['Off', ['motion-off', 'motion-reduce']],
    ['Full', []]
  ] as const) {
    await choose(page, level);
    await expect.poll(() => classes(page)).toEqual(expected);
    await page.reload();
    await gotoDocs(page, PAGE);
    expect(await classes(page)).toEqual(expected);
    await shown(page, level);
  }
});

test('the docs say when they follow the system', everyMode, async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await gotoDocs(page, PAGE);
  const banner = page.getByRole('banner');
  const note = banner.getByText(isNarrow(page) ? 'System' : 'Following system', { exact: true });
  await expect(note).toBeVisible();
  expect(await classes(page)).toEqual(['motion-reduce']);
  await shown(page, 'Reduced');
  if (isNarrow(page)) {
    await page.getByRole('button', { name: /^Motion/ }).click();
    await expect(page.getByRole('menu').getByText('Following system')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('menu')).toHaveCount(0);
  }
  await choose(page, 'Full');
  await expect(note).toBeHidden();
  expect(await classes(page)).toEqual(['motion-full']);
  await page.reload();
  await gotoDocs(page, PAGE);
  expect(await classes(page)).toEqual(['motion-full']);
  const seen = await watched(page, 'Replay motion');
  expect(seen.some(({ name, duration }) => MOVES.test(name) && duration > 100)).toBe(true);
});

test('off leaves only the pulse of work in progress', everyMode, async ({ page }) => {
  await gotoDocs(page, PAGE);
  await choose(page, 'Off');
  await expect.poll(() => classes(page)).toEqual(['motion-off', 'motion-reduce']);
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          document
            .getAnimations()
            .filter(({ effect }) => effect?.getComputedTiming().iterations !== Infinity).length
      )
    )
    .toBe(0);
  const seen = await watched(page, 'Replay motion');
  expect(seen.filter(({ duration }) => duration > 1)).toEqual([
    { name: 'opacity', duration: 1000 }
  ]);
  await gotoDocs(page, '/components/forms/switch');
  await page.waitForTimeout(400);
  const still = await watched(page, 'Replay motion');
  expect(still.filter(({ duration }) => duration > 1)).toEqual([]);
});

test('choosing a level moves nothing in the top bar', everyMode, async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await gotoDocs(page, PAGE);
  const boxes = () =>
    page
      .getByRole('banner')
      .locator('button:visible:not([role=radio]), [role=radiogroup]:visible')
      .evaluateAll((all) =>
        all
          .filter((el) => !el.getAttribute('aria-label')?.startsWith('Motion'))
          .map((el) => JSON.stringify(el.getBoundingClientRect()))
      );
  const before = await boxes();
  for (const level of ['Full', 'Off', 'Reduced'] as const) {
    await choose(page, level);
    expect(await boxes()).toEqual(before);
  }
});

test('field messages only fade with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await gotoDocs(page, '/components/forms/field');
  const seen = await page
    .locator('figure')
    .filter({ hasText: 'Port' })
    .first()
    .evaluate(async (figure) => {
      const input = figure.querySelector('input')!;
      const names = new Set<string>();
      const heights = new Set<number>();
      for (const value of ['80', 'nope', '443']) {
        input.value = value;
        input.dispatchEvent(new Event('input', { bubbles: true }));
        for (let i = 0; i < 16; i++) {
          await new Promise(requestAnimationFrame);
          const slot = figure.querySelector('.slot');
          if (slot) heights.add(Math.round(slot.getBoundingClientRect().height));
          for (const { effect } of figure.getAnimations({ subtree: true }))
            for (const frame of (effect as KeyframeEffect).getKeyframes())
              for (const key of Object.keys(frame)) names.add(key);
        }
      }
      return { names: [...names], heights: heights.size };
    });
  expect(seen.names).toContain('opacity');
  expect(seen.names.filter((name) => MOVES.test(name))).toEqual([]);
  expect(seen.heights).toBe(1);
});

test('log filter chips only fade with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await gotoDocs(page, '/components/data/log-viewer');
  const log = page.locator('.log:has([aria-label="Filter logs"])').first();
  await log.getByRole('button', { name: /^Filters/ }).click();
  const seen = await page
    .getByRole('radio', { name: 'Errors', exact: true })
    .first()
    .evaluate(async (radio: HTMLElement) => {
      const names = new Set<string>();
      const heights = new Set<number>();
      const all = [...radio.closest('[role=radiogroup]')!.querySelectorAll<HTMLElement>('button')];
      for (const press of [radio, all[0]]) {
        press.click();
        for (let i = 0; i < 16; i++) {
          await new Promise(requestAnimationFrame);
          for (const chips of document.querySelectorAll('.chips')) {
            heights.add(Math.round(chips.getBoundingClientRect().height));
            for (const { effect } of chips.getAnimations({ subtree: true }))
              for (const frame of (effect as KeyframeEffect).getKeyframes())
                for (const key of Object.keys(frame)) names.add(key);
          }
        }
      }
      return { names: [...names], heights: heights.size };
    });
  expect(seen.names).toContain('opacity');
  expect(seen.names.filter((name) => MOVES.test(name))).toEqual([]);
  expect(seen.heights).toBe(1);
});

for (const reducedMotion of ['no-preference', 'reduce'] as const)
  test(`a row leaves the island gently with ${reducedMotion}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    await gotoDocs(page, '/components/activity/live-island');
    const several = page.locator('figure').filter({ hasText: 'Several' }).first();
    await several.getByRole('button', { name: 'Storefront, show details' }).click();
    await expect(several.locator('.stack-row--open')).toHaveCount(2);
    await page.waitForTimeout(700);
    const seen = await several
      .locator('.stack-row--open')
      .first()
      .evaluate(async (row: HTMLElement) => {
        const poses: { opacity: number; scale: string }[] = [];
        row.click();
        await Promise.resolve();
        const inert = row.inert;
        for (let i = 0; i < 40 && row.isConnected; i++) {
          await new Promise(requestAnimationFrame);
          const { opacity, scale } = getComputedStyle(row);
          if (row.isConnected) poses.push({ opacity: Number(opacity), scale });
        }
        return { inert, poses, gone: !row.isConnected };
      });
    expect(seen.inert).toBe(true);
    expect(seen.gone).toBe(true);
    expect(seen.poses.filter(({ opacity }) => opacity > 0 && opacity < 1).length).toBeGreaterThan(
      2
    );
    const scales = new Set(seen.poses.map(({ scale }) => scale));
    if (reducedMotion === 'reduce') expect([...scales]).toEqual(['none']);
    else expect(scales.size).toBeGreaterThan(2);
  });
