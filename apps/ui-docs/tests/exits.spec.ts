import { expect, test, type Page } from '@playwright/test';
import { gotoDocs } from '../e2e/helpers';

type Seen = { shown: number; cut: number; travel: number; bright: number; loft: boolean };

type Watch = Window & { e2eSeen?: Seen; e2eDone?: boolean };

async function slowly(page: Page, playbackRate = 0.25) {
  const client = await page.context().newCDPSession(page);
  await client.send('Animation.enable');
  await client.send('Animation.setPlaybackRate', { playbackRate });
}

async function watch(page: Page, selector: string) {
  await page.evaluate((selector) => {
    const view = window as Watch;
    const el = document.querySelector<HTMLElement>(selector)!;
    const start = el.getBoundingClientRect();
    const seen: Seen = { shown: 0, cut: 0, travel: 0, bright: 0, loft: false };
    view.e2eSeen = seen;
    view.e2eDone = false;
    const cutBy = (rect: DOMRect) => {
      for (let at: Element | null = el; at && at !== document.body; at = at.parentElement) {
        if (at.matches(':popover-open, dialog:modal')) return 0;
        const parent = at.parentElement;
        if (!parent || parent === document.body || parent === document.documentElement) return 0;
        const { overflowX, overflowY } = getComputedStyle(parent);
        if (overflowX === 'visible' && overflowY === 'visible') continue;
        const box = parent.getBoundingClientRect();
        const over = Math.max(
          overflowX === 'visible' ? 0 : Math.max(box.left - rect.left, rect.right - box.right),
          overflowY === 'visible' ? 0 : Math.max(box.top - rect.top, rect.bottom - box.bottom)
        );
        if (over > 1) return over;
      }
      return 0;
    };
    const frame = () => {
      if (!el.isConnected) {
        view.e2eDone = true;
        return;
      }
      const rect = el.getBoundingClientRect();
      const opacity = Number(getComputedStyle(el).opacity);
      const travel = Math.hypot(rect.left - start.left, rect.top - start.top);
      if (opacity > 0.05) {
        seen.shown++;
        seen.cut = Math.max(seen.cut, cutBy(rect));
        seen.travel = Math.max(seen.travel, travel);
        if (opacity > 0.9) seen.bright = Math.max(seen.bright, travel);
      }
      seen.loft ||= el.matches(':popover-open');
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }, selector);
}

async function result(page: Page) {
  await page.waitForFunction(() => (window as Watch).e2eDone, undefined, { timeout: 20_000 });
  return page.evaluate(() => (window as Watch).e2eSeen!);
}

async function openLive(page: Page) {
  await gotoDocs(page, 'components/activity/notifier');
  await page.getByRole('button', { name: 'Play three deploys' }).click();
  const live = page.locator('.notifier:not(.notifier--inline)');
  await live.locator('.head-face').click();
  await expect(live.locator('.live')).toHaveCount(3);
  await page.waitForTimeout(800);
  await page.evaluate(() => {
    const row = document.querySelector<HTMLElement>('.notifier:not(.notifier--inline) .live')!;
    row.id = 'leaving-row';
  });
  return live;
}

test('a dismissed notification flies out whole', async ({ page }) => {
  await openLive(page);
  await page.addStyleTag({ content: '.sheet { overflow: hidden auto !important; }' });
  await slowly(page);
  await watch(page, '#leaving-row');
  await page
    .locator('#leaving-row [aria-label^="Dismiss"]')
    .evaluate((button: HTMLElement) => button.click());
  const seen = await result(page);
  expect(seen.loft).toBe(true);
  expect(seen.cut).toBeLessThanOrEqual(1);
  expect(seen.bright).toBeGreaterThan(80);
});

test('a dragged notification is never cut by its card', async ({ page }) => {
  await openLive(page);
  await page.addStyleTag({ content: '.sheet { overflow: hidden auto !important; }' });
  const row = page.locator('#leaving-row');
  const box = (await row.boundingBox())!;
  const next = page.locator('.notifier:not(.notifier--inline) .live:not([data-stand])').nth(1);
  const place = (await next.boundingBox())!;
  await page.mouse.move(box.x + 60, box.y + 12);
  await page.mouse.down();
  await page.mouse.move(box.x - 30, box.y + 12, { steps: 6 });
  await expect(row).toHaveAttribute('data-loft', '');
  expect((await next.boundingBox())!.y).toBeCloseTo(place.y, 0);
  await page.waitForTimeout(80);
  await page.mouse.move(box.x + 40, box.y + 12, { steps: 6 });
  await page.waitForTimeout(80);
  await page.mouse.up();
  await expect(row).not.toHaveAttribute('data-loft');
  expect(Math.abs((await row.boundingBox())!.x - box.x)).toBeLessThan(1);
  await expect(page.locator('[data-stand]')).toHaveCount(0);
});

const openStack = async (page: Page, count: number) => {
  await gotoDocs(page, 'components/activity/alert-stack');
  const stage = page.getByRole('figure').filter({
    has: page.getByRole('button', { name: 'Add alert' })
  });
  await expect(stage.locator('.note')).toHaveCount(0);
  for (let i = 0; i < count; i++) await stage.getByRole('button', { name: 'Add alert' }).click();
  await expect(stage.locator('.note')).toHaveCount(count);
  await page.waitForTimeout(700);
  return stage;
};

test('the last alert flies out instead of folding away', async ({ page }) => {
  const stage = await openStack(page, 1);
  await stage.locator('.note').evaluate((note) => (note.id = 'leaving-note'));
  await slowly(page);
  await watch(page, '#leaving-note');
  await stage
    .getByRole('button', { name: 'Clear all' })
    .evaluate((button: HTMLElement) => button.click());
  const seen = await result(page);
  expect(seen.loft).toBe(true);
  expect(seen.cut).toBeLessThanOrEqual(1);
  expect(seen.bright).toBeGreaterThan(200);
  await expect(stage.locator('.alerts')).toHaveCount(0);
});

test('new data while alerts fan out does not make them jump', async ({ page }) => {
  const stage = await openStack(page, 3);
  await slowly(page, 0.1);
  await stage.locator('.alerts').dispatchEvent('pointerenter', { pointerType: 'mouse' });
  const steps = await stage.evaluate(async (root) => {
    const note = [...root.querySelectorAll('.note')].at(-1)!;
    const swap = [...root.querySelectorAll('button')].find((el) =>
      el.textContent?.includes('Turn warning')
    )!;
    const tops: number[] = [];
    for (let i = 0; i < 150; i++) {
      await new Promise(requestAnimationFrame);
      if (i === 80) swap.click();
      tops.push(note.getBoundingClientRect().top);
    }
    return tops.slice(1).map((top, i) => top - tops[i]);
  });
  expect(steps.slice(5, 79).reduce((sum, by) => sum + by)).toBeGreaterThan(5);
  expect(steps.slice(90).reduce((sum, by) => sum + by)).toBeGreaterThan(1);
  const usual = Math.max(...steps.slice(5, 79).map(Math.abs));
  expect(Math.max(...steps.slice(79, 90).map(Math.abs))).toBeLessThan(usual * 2 + 0.5);
});
