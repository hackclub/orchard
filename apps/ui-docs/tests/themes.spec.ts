import { expect } from '@playwright/test';
import { PALETTE_PRESETS } from '@orchardlabs/ui/tokens/spec';
import { bothWidths, test } from '../e2e/helpers';
import { lowContrast } from './contrast';
import { open } from './pages';

const PATH = '/foundations/themes';

test('every theme is drawn in light and dark on the same screen', bothWidths, async ({ page }) => {
  await open(page, PATH);
  const drawn = await page
    .locator('[data-theme-sample]:not([data-pinned])')
    .evaluateAll((all) => all.map((one) => (one as HTMLElement).dataset.themeSample));
  expect(drawn).toEqual(PALETTE_PRESETS.flatMap(({ name }) => [`${name} light`, `${name} dark`]));
  await expect(page.locator('[data-pinned]')).toHaveCount(5);
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(wide).toBeLessThanOrEqual(0);
});

test('in dark every theme steps up from page to card to menu', async ({ page }) => {
  await open(page, PATH);
  const steps = await page.locator('[data-theme-sample$=" dark"]').evaluateAll((all) =>
    all.map((one) => {
      const pen = new OffscreenCanvas(1, 1).getContext('2d')!;
      const light = (token: string) => {
        const probe = one.appendChild(document.createElement('i'));
        probe.style.color = `var(${token})`;
        pen.fillStyle = getComputedStyle(probe).color;
        probe.remove();
        pen.fillRect(0, 0, 1, 1);
        const [r, g, b] = pen.getImageData(0, 0, 1, 1).data;
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      return {
        name: (one as HTMLElement).dataset.themeSample,
        rises: ['--bg-app', '--bg-surface', '--bg-raised'].map(light)
      };
    })
  );
  expect(steps.length).toBeGreaterThanOrEqual(PALETTE_PRESETS.length);
  expect(steps.filter(({ rises: [app, card, menu] }) => app >= card || card >= menu)).toEqual([]);
});

for (const contrast of ['normal', 'high', 'system high'])
  test(`every theme reads in ${contrast} contrast`, async ({ page }) => {
    await page.emulateMedia({
      reducedMotion: 'reduce',
      contrast: contrast === 'system high' ? 'more' : 'no-preference'
    });
    await open(page, PATH);
    if (contrast === 'high')
      await page.evaluate(() => document.documentElement.classList.add('contrast-high'));
    const pinned = page.locator('[data-theme-sample="Classic Cream light"]');
    const muted = () =>
      pinned.evaluate((el) => getComputedStyle(el).getPropertyValue('--neutral-9').trim());
    if (contrast === 'normal') expect(await muted()).toBe('#8a7c68');
    else await expect.poll(muted).not.toBe('#8a7c68');
    expect(await lowContrast(page)).toEqual([]);
  });
