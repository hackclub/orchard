import { expect, type Locator, type Page } from '@playwright/test';
import {
  bothWidths,
  everyMode,
  expectAllFocusable,
  expectNoOverflow,
  gotoDocs,
  test
} from '../e2e/helpers';

const pages = [
  ['button', 'Button'],
  ['icon-button', 'Icon button'],
  ['input', 'Input'],
  ['textarea', 'Textarea'],
  ['select', 'Select'],
  ['checkbox', 'Checkbox'],
  ['switch', 'Switch'],
  ['radio', 'Radio'],
  ['field', 'Field'],
  ['segmented-control', 'Segmented control'],
  ['toggle-row', 'Toggle row'],
  ['kbd', 'Kbd']
] as const;

test.use({ refined: true });

const state = (page: Page, label: string) =>
  page
    .getByRole('figure')
    .filter({ has: page.locator('figcaption', { hasText: new RegExp(`^${label}$`) }) });

for (const [name, title] of pages) {
  test(`${title}: fits, and every control shows focus`, everyMode, async ({ warmPage: page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await gotoDocs(page, `/components/forms/${name}`);
    await expect(page.getByRole('heading', { level: 1, name: title, exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Copy code' }).first()).toBeVisible();
    await expectNoOverflow(page);
    await expectAllFocusable(page, page.getByRole('main'));
    expect(errors).toEqual([]);
  });
}

test('Checkbox toggles with Space', async ({ warmPage: page }) => {
  await gotoDocs(page, '/components/forms/checkbox');
  const box = state(page, 'Default').getByRole('checkbox');
  await box.focus();
  await page.keyboard.press('Space');
  await expect(box).toBeChecked();
  await page.keyboard.press('Space');
  await expect(box).not.toBeChecked();
  await state(page, 'Default').getByText('Deploy pull requests').click();
  await expect(box).toBeChecked();
  await expect(state(page, 'Disabled').getByRole('checkbox')).toBeDisabled();
});

test('Switch toggles with Space and Enter', async ({ warmPage: page }) => {
  await gotoDocs(page, '/components/forms/switch');
  const toggle = state(page, 'Off').getByRole('switch');
  await toggle.focus();
  await page.keyboard.press('Space');
  await expect(toggle).toBeChecked();
  await page.keyboard.press('Enter');
  await expect(toggle).not.toBeChecked();
});

test('ToggleRow switches from its label', async ({ warmPage: page }) => {
  await gotoDocs(page, '/components/forms/toggle-row');
  const row = state(page, 'On');
  await expect(row.getByRole('switch')).toHaveAccessibleDescription('Deploys every push to main');
  await row.getByText('Auto deploy').click();
  await expect(row.getByRole('switch')).not.toBeChecked();
});

test('Radio is one tab stop and moves with the arrows', async ({ warmPage: page }) => {
  await gotoDocs(page, '/components/forms/radio');
  const group = state(page, 'Default');
  await group.getByRole('radio', { name: 'On failure' }).focus();
  await page.keyboard.press('ArrowDown');
  await expect(group.getByRole('radio', { name: 'Never' })).toBeChecked();
  await expect(group.getByRole('radio', { name: 'Never' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(group.getByRole('radio', { name: 'Always' })).toBeChecked();
  await page.keyboard.press('Tab');
  await expect(group.locator(':focus')).toHaveCount(0);
});

test('Select changes with the keyboard', async ({ warmPage: page }) => {
  await gotoDocs(page, '/components/forms/select');
  const select = state(page, 'Default').getByRole('button');
  await expect(select).toHaveAccessibleName('Region: Helsinki');
  await select.focus();
  await page.keyboard.press('ArrowDown');
  const list = page.getByRole('listbox', { name: 'Region' });
  await expect(list).toBeFocused();
  await page.keyboard.press('f');
  await page.keyboard.press('Enter');
  await expect(list).toBeHidden();
  await expect(select).toHaveAccessibleName('Region: Frankfurt');
});

test('Select names its list after the Field label', async ({ warmPage: page }) => {
  await gotoDocs(page, '/components/forms/select');
  const field = state(page, 'Invalid, in a Field with an error');
  await field.getByRole('button', { name: 'Region Frankfurt' }).click();
  await expect(page.getByRole('listbox', { name: 'Region', exact: true })).toBeFocused();
});

test('Select goes back to its first value when its form resets', async ({ warmPage: page }) => {
  await gotoDocs(page, '/components/forms/select');
  const figure = state(page, 'In a form');
  const button = figure.getByRole('button', { name: /^Region/ });
  const sent = () =>
    figure.locator('form').evaluate((form: HTMLFormElement) => new FormData(form).get('region'));
  expect(await sent()).toBe('fra');
  for (const round of [1, 2]) {
    await button.click();
    await page.getByRole('option', { name: 'Ashburn' }).click();
    await expect(button, `round ${round}`).toHaveAccessibleName('Region: Ashburn');
    expect(await sent()).toBe('ash');
    await figure.getByRole('button', { name: 'Reset' }).click();
    await expect(button).toHaveAccessibleName('Region: Frankfurt');
    expect(await sent()).toBe('fra');
  }
});

test('Select calls onchange only when the value changes', async ({ warmPage: page }) => {
  await gotoDocs(page, '/components/forms/select');
  const figure = state(page, 'With onchange');
  const pick = async (name: string) => {
    await figure.getByRole('button').click();
    await page.getByRole('option', { name }).click();
    await expect(page.getByRole('listbox')).toBeHidden();
  };
  await pick('Helsinki');
  await expect(figure.getByText('Changes: 0')).toBeVisible();
  await pick('Ashburn');
  await expect(figure.getByText('Changes: 1')).toBeVisible();
  await pick('Ashburn');
  await expect(figure.getByText('Changes: 1')).toBeVisible();
});

test('SelectTrigger shown open is announced open', async ({ warmPage: page }) => {
  await gotoDocs(page, '/components/forms/select');
  await expect(state(page, 'Open').getByRole('button')).toHaveAttribute('aria-expanded', 'true');
});

test('SegmentedControl ring lands on the focused option', async ({ warmPage: page }) => {
  await gotoDocs(page, '/components/forms/segmented-control');
  const group = state(page, 'Default').getByRole('radiogroup');
  const ring = group.locator('.focus-ring-slide');
  await expect(ring).toHaveCSS('outline-style', 'none');
  await expect(ring).toHaveCSS('box-shadow', 'none');
  await group.getByRole('radio', { name: 'Week' }).focus();
  await page.keyboard.press('ArrowRight');
  const focused = group.locator(':focus');
  await expect(focused).toHaveText('Month');
  await expect(ring).toHaveCSS('outline-style', 'solid');
  const gap = async () => {
    const [a, b] = [await ring.boundingBox(), await focused.boundingBox()];
    return Math.abs(a!.x - b!.x) + Math.abs(a!.width - b!.width);
  };
  await expect.poll(gap).toBeLessThan(1);
});

for (const [slug, title] of [
  ['radio', 'Radio'],
  ['segmented-control', 'Segmented control']
])
  test(`${title} Focus example rings the option picked`, async ({ warmPage: page }) => {
    await gotoDocs(page, `/components/forms/${slug}`);
    const group = state(page, 'Focus').getByRole('radiogroup');
    const last = group.getByRole('radio').last();
    await last.evaluate((option: HTMLElement) => option.click());
    await expect(last).toBeChecked();
    await expect(last).toHaveClass(/show-focus/);
    await expect(group.locator('.show-focus')).toHaveCount(1);
  });

for (const [label, height, at] of [
  ['Small', 28, 'last'],
  ['Clearable', 32, 'last'],
  ['Large', 36, 'last'],
  ['Capsule', 32, 'last'],
  ['Capsule', 32, 'first']
] as const)
  test(`${label} ${at === 'first' ? 'Select' : 'SelectTrigger'} list has the size and corners of its button`, async ({
    warmPage: page
  }) => {
    await gotoDocs(page, '/components/forms/select');
    const button = state(page, label)[at]().getByRole('button').first();
    const look = (el: Element) => {
      const { borderTopLeftRadius, fontSize } = getComputedStyle(el);
      const corner = getComputedStyle(el).getPropertyValue('corner-shape');
      const radius = Math.min(parseFloat(borderTopLeftRadius), el.clientHeight / 2);
      return { radius, corner, fontSize };
    };
    const trigger = await button.evaluate(look);
    await button.click();
    const list = page.getByRole('listbox');
    await expect(list).toBeVisible();
    const option = list.getByRole('option').first();
    expect(await option.evaluate(look)).toEqual(trigger);
    const outer = await list.evaluate(look);
    expect(outer.corner).toBe(trigger.corner);
    expect(outer.radius).toBeGreaterThan(trigger.radius);
    await expect(option).toHaveCSS('font-size', trigger.fontSize);
    await expect(option).toHaveCSS('min-height', `${height}px`);
  });

test('SelectTrigger clears its value', async ({ warmPage: page }) => {
  await gotoDocs(page, '/components/forms/select');
  const trigger = state(page, 'Clearable');
  await trigger.getByRole('button', { name: 'Clear' }).focus();
  await page.keyboard.press('Enter');
  await expect(trigger.getByText('Any region')).toBeVisible();
  await expect(trigger.getByRole('button', { name: 'Clear' })).toHaveCount(0);
  await expect(trigger.getByRole('button')).toBeFocused();
});

test('SelectTrigger in a Field is named by the label and its value', async ({ warmPage: page }) => {
  await gotoDocs(page, '/components/forms/select');
  const field = state(page, 'In a field');
  const trigger = field.getByRole('button').first();
  await expect(trigger).toHaveAccessibleName('Branch release');
  await field.getByText('Branch', { exact: true }).click();
  await expect(page.getByRole('listbox', { name: 'Branch' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await field.getByRole('button', { name: 'Clear' }).click();
  await expect(trigger).toBeFocused();
  await expect(trigger).toHaveAccessibleName('Branch main');
});

test('SegmentedControl moves focus with arrows and picks with Space or Enter', async ({
  warmPage: page
}) => {
  await gotoDocs(page, '/components/forms/segmented-control');
  const figure = state(page, 'With onchange');
  const option = (name: string) => figure.getByRole('radio', { name });
  for (const [key, from, to, arrow, changes] of [
    ['Space', 'Day', 'Month', 'ArrowRight', 1],
    ['Enter', 'Month', 'Day', 'ArrowLeft', 2]
  ] as const) {
    await option(from).focus();
    await page.keyboard.press(arrow);
    await page.keyboard.press(arrow);
    await expect(option(to)).toBeFocused();
    await expect(option(from)).toBeChecked();
    await expect(figure.getByText(`Changes: ${changes - 1}`)).toBeVisible();
    await page.keyboard.press(key);
    await expect(option(to)).toBeChecked();
    await expect(option(to)).toBeFocused();
    await expect(figure.getByText(`Changes: ${changes}`)).toBeVisible();
  }
});

test('SegmentedControl Home and End move focus, and Tab leaves in one press', async ({
  warmPage: page
}) => {
  await gotoDocs(page, '/components/forms/segmented-control');
  const group = state(page, 'Default');
  const option = (name: string) => group.getByRole('radio', { name });
  for (const [move, name, leave] of [
    ['End', 'Month', 'Shift+Tab'],
    ['Home', 'Day', 'Tab']
  ]) {
    await option('Week').focus();
    await page.keyboard.press(move);
    await expect(option(name)).toBeFocused();
    await expect(option('Week')).toBeChecked();
    await page.keyboard.press(leave);
    await expect(group.locator(':focus')).toHaveCount(0);
    await page.keyboard.press(leave === 'Tab' ? 'Shift+Tab' : 'Tab');
    await expect(option('Week')).toBeFocused();
  }
});

test('SegmentedControl explains an unavailable option and does not pick it', async ({
  warmPage: page
}) => {
  await gotoDocs(page, '/components/forms/segmented-control');
  const group = state(page, 'Options disabled');
  await group.getByRole('radio', { name: 'Day' }).focus();
  await page.keyboard.press('ArrowRight');
  const month = group.getByRole('radio', { name: 'Month' });
  await expect(month).toBeFocused();
  await expect(month).not.toBeChecked();
  await expect(group.getByRole('tooltip')).toBeVisible();
  await expect(month).toHaveAccessibleDescription('Needs a month of data');
  await page.keyboard.press('Space');
  await page.keyboard.press('Enter');
  await expect(month).not.toBeChecked();
  await expect(group.getByRole('radio', { name: 'Day' })).toBeChecked();
});

test(
  'SegmentedControl keeps short labels whole when slightly squeezed',
  everyMode,
  async ({ warmPage: page }) => {
    await gotoDocs(page, '/components/forms/segmented-control');
    const group = state(page, 'Small').getByRole('radiogroup');
    const natural = await group.evaluate((el) => el.getBoundingClientRect().width);
    const labels = group.locator('.text');
    const widths = () =>
      labels.evaluateAll((els) =>
        els.map((el) => Math.round(el.getBoundingClientRect().width * 10))
      );
    const whole = await widths();
    await group.evaluate((el, width) => (el.style.maxWidth = `${width}px`), natural - 3);
    expect(await group.evaluate((el) => el.getBoundingClientRect().width)).toBeLessThan(natural);
    expect(await widths()).toEqual(whole);
  }
);

test('Field clears the invalid mark on an input that sets its own', async ({ warmPage: page }) => {
  await gotoDocs(page, '/components/forms/field');
  const input = state(page, 'Your own input').getByLabel('Port');
  await expect(input).toHaveAttribute('aria-invalid', 'true');
  await input.fill('8080');
  await expect(input).toHaveAccessibleDescription('');
  await expect(input).not.toHaveAttribute('aria-invalid');
  await input.fill('80 80');
  await expect(input).toHaveAttribute('aria-invalid', 'true');
  await expect(input).toHaveAccessibleDescription('Use a number');
});

test('Cut text shows in full on hover', bothWidths, async ({ warmPage: page }) => {
  for (const [name, text, full] of [
    ['segmented-control', 'Production deployments', 'Production deployments'],
    [
      'button',
      'Deploy feature/',
      'Deploy feature/customer-invoices-export-with-timezones to production'
    ]
  ]) {
    await gotoDocs(page, `/components/forms/${name}`);
    const cut = state(page, 'Long text').getByText(text);
    await cut.hover();
    await expect(cut).toHaveAttribute('title', full);
  }
  const whole = state(page, 'Primary').getByText('Deploy');
  await whole.hover();
  await expect(whole).not.toHaveAttribute('title');
});

test('IconButton shows its label on keyboard focus', async ({ warmPage: page }) => {
  await gotoDocs(page, '/components/forms/icon-button');
  const ghost = state(page, 'Ghost');
  await expect(ghost.getByRole('tooltip')).toBeHidden();
  await page.getByRole('button', { name: 'Restart' }).first().focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await expect(ghost.getByRole('tooltip')).toBeVisible();
  await expect(ghost.getByRole('tooltip')).toHaveText('Restart');
});

test('Field announces an error and clears it', async ({ warmPage: page }) => {
  await gotoDocs(page, '/components/forms/field');
  const field = state(page, 'Error');
  const input = field.getByLabel('App name');
  await expect(input).toHaveAttribute('aria-invalid', 'true');
  await expect(input).toHaveAccessibleDescription('Use lowercase letters, numbers and dashes');
  await input.fill('storefront');
  await expect(input).not.toHaveAttribute('aria-invalid', 'true');
  await expect(input).toHaveAccessibleDescription('Part of the address');
});

test('Field with two controls labels the one without its own name', async ({ warmPage: page }) => {
  await gotoDocs(page, '/components/forms/field');
  const field = state(page, 'Two controls');
  const provider = field.getByRole('button', { name: 'Git provider', exact: true });
  const repo = field.getByRole('button', { name: 'Repository Choose a repository', exact: true });
  await expect(repo).toHaveAccessibleDescription('Pick a repository');
  await expect(repo).toHaveAttribute('aria-invalid', 'true');
  await expect(provider).toHaveAccessibleDescription('');
  await expect(provider).not.toHaveAttribute('aria-invalid', 'true');
  await field.locator('label').click();
  await expect(page.getByRole('listbox', { name: 'Repository' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(repo).toBeFocused();
});

test('Field describes the control its for names', async ({ warmPage: page }) => {
  await gotoDocs(page, '/components/forms/field');
  const field = state(page, 'Two controls, one named by for');
  const input = field.getByRole('textbox', { name: 'CPU', exact: true });
  await expect(input).toHaveAccessibleDescription('Cores for each app');
  await expect(field.getByRole('radiogroup')).toHaveAccessibleDescription('');
  await field.locator('label').click();
  await expect(input).toBeFocused();
});

test(
  'Checkbox and Radio outlines stand out from their background',
  everyMode,
  async ({ warmPage: page }) => {
    const contrast = (selector: string) =>
      page
        .locator(selector)
        .first()
        .evaluate((el) => {
          const canvas = document.createElement('canvas').getContext('2d', {
            willReadFrequently: true
          })!;
          const luminance = (color: string) => {
            canvas.fillStyle = color;
            canvas.fillRect(0, 0, 1, 1);
            const [r, g, b] = [...canvas.getImageData(0, 0, 1, 1).data].map((byte) => {
              const part = byte / 255;
              return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
            });
            return 0.2126 * r + 0.7152 * g + 0.0722 * b;
          };
          const style = getComputedStyle(el);
          const outline = luminance(style.boxShadow.match(/^[a-z]+\([^)]*\)/)![0]);
          const fill = luminance(style.backgroundColor);
          return (Math.max(outline, fill) + 0.05) / (Math.min(outline, fill) + 0.05);
        });
    await gotoDocs(page, '/components/forms/checkbox');
    expect(await contrast('main input[type=checkbox]:not(:checked)')).toBeGreaterThanOrEqual(3);
    await gotoDocs(page, '/components/forms/radio');
    expect(await contrast('main input[type=radio]:not(:checked) ~ .dot')).toBeGreaterThanOrEqual(3);
  }
);

const showsAllOrScrolls = (area: Locator) =>
  area.evaluate((el) => {
    const style = getComputedStyle(el);
    const cap =
      parseFloat(style.lineHeight) * 12 +
      parseFloat(style.paddingTop) +
      parseFloat(style.paddingBottom);
    const capped = style.overflowY === 'auto' && Math.abs(el.clientHeight - cap) <= 1;
    return capped || el.scrollHeight - el.clientHeight <= 1;
  });

for (const lines of [6, 20]) {
  test(
    `Textarea grows to ${lines} lines set while it was hidden`,
    everyMode,
    async ({ warmPage: page }) => {
      await gotoDocs(page, '/components/forms/textarea');
      const example = page.locator('figure', { hasText: 'Grows with its text' });
      const area = example.locator('textarea');
      await expect.poll(() => showsAllOrScrolls(area)).toBe(true);
      await example.evaluate(async (el) => {
        el.style.display = 'none';
        await new Promise((drawn) => requestAnimationFrame(() => requestAnimationFrame(drawn)));
      });
      await area.evaluate((el: HTMLTextAreaElement, count) => {
        el.value = Array.from({ length: count }, (_, i) => `Line ${i + 1}`).join('\n');
        el.dispatchEvent(new Event('input', { bubbles: true }));
      }, lines);
      await example.evaluate((el) => (el.style.display = ''));
      await expect(area).toBeVisible();
      await expect.poll(() => showsAllOrScrolls(area)).toBe(true);
    }
  );
}

test(
  'Textarea grows when a narrower window wraps its text',
  everyMode,
  async ({ warmPage: page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await gotoDocs(page, '/components/forms/textarea');
    const area = state(page, 'Grows with its text').locator('textarea');
    await expect.poll(() => showsAllOrScrolls(area)).toBe(true);
    const width = await area.evaluate((el) => el.clientWidth);
    await page.setViewportSize({ width: 320, height: 800 });
    await expect.poll(() => area.evaluate((el) => el.clientWidth)).toBeLessThan(width);
    await expect.poll(() => showsAllOrScrolls(area)).toBe(true);
  }
);

test('held states still draw beside a stylesheet from another site', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('https://styles.example/**', (route) =>
    route.fulfill({ contentType: 'text/css', body: '.unused:hover { color: red; }' })
  );
  await gotoDocs(page, '/');
  await page.addStyleTag({ url: 'https://styles.example/a.css' });
  expect(
    await page.evaluate(() => {
      try {
        return [...document.styleSheets].map((sheet) => sheet.cssRules.length) && 'readable';
      } catch {
        return 'blocked';
      }
    })
  ).toBe('blocked');
  await page
    .getByRole('main')
    .getByRole('link', { name: 'Button', exact: true })
    .evaluate((link: HTMLElement) => link.click());
  await expect(page.getByRole('heading', { level: 1, name: 'Button' })).toBeVisible();
  const held = page.locator('.show-focus').first();
  await expect(held).toHaveCSS('outline-style', 'solid');
  expect(errors).toEqual([]);
});
