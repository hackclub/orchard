import { expect, test } from '@playwright/test';
import { gotoDocs } from '../e2e/helpers';

const SWAPS = [
  'shell/swap',
  'content/status-badge',
  'content/metric',
  'activity/loading-bar',
  'data/ring',
  'data/capacity-list'
];

for (const path of SWAPS)
  test(`${path.replace('/', ' ')} changes its words in place, without a bounce`, async ({
    page
  }) => {
    await gotoDocs(page, `/components/${path}`);
    const replay = page.getByRole('button', { name: 'Replay motion' }).first();
    await expect(replay).toBeVisible();
    const seen = page
      .locator('.sheet--stage')
      .first()
      .evaluate(async (stage) => {
        const moved = new Set<string>();
        const faded = new Set<string>();
        const sizes = new Map<Animation, { from: number; to: number; seen: number[] }>();
        const until = performance.now() + 1400;
        while (performance.now() < until) {
          await new Promise(requestAnimationFrame);
          for (const animation of stage.getAnimations({ subtree: true })) {
            const { effect } = animation;
            if (!(effect instanceof KeyframeEffect) || !effect.target) continue;
            const { target } = effect;
            if (target.closest('[data-motion="progress"], button, svg')) continue;
            const frames = effect.getKeyframes();
            const names = Object.keys(frames[0] ?? {});
            if (names.includes('opacity')) faded.add('opacity');
            if (target.textContent?.trim())
              for (const name of ['transform', 'translate', 'scale', 'rotate'])
                if (new Set(frames.map((frame) => frame[name] ?? 'none')).size > 1)
                  moved.add(`${target.className} ${name}`);
            const side = names.find((name) => name === 'width' || name === 'height');
            if (!side) continue;
            const ends = [frames[0], frames.at(-1)!].map((frame) =>
              parseFloat(String(frame[side]))
            );
            const size = sizes.get(animation) ?? { from: ends[0], to: ends[1], seen: [] };
            size.seen.push(parseFloat(getComputedStyle(target)[side as 'width' | 'height']));
            sizes.set(animation, size);
          }
        }
        const past = [...sizes.values()].flatMap(({ from, to, seen }) =>
          seen.filter((n) => n < Math.min(from, to) - 0.5 || n > Math.max(from, to) + 0.5)
        );
        return { moved: [...moved], faded: faded.size, past };
      });
    await replay.click();
    const { moved, faded, past } = await seen;
    expect(faded).toBeGreaterThan(0);
    expect(moved).toEqual([]);
    expect(past).toEqual([]);
  });

test('a chosen option replaces the old one in place', async ({ page }) => {
  await gotoDocs(page, '/components/forms/select');
  const stage = page.locator('.sheet--stage').first();
  await stage.getByRole('combobox').or(stage.locator('button')).first().click();
  const word = stage.locator('.word');
  await expect(word).toHaveText('Helsinki');
  await stage.evaluate((root) => {
    const names = new Set<string>();
    Object.assign(window, { e2eNames: names });
    const read = () => {
      for (const { effect } of root.querySelector('.value')!.getAnimations({ subtree: true }))
        if (effect instanceof KeyframeEffect)
          for (const name of Object.keys(effect.getKeyframes()[0] ?? {})) names.add(name);
      requestAnimationFrame(read);
    };
    read();
  });
  await page.getByRole('option', { name: 'Frankfurt' }).click();
  await expect(word).toHaveCount(1);
  await expect(word).toHaveText('Frankfurt');
  const names = await page.evaluate(() => [
    ...(window as unknown as { e2eNames: Set<string> }).e2eNames
  ]);
  expect(names).toContain('opacity');
  expect(names.filter((name) => /transform|translate|scale|rotate/.test(name))).toEqual([]);
});
