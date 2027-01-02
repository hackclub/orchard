import { expect, test, type Page } from '@playwright/test';
import { gotoDocs } from '../e2e/helpers';

type Seen = {
  shown: number;
  cut: number;
  travel: number;
  bright: number;
  loft: boolean;
};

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
  await page.waitForFunction(() => (window as Watch).e2eDone, undefined, {
    timeout: 20_000
  });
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
  await page.addStyleTag({
    content: '.sheet { overflow: hidden auto !important; }'
  });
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
  await page.addStyleTag({
    content: '.sheet { overflow: hidden auto !important; }'
  });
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
    const seen: { at: number; top: number }[] = [];
    for (let i = 0; i < 150; i++) {
      const at = await new Promise<number>(requestAnimationFrame);
      if (i === 80) swap.click();
      seen.push({ at, top: note.getBoundingClientRect().top });
    }
    return seen.slice(1).map(({ at, top }, i) => ({ by: top - seen[i].top, ms: at - seen[i].at }));
  });
  const travel = (part: typeof steps) => part.reduce((sum, { by }) => sum + by, 0);
  expect(travel(steps.slice(5, 79))).toBeGreaterThan(5);
  expect(travel(steps.slice(90))).toBeGreaterThan(1);
  const before = steps.slice(5, 79).filter(({ ms }) => ms > 0);
  const speed = Math.max(...before.map(({ by, ms }) => Math.abs(by) / ms));
  const jumps = steps.slice(79, 90).map(({ by, ms }) => Math.abs(by) - speed * ms);
  expect(Math.max(...jumps)).toBeLessThan(1);
});

for (const [name, id] of [
  ['first', 1],
  ['last', 4]
] as const)
  test(`the ${name} row of a list leaves whole`, async ({ page }) => {
    await gotoDocs(page, 'motion');
    const row = page.locator(`[data-row="${id}"]`);
    await row.scrollIntoViewIfNeeded();
    await slowly(page, 0.2);
    await watch(page, `[data-row="${id}"]`);
    await row
      .getByRole('button')
      .first()
      .evaluate((button: HTMLElement) => button.click());
    const seen = await result(page);
    expect(seen.shown).toBeGreaterThan(3);
    expect(seen.cut).toBeLessThanOrEqual(1);
    expect(seen.travel).toBeGreaterThan(4);
  });

test('a swiped toast flies out and a short pull springs back', async ({ page }) => {
  await gotoDocs(page, 'components/overlays/toast');
  await page.getByRole('button', { name: 'Show error' }).click();
  const toast = page
    .getByRole('region', { name: 'Notifications' })
    .locator('.toast[data-ready]:not([data-exiting])');
  await expect(toast).toHaveCount(1);
  await page.waitForTimeout(600);
  const surface = await toast.locator('.plate').evaluate((el) => {
    const probe = document.createElement('div');
    probe.style.backgroundColor = 'var(--toast-fill)';
    el.parentElement!.append(probe);
    const fill = getComputedStyle(probe).backgroundColor;
    probe.remove();
    const { backgroundColor, backdropFilter, boxShadow, filter } = getComputedStyle(el);
    return { fill, backgroundColor, backdropFilter, boxShadow, filter };
  });
  expect(surface.backgroundColor).toBe(surface.fill);
  expect(surface.backdropFilter).toBe('none');
  expect(surface.boxShadow).toBe('none');
  expect(surface.filter).toContain('0px 8px 20px');
  const box = (await toast.boundingBox())!;
  const drawn = toast.locator('.drag');
  const [x, y] = [box.x + box.width - 60, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 20, y, { steps: 4 });
  await page.waitForTimeout(100);
  await page.mouse.up();
  await expect(toast).toHaveCount(1);
  await expect.poll(async () => (await drawn.boundingBox())!.x).toBeCloseTo(box.x, 0);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 120, y, { steps: 5 });
  await page.mouse.up();
  await expect(toast).toHaveCount(0);
});

