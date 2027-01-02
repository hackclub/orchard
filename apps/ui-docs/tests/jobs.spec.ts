import { expect, type Locator, type Page } from '@playwright/test';
import {
  everyMode,
  expectNoOverflow,
  gotoDocs,
  isNarrow,
  slowly,
  slowMotion,
  test
} from '../e2e/helpers';

const PAGES = [
  'job-card',
  'run-history-strip',
  'schedule-badge',
  'live-duration',
  'step-pipeline',
  'pipeline-art',
  'step-dots',
  'step-logs',
  'schedule-field',
  'job-form'
];

const at = (name: string) => `/components/jobs/${name}`;

for (const name of PAGES) {
  test(`${name} page fits`, everyMode, async ({ warmPage: page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await gotoDocs(page, at(name));
    await expectNoOverflow(page);
    expect(errors).toEqual([]);
  });
}

test('job card runs, then pauses from its menu', async ({ page }) => {
  await gotoDocs(page, at('job-card'));
  const card = page.getByRole('article', { name: 'weekly-digest' }).nth(1);
  await card.getByRole('button', { name: 'Run', exact: true }).click();
  await expect(card.getByText('Running', { exact: true })).toBeVisible();
  await expect(card.getByText('Succeeded', { exact: true })).toBeVisible();
  await expect(card.getByRole('img', { name: 'Run #44, Succeeded' })).toHaveCount(1);
  await card.getByRole('button', { name: 'Actions for weekly-digest' }).click();
  await page.getByRole('menuitem', { name: 'Pause schedule' }).click();
  await expect(card.getByText(/paused/)).toBeVisible();
});

test('step pipeline opens one step at a time', async ({ page }) => {
  await gotoDocs(page, at('step-pipeline'));
  const steps = page.locator('button[aria-expanded]:visible').filter({ hasText: /render|resize/ });
  const [render, resize] = [steps.nth(0), steps.nth(1)];
  await expect(resize).toHaveAttribute('aria-expanded', 'true');
  await render.click();
  await expect(render).toHaveAttribute('aria-expanded', 'true');
  await expect(resize).toHaveAttribute('aria-expanded', 'false');
});

test('schedule field reads out a cron and rejects a bad one', async ({ page }) => {
  await gotoDocs(page, at('schedule-field'));
  const cron = page.getByRole('textbox', { name: 'Cron expression' }).first();
  await cron.fill('0 9 * * 1');
  await expect(page.getByText('Every Monday at 09:00 UTC')).toBeVisible();
  await cron.fill('0 99 * * 1');
  await expect(page.getByText('Field 2 ("99") is invalid')).toBeVisible();
});

test('job form adds, moves and removes steps', async ({ page }) => {
  await gotoDocs(page, at('job-form'));
  const remove = page.getByRole('button', { name: 'Remove step' });
  const save = page.getByRole('button', { name: 'Save changes' }).first();
  const total = await remove.count();
  await page.getByRole('button', { name: 'Add step' }).nth(1).click();
  await page.getByRole('button', { name: 'Script', exact: false }).first().click();
  await expect(remove).toHaveCount(total + 1);
  await save.click();
  await expect(page.getByText('Step 3: write a script')).toBeVisible();
  await remove.nth(4).click();
  await expect(remove).toHaveCount(total);
  await save.click();
  await expect(page.getByText('Job saved')).toBeVisible();
});

async function film(
  target: Locator,
  read: 'top' | 'transform',
  act: () => Promise<unknown>,
  time = 700
) {
  const subject = (await target.elementHandle())!;
  await subject.scrollIntoViewIfNeeded();
  await subject.evaluate((el, what) => {
    const seen: string[] = [];
    const tick = () => {
      if (what === 'top') seen.push(el.getBoundingClientRect().top.toFixed(1));
      else seen.push(getComputedStyle(el).transform);
      (el as Element & { filming?: number }).filming = requestAnimationFrame(tick);
    };
    tick();
    (el as Element & { film?: string[] }).film = seen;
  }, read);
  await slowly(target.page(), async () => {
    await act();
    await target.page().waitForTimeout(time * 4);
  });
  const seen = await subject.evaluate((el) => {
    const held = el as Element & { film?: string[]; filming?: number };
    cancelAnimationFrame(held.filming!);
    return held.film!;
  });
  return seen.filter((value, i) => value !== seen[i - 1]);
}

const box = (target: Locator) => target.evaluate((el) => el.getBoundingClientRect().toJSON());

const radius = (target: Locator) =>
  target.evaluate((el) => {
    const style = getComputedStyle(el);
    const round = /^(round|superellipse\(1\))$/.test(
      style.getPropertyValue('corner-top-left-shape')
    );
    const scale = round ? 1 : Number(style.getPropertyValue('--corner-scale'));
    return Math.min(
      (el as HTMLElement).offsetHeight / 2,
      parseFloat(style.borderTopLeftRadius) / scale
    );
  });

const shown = (target: Locator) =>
  target.evaluate((el) => {
    const { transform, outlineStyle, outlineWidth } = getComputedStyle(el);
    return { transform, ring: outlineStyle === 'solid' ? parseFloat(outlineWidth) : 0 };
  });

test('removing a step glides the next one up', async ({ page }) => {
  await gotoDocs(page, `${at('job-form')}?tempo=1.5`);
  const next = page.locator('main [data-step-row]:visible').nth(1);
  await slowMotion(page);
  const path = await film(next, 'top', () =>
    page.getByRole('button', { name: 'Remove step' }).first().click()
  );
  expect(path.length).toBeGreaterThan(5);
});

test('moving a step glides both and keeps the button focused', async ({ page }) => {
  await gotoDocs(page, `${at('job-form')}?tempo=1.5`);
  const first = page.locator('main [data-step-row]:visible').first();
  await slowMotion(page);
  const path = await film(first, 'top', async () => {
    await first.getByRole('button', { name: 'Move down' }).focus();
    await page.keyboard.press('Enter');
  });
  expect(path.length).toBeGreaterThan(5);
  await expect(page.locator(':focus')).toHaveAttribute('aria-label', 'Move up');
});

test('an opened step grows and pushes the next one down', async ({ page }) => {
  await gotoDocs(page, `${at('step-pipeline')}?tempo=1.5`);
  const steps = page
    .locator('button[aria-expanded]:visible')
    .filter({ hasText: /render|resize|send/ });
  await steps.nth(1).click();
  await page.waitForTimeout(700);
  await slowMotion(page);
  const path = await film(steps.nth(2), 'top', () => steps.nth(1).click());
  expect(path.length).toBeGreaterThan(5);
});

test('tabbing to a step gives a ring and a lift', async ({ page }) => {
  await gotoDocs(page, at('step-pipeline'));
  const step = page.locator('figure button.card[aria-expanded]:visible').first();
  await step.focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await expect(step).toBeFocused();
  await expect.poll(async () => (await shown(step)).ring).toBe(2);
  await expect.poll(async () => (await shown(step)).transform).toMatch(/^matrix\(1\.0\d*[1-9]/);
});

test('step output nests its corners in its frame', async ({ page }) => {
  await gotoDocs(page, at('step-logs'));
  const outer = page.locator('main').getByRole('group', { name: 'Step output' }).first();
  const inner = outer.getByRole('button', { name: 'Expand output' });
  const inset = (await box(inner)).top - (await box(outer)).top;
  expect(inset).toBe(12);
  const frame = await radius(outer);
  expect(frame).toBeCloseTo(12, 1);
  await expect(inner).toHaveCSS('border-top-left-radius', '50%');
  expect((await box(inner)).width).toBe((await box(inner)).height);
});

test('with reduced motion steps change without travelling', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await gotoDocs(page, at('job-form'));
  const next = page.locator('main [data-step-row]:visible').nth(1);
  const moved = await film(next, 'transform', () =>
    page.locator('main').getByRole('button', { name: 'Remove step' }).first().click()
  );
  expect(moved).toEqual(['none']);
});

test('removing the last step with the keyboard lands on the first kind', async ({ page }) => {
  await gotoDocs(page, at('job-form'));
  const list = page
    .locator('.list')
    .filter({ has: page.locator('[data-step-row]') })
    .first();
  const remove = list.getByRole('button', { name: 'Remove step' });
  await remove.first().focus();
  await page.keyboard.press('Enter');
  await expect(remove).toHaveCount(1);
  await expect(remove).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('.kind:focus')).toContainText('Script');
});

