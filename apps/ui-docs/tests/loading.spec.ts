import { expect, type Page } from '@playwright/test';
import { everyMode, gotoDocs, test } from '../e2e/helpers';
import { shiftsOf, watchShifts } from './shifts';

const PAGE = '/foundations/loading';
const VIEWS = ['Loaded', 'Loading', 'Empty', 'Loading', 'Error', 'Loaded', 'Empty', 'Error'];

const show = async (page: Page, view: string) => {
  await page.getByLabel('All components').getByText(view, { exact: true }).click();
  await expect(page.locator(`[data-demo][data-view="${view.toLowerCase()}"]`)).toHaveCount(
    await page.locator('[data-demo]').count()
  );
};

const settled = (page: Page) =>
  page.evaluate(async () => {
    const finite = document
      .getAnimations()
      .filter((animation) => Number.isFinite(animation.effect?.getComputedTiming().endTime));
    await Promise.allSettled(finite.map(({ finished }) => finished));
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  });

const boxes = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('[data-demo]')].map((demo) => {
      const stage = demo.querySelector<HTMLElement>('.stage')!;
      const { top } = stage.getBoundingClientRect();
      const inner = [...stage.children].filter((el) => !el.matches('[role="status"]'))[0];
      const box = inner.getBoundingClientRect();
      const rows = [...stage.querySelectorAll('[role="listitem"], tbody tr')].map((row) => {
        const rect = row.getBoundingClientRect();
        return `${Math.round(rect.top - top)}+${Math.round(rect.height)}`;
      });
      return [demo.dataset.demo, Math.round(box.width), Math.round(box.height), ...rows].join(' ');
    })
  );

const heads = (page: Page) =>
  page
    .locator('[data-demo] thead th')
    .evaluateAll((cells) => cells.map((cell) => Math.round(cell.getBoundingClientRect().right)));

const bands = (page: Page) =>
  page.evaluate(() => {
    const seen = [...document.querySelectorAll<HTMLElement>('[data-bone]')].filter(
      (bone) => bone.offsetWidth
    );
    const at = seen.map((bone) => {
      const after = getComputedStyle(bone, '::after');
      const moved = new DOMMatrix(after.transform).m41;
      return Math.round(
        bone.getBoundingClientRect().left + (parseFloat(after.translate) || 0) + moved
      );
    });
    const starts = document
      .getAnimations()
      .filter((animation) => (animation as CSSAnimation).animationName === 'shimmer')
      .map((animation) => Number(animation.startTime));
    return {
      count: seen.length,
      swept: starts.length,
      apart: Math.max(...at) - Math.min(...at),
      starts: [...new Set(starts)]
    };
  });

const inPhase = async (page: Page) => {
  await expect
    .poll(async () => (await bands(page)).apart, { timeout: 1500, intervals: [50] })
    .toBeLessThanOrEqual(1);
  const now = await bands(page);
  expect(now.count).toBeGreaterThan(40);
  expect(now.swept).toBeGreaterThanOrEqual(now.count);
  expect(now.starts).toEqual([0]);
};

test.describe('loading, empty and error', () => {
  test('no swap between states moves the page', everyMode, async ({ page }) => {
    await watchShifts(page);
    await gotoDocs(page, PAGE);
    await expect(page.locator('[data-shape="traced"]').first()).toBeVisible();
    await settled(page);
    const loaded = (await shiftsOf(page)).length;
    for (const view of VIEWS) {
      await show(page, view);
      await settled(page);
    }
    expect((await shiftsOf(page)).slice(loaded)).toEqual([]);
  });

  test('a placeholder has the size of what replaces it', everyMode, async ({ page }) => {
    await gotoDocs(page, PAGE);
    await expect(page.locator('[data-shape="traced"]').first()).toBeVisible();
    await settled(page);
    const waiting = { boxes: await boxes(page), heads: await heads(page) };
    await show(page, 'Loaded');
    await settled(page);
    expect({ boxes: await boxes(page), heads: await heads(page) }).toEqual(waiting);
  });

  test('every shimmer is one sweep, also after it moves', everyMode, async ({ page }) => {
    await gotoDocs(page, PAGE);
    await expect(page.locator('[data-shape="traced"]').first()).toBeVisible();
    await inPhase(page);
    await page.locator('[data-demo="Members"]').evaluate((demo) => {
      demo.style.transition = 'translate 200ms';
      demo.style.translate = '40px 0';
    });
    await inPhase(page);
    await page.locator('[data-demo="Jobs"]').evaluate((demo) => {
      demo.style.paddingLeft = '48px';
    });
    await inPhase(page);
    await page.locator('[data-demo="Logs"] > .stage').evaluate((stage) => {
      stage.style.overflowX = 'scroll';
      stage.style.gridTemplateColumns = '200%';
      stage.scrollLeft = 120;
    });
    await inPhase(page);
  });

  test('a placeholder that comes late joins the sweep', async ({ page }) => {
    await gotoDocs(page, PAGE);
    await expect(page.locator('[data-shape="traced"]').first()).toBeVisible();
    await show(page, 'Loaded');
    const members = page.locator('[data-demo="Members"]');
    await members.getByText('Loading', { exact: true }).click();
    await page.waitForTimeout(700);
    await page.locator('[data-demo="Volumes"]').getByText('Loading', { exact: true }).click();
    await page.getByLabel('All components').getByText('Loading', { exact: true }).click();
    await inPhase(page);
  });

  test('placeholders hold still with reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await gotoDocs(page, PAGE);
    await expect(page.locator('[data-shape="traced"]').first()).toBeVisible();
    await settled(page);
    const { count, starts } = await bands(page);
    expect(count).toBeGreaterThan(40);
    expect(starts).toEqual([]);
  });

  test('a failed load says so and offers another try', everyMode, async ({ page }) => {
    await gotoDocs(page, PAGE);
    await show(page, 'Error');
    const members = page.locator('[data-demo="Members"]');
    await expect(members.getByRole('alert')).toContainText("Couldn't load members");
    await members.getByRole('button', { name: 'Try again' }).click();
    await expect(members.getByText('Marlowe Reyes')).toBeVisible();
  });

  test('a failed load names a lost connection', async ({ page, context }) => {
    await gotoDocs(page, PAGE);
    await show(page, 'Error');
    const failed = page.locator('[data-demo="Members"]').getByRole('alert');
    await context.setOffline(true);
    await expect(failed).toContainText("You're offline. Reconnect, then try again.");
    await context.setOffline(false);
    await expect(failed).toContainText("The server didn't answer.");
  });
});
