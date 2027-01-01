import { expect, test, type Page } from '@playwright/test';
import { gotoDocs } from '../e2e/helpers';

const PAGE = '/components/activity/live-island';
const LIVE = '.island:not(.island--inline)';
const ALLOWED = ['transform', 'opacity', 'filter', 'scale', 'translate'];

type Seen = {
  mixed: string[];
  spilled: string[];
  shift: number;
  frames: number;
  born: number;
  moved: string[];
};

async function watch(page: Page) {
  await page.evaluate((root) => {
    const seen: Seen = { mixed: [], spilled: [], shift: 0, frames: 0, born: 0, moved: [] };
    const moved = new Set<string>();
    let on = true;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as (PerformanceEntry & { value: number })[])
        seen.shift += entry.value;
    }).observe({ type: 'layout-shift' });
    const alpha = (el: Element) => Number(getComputedStyle(el).opacity);
    const look = () => {
      if (!on) return;
      seen.frames++;
      const island = document.querySelector(root)!;
      for (const cell of island.querySelectorAll('.cell')) {
        const shown = [...cell.children].filter((el) => alpha(el) > 0.02);
        if (shown.length > 1) seen.mixed.push(shown.map((el) => el.textContent).join(' over '));
      }
      const [face, sheet] = [island.querySelector('.face'), island.querySelector('.sheet')];
      if (face && sheet && alpha(face) > 0.02 && alpha(sheet) > 0.02)
        seen.mixed.push('closed over open');
      for (const run of island.querySelectorAll('.run')) {
        const well = run.closest('.well')!.getBoundingClientRect();
        const spans = [...run.querySelectorAll('.cap')].map((cap) => ({
          left: cap.querySelector('.ink')!.getBoundingClientRect().left,
          right: cap.getBoundingClientRect().right
        }));
        spans.forEach(({ left, right }, i) => {
          const gap = left - (i ? spans[i - 1].right : well.left);
          if (Math.abs(gap - 2) > 0.5) seen.spilled.push(`gap ${i}: ${gap.toFixed(2)}`);
          if (right > well.right + 0.05) seen.spilled.push(`end ${i}: ${right - well.right}`);
        });
      }
      if (island.querySelectorAll('.segment').length > 1) seen.born++;
      for (const animation of island.getAnimations({ subtree: true })) {
        const target = (animation.effect as KeyframeEffect).target!;
        if (target.matches('.arc')) continue;
        for (const frame of (animation.effect as KeyframeEffect).getKeyframes())
          for (const name of Object.keys(frame))
            if (!['offset', 'computedOffset', 'easing', 'composite'].includes(name))
              moved.add(name);
      }
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
    Object.assign(window, {
      islandSeen: () => {
        on = false;
        return { ...seen, moved: [...moved] };
      }
    });
  }, LIVE);
}

const seenBy = (page: Page): Promise<Seen> => page.evaluate(() => (window as any).islandSeen());

for (const outcome of ['deploy', 'failure'])
  test(`the open island never shows two states at once in a ${outcome}`, async ({ page }) => {
    await gotoDocs(page, PAGE);
    await page.getByRole('button', { name: `Play a ${outcome}`, exact: true }).click();
    await watch(page);
    const island = page.locator(LIVE);
    await expect(island).toContainText('Queued');
    await island.locator('.hit--main').click();
    await expect(island).toContainText(outcome === 'deploy' ? 'Deployed' : 'Failed');
    const rest = () =>
      island.locator('.run').evaluate((run) => {
        const well = run.closest('.well')!.getBoundingClientRect();
        const caps = [...run.querySelectorAll('.cap')].map((cap) => cap.getBoundingClientRect());
        return { end: well.right - caps.at(-1)!.right, top: caps[0].top - well.top };
      });
    await expect.poll(async () => (await rest()).end).toBeCloseTo(2, 0);
    expect((await rest()).top).toBeCloseTo(2, 0);
    await page.waitForTimeout(500);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
    const seen = await seenBy(page);
    expect(seen.frames).toBeGreaterThan(20);
    expect(seen.born).toBeGreaterThan(0);
    expect([...new Set(seen.mixed)]).toEqual([]);
    expect([...new Set(seen.spilled)]).toEqual([]);
    expect(seen.shift).toBe(0);
    expect(seen.moved.filter((name) => !ALLOWED.includes(name) && !/color/i.test(name))).toEqual(
      []
    );
  });

test('the island only fades with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await gotoDocs(page, PAGE);
  await page.getByRole('button', { name: 'Play a failure', exact: true }).click();
  await watch(page);
  const island = page.locator(LIVE);
  await island.locator('.hit--main').click();
  await expect(island).toContainText('Failed');
  await page.waitForTimeout(300);
  const seen = await seenBy(page);
  expect([...new Set(seen.mixed)]).toEqual([]);
  expect(seen.moved.filter((name) => name !== 'opacity' && !/color/i.test(name))).toEqual([]);
});

test('the island is a capsule closed and a card open', async ({ page }) => {
  await gotoDocs(page, PAGE);
  await page.getByRole('button', { name: 'Play one under way', exact: true }).click();
  const island = page.locator(LIVE);
  const corner = () =>
    island
      .locator('.canvas > .corner')
      .first()
      .evaluate((el) => el.getBoundingClientRect().width / 2);
  await expect.poll(corner).toBeCloseTo(18, 0);
  await island.locator('.hit--main').click();
  const card = await island.locator('.ruler').evaluate((el) => (el as HTMLElement).offsetWidth / 2);
  await expect.poll(corner).toBeCloseTo(card, 0);
  const scale = await island
    .locator('.ruler')
    .evaluate((el) => parseFloat(getComputedStyle(el).getPropertyValue('--corner-scale')));
  expect(Math.abs(card - 12 * scale)).toBeLessThanOrEqual(0.5);
});

test('a long phase is cut short before it pushes the name out', async ({ page }) => {
  await gotoDocs(page, PAGE);
  const sheet = page.locator('.island--inline .sheet').last();
  await sheet.locator('.sheet-word').evaluate((word) => {
    word.textContent = 'Waiting for the west region builder to have room for this';
  });
  const seen = await sheet.evaluate((sheet) => {
    const at = (name: string) => sheet.querySelector(name)!.getBoundingClientRect();
    const word = sheet.querySelector('.sheet-word')!;
    return {
      name: at('.sheet-names').width,
      gap: at('.sheet-word').left - at('.sheet-names').right,
      drop: at('.sheet-word').top - at('.sheet-names').bottom,
      room: sheet.getBoundingClientRect().right - at('.sheet-state').right,
      cut: word.scrollWidth > word.clientWidth
    };
  });
  expect(seen.name).toBeGreaterThan(60);
  expect(Math.max(seen.gap, seen.drop)).toBeGreaterThanOrEqual(0);
  expect(seen.room).toBeGreaterThanOrEqual(0);
  expect(seen.cut).toBe(true);
});
