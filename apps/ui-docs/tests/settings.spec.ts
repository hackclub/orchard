import { expect, type Locator, type Page } from '@playwright/test';
import {
  everyMode,
  expectAllFocusable,
  expectNoOverflow,
  gotoDocs,
  slowMotion,
  test
} from '../e2e/helpers';

const pages = [
  ['stepper', 'Stepper'],
  ['slider', 'Slider'],
  ['amount-slider', 'Amount slider'],
  ['secret-input', 'Secret input'],
  ['secret-string', 'Secret string'],
  ['code-input', 'Code input'],
  ['code-editor', 'Code editor'],
  ['color-field', 'Color field'],
  ['color-picker', 'Color picker'],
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

test('Code input keeps disabled digits readable', everyMode, async ({ warmPage: page }) => {
  await open(page, 'code-input');
  const box = state(page, 'Disabled, while checking');
  const faint = await box.evaluate((el) => {
    const probe = el.appendChild(document.createElement('span'));
    probe.style.color = 'var(--text-faint)';
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
  });
  expect(await box.locator('.cells').evaluate((el) => getComputedStyle(el).opacity)).toBe('1');
  const cells = box.locator('.cell');
  expect(await cells.count()).toBeGreaterThan(0);
  for (const cell of await cells.all()) {
    const seen = await cell.evaluate((el) => {
      const { opacity, color } = getComputedStyle(el);
      return { opacity, color };
    });
    expect(seen).toEqual({ opacity: '1', color: faint });
  }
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
  read: 'top' | 'left' | 'transform',
  act: () => Promise<unknown>,
  time = 700
) {
  const subject = (await target.elementHandle())!;
  await subject.scrollIntoViewIfNeeded();
  await subject.evaluate((el, what) => {
    const seen: string[] = [];
    const tick = () => {
      if (what === 'transform') seen.push(getComputedStyle(el).transform);
      else seen.push(el.getBoundingClientRect()[what].toFixed(1));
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
    const round = /^(round|superellipse\(1\))$/.test(
      style.getPropertyValue('corner-top-left-shape')
    );
    const scale = round ? 1 : Number(style.getPropertyValue('--corner-scale'));
    return parseFloat(style.borderTopLeftRadius) / scale;
  });

const shown = (target: Locator) =>
  target.evaluate((el) => {
    const { transform, outlineStyle, outlineWidth } = getComputedStyle(el);
    return { transform, ring: outlineStyle === 'solid' ? parseFloat(outlineWidth) : 0 };
  });

test('Removing and adding a variable glides its neighbours', async ({ page }) => {
  await open(page, 'env-var-editor');
  await slowMotion(page);
  const editor = state(page, 'Secrets masked');
  const second = editor.locator('[data-env-row]').nth(1);
  await second.hover();
  const add = editor.getByRole('button', { name: 'Add variable' });
  const grown = await film(add, 'top', () => add.click(), 3000);
  expect(grown.length).toBeGreaterThan(5);
  const remove = editor.getByRole('button', { name: 'Remove variable' }).first();
  const closed = await film(second, 'top', () => remove.click(), 3000);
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

test('Rows in a settings card share columns and sit flush in the card', async ({ page }) => {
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
  const [outer, inner, around] = await Promise.all([box(card), box(rows.first()), box(list)]);
  expect(Math.round(inner.left - outer.left)).toBeGreaterThan(0);
  expect(inner.left).toBeCloseTo(around.left, 0);
  expect(inner.left).toBeCloseTo(words[0].left, 0);
  await expect(rows.first()).toHaveCSS('padding-left', '0px');
  await expect(rows.first()).toHaveCSS('padding-right', '0px');
  expect(await radius(rows.first())).toBe(0);
  await expect(list.locator('[data-group-plate]')).toHaveCount(0);
});

test('Settings rail highlight glides to the section and can turn back', async ({ page }) => {
  await open(page, 'settings-rail?tempo=1.5');
  const rail = state(page, 'Switches in the page');
  const here = rail.locator('[data-rail-here]');
  await slowMotion(page);
  const path = await film(here, 'top', () => rail.getByRole('link', { name: 'Audit log' }).click());
  expect(path.length).toBeGreaterThan(5);
  const end = await box(rail.getByRole('link', { name: 'Audit log' }));
  await expect.poll(async () => Math.abs((await box(here)).top - end.top)).toBeLessThan(0.5);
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

test('Another set of variables starts masked, and secrets are spotted again', async ({ page }) => {
  await open(page, 'env-var-editor');
  const editor = state(page, 'Loads another set, masked again');
  const values = editor.getByLabel(/^Value/);
  const names = editor.getByLabel('Variable name');
  await editor.locator('[data-env-row]').first().hover();
  await editor.getByRole('button', { name: 'Show value' }).first().click();
  await names.first().fill('API_TOKEN_2');
  await expect(values.first()).toHaveAttribute('type', 'text');
  await editor.getByRole('button', { name: 'Make secret' }).click();
  await editor.getByRole('button', { name: 'Load production' }).click();
  await expect(names).toHaveCount(3);
  await expect(names.first()).toHaveValue('API_TOKEN');
  await expect(values.first()).toHaveAttribute('type', 'password');
  await expect(values.nth(2)).toHaveAttribute('type', 'text');
  await names.nth(2).fill('STRIPE_SECRET');
  await expect(values.nth(2)).toHaveAttribute('type', 'password');
});

test('A shown secret is masked on the first frame another set reuses its name', async ({
  page
}) => {
  await open(page, 'env-var-editor');
  const editor = state(page, 'Loads another set, masked again');
  for (const [i, value] of ['live-token', 'demo-password'].entries()) {
    const row = editor.locator('[data-env-row]').nth(i);
    await row.hover();
    await row.getByRole('button', { name: 'Show value' }).click();
    await expect(row.getByLabel(/^Value/)).toHaveAttribute('type', 'text');
    if (i) continue;
    const seen = await editor.evaluate(async (el, wanted) => {
      const shown: string[] = [];
      const look = () => {
        const input = el.querySelector<HTMLInputElement>('[data-env-row] .value input')!;
        if (input.value === wanted) shown.push(input.type);
      };
      const load = [...el.querySelectorAll('button')].find((b) => b.innerText.startsWith('Load'))!;
      load.click();
      for (let frame = 0; frame < 20; frame++) {
        look();
        await new Promise(requestAnimationFrame);
      }
      return shown;
    }, value);
    expect(seen.length).toBeGreaterThan(10);
    expect([...new Set(seen)]).toEqual(['password']);
  }
});

test('A saved set comes back masked after a secret of another set was shown', async ({ page }) => {
  await open(page, 'env-var-editor');
  const editor = state(page, 'Loads another set, masked again');
  const row = editor.locator('[data-env-row]').first();
  const value = row.getByLabel(/^Value/);
  await editor.getByRole('button', { name: 'Load production' }).click();
  await expect(value).toHaveValue('live-token');
  await row.hover();
  await row.getByRole('button', { name: 'Show value' }).click();
  await expect(value).toHaveAttribute('type', 'text');
  await editor.getByRole('button', { name: 'Load staging' }).click();
  await expect(value).toHaveValue('demo-token');
  await expect(value).toHaveAttribute('type', 'password');
  await editor.getByRole('button', { name: 'Load production' }).click();
  await expect(value).toHaveValue('live-token');
  await expect(value).toHaveAttribute('type', 'password');
});

test('Typing stays shown and focused while the page rebuilds the rows', async ({ page }) => {
  await open(page, 'env-var-editor');
  const editor = state(page, 'Rows rebuilt by the page on each change');
  const value = editor.getByLabel(/^Value/).first();
  await editor.locator('[data-env-row]').first().hover();
  await editor.getByRole('button', { name: 'Show value' }).click();
  await value.press('End');
  for (const letter of '-new') {
    await page.keyboard.type(letter);
    await expect(value).toBeFocused();
    await expect(value).toHaveAttribute('type', 'text');
  }
  await expect(value).toHaveValue('demo-token-new');
  const name = editor.getByLabel('Variable name').nth(1);
  await name.click();
  await page.keyboard.type('REGION');
  await expect(name).toHaveValue('REGION');
  await expect(name).toBeFocused();
});

test('The ring glides from one color to the next', async ({ page }) => {
  await open(page, 'swatch-picker?tempo=1.5');
  const picker = state(page, 'Default');
  const ring = picker.locator('[data-swatch-ring]');
  await expect(ring).toHaveCount(1);
  const last = picker.getByRole('radio').last();
  const first = picker.getByRole('radio').first();
  await first.click();
  await page.waitForTimeout(800);
  await slowMotion(page);
  const path = await film(ring, 'left', () => last.click(), 6000);
  const [from, to] = [path[0], path.at(-1)!].map(Number);
  expect(path.map(Number).filter((at) => at > from + 2 && at < to - 2).length).toBeGreaterThan(3);
  const [mark, swatch] = await Promise.all([ring.boundingBox(), last.boundingBox()]);
  expect(mark!.x + mark!.width / 2).toBeCloseTo(swatch!.x + swatch!.width / 2, 0);
  await expect(state(page, 'Nothing picked').locator('[data-swatch-ring]')).toHaveCSS(
    'opacity',
    '0'
  );
});

test('A typed digit is there at once', async ({ page }) => {
  await open(page, 'code-input');
  const input = page.locator('.code input:enabled').first();
  await input.fill('');
  const moving = await input.evaluate((el: HTMLInputElement) => {
    el.value = '4';
    el.dispatchEvent(new InputEvent('input', { bubbles: true }));
    return new Promise<string[]>((done) =>
      requestAnimationFrame(() => {
        const cell = el.parentElement!.querySelector('.cell')!;
        const parts = [cell, ...cell.querySelectorAll('*')];
        const props = parts.flatMap((part) =>
          part.getAnimations().map((a) => (a as CSSTransition).transitionProperty)
        );
        done([cell.textContent!.trim(), ...props.filter((p) => p === 'opacity' || p === 'scale')]);
      })
    );
  });
  expect(moving).toEqual(['4']);
});

test('The avatar button stays put under the pointer', async ({ page }) => {
  await open(page, 'avatar-edit');
  const button = state(page, 'Default').getByRole('button');
  await button.scrollIntoViewIfNeeded();
  const before = await button.boundingBox();
  await button.hover();
  await page.waitForTimeout(400);
  expect(await button.boundingBox()).toEqual(before);
});

test('Going back to the default keeps focus when nothing is left', async ({ page }) => {
  await open(page, 'amount-slider');
  const amount = state(page, 'Nothing left');
  await pressFocused(page, amount.getByRole('button', { name: 'Use default' }), 'Enter');
  await expect(amount.getByRole('button', { name: 'Use default' })).toHaveCount(0);
  await expect(amount.getByRole('group', { name: 'Memory' })).toBeFocused();
});

test('Settings controls are 44px targets on touch', async ({ browser, baseURL }) => {
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true
  });
  const page = await context.newPage();
  const reach = (target: Locator) =>
    target.evaluateAll((els) =>
      els.map((el) => {
        el.scrollIntoView({ block: 'center' });
        const box = el.getBoundingClientRect();
        const [x, y] = [box.left + box.width / 2, box.top + box.height / 2];
        return [
          [x - 21, y],
          [x + 21, y],
          [x, y - 21],
          [x, y + 21]
        ].every(([left, top]) => el.contains(document.elementFromPoint(left, top)));
      })
    );
  const all = (hits: boolean[]) => {
    expect(hits.length).toBeGreaterThan(1);
    expect(hits).not.toContain(false);
  };
  await open(page, 'stepper');
  all(await reach(page.getByRole('figure').locator('.stepper .step:enabled')));
  await open(page, 'swatch-picker');
  all(await reach(state(page, 'Default').getByRole('radio')));
  all(await reach(state(page, 'Long list, wraps').getByRole('radio')));
  await open(page, 'env-var-editor');
  const tools = state(page, 'Asks before making secret, copies references').locator(
    '[data-env-row]:nth-child(2) .tool'
  );
  const boxes = await tools.evaluateAll((els) => els.map((el) => el.getBoundingClientRect()));
  expect(boxes.length).toBeGreaterThan(2);
  for (const [i, box] of boxes.entries())
    if (i) expect(box.left - boxes[i - 1].right).toBeGreaterThanOrEqual(12);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await context.close();
});

async function fades(target: Locator, act: () => Promise<unknown>) {
  const scope = (await target.elementHandle())!;
  await scope.evaluate((el) => {
    const seen: Record<string, number[]> = {};
    const held = el as Element & { faded?: typeof seen; fading?: number };
    held.faded = seen;
    const names = new WeakMap<Element, string>();
    let count = 0;
    const tick = () => {
      for (const child of el.querySelectorAll('.words, .reset, .flag')) {
        if (!names.has(child)) names.set(child, `${child.classList[0]}-${count++}`);
        (seen[names.get(child)!] ??= []).push(Number(getComputedStyle(child).opacity));
      }
      held.fading = requestAnimationFrame(tick);
    };
    tick();
  });
  await act();
  await target.page().waitForTimeout(500);
  const seen = await scope.evaluate((el) => {
    const held = el as Element & { faded?: Record<string, number[]>; fading?: number };
    cancelAnimationFrame(held.fading!);
    return held.faded!;
  });
  return Object.entries(seen).map(([name, steps]) => ({
    name: name.split('-')[0],
    partly: steps.filter((n) => n > 0.02 && n < 0.98).length,
    last: steps.at(-1)!
  }));
}

for (const reducedMotion of ['no-preference', 'reduce'] as const)
  test(`Amount slider fades its note and reset, motion ${reducedMotion}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    await open(page, 'amount-slider');
    const amount = state(page, 'With a limit and usage');
    const value = amount.getByRole('textbox');
    const right = async () => (await box(value)).right;
    const before = await right();
    const over = await fades(amount, async () => {
      await value.fill('64 GB');
      await value.press('Enter');
    });
    expect(over.filter(({ name, partly }) => name === 'words' && partly > 0)).toHaveLength(2);
    const reset = amount.getByRole('button', { name: /^Use / });
    await reset.focus();
    const gone = await fades(amount, () => page.keyboard.press('Enter'));
    expect(gone.find(({ name }) => name === 'reset')!.partly).toBeGreaterThan(0);
    await expect(reset).toBeHidden();
    await expect(amount.getByRole('slider')).toBeFocused();
    expect(await right()).toBeCloseTo(before, 0);
  });

test('A variable warning fades out and comes back when retyped', async ({ page }) => {
  await open(page, 'env-var-editor');
  const editor = state(page, 'Error and warning');
  const name = editor.getByLabel('Variable name').first();
  const flags = await fades(editor, () => name.fill('FAST'));
  expect(flags.some(({ partly }) => partly > 0)).toBe(true);
  await expect(editor.locator('.flag')).toHaveCount(1);
  await name.evaluate((el: HTMLInputElement) => {
    const type = (text: string) => {
      el.value = text;
      el.dispatchEvent(new Event('input', { bubbles: true }));
    };
    type('2FAST');
    setTimeout(() => type('FAST'), 40);
    setTimeout(() => type('2FAST'), 80);
  });
  await page.waitForTimeout(500);
  await expect(editor.locator('.flag')).toHaveCount(2);
  await expect(editor.locator('.flag').first()).toHaveCSS('opacity', '1');
});

test('Lines in a settings card start with the text and stay on hover', async ({ page }) => {
  await open(page, 'settings-list');
  const list = state(page, 'Long labels').locator('[data-settings-list]');
  const row = list.locator(':scope > :not([data-group-plate])').nth(1);
  const line = () =>
    row.evaluate((el) => {
      const style = getComputedStyle(el);
      const { left, right } = el.getBoundingClientRect();
      return {
        left,
        right,
        shadow: style.boxShadow.replace(/^.*\)\s*/, ''),
        fill: style.backgroundColor,
        after: getComputedStyle(el, '::after').content
      };
    });
  const drawn = await line();
  const card = await box(list.locator('xpath=ancestor::section[1]'));
  const words = await box(row.getByText('Comment with the address').first());
  expect(drawn.left).toBeCloseTo(words.left, 0);
  expect(card.right - drawn.right).toBeCloseTo(drawn.left - card.left, 0);
  expect(drawn).toMatchObject({
    shadow: '0px 1px 0px 0px inset',
    fill: 'rgba(0, 0, 0, 0)',
    after: 'none'
  });
  await expect(list.locator(':scope > *').first()).toHaveCSS('box-shadow', 'none');
  await row.hover();
  await page.waitForTimeout(300);
  expect(await line()).toEqual(drawn);
});

for (const width of [390, 1280, 1440])
  test(`Palette sits on the right edge in even lines at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await open(page, 'theme-picker');
    const palette = page.getByRole('radiogroup', { name: 'Palette' }).first();
    const spots = await palette.getByRole('radio').evaluateAll((all) =>
      all.map((el) => ({
        top: (el as HTMLElement).offsetTop,
        right: el.getBoundingClientRect().right
      }))
    );
    const lines = [...new Set(spots.map(({ top }) => top))].map((top) =>
      spots.filter((spot) => spot.top === top)
    );
    const counts = lines.map((line) => line.length);
    expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
    const ends = lines.map((line) => line.at(-1)!.right);
    for (const end of ends) expect(Math.abs(end - ends[0])).toBeLessThan(2);
  });

test('A long save error wraps clear of the buttons on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, 'form-actions');
  const bar = state(page, 'Long error');
  const [text, discard, save] = await Promise.all([
    bar.getByText('Not saved.').evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return range.getBoundingClientRect().toJSON();
    }),
    box(bar.getByRole('button', { name: 'Discard' })),
    box(bar.getByRole('button', { name: 'Save changes' }))
  ]);
  expect(text.right).toBeLessThanOrEqual(save.right + 1);
  expect(text.bottom).toBeLessThanOrEqual(discard.top);
  expect(discard.top).toBeCloseTo(save.top, 0);
});

const look = (target: Locator, props: string[]) =>
  target.first().evaluate((el, names) => {
    const style = getComputedStyle(el);
    return Object.fromEntries(names.map((name) => [name, style.getPropertyValue(name)]));
  }, props);

const layers = (shadow: string) =>
  shadow === 'none'
    ? []
    : shadow.split(/,(?![^(]*\))/).map((layer) => layer.replace(/^.*\)\s*/, ''));

test('Setting rows keep the sizes and type of main', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, 'setting-row');
  const row = state(page, 'With hint').locator('.setting');
  expect(await look(row, ['column-gap', 'padding-left', 'padding-right'])).toEqual({
    'column-gap': '16px',
    'padding-left': '0px',
    'padding-right': '0px'
  });
  expect(await look(row.locator('.info'), ['row-gap'])).toEqual({ 'row-gap': '2px' });
  expect(await look(row.locator('.label'), ['font-size', 'font-weight', 'line-height'])).toEqual({
    'font-size': '14px',
    'font-weight': '550',
    'line-height': '20px'
  });
  expect(await look(row.locator('.hint'), ['font-size', 'font-weight', 'line-height'])).toEqual({
    'font-size': '13px',
    'font-weight': '450',
    'line-height': '18px'
  });
  expect(await look(row.locator('.control'), ['column-gap'])).toEqual({ 'column-gap': '8px' });
  const stacked = state(page, 'Stacked').locator('.setting');
  expect(await look(stacked, ['row-gap'])).toEqual({ 'row-gap': '8px' });
});