test('removing the last step while the kinds are open lands on the first kind', async ({
  page
}) => {
  await gotoDocs(page, at('job-form'));
  await page.getByRole('button', { name: 'Add step' }).first().click();
  await expect(page.locator('.kind').first()).toBeFocused();
  const list = page
    .locator('.list')
    .filter({ has: page.locator('.kind') })
    .first();
  const remove = list.getByRole('button', { name: 'Remove step' });
  await remove.first().focus();
  await page.keyboard.press('Enter');
  await expect(remove).toHaveCount(1);
  await page.keyboard.press('Enter');
  await expect(page.locator('.kind:focus')).toContainText('Script');
});

test('removing the only step while it is open lands on the first kind', async ({ page }) => {
  await gotoDocs(page, at('job-form'));
  const list = page
    .locator('.list')
    .filter({ has: page.locator('[data-step-row]') })
    .first();
  const remove = list.getByRole('button', { name: 'Remove step' });
  await remove.first().focus();
  await page.keyboard.press('Enter');
  await expect(remove).toHaveCount(1);
  await list.locator('.toggle').click();
  await expect(list.getByRole('button', { name: 'Add variable' })).toBeVisible();
  await remove.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.kind:focus')).toContainText('Script');
});

test('adding a step with the keyboard keeps focus in the list', async ({ page }) => {
  await gotoDocs(page, at('job-form'));
  const list = page
    .locator('.list')
    .filter({ has: page.locator('[data-step-row]') })
    .first();
  await list.getByRole('button', { name: 'Add step' }).focus();
  await page.keyboard.press('Enter');
  await expect(list.locator('.kind').first()).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  const toggles = list.locator('[data-step-row] .toggle');
  await expect(toggles).toHaveCount(3);
  await expect(toggles.last()).toBeFocused();
  await expect(toggles.last()).toHaveAttribute('aria-expanded', 'true');
});

