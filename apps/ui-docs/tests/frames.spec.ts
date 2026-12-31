import { expect, test, type Page } from '@playwright/test';
import { gotoDocs } from '../e2e/helpers';

type TraceEvent = {
  name: string;
  pid: number;
  tid: number;
  ts: number;
  dur?: number;
  tdur?: number;
  args?: { name?: string; data?: { message?: string } };
};

test.use({ trace: 'off', screenshot: 'off', video: 'off' });

const RATE = 4;
const TRIES = 3;
const GAUGE = 2.7;
const GAUGES = 8;
const START = 110;
const FRAME = 16;
const LIVE = '.notifier:not(.notifier--inline)';

const middle = (list: number[]) => list.toSorted((a, b) => a - b)[list.length >> 1];

async function gauge(page: Page) {
  await page.evaluate(async (runs) => {
    const frame = document.body.appendChild(document.createElement('iframe'));
    frame.style.cssText = 'position: fixed; width: 400px; height: 400px; visibility: hidden';
    const { body } = frame.contentDocument!;
    body.innerHTML = '<p>Storefront deployed to production</p>'.repeat(60);
    for (let run = 0; run < runs; run++)
      await new Promise<void>((done) =>
        setTimeout(() => {
          console.timeStamp('gauge');
          for (let i = 0; i < 12; i++) {
            body.style.width = `${200 + i * 10}px`;
            body.getBoundingClientRect();
          }
          setTimeout(done, 20);
        })
      );
    frame.remove();
  }, GAUGES);
}

async function mainWork(page: Page, press: string, wait = 900) {
  const browser = page.context().browser()!;
  await page.waitForTimeout(300);
  await browser.startTracing(page, { categories: ['toplevel', 'devtools.timeline'] });
  await gauge(page);
  await page.evaluate(
    ({ press, wait }) =>
      new Promise<void>((done) => {
        setTimeout(() => {
          console.timeStamp('press');
          setTimeout(done, wait);
          document.querySelector<HTMLElement>(press)!.click();
        }, 200);
      }),
    { press, wait }
  );
  await gauge(page);
  const { traceEvents } = JSON.parse(String(await browser.stopTracing())) as {
    traceEvents: TraceEvent[];
  };
  const marks = (message: string) =>
    traceEvents.filter(({ name, args }) => name === 'TimeStamp' && args?.data?.message === message);
  const [pressed] = marks('press');
  const tasks = traceEvents.filter(
    ({ name, pid, tid }) =>
      name === 'ThreadControllerImpl::RunTask' && pid === pressed.pid && tid === pressed.tid
  );
  const around = (mark: TraceEvent) =>
    tasks.find(({ ts, dur = 0 }) => ts <= mark.ts && ts + dur >= mark.ts)!;
  const gauges = marks('gauge').map((mark) => around(mark).tdur! / 1000);
  const pace = GAUGE / middle(gauges);
  const slow = ({ tdur = 0 }: TraceEvent) => (tdur / 1000) * RATE;
  const start = around(pressed);
  const end = pressed.ts + wait * 1000;
  return {
    start: slow(start) * pace,
    moving: tasks
      .filter(({ ts }) => ts > start.ts && ts < end)
      .sort((a, b) => a.ts - b.ts)
      .map((task) => slow(task) * pace)
      .filter((ms) => ms > 2)
  };
}

type Work = { peak: number; usual: number };

const sum = (tasks: number[]): Work => ({
  peak: Math.max(...tasks),
  usual: middle(tasks.slice(1))
});

const whole = ({ start, moving }: { start: number; moving: number[] }): Work => ({
  peak: Math.max(start, ...moving),
  usual: sum(moving).usual
});

const calmest = (tries: Work[]): Work => ({
  peak: Math.min(...tries.map(({ peak }) => peak)),
  usual: Math.min(...tries.map(({ usual }) => usual))
});

async function deploys(page: Page) {
  await gotoDocs(page, 'components/activity/notifier');
  await page.getByRole('button', { name: 'Play three deploys' }).click();
  await expect(page.locator(`${LIVE} .bud-face`)).toHaveCount(2);
  await page.waitForTimeout(6500);
}

test('the notifier opens and dismisses without holding a slow computer up', async ({ page }) => {
  test.setTimeout(90_000);
  const opens: Work[] = [];
  const dismisses: Work[] = [];
  for (let i = 0; i < TRIES; i++) {
    await deploys(page);
    const open = await mainWork(page, `${LIVE} .head-face`);
    opens.push(whole(open));
    await expect(page.locator(`${LIVE} .live`)).toHaveCount(3);
    dismisses.push(whole(await mainWork(page, `${LIVE} .live [aria-label^="Dismiss"]`)));
    await expect(page.locator(`${LIVE} .live`)).toHaveCount(2);
  }
  for (const work of [calmest(opens), calmest(dismisses)]) {
    expect(work.peak).toBeLessThan(START);
    expect(work.usual).toBeLessThan(FRAME);
  }
});

test('a dialog opens without holding a slow computer up once it moves', async ({ page }) => {
  const opens: Work[] = [];
  for (let i = 0; i < TRIES; i++) {
    await gotoDocs(page, 'components/overlays/dialog');
    await page
      .getByRole('main')
      .getByRole('button', { name: 'Rename project', exact: true })
      .first()
      .evaluate((el) => el.setAttribute('data-e2e-press', ''));
    const { moving } = await mainWork(page, '[data-e2e-press]');
    await expect(page.locator('dialog[open]')).toBeVisible();
    opens.push(sum(moving));
  }
  const work = calmest(opens);
  expect(work.peak).toBeLessThan(START / 2);
  expect(work.usual).toBeLessThan(FRAME);
});

test('the live island opens and dismisses without holding a slow computer up', async ({ page }) => {
  test.setTimeout(90_000);
  const island = '.island:not(.island--inline)';
  const opens: Work[] = [];
  const dismisses: Work[] = [];
  for (let i = 0; i < TRIES; i++) {
    await gotoDocs(page, 'components/activity/live-island');
    await page.addStyleTag({ content: '.island--inline { display: none; }' });
    await page.getByRole('button', { name: 'Play a failure', exact: true }).click();
    await expect(page.locator(island)).toContainText('Storefront failed', { timeout: 8000 });
    await page.waitForTimeout(900);
    opens.push(whole(await mainWork(page, `${island} .hit--main`)));
    await expect(page.locator(`${island} .sheet`)).toBeVisible();
    dismisses.push(whole(await mainWork(page, `${island} .sheet-actions .act:last-child`)));
    await expect(page.locator(`${island} .sheet`)).toHaveCount(0);
  }
  for (const work of [calmest(opens), calmest(dismisses)]) {
    expect(work.peak).toBeLessThan(START);
    expect(work.usual).toBeLessThan(FRAME);
  }
});