test('Settings lists keep the rows and lines of main', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, 'settings-list');
  const list = state(page, 'Default').locator('[data-settings-list]');
  expect(await look(list, ['margin-top', 'margin-bottom', 'margin-left'])).toEqual({
    'margin-top': '-12px',
    'margin-bottom': '-12px',
    'margin-left': '0px'
  });
  const rows = list.locator(':scope > *');
  for (const index of [0, 1]) {
    expect(
      await look(rows.nth(index), [
        'min-height',
        'padding-top',
        'padding-bottom',
        'padding-left',
        'padding-right',
        'border-top-left-radius'
      ])
    ).toEqual({
      'min-height': '56px',
      'padding-top': '12px',
      'padding-bottom': '12px',
      'padding-left': '0px',
      'padding-right': '0px',
      'border-top-left-radius': '0px'
    });
  }
  expect(layers((await look(rows.nth(0), ['box-shadow']))['box-shadow'])).toEqual([]);
  expect(layers((await look(rows.nth(1), ['box-shadow']))['box-shadow'])).toEqual([
    '0px 1px 0px 0px inset'
  ]);
  await rows.nth(1).hover();
  await page.waitForTimeout(300);
  await expect(rows.nth(1)).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(list.locator('[data-group-plate]')).toHaveCount(0);
});

