import { expect, type Locator } from '@playwright/test';
import { everyMode, expectNoOverflow, gotoDocs, test } from '../e2e/helpers';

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
  await act();
  await target.page().waitForTimeout(time);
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
    return parseFloat(style.borderTopLeftRadius) / Number(style.getPropertyValue('--corner-scale'));
  });

const shown = (target: Locator) =>
  target.evaluate((el) => {
    const { transform, outlineStyle, outlineWidth } = getComputedStyle(el);
    return { transform, ring: outlineStyle === 'solid' ? parseFloat(outlineWidth) : 0 };
  });

test('removing a step glides the next one up', async ({ page }) => {
  await gotoDocs(page, at('job-form'));
  const next = page.locator('main [data-step-row]:visible').nth(1);
  const path = await film(next, 'top', () =>
    page.getByRole('button', { name: 'Remove step' }).first().click()
  );
  expect(path.length).toBeGreaterThan(5);
});

test('moving a step glides both and keeps the button focused', async ({ page }) => {
  await gotoDocs(page, at('job-form'));
  const first = page.locator('main [data-step-row]:visible').first();
  const path = await film(first, 'top', async () => {
    await first.getByRole('button', { name: 'Move down' }).focus();
    await page.keyboard.press('Enter');
  });
  expect(path.length).toBeGreaterThan(5);
  await expect(page.locator(':focus')).toHaveAttribute('aria-label', 'Move up');
});

test('an opened step grows and pushes the next one down', async ({ page }) => {
  await gotoDocs(page, at('step-pipeline'));
  const steps = page
    .locator('button[aria-expanded]:visible')
    .filter({ hasText: /render|resize|send/ });
  await steps.nth(1).click();
  await page.waitForTimeout(700);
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
  const inner = page.locator('main .logs:visible').first();
  const outer = inner.locator('..');
  const inset = (await box(inner)).left - (await box(outer)).left;
  expect(inset).toBeGreaterThan(0);
  expect(await radius(inner)).toBeCloseTo((await radius(outer)) - inset, 1);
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