test('refreshing the runs leaves the strip where it was scrolled', async ({ page }) => {
  await gotoDocs(page, at('run-history-strip'));
  const strip = page.locator('.strip--linked').filter({ has: page.locator('li:nth-child(30)') });
  const left = () => strip.evaluate((el) => el.scrollLeft);
  await expect.poll(left).toBeGreaterThan(100);
  await strip.evaluate((el) => (el.scrollLeft = 20));
  await page.getByRole('button', { name: 'Refresh' }).click();
  await page.waitForTimeout(100);
  expect(await left()).toBe(20);
  await page.getByRole('button', { name: 'New run' }).click();
  await expect.poll(left).toBeGreaterThan(100);
});

for (const reducedMotion of ['no-preference', 'reduce'] as const)
  test(`a step mark cross-fades in place, motion ${reducedMotion}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    await gotoDocs(page, at('step-pipeline'));
    const next = page.getByRole('button', { name: 'Next status' });
    const ring = page
      .getByText('Step by step', { exact: true })
      .locator('xpath=ancestor::*[.//button][1]')
      .locator('.state')
      .first();
    await next.scrollIntoViewIfNeeded();
    await slowMotion(page);
    const seen = await ring.evaluate(async (el) => {
      const button = [...document.querySelectorAll('button')].find(
        (one) => one.textContent?.trim() === 'Next status'
      )!;
      const read = () =>
        [...el.querySelectorAll('.mark')].map((mark) => ({
          opacity: Number(getComputedStyle(mark).opacity),
          scale: getComputedStyle(mark).scale,
          width: mark.getBoundingClientRect().width
        }));
      const frames: ReturnType<typeof read>[] = [];
      button.click();
      for (let i = 0; i < 40 || el.querySelectorAll('.mark').length > 1; i++) {
        await new Promise(requestAnimationFrame);
        frames.push(read());
      }
      return frames;
    });
    const both = seen.filter((marks) => marks.length === 2);
    expect(both.length).toBeGreaterThan(2);
    for (const marks of both) {
      expect(marks[0].width).toBeCloseTo(marks[1].width, 1);
      expect(marks.map(({ scale }) => scale)).toEqual(['none', 'none']);
    }
    expect(seen.at(-1)).toHaveLength(1);
    await next.evaluate((el: HTMLElement) => {
      for (let i = 0; i < 6; i++) setTimeout(() => el.click(), i * 30);
    });
    await page.waitForTimeout(600);
    await expect(ring.locator('.mark')).toHaveCount(1);
    await expect(ring.locator('.mark')).toHaveCSS('opacity', '1');
  });

async function targets(page: Page, size: number, across = size) {
  await gotoDocs(page, at('job-card'));
  return page
    .getByRole('list', { name: 'Recent runs' })
    .filter({ has: page.getByRole('link') })
    .first()
    .evaluate(
      (strip, [wanted, wide]) => {
        strip.scrollIntoView({ block: 'center' });
        const links = [...strip.querySelectorAll('a')];
        const last = links.at(-1)!.getBoundingClientRect();
        const [x, y] = [last.left + last.width / 2, last.top + last.height / 2];
        const reach = wanted / 2 - 1;
        const side = wide / 2 - 1;
        const edges = [
          [x - side, y],
          [x + side, y],
          [x, y - reach],
          [x, y + reach]
        ].map(([left, top]) => document.elementFromPoint(left, top) === links.at(-1));
        const before = links.at(-2)!.getBoundingClientRect();
        return { edges, pitch: last.left - before.left };
      },
      [size, across]
    );
}

test('a linked run is easy to hit with a mouse', async ({ page }) => {
  const { edges, pitch } = await targets(page, 24, 10);
  expect(edges).toEqual([true, true, true, true]);
  expect(pitch).toBe(10);
});

test('touch targets reach 44px and the job card fits a phone', async ({ browser, baseURL }) => {
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true
  });
  const page = await context.newPage();
  const { edges, pitch } = await targets(page, 44);
  expect(edges).toEqual([true, true, true, true]);
  expect(pitch).toBeGreaterThanOrEqual(44);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await gotoDocs(page, at('job-form'));
  await page.locator('[data-step-row] .toggle').first().click();
  const head = page.locator('[data-step-row] .head').first();
  const sizes = await head.evaluate((el) => ({
    toggle: el.querySelector<HTMLElement>('.toggle')!.offsetHeight,
    lefts: [...el.querySelectorAll('.actions button')].map((b) => b.getBoundingClientRect())
  }));
  expect(sizes.toggle).toBeGreaterThanOrEqual(44);
  for (const [i, box] of sizes.lefts.entries())
    if (i) expect(box.left - sizes.lefts[i - 1].right).toBeGreaterThanOrEqual(12);
  const more = page.getByRole('button', { name: 'Advanced' }).first();
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every(
        (one) =>
          one.effect?.getComputedTiming().endTime === Infinity ||
          (!one.pending && one.playState !== 'running')
      )
  );
  const hit = await more.evaluate((el) => {
    el.scrollIntoView({ block: 'center', behavior: 'instant' });
    const { left, top, bottom } = el.getBoundingClientRect();
    const middle = (top + bottom) / 2;
    return [middle - 21, middle + 21].map(
      (y) => document.elementFromPoint(left + 20, y)?.closest('button') === el
    );
  });
  expect(hit).toEqual([true, true]);
  await context.close();
});

test('run bars are rounded bars, not pills', async ({ page }) => {
  await gotoDocs(page, at('run-history-strip'));
  const bar = page.locator('.strip .bar').first();
  const [width, corner] = await bar.evaluate((el) => [
    el.getBoundingClientRect().width,
    parseFloat(getComputedStyle(el).borderTopLeftRadius)
  ]);
  expect(corner).toBeGreaterThan(0);
  expect(corner).toBeLessThan(width / 2);
});

const look = (target: Locator, props: string[]) =>
  target.evaluate((el, names) => {
    const style = getComputedStyle(el);
    return Object.fromEntries(names.map((name) => [name, style.getPropertyValue(name)]));
  }, props);

const heft = (page: Page) =>
  page.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue('--weight-semibold').trim()
  );

const rounded = (value: string) =>
  value
    .split(' ')
    .map((part) => `${Math.round(parseFloat(part) * 10) / 10}px`)
    .join(' ');

test("a step row has main's padding, mark and type", everyMode, async ({ page }) => {
  await gotoDocs(page, at('job-form'));
  const row = page.locator('main [data-step-row]:visible').first();
  const toggle = await look(row.locator('.toggle'), ['padding-top', 'padding-bottom']);
  expect(rounded(toggle['padding-top'])).toBe('12px');
  expect(rounded(toggle['padding-bottom'])).toBe('12px');
  expect(rounded((await look(row.locator('.head'), ['padding-right']))['padding-right'])).toBe(
    '12px'
  );
  if (!isNarrow(page)) {
    expect((await box(row)).height).toBe(44);
    const mark = row.locator('.index');
    await expect(mark).toHaveCSS('width', '20px');
    await expect(mark).toHaveCSS('height', '20px');
    await expect(mark).toHaveCSS('font-size', '11px');
    await expect(mark).toHaveCSS('font-weight', await heft(page));
  }
  await expect(row.locator('.name')).toHaveCSS('font-size', '13px');
  await expect(row.locator('.name')).toHaveCSS('font-weight', await heft(page));
  await expect(row.locator('.name')).toHaveCSS('line-height', '18px');
  expect((await look(row, ['box-shadow']))['box-shadow']).toMatch(
    /0px 0px 0px 1px, rgba\(0, 0, 0, 0\.\d+\) 0px 1px 2px 0px$/
  );
});

test("a pipeline step has main's tag, card, wire and type", everyMode, async ({ page }) => {
  await gotoDocs(page, at('step-pipeline'));
  const step = page.locator('main .pipeline:visible .step').first();
  const card = step.locator('.card');
  await expect(card).toHaveCSS('padding', '12px 16px');
  await expect(card).toHaveCSS('min-height', /^(auto|0px)$/);
  expect(rounded((await look(card, ['column-gap']))['column-gap'])).toBe('12px');
  expect((await box(card)).height).toBe(46);
  const tag = step.locator('.tag');
  await expect(tag).toHaveCSS('font-size', '11px');
  await expect(tag).toHaveCSS('font-weight', await heft(page));
  await expect(tag).toHaveCSS('text-transform', 'uppercase');
  expect(rounded((await look(tag, ['letter-spacing']))['letter-spacing'])).toBe('0.9px');
  const lap = (await box(card)).top - (await box(tag)).bottom;
  expect(lap).toBeLessThan(0);
  expect(lap).toBeGreaterThanOrEqual(-1);
  const wire = step.locator('.wire');
  expect((await box(wire)).width).toBe(2);
  expect((await box(wire)).height).toBe(20);
  await expect(step.locator('.name')).toHaveCSS('font-size', '13px');
  await expect(step.locator('.name')).toHaveCSS('font-weight', await heft(page));
  const ring = step.locator('.state');
  expect((await box(ring)).width).toBe(22);
  expect((await box(ring)).height).toBe(22);
  const spin = page.locator('main .state .spin').first();
  await expect(spin).toHaveCSS('border-top-width', '1px');
  await expect(page.locator('main .state .number').first()).toHaveCSS(
    'font-weight',
    await heft(page)
  );
  await expect(page.locator('main .state .number').first()).toHaveCSS('font-size', '11px');
});

test("a job card has main's padding, type and depth", everyMode, async ({ page }) => {
  await gotoDocs(page, at('job-card'));
  const card = page.getByRole('article', { name: 'weekly-digest' }).nth(1);
  await expect(card).toHaveCSS('padding', '16px');
  const name = card.locator('.name');
  await expect(name).toHaveCSS('font-size', '14px');
  await expect(name).toHaveCSS('line-height', '20px');
  await expect(name).toHaveCSS('font-weight', await heft(page));
  await expect(card.locator('.description')).toHaveCSS('font-size', '13px');
  await expect(card.locator('.when')).toHaveCSS('font-size', '12px');
  expect((await look(card, ['box-shadow']))['box-shadow']).toMatch(
    /0px 0px 0px 1px, rgba\(0, 0, 0, 0\.\d+\) 0px 1px 2px 0px$/
  );
  if (isNarrow(page)) return;
  await expect(card).toHaveCSS('column-gap', '24px');
  const [main, last, badge, when] = await Promise.all(
    ['.main', '.last', '.last .sb', '.last .when'].map((part) => box(card.locator(part)))
  );
  expect(last.left).toBeGreaterThan(main.right);
  expect(Math.abs(last.top + last.height / 2 - (main.top + main.height / 2))).toBeLessThan(1);
  expect(when.top - badge.bottom).toBeCloseTo(4, 0);
  expect(Math.abs(when.right - badge.right)).toBeLessThan(1);
});

test("a schedule badge has main's height, padding and type", everyMode, async ({ page }) => {
  await gotoDocs(page, at('schedule-badge'));
  const badge = page.locator('main .schedule').first();
  expect((await box(badge)).height).toBe(26);
  const sides = await look(badge, [
    'padding-top',
    'padding-right',
    'padding-bottom',
    'padding-left'
  ]);
  expect(Object.values(sides)).toEqual(['4px', '8px', '4px', '8px']);
  await expect(badge).toHaveCSS('font-size', '12px');
  await expect(badge).toHaveCSS('line-height', '16px');
  await expect(badge).toHaveCSS('font-weight', await heft(page));
  expect((await look(badge, ['border-top-color']))['border-top-color']).toBe('rgba(0, 0, 0, 0)');
});

test("a run strip has main's bars, gap and empty slots", everyMode, async ({ page }) => {
  await gotoDocs(page, at('run-history-strip'));
  const strip = page.locator('main .strip:not(.strip--linked)').first();
  const bars = strip.locator('.bar');
  await expect(bars).toHaveCount(10);
  await expect(strip.locator('.bar--empty')).toHaveCount(5);
  const [first, second] = [await box(bars.nth(8)), await box(bars.nth(9))];
  expect(first.width).toBe(6);
  expect(first.height).toBe(18);
  expect(second.left - first.right).toBe(4);
  const [fill, empty] = await Promise.all(
    ['.bar--ok', '.bar--empty'].map(
      async (kind) =>
        (await look(strip.locator(kind).first(), ['background-color']))['background-color']
    )
  );
  expect(fill).not.toBe(empty);
  expect(fill).not.toMatch(/color-mix|, 0\)$/);
});

const ringed = (card: Locator) =>
  card.evaluate((el) => {
    const probe = document.createElement('i');
    probe.style.boxShadow = '0 0 0 1px var(--border-default)';
    el.parentElement!.append(probe);
    const ring = getComputedStyle(probe).boxShadow;
    probe.remove();
    return getComputedStyle(el).boxShadow.startsWith(ring) && ring.endsWith('0px 0px 0px 1px');
  });

test('a step card keeps its 1px edge in every state', everyMode, async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await gotoDocs(page, at('step-pipeline'));
  for (const label of ['Running', 'Failed', 'Timed out', 'Canceled', 'Queued'])
    await expect(page.locator('main').getByText(label, { exact: true }).first()).toBeVisible();
  for (const phase of ['running', 'failed', 'pending', 'skipped', 'done']) {
    const cards = page.locator(`main .step[data-phase='${phase}'] .card`);
    expect(await cards.count()).toBeGreaterThan(0);
    for (const card of await cards.all()) await expect.poll(() => ringed(card)).toBe(true);
  }
  await gotoDocs(page, at('job-form'));
  const row = page.locator('main [data-step-row]:visible').first();
  await expect.poll(() => ringed(row)).toBe(true);
  await row.locator('.toggle').click();
  await expect(row).toHaveClass(/card--open/);
  await expect.poll(() => ringed(row)).toBe(true);
  expect((await look(row, ['box-shadow']))['box-shadow'].split('px,').length).toBeGreaterThan(2);
});

const drawn = (strip: Locator) =>
  strip.evaluate((el) => [...el.children].filter((bar) => bar.getClientRects().length > 0).length);

test('a run strip shows every run where it fits and fewer on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await gotoDocs(page, at('run-history-strip'));
  const alone = page.locator('main .strip:not(.strip--linked)').nth(1);
  const room = await alone.evaluate((el) => {
    let box = el.parentElement;
    while (box && getComputedStyle(box).containerType === 'normal') box = box.parentElement;
    return box!.getBoundingClientRect().width;
  });
  expect(room).toBeGreaterThan(600);
  expect(room).toBeLessThan(800);
  expect(await drawn(alone)).toBe(10);
  await gotoDocs(page, at('job-card'));
  const ten = page
    .getByRole('article')
    .filter({ has: page.locator('.strip--linked:not(:has(.bar--empty))') })
    .first();
  await ten.scrollIntoViewIfNeeded();
  const strip = ten.getByRole('list', { name: 'Recent runs' });
  await expect(strip.getByRole('link')).toHaveCount(10);
  expect(await drawn(strip)).toBe(10);
  expect(await strip.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  const [first, second] = await Promise.all([0, 1].map((i) => box(strip.getByRole('link').nth(i))));
  expect(first.width).toBe(6);
  expect(second.left - first.right).toBe(4);
  await page.setViewportSize({ width: 390, height: 844 });
  const carded = page.getByRole('article').locator('.strip:not(.strip--linked)').first();
  await expect(carded.locator('.bar')).toHaveCount(10);
  await expect.poll(() => drawn(carded)).toBe(10);
  await expect(page.locator('html')).toHaveJSProperty('scrollWidth', 390);
  await gotoDocs(page, at('run-history-strip'));
  await expect.poll(() => drawn(page.locator('main .strip:not(.strip--linked)').nth(1))).toBe(3);
  await expect(page.locator('html')).toHaveJSProperty('scrollWidth', 390);
});

test('a cut project name still opens its tooltip over the card link', async ({ page }) => {
  await gotoDocs(page, at('job-card'));
  const project = page.locator('main article .project').first();
  await expect(project).toHaveCSS('position', 'relative');
  expect(
    await project.evaluate((el) => {
      const at = el.getBoundingClientRect();
      return document.elementFromPoint(at.left + 4, at.top + at.height / 2) === el;
    })
  ).toBe(true);
  await project.evaluate((el) => (el.style.cssText = 'flex: 0 0 2rem; min-width: 0'));
  await project.hover();
  await expect(page.getByRole('tooltip').filter({ hasText: 'Mercury' })).toBeVisible();
});

test('the script editor indents with Tab and lets go after Escape', async ({ page }) => {
  await gotoDocs(page, at('job-form'));
  const script = page
    .locator('figure[data-specimen]')
    .filter({ has: page.locator('figcaption', { hasText: /^Script step$/ }) })
    .getByRole('textbox', { name: 'Script', exact: true });
  await script.fill('');
  await script.focus();
  await page.keyboard.press('Tab');
  await expect(script).toBeFocused();
  await expect(script).toHaveValue('  ');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Tab');
  await expect(script).not.toBeFocused();
  await expect(script).toHaveValue('  ');
});