test('Settings rail keeps the sizes and type of main', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, 'settings-rail');
  const rail = state(page, 'Switches in the page').getByRole('navigation');
  expect(await look(rail, ['row-gap', 'flex-direction'])).toEqual({
    'row-gap': '20px',
    'flex-direction': 'column'
  });
  const link = rail.getByRole('link', { name: 'Audit log' });
  const type = ['font-size', 'font-weight', 'line-height'];
  expect(await look(link, [...type, 'min-height', 'padding-top', 'padding-left'])).toEqual({
    'font-size': '13px',
    'font-weight': '550',
    'line-height': '18px',
    'min-height': '32px',
    'padding-top': '0px',
    'padding-left': '8px'
  });
  expect((await box(link)).height).toBe(32);
  const current = rail.locator('[aria-current="page"]');
  expect(await look(current, type)).toEqual({
    ...(await look(link, type)),
    'font-weight': '650'
  });
  expect(await look(rail.locator('.title'), [...type, 'margin-bottom', 'padding-left'])).toEqual({
    'font-size': '13px',
    'font-weight': '650',
    'line-height': '18px',
    'margin-bottom': '4px',
    'padding-left': '8px'
  });
  expect(await look(rail.locator('.group'), ['row-gap'])).toEqual({ 'row-gap': '4px' });
  const here = rail.locator('[data-rail-here]');
  const mark = await look(here, ['box-shadow', 'background-color']);
  expect(mark['box-shadow']).toBe('none');
  expect(mark['background-color']).not.toBe('rgba(0, 0, 0, 0)');
  const [marked, chosen] = await Promise.all([box(here), box(current)]);
  expect(marked.height).toBeCloseTo(chosen.height, 0);
  expect(marked.width).toBeCloseTo(chosen.width, 0);
});

