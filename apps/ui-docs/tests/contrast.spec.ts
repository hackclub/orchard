import { expect } from '@playwright/test';
import { bothThemes, test } from '../e2e/helpers';
import { faintRings, force, lowContrast } from './contrast';
import { PAGES, open, shards } from './pages';

const line = (path: string, found: Awaited<ReturnType<typeof lowContrast>>) =>
  found.map(
    ({ at, ratio, need, ink, ground }) => `${path}: ${at} ${ratio} of ${need}, ${ink} on ${ground}`
  );

for (const [i, paths] of shards(PAGES, 12).entries())
  test(
    `text, icons, dots, edges and focus rings read on what is drawn behind them, ${i + 1} of 12 (R-COLOR-10)`,
    bothThemes,
    async ({ page }) => {
      test.setTimeout(120_000);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      const low: string[] = [];
      const ringed = new Set<string>();
      for (const path of paths) {
        await open(page, path);
        low.push(...line(path, await lowContrast(page)));
        low.push(...(await faintRings(page, ringed)).map((ring) => `${path}: ring of ${ring}`));
      }
      expect(low).toEqual([]);
    }
  );

const HELD = [
  [
    '/components/forms/button',
    '.button',
    ['primary', 'secondary', 'tinted', 'ghost', 'danger', 'media']
  ],
  ['/components/forms/icon-button', '.button', ['ghost']],
  [
    '/components/content/badge',
    '.ui-badge',
    ['neutral', 'accent', 'success', 'warning', 'error', 'info']
  ],
  ['/components/content/status-badge', '.sb', []],
  ['/components/data/log-viewer', '.chip', []],
  ['/components/pickers/tag-input', '.tag, .tag-remove', []],
  ['/components/shell/project-spotlight', '.open, .button', []]
] as const;

for (const [path, selector, kinds] of HELD)
  test(`every state on ${path} reads (R-COLOR-10)`, bothThemes, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, path);
    if (selector === '.chip') {
      await page.locator('main').getByRole('button', { name: 'Filters' }).first().click();
      await page.getByRole('radio', { name: 'Errors' }).first().click();
      await page.keyboard.press('Escape');
      await expect(page.locator('main .chip').first()).toBeVisible();
    }
    const all = selector
      .split(', ')
      .map((one) => `main ${one}`)
      .join(', ');
    for (const kind of kinds)
      expect(await page.locator(`main ${selector}--${kind}`).count(), kind).toBeGreaterThan(0);
    const low: string[] = [];
    for (const states of [['hover'], ['hover', 'active'], ['focus', 'focus-visible']]) {
      const held = await force(page, all, states);
      expect(held.count).toBeGreaterThan(0);
      low.push(...line(`${states.at(-1)} ${path}`, await lowContrast(page)));
      await held.release();
    }
    await page.locator(all).evaluateAll((els) => {
      for (const el of els) if (el instanceof HTMLButtonElement) el.disabled = true;
    });
    low.push(...line(`disabled ${path}`, await lowContrast(page)));
    expect(low).toEqual([]);
  });
