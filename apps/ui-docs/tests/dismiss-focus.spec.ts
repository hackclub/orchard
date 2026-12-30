import { expect, test, type Locator, type Page } from '@playwright/test';
import { gotoDocs } from '../e2e/helpers';

const PLACES = [
  ['first', 0, 0],
  ['middle', 1, 1],
  ['last', 2, 1]
] as const;

const focused = (page: Page) =>
  page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? '');

const dismissers = (stage: Locator) =>
  stage.locator(':is(.live, .note):not([inert]) button[aria-label^="Dismiss"]');

const labelsOf = (buttons: Locator) =>
  buttons.evaluateAll((all) => all.map((el) => el.getAttribute('aria-label')!));

async function stageWith(page: Page, path: string, name: string) {
  await gotoDocs(page, `components/activity/${path}`);
  const button = page.getByRole('button', { name });
  const stage = page.getByRole('figure').filter({ has: button });
  await stage.scrollIntoViewIfNeeded();
  return { stage, button };
}

async function dismiss(page: Page, button: Locator) {
  await button.focus();
  await page.keyboard.press('Enter');
}

for (const [place, index, next] of PLACES)
  test(`dismissing the ${place} activity by keyboard moves on to the next`, async ({ page }) => {
    const { stage } = await stageWith(page, 'notifier', 'Bring them back');
    const buttons = dismissers(stage);
    await expect(buttons).toHaveCount(3);
    const left = (await labelsOf(buttons)).filter((_, i) => i !== index);
    await dismiss(page, buttons.nth(index));
    await expect.poll(() => focused(page)).toBe(left[next]);
    await expect(stage.locator('.live')).toHaveCount(2);
    expect(await focused(page)).toBe(left[next]);
    await page.keyboard.press('Escape');
    const head = stage.locator('.head-face');
    await expect(head).toHaveAttribute('aria-expanded', 'false');
    await expect(head).toBeFocused();
  });

for (const reducedMotion of ['no-preference', 'reduce'] as const)
  test(`dismissing every activity gives focus back, motion ${reducedMotion}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    const { stage, button: back } = await stageWith(page, 'notifier', 'Bring them back');
    await expect(dismissers(stage)).toHaveCount(3);
    await dismissers(stage)
      .first()
      .evaluate((el: HTMLElement) => el.click());
    await expect(back).toBeEnabled();
    await back.focus();
    await dismiss(page, dismissers(stage).first());
    await expect(stage.locator('.live')).toHaveCount(1);
    await page.keyboard.press('Enter');
    await expect(back).toBeFocused();
    await page.waitForTimeout(700);
    await expect(back).toBeFocused();
  });

test('dismissing an activity from elsewhere leaves focus alone', async ({ page }) => {
  const { stage } = await stageWith(page, 'notifier', 'Bring them back');
  const away = page.getByRole('button', { name: 'Play a retry' });
  await away.focus();
  await dismissers(stage)
    .first()
    .evaluate((el: HTMLElement) => el.click());
  await expect(stage.locator('.live')).toHaveCount(2);
  await expect(away).toBeFocused();
});

for (const [place, index, next] of PLACES)
  test(`dismissing the ${place} alert by keyboard moves on to the next`, async ({ page }) => {
    await gotoDocs(page, 'components/activity/alert-stack');
    const stage = page.locator('section[aria-label="Restarts"]');
    const buttons = dismissers(stage);
    await expect(buttons).toHaveCount(3);
    const left = (await labelsOf(buttons)).filter((_, i) => i !== index);
    await dismiss(page, buttons.nth(index));
    const want = place === 'last' ? /^Dismiss/ : new RegExp(`^${left[next]}$`);
    await expect.poll(() => focused(page)).toMatch(want);
    expect(await focused(page)).not.toBe('');
  });

test('the alert stack stays spread while alerts are dismissed by keyboard', async ({ page }) => {
  const { stage, button: add } = await stageWith(page, 'alert-stack', 'Add alert');
  for (let i = 0; i < 3; i++) await add.click();
  await expect(stage.locator('.note')).toHaveCount(3);
  await stage.locator('.counts').focus();
  await expect(stage.locator('.alerts')).toHaveClass(/alerts--open/);
  await stage.locator('.alerts').evaluate((el) => {
    new MutationObserver(() => {
      if (!el.classList.contains('alerts--open')) el.setAttribute('data-folded', '');
    }).observe(el, { attributeFilter: ['class'] });
  });
  const [kept] = await labelsOf(dismissers(stage));
  await dismiss(page, dismissers(stage).last());
  await expect.poll(() => focused(page)).toBe(kept);
  await expect(stage.locator('.note')).toHaveCount(2);
  await expect(stage.locator('.alerts')).toHaveClass(/alerts--open/);
  await expect(stage.locator('.alerts')).not.toHaveAttribute('data-folded');
  await page.keyboard.press('Enter');
  await expect(stage.locator('.note')).toHaveCount(1);
  await expect(stage.locator('.note button').first()).toBeFocused();
});

test('dismissing an alert from elsewhere leaves focus alone', async ({ page }) => {
  const { button: add } = await stageWith(page, 'alert-stack', 'Add alert');
  const buttons = dismissers(page.locator('section[aria-label="Restarts"]'));
  const [gone] = await labelsOf(buttons);
  await add.focus();
  await buttons.first().evaluate((el: HTMLElement) => el.click());
  await expect.poll(async () => (await labelsOf(buttons)).includes(gone)).toBe(false);
  await expect(add).toBeFocused();
});

test('Tab goes through a folded alert stack and out again', async ({ page }) => {
  await gotoDocs(page, 'components/activity/alert-stack');
  const folded = page.getByRole('figure').filter({ hasText: 'Several, at rest' });
  await folded.getByRole('button').first().focus();
  await expect(folded.locator('.alerts')).toHaveClass(/alerts--open/);
  await folded.locator('.note').last().getByRole('button').last().focus();
  await page.keyboard.press('Tab');
  await expect(folded.locator('.alerts')).not.toHaveClass(/alerts--open/);
  await expect(folded.locator(':focus')).toHaveCount(0);
  await expect(page.locator('.alerts :focus')).toHaveCount(1);
});
