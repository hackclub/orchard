import { expect } from '@playwright/test';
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