test('Settings shell keeps the spacing of main', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, 'settings-shell');
  const shell = state(page, 'Long page, with trail and footer').locator('.shell');
  expect(await look(shell, ['row-gap', 'padding-top', 'padding-left', 'padding-bottom'])).toEqual({
    'row-gap': '20px',
    'padding-top': '24px',
    'padding-left': '24px',
    'padding-bottom': '24px'
  });
  expect(await look(shell.locator('.stack'), ['row-gap'])).toEqual({ 'row-gap': '16px' });
  expect(await look(shell.locator('.sections'), ['row-gap'])).toEqual({ 'row-gap': '16px' });
  expect(await look(shell.locator('.foot'), ['padding-top', 'font-size', 'line-height'])).toEqual({
    'padding-top': '16px',
    'font-size': '12px',
    'line-height': '16px'
  });
});

test('Settings columns are a 12rem rail and the page at 1440', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await gotoDocs(page, '/screens/org-settings');
  const rail = page.getByRole('navigation', { name: /settings/i }).first();
  const columns = rail.locator('xpath=ancestor::div[contains(@class, "columns")][1]');
  const grid = await look(columns, ['grid-template-columns', 'column-gap']);
  expect(grid['column-gap']).toBe('24px');
  expect(grid['grid-template-columns'].split(' ')[0]).toBe('192px');
  expect(await look(rail, ['flex-direction'])).toEqual({ 'flex-direction': 'column' });
  expect((await box(rail)).width).toBe(192);
  expect((await box(rail.getByRole('link').first())).height).toBe(32);
});

