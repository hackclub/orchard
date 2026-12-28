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

test('Removing and adding a variable glides its neighbours', async ({ page }) => {
  await open(page, 'env-var-editor');
  const editor = state(page, 'Secrets masked');
  const second = editor.locator('[data-env-row]').nth(1);
  await second.hover();
  const add = editor.getByRole('button', { name: 'Add variable' });
  const grown = await film(add, 'top', () => add.click());
  expect(grown.length).toBeGreaterThan(5);
  const remove = editor.getByRole('button', { name: 'Remove variable' }).first();
  const closed = await film(second, 'top', () => remove.click());
  expect(closed.length).toBeGreaterThan(5);
  expect(Number(closed.at(-1))).toBeLessThan(Number(closed[0]) - 20);
});

test('The highlight fits a new variable row', async ({ page }) => {
  await open(page, 'env-var-editor');
  const editor = state(page, 'Secrets masked');
  const add = editor.getByRole('button', { name: 'Add variable' });
  await add.click();
  await editor.locator('[data-env-row]').last().hover();
  await page.waitForTimeout(700);
  const [row, plate] = await Promise.all([
    box(editor.locator('[data-env-row]').last()),
    box(editor.locator('[data-group-plate]').first())
  ]);
  expect(plate.left).toBeCloseTo(row.left, 0);
  expect(plate.width).toBeCloseTo(row.width, 0);
  expect(plate.top).toBeCloseTo(row.top, 0);
});

test('Removing a variable keeps the keyboard in the list', async ({ page }) => {
  await open(page, 'env-var-editor');
  const editor = state(page, 'Secrets masked');
  await editor.getByRole('button', { name: 'Remove variable' }).first().focus();
  await page.keyboard.press('Enter');
  await expect(editor.locator('[data-env-row]')).toHaveCount(1);
  await expect(editor.getByRole('button', { name: 'Remove variable' })).toBeFocused();
});

test('Rows in a settings card share columns and nest their corners', async ({ page }) => {
  await open(page, 'settings-list');
  const list = state(page, 'Long labels').locator('[data-settings-list]');
  const rows = list.locator(':scope > :not([data-group-plate])');
  await expect(rows).toHaveCount(2);
  const words = await Promise.all(
    ['Deploy every pull request', 'Comment with the address'].map((text) =>
      box(list.getByText(text).first())
    )
  );
  expect(words[0].left).toBeCloseTo(words[1].left, 0);
  const switches = await Promise.all([0, 1].map((i) => box(list.getByRole('switch').nth(i))));
  expect(switches[0].right).toBeCloseTo(switches[1].right, 0);
  const card = list.locator('xpath=ancestor::section[1]');
  const [outer, inner] = await Promise.all([box(card), box(rows.first())]);
  const inset = Math.round(inner.left - outer.left);
  expect(inset).toBeGreaterThan(0);
  expect(await radius(rows.first())).toBeCloseTo((await radius(card)) - inset, 0);
});

test('Settings rail highlight glides to the section and can turn back', async ({ page }) => {
  await open(page, 'settings-rail');
  const rail = state(page, 'Switches in the page');
  const here = rail.locator('[data-rail-here]');
  const path = await film(here, 'top', () => rail.getByRole('link', { name: 'Audit log' }).click());
  expect(path.length).toBeGreaterThan(5);
  const end = await box(rail.getByRole('link', { name: 'Audit log' }));
  expect((await box(here)).top).toBeCloseTo(end.top, 0);
  await rail.getByRole('link', { name: 'Sign-in' }).click();
  await rail.getByRole('link', { name: 'General' }).click();
  const general = rail.getByRole('link', { name: 'General' });
  await expect
    .poll(async () => Math.abs((await box(here)).top - (await box(general)).top))
    .toBeLessThan(1);
});

test('Tabbing to a color gives a ring and a lift', async ({ page }) => {
  await open(page, 'swatch-picker');
  const options = state(page, 'Default').getByRole('radio');
  await options.first().focus();
  await page.keyboard.press('ArrowRight');
  const focused = page.locator(':focus');
  await expect.poll(async () => (await shown(focused)).ring).toBe(2);
  await expect.poll(async () => (await shown(focused)).transform).not.toBe('none');
});

test('Slider follows the pointer at once and settles on its stop', async ({ page }) => {
  await open(page, 'slider');
  const slider = state(page, 'Ticks and value').getByRole('slider');
  await slider.scrollIntoViewIfNeeded();
  const track = await box(slider);
  const knob = slider.locator('.knob');
  const middle = async () => {
    const at = await box(knob);
    return at.left + at.width / 2;
  };
  await page.mouse.move(track.left + track.width / 2, track.top + track.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(400);
  const x = track.left + track.width * 0.56;
  await page.mouse.move(x, track.top + 4);
  expect(Math.abs((await middle()) - x)).toBeLessThan(3);
  await page.mouse.up();
  const stops = Array.from({ length: 7 }, (_, i) => track.left + 10 + ((track.width - 20) * i) / 6);
  await expect
    .poll(async () => {
      const at = await middle();
      return Math.min(...stops.map((stop) => Math.abs(stop - at)));
    })
    .toBeLessThan(1);
});

test('With reduced motion settings change without travelling', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, 'settings-rail');
  const rail = state(page, 'Switches in the page');
  const path = await film(rail.locator('[data-rail-here]'), 'top', () =>
    rail.getByRole('link', { name: 'Audit log' }).click()
  );
  expect(path.length).toBeLessThanOrEqual(2);
  await open(page, 'env-var-editor');
  const editor = state(page, 'Secrets masked');
  const second = editor.locator('[data-env-row]').nth(1);
  await second.hover();
  const moved = await film(second, 'transform', () =>
    editor.getByRole('button', { name: 'Remove variable' }).first().click()
  );
  expect(moved).toEqual(['none']);
});
