import { expect, type Locator, type Page } from '@playwright/test';
import { everyMode, expectAllFocusable, expectNoOverflow, gotoDocs, test } from '../e2e/helpers';

const pages = [
  ['stepper', 'Stepper'],
  ['slider', 'Slider'],
  ['amount-slider', 'Amount slider'],
  ['secret-input', 'Secret input'],
  ['secret-string', 'Secret string'],
  ['code-input', 'Code input'],
  ['code-editor', 'Code editor'],
  ['color-field', 'Color field'],
  ['swatch-picker', 'Swatch picker'],
  ['theme-picker', 'Theme picker'],
  ['image-field', 'Image field'],
  ['avatar-edit', 'Avatar edit'],
  ['env-var-editor', 'Env var editor'],
  ['dns-record', 'DNS record'],
  ['field-grid', 'Field grid'],
  ['form-actions', 'Form actions'],
  ['setting-row', 'Setting row'],
  ['settings-list', 'Settings list'],
  ['settings-rail', 'Settings rail'],
  ['settings-shell', 'Settings shell'],
  ['check-list', 'Check list'],
  ['step-rail', 'Step rail'],
  ['param-field', 'Param field']
] as const;

const state = (page: Page, label: string) =>
  page
    .getByRole('figure')
    .filter({ has: page.locator('figcaption', { hasText: new RegExp(`^${label}$`) }) });

const open = (page: Page, name: string) => gotoDocs(page, `/components/settings/${name}`);

async function pressFocused(page: Page, control: Locator, key: string) {
  await control.focus();
  await page.keyboard.press(key);
}