test('Stepper and slider keep the depth of main', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, 'stepper');
  const stepper = state(page, 'Default').locator('.stepper');
  const drawn = await look(stepper, [
    'height',
    'padding-top',
    'padding-left',
    'background-image',
    'box-shadow'
  ]);
  expect(drawn).toMatchObject({
    height: '32px',
    'padding-top': '2px',
    'padding-left': '2px',
    'background-image': 'none'
  });
  expect(layers(drawn['box-shadow'])).toEqual(['0px 0px 0px 1px', '0px 1px 2px 0px']);
  expect(await look(stepper.locator('.field'), ['padding-left', 'padding-right'])).toEqual({
    'padding-left': '6px',
    'padding-right': '6px'
  });
  const step = stepper.getByRole('button').first();
  expect(await box(step)).toMatchObject({ width: 28, height: 28 });
  expect(await look(stepper.locator('.num'), ['font-size', 'font-weight', 'line-height'])).toEqual({
    'font-size': '14px',
    'font-weight': '550',
    'line-height': '20px'
  });
  expect((await box(state(page, 'Small').locator('.stepper'))).height).toBe(28);
  expect(
    layers(
      (await look(state(page, 'Disabled, while saving').locator('.stepper'), ['box-shadow']))[
        'box-shadow'
      ]
    )
  ).toEqual(['0px 0px 0px 1px', '0px 1px 2px 0px']);

  await open(page, 'slider');
  const slider = state(page, 'Default').getByRole('slider');
  const knob = await look(slider.locator('.knob'), ['background-image', 'box-shadow']);
  expect(knob['background-image']).toBe('none');
  expect(layers(knob['box-shadow'])).toEqual(['0px 1px 2px 0px', '0px 3px 8px 0px']);
  expect(layers((await look(slider.locator('.groove'), ['box-shadow']))['box-shadow'])).toEqual([
    '0px 0.5px 1px 0px inset'
  ]);
  await expect(state(page, 'Disabled, while saving').getByRole('slider')).toHaveCSS(
    'opacity',
    '0.45'
  );
});

