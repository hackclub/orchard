import { expect, type Page } from '@playwright/test';
import { everyMode, expectNoOverflow, gotoDocs, test } from '../e2e/helpers';

const PAGES = [
  'notifier',
  'live-island',
  'island-pill',
  'island-sheet',
  'alert-stack',
  'needs-attention',
  'recent-builds',
  'dock',
  'feature-hero',
  'activity-row',
  'activity-group',
  'action-row',
  'loading-bar',
  'avatar-stack'
];

const at = (name: string) => `/components/activity/${name}`;
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

for (const name of PAGES) {
  test(`${name} page fits`, everyMode, async ({ warmPage: page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await gotoDocs(page, at(name));
    await expectNoOverflow(page);
    expect(errors).toEqual([]);
  });
}

for (const name of ['notifier', 'live-island']) {
  test(`${name} reads out a deploy that fails`, async ({ page }) => {
    await page.clock.install();
    await gotoDocs(page, at(name));
    const said = page.getByRole('alert').filter({ hasText: 'Storefront failed' });
    const before = await said.count();
    await button(page, 'Play a failure').click();
    await page.clock.runFor(8000);
    await expect(said).toHaveCount(before + 1);
  });
}

test('alert stack reads out a new problem', async ({ page }) => {
  await gotoDocs(page, at('alert-stack'));
  const said = page
    .getByRole('alert')
    .filter({ hasText: 'Storefront keeps running out of memory' });
  const before = await said.count();
  await button(page, 'Add alert').click();
  await expect(said).toHaveCount(before + 1);
});

test('island sheet takes focus and Escape gives it back', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await gotoDocs(page, at('island-sheet'));
  const sheets = page.getByRole('dialog');
  const pill = button(page, 'web-1, ready');
  const before = await sheets.count();
  await pill.focus();
  await page.keyboard.press('Enter');
  await expect(sheets).toHaveCount(before + 1);
  await expect(page.locator('[role="dialog"]:focus-within')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(sheets).toHaveCount(before);
  await expect(pill).toBeFocused();
});

test('with reduced motion toasts and the notifier do not travel', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const moves = () =>
    page.evaluate(() =>
      document
        .getAnimations()
        .filter((animation) => Number(animation.effect?.getTiming().duration) > 1)
        .map((animation) =>
          (animation.effect as KeyframeEffect)
            .getKeyframes()
            .map(({ transform }) => String(transform ?? 'none'))
        )
        .filter(
          (frames) => new Set(frames).size > 1 && !frames.some((frame) => /rotate/.test(frame))
        )
    );
  await gotoDocs(page, '/components/overlays/toast');
  await button(page, 'Show error').click();
  await expect(page.locator('.toast').first()).toBeVisible();
  expect(await moves()).toEqual([]);
  await gotoDocs(page, at('notifier'));
  await button(page, 'Play a failure').click();
  expect(await moves()).toEqual([]);
});