for (const [name, title] of pages) {
  test(`${title}: fits, and every control shows focus`, everyMode, async ({ warmPage: page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await open(page, name);
    await expect(page.getByRole('heading', { level: 1, name: title, exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Show code/ }).first()).toBeVisible();
    await expectNoOverflow(page);
    if (name !== 'code-editor') await expectAllFocusable(page, page.getByRole('main'));
    expect(errors).toEqual([]);
  });
}

test('Stepper steps with the arrows and stays in range', async ({ warmPage: page }) => {
  await open(page, 'stepper');
  const count = state(page, 'Default').getByRole('spinbutton');
  await pressFocused(page, count, 'ArrowUp');
  await expect(count).toHaveValue('4');
  await count.fill('99');
  await page.keyboard.press('Tab');
  await expect(count).toHaveValue('10');
  await expect(state(page, 'Default').getByRole('button', { name: 'Increase' })).toBeDisabled();
});

test('Stepper reports a typed number once and leaves the rest alone', async ({
  warmPage: page
}) => {
  await open(page, 'stepper');
  const stepper = state(page, 'Reports each change');
  const input = stepper.getByRole('spinbutton');
  const changes = (n: number) =>
    expect(stepper.getByText(n === 1 ? '1 change' : `${n} changes`, { exact: true })).toBeVisible();

  await input.focus();
  await page.keyboard.press('Tab');
  await changes(0);

  await input.fill('7');
  await changes(0);
  await input.blur();
  await changes(1);

  await input.fill('8');
  await input.press('Enter');
  await changes(2);
  await input.blur();
  await changes(2);

  await input.fill('50');
  await input.blur();
  await expect(input).toHaveValue('10');
  await changes(3);

  await input.fill('');
  await input.blur();
  await expect(input).toHaveValue('10');
  await changes(3);

  await input.fill('5');
  await input.press('ArrowUp');
  await expect(input).toHaveValue('6');
  await changes(4);
  await stepper.getByRole('button', { name: 'Increase' }).click();
  await expect(input).toHaveValue('7');
  await changes(5);

  await stepper.getByRole('button', { name: 'Reset to 3' }).click();
  await expect(input).toHaveValue('3');
  await input.focus();
  await input.blur();
  await changes(5);
});

test('Stepper reports every step while a button is held after typing', async ({
  warmPage: page
}) => {
  await open(page, 'stepper');
  const stepper = state(page, 'Reports each change');
  const input = stepper.getByRole('spinbutton');
  await input.fill('5');
  await stepper.getByRole('button', { name: 'Increase' }).hover();
  await page.mouse.down();
  await expect(input).toHaveValue('10');
  await page.mouse.up();
  await expect(stepper.getByText('6 changes', { exact: true })).toBeVisible();
});

test('Stepper draws its error edge', async ({ warmPage: page }) => {
  await open(page, 'stepper');
  const shadow = (label: string) =>
    state(page, label)
      .locator('.stepper')
      .evaluate((el) => getComputedStyle(el).boxShadow);
  expect(await shadow('Error')).not.toBe(await shadow('Default'));
});

test('Slider moves with the arrows, Home and End', async ({ warmPage: page }) => {
  await open(page, 'slider');
  const slider = state(page, 'Ticks and value').getByRole('slider');
  await pressFocused(page, slider, 'ArrowRight');
  await expect(slider).toHaveAttribute('aria-valuenow', '4');
  await page.keyboard.press('End');
  await expect(slider).toHaveAttribute('aria-valuenow', '7');
  await page.keyboard.press('Home');
  await expect(slider).toHaveAttribute('aria-valuenow', '1');
});

test('Amount slider takes typed amounts and marks one over the limit', async ({
  warmPage: page
}) => {
  await open(page, 'amount-slider');
  const amount = state(page, 'With a limit and usage');
  const field = amount.getByRole('textbox');
  await field.fill('2 GB');
  await page.keyboard.press('Enter');
  await expect(field).toHaveValue('2 GB');
  await expect(amount.getByRole('slider')).toHaveAttribute('aria-valuetext', /2 GB/);
  await expect(state(page, 'Error, over the limit').locator('[aria-invalid=true]')).toHaveCount(1);
});

test('Amount slider keeps its fallback when someone tabs through', async ({ warmPage: page }) => {
  await open(page, 'amount-slider');
  const field = state(page, 'Fallback').getByRole('textbox');
  await pressFocused(page, field, 'Tab');
  await expect(field).toHaveValue('Team default · 512 MB');
});

for (const width of [390, 1440]) {
  test(`Amount slider keeps long end labels apart at ${width}`, async ({ warmPage: page }) => {
    await page.setViewportSize({ width, height: 900 });
    await open(page, 'amount-slider');
    const marks = state(page, 'Long end labels').locator('.mark');
    await expect(marks.last()).toHaveText('50.75 CPU');
    await expect
      .poll(() =>
        marks.evaluateAll((labels) => {
          const boxes = labels
            .filter((label) => getComputedStyle(label).visibility === 'visible')
            .map((label) => label.getBoundingClientRect());
          return Math.min(...boxes.slice(1).map((box, i) => box.left - boxes[i].right));
        })
      )
      .toBeGreaterThanOrEqual(7.9);
    await expect(marks.first()).toBeVisible();
    await expect(marks.last()).toBeVisible();
  });
}

test('Secret input is masked until someone shows it', async ({ warmPage: page }) => {
  await open(page, 'secret-input');
  const secret = state(page, 'Filled, masked');
  const input = secret.locator('input');
  await expect(input).toHaveAttribute('type', 'password');
  await pressFocused(page, secret.getByRole('button', { name: 'Show' }), 'Enter');
  await expect(input).toHaveAttribute('type', 'text');
  await page.keyboard.press('Space');
  await expect(input).toHaveAttribute('type', 'password');
});

test('Secret string fetches on demand, hides again and keeps focus', async ({ warmPage: page }) => {
  await open(page, 'secret-string');
  const secret = state(page, 'Masked');
  await expect(secret).not.toContainText('demo-password');
  await pressFocused(page, secret.getByRole('button', { name: 'Show connection string' }), 'Enter');
  await expect(secret).toContainText('demo-password');
  const hide = secret.getByRole('button', { name: 'Hide connection string' });
  await expect(hide).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(secret).not.toContainText('demo-password');

  const failing = state(page, 'Error on show');
  await failing.getByRole('button', { name: 'Show signing secret' }).click();
  await expect(failing.getByRole('alert')).toHaveText("The value didn't load. Try again.");
});

test('Code input keeps digits only', async ({ warmPage: page }) => {
  await open(page, 'code-input');
  const code = state(page, 'Empty').getByRole('textbox');
  await code.focus();
  await page.keyboard.type('4a8 2');
  await expect(code).toHaveValue('482');
  await page.keyboard.press('Backspace');
  await expect(code).toHaveValue('48');
});

for (const code of ['123 456', '123-456']) {
  test(`Code input takes ${code} from the clipboard`, async ({ warmPage: page }) => {
    await open(page, 'code-input');
    const field = state(page, 'Checks when complete');
    const input = field.locator('input');
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.evaluate((text) => navigator.clipboard.writeText(text), code);
    await input.focus();
    await page.keyboard.press('ControlOrMeta+v');
    await expect(input).toHaveValue('123456');
    await expect(field).toContainText('1 check so far');
  });
}

test('Code input ignores a digit typed into a full code', async ({ warmPage: page }) => {
  await open(page, 'code-input');
  const field = state(page, 'Checks when complete');
  const input = field.locator('input');
  await input.pressSequentially('1234567');
  await expect(input).toHaveValue('123456');
  await input.press('Home');
  await input.pressSequentially('9 ');
  await expect(input).toHaveValue('123456');
  await expect(field).toContainText('1 check so far');
});

test('Code editor indents with Tab and lets go after Escape', async ({ warmPage: page }) => {
  await open(page, 'code-editor');
  const editor = state(page, 'Empty').getByRole('textbox');
  await pressFocused(page, editor, 'Tab');
  await expect(editor).toBeFocused();
  await expect(editor).not.toHaveValue('');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Tab');
  await expect(editor).not.toBeFocused();
});

test('Code editor shows focus around the whole box', everyMode, async ({ warmPage: page }) => {
  await open(page, 'code-editor');
  for (const label of ['Default', 'Error']) {
    const box = state(page, label).locator('.editor');
    const shadow = () => box.evaluate((el) => getComputedStyle(el).boxShadow);
    const resting = await shadow();
    await box.getByRole('textbox').focus();
    await expect.poll(shadow).not.toBe(resting);
  }
});

test('Color field applies a hex value and drops it on Escape', async ({ warmPage: page }) => {
  await open(page, 'color-field');
  const hex = state(page, 'Default').getByRole('textbox');
  await hex.fill('#112233');
  await page.keyboard.press('Enter');
  await expect(hex).toHaveValue(/^#112233$/i);
  await hex.fill('#zz');
  await page.keyboard.press('Escape');
  await expect(hex).toHaveValue(/^#112233$/i);
});

test('Swatch picker is one tab stop and moves with the arrows', async ({ warmPage: page }) => {
  await open(page, 'swatch-picker');
  const colors = state(page, 'Default');
  await pressFocused(page, colors.getByRole('radio', { name: 'Green' }), 'ArrowRight');
  await expect(colors.getByRole('radio', { name: 'Blue' })).toBeChecked();
  await expect(colors.getByRole('radio', { name: 'Blue' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(colors.locator(':focus')).toHaveCount(0);
});

test('Image field uploads a picture and removes it', async ({ warmPage: page }) => {
  await open(page, 'image-field');
  const icon = state(page, 'Empty');
  await icon.locator('input[type=file]').setInputFiles({
    name: 'icon.svg',
    mimeType: 'image/svg+xml',
    buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"/>')
  });
  await expect(icon.locator('img')).toBeVisible();
  await pressFocused(page, icon.getByRole('button', { name: /Remove/ }), 'Enter');
  await expect(icon.locator('img')).toHaveCount(0);
});

test('Avatar edit opens its menu with the keyboard', async ({ warmPage: page }) => {
  await open(page, 'avatar-edit');
  const button = state(page, 'With a photo to remove').getByRole('button');
  await pressFocused(page, button, 'Enter');
  await expect(page.getByRole('menuitem', { name: 'Remove photo' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menu')).toHaveCount(0);
  await expect(button).toBeFocused();
});

test('Env var editor masks secrets and never shows a saved one', async ({ warmPage: page }) => {
  await open(page, 'env-var-editor');
  const rows = state(page, 'Secrets masked');
  await expect(rows.getByLabel('Value of PORT')).toHaveAttribute('type', 'text');
  await expect(rows.getByLabel('Value of API_TOKEN')).toHaveAttribute('type', 'password');
  await expect(state(page, 'Every value masked').getByLabel('Value of LOG_LEVEL')).toHaveAttribute(
    'type',
    'password'
  );
  await expect(
    state(page, 'Saved secret, hidden').getByLabel('Value of DATABASE_URL', { exact: true })
  ).toHaveCount(0);
  await pressFocused(page, rows.getByRole('button', { name: 'Add variable' }), 'Enter');
  await expect(rows.getByLabel('Variable name')).toHaveCount(3);
});

test('Env var editor splits pasted .env lines and masks the secret ones', async ({
  warmPage: page
}) => {
  await open(page, 'env-var-editor');
  const rows = state(page, 'Secrets masked');
  await rows.getByRole('button', { name: 'Add variable' }).click();
  await rows
    .getByLabel('Variable name')
    .last()
    .evaluate((el) => {
      const data = new DataTransfer();
      data.setData('text/plain', 'REGION=eu\nSTRIPE_SECRET=demo');
      el.dispatchEvent(
        new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true })
      );
    });
  await expect(rows.getByLabel('Value of REGION')).toHaveValue('eu');
  await expect(rows.getByLabel('Value of STRIPE_SECRET')).toHaveAttribute('type', 'password');
});

test('Step rail reports the picked step', async ({ warmPage: page }) => {
  await open(page, 'step-rail');
  const steps = state(page, 'Done, selectable').getByRole('button');
  await expect(steps).toHaveCount(3);
  await pressFocused(page, steps.first(), 'Tab');
  await expect(steps.nth(1)).toBeFocused();
});

test('Param field names its error and starts secrets masked', async ({ warmPage: page }) => {
  await open(page, 'param-field');
  await expect(state(page, 'Error').getByRole('textbox')).toHaveAccessibleDescription(
    'Use lowercase letters, numbers and hyphens.'
  );
  await expect(state(page, 'Secret').locator('input')).toHaveAttribute('type', 'password');
});

test('Theme picker moves its colors and names a custom palette', async ({ warmPage: page }) => {
  await open(page, 'theme-picker');
  const theme = state(page, 'Default');
  await theme.getByRole('radio', { name: 'Forest' }).click();
  await expect(theme.locator('.hint', { hasText: /^Forest$/ })).toBeVisible();
  await pressFocused(page, theme.getByRole('button', { name: /^Color wheel/ }), 'ArrowRight');
  await expect(theme.locator('.hint', { hasText: /^Custom$/ })).toBeVisible();
  await theme.getByRole('radio', { name: 'Dark' }).click();
  await expect(theme.getByText('Always dark')).toBeVisible();
});

test('Settings rail switches in the page and keeps its links', async ({ warmPage: page }) => {
  await open(page, 'settings-rail');
  const rail = page.getByRole('navigation', { name: 'Settings in this page' });
  const link = rail.getByRole('link', { name: 'Audit log' });
  await expect(link).toHaveAttribute('href', '#audit');
  await link.click();
  await expect(link).toHaveAttribute('aria-current', 'page');
  expect(new URL(page.url()).hash).toBe('');
});