test('Records, steps and checks keep the rows of main', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, 'dns-record');
  const dns = page.getByRole('table').first();
  expect(await look(dns, ['box-shadow', 'padding-top'])).toEqual({
    'box-shadow': 'none',
    'padding-top': '0px'
  });
  const record = dns.getByRole('row').nth(1);
  expect(await look(record, ['min-height', 'padding-left', 'column-gap'])).toEqual({
    'min-height': '44px',
    'padding-left': '16px',
    'column-gap': '20px'
  });
  expect(layers((await look(record, ['box-shadow']))['box-shadow'])).toEqual([
    '0px 1px 0px 0px inset'
  ]);
  expect(await look(dns.getByRole('row').first(), ['min-height', 'font-size'])).toEqual({
    'min-height': '32px',
    'font-size': '12px'
  });

  await open(page, 'check-list');
  const check = page.getByRole('main').locator('.checks .row').first();
  expect(await look(check, ['min-height', 'font-size', 'line-height', 'column-gap'])).toEqual({
    'min-height': '36px',
    'font-size': '13px',
    'line-height': '18px',
    'column-gap': '10px'
  });
  expect(
    layers(
      (await look(page.getByRole('main').locator('.check').nth(1), ['box-shadow']))['box-shadow']
    )
  ).toEqual(['0px 1px 0px 0px inset']);

  await open(page, 'step-rail');
  const step = page.getByRole('main').locator('.rail .step').first();
  expect(await look(step, ['min-height', 'padding-top', 'column-gap', 'row-gap'])).toEqual({
    'min-height': '44px',
    'padding-top': '8px',
    'column-gap': '10px',
    'row-gap': '2px'
  });
  expect(await look(step.locator('.label'), ['font-size', 'line-height'])).toEqual({
    'font-size': '13px',
    'line-height': '18px'
  });
});
