import { expect } from '@playwright/test';
import { bothThemes, test } from '../e2e/helpers';
import { lowContrast } from './contrast';
import { PAGES, open, shards } from './pages';

for (const [i, paths] of shards(PAGES, 8).entries())
  test(
    `text and icons read on what is drawn behind them, ${i + 1} of 8 (R-COLOR-10)`,
    bothThemes,
    async ({ page }) => {
      test.setTimeout(120_000);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      const low: string[] = [];
      for (const path of paths) {
        await open(page, path);
        for (const { at, ratio, need, ink, ground } of await lowContrast(page))
          low.push(`${path}: ${at} ${ratio} of ${need}, ${ink} on ${ground}`);
      }
      expect(low).toEqual([]);
    }
  );