test('the notifier keeps its speed when it is closed while opening', async ({ page }) => {
  await gotoDocs(page, 'components/activity/notifier');
  await page.getByRole('button', { name: 'Play three deploys' }).click();
  const live = page.locator('.notifier:not(.notifier--inline)');
  await expect(live.locator('.bud-face')).toHaveCount(2);
  await page.waitForTimeout(800);
  await slowly(page, 0.1);
  const grown = await live.evaluate(async (root) => {
    const slab = root.querySelectorAll('.matter > .blob:last-child .piece')[1];
    const height = () => slab.getBoundingClientRect().height;
    const start = height();
    root.querySelector<HTMLElement>('.head-face')!.click();
    const frame = () => new Promise(requestAnimationFrame);
    for (let i = 0; i < 400 && height() < start + 60; i++) await frame();
    const turned = height();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }));
    let most = turned;
    const jumps: number[] = [];
    let before = turned;
    for (let i = 0; i < 90; i++) {
      await frame();
      const now = height();
      jumps.push(Math.abs(now - before));
      most = Math.max(most, now);
      before = now;
    }
    return { turned, most, end: before, jump: Math.max(...jumps) };
  });
  expect(grown.most).toBeGreaterThan(grown.turned + 5);
  expect(grown.end).toBeLessThan(grown.most);
  expect(grown.jump).toBeLessThan(20);
});

test('with reduced motion dismissed things fade where they are', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openLive(page);
  await slowly(page, 0.1);
  await watch(page, '#leaving-row');
  await page
    .locator('#leaving-row [aria-label^="Dismiss"]')
    .evaluate((button: HTMLElement) => button.click());
  const seen = await result(page);
  expect(seen.loft).toBe(false);
  expect(seen.travel).toBeLessThan(1);
});

test('what is left stays inside the card while it closes the gap', async ({ page }) => {
  const live = await openLive(page);
  await slowly(page, 0.15);
  const room = await live.evaluate(async (root) => {
    const card = root.querySelectorAll('.matter > .blob:last-child .piece')[1];
    const last = [...root.querySelectorAll('.note')].at(-1)!;
    const left = () => card.getBoundingClientRect().bottom - last.getBoundingClientRect().bottom;
    const rooms = [left()];
    root.querySelector<HTMLElement>('.live [aria-label^="Dismiss"]')!.click();
    for (let i = 0; i < 180; i++) {
      await new Promise(requestAnimationFrame);
      rooms.push(left());
    }
    return rooms;
  });
  expect(Math.min(...room)).toBeGreaterThan(room[0] - 4);
});

test('a notification dismissed while the card still opens keeps the rest inside', async ({
  page
}) => {
  await gotoDocs(page, 'components/activity/notifier');
  await page.getByRole('button', { name: 'Play three deploys' }).click();
  const live = page.locator('.notifier:not(.notifier--inline)');
  await expect(live.locator('.bud-face')).toHaveCount(2);
  await page.waitForTimeout(800);
  await slowly(page, 0.2);
  const room = await live.evaluate(async (root) => {
    const frame = () => new Promise(requestAnimationFrame);
    const piece = () => root.querySelectorAll('.matter > .blob:last-child .piece')[1];
    root.querySelector<HTMLElement>('.head-face')!.click();
    await frame();
    const opening = piece().getAnimations()[0];
    while (Number(opening.currentTime) < 450) await frame();
    const last = [...root.querySelectorAll('.note')].at(-1)!;
    const left = () => piece().getBoundingClientRect().bottom - last.getBoundingClientRect().bottom;
    const rooms = [left()];
    root.querySelector<HTMLElement>('.live [aria-label^="Dismiss"]')!.click();
    for (let i = 0; i < 180; i++) {
      await frame();
      rooms.push(left());
    }
    return rooms;
  });
  expect(Math.min(...room)).toBeGreaterThan(8);
});
