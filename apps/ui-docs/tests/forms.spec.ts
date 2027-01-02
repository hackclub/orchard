import { expect, type Locator, type Page } from '@playwright/test';
import {
  bothWidths,
  everyMode,
  expectAllFocusable,
  expectNoOverflow,
  gotoDocs,
  slowly,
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
  ['file-picker', 'File picker'],
  ['segmented-control', 'Segmented control'],
  ['toggle-row', 'Toggle row'],
  ['kbd', 'Kbd']
] as const;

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
    await expect(page.getByRole('button', { name: /^Show code/ }).first()).toBeVisible();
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
  ['Large', 40, 'last'],
  ['Large', 40, 'first']
] as const)
  test(`${label} ${at === 'first' ? 'Select' : 'SelectTrigger'} list has the size of its button and concentric corners`, async ({
    warmPage: page
  }) => {
    await gotoDocs(page, '/components/forms/select');
    const button = state(page, label)[at]().getByRole('button').first();
    const look = (el: Element) => {
      const { borderTopLeftRadius, borderTopWidth, paddingTop, fontSize } = getComputedStyle(el);
      return {
        radius: parseFloat(borderTopLeftRadius),
        scale: parseFloat(getComputedStyle(el).getPropertyValue('--corner-scale')),
        corner: getComputedStyle(el).getPropertyValue('corner-shape'),
        pad: parseFloat(paddingTop) + parseFloat(borderTopWidth),
        fontSize
      };
    };
    const trigger = await button.evaluate(look);
    await button.click();
    const list = page.getByRole('listbox');
    await expect(list).toBeVisible();
    const option = await list.getByRole('option').first().evaluate(look);
    const outer = await list.evaluate(look);
    expect(outer.pad).toBe(4);
    expect(outer.radius / outer.scale).toBeCloseTo(14, 1);
    expect(outer.corner).not.toBe(option.corner);
    expect(option.radius).toBeCloseTo(outer.radius / outer.scale - outer.pad, 1);
    expect(trigger.corner).toBe(at === 'first' ? outer.corner : option.corner);
    expect(option.fontSize).toBe(trigger.fontSize);
    await expect(list.getByRole('option').first()).toHaveCSS('min-height', `${height}px`);
  });

for (const [label, height] of [
  ['Small row', 28],
  ['Medium row', 32],
  ['Large row', 40]
] as const)
  test(`${label}: every control has one height and one baseline`, async ({ warmPage: page }) => {
    await gotoDocs(page, '/components/forms/segmented-control');
    const boxes = await state(page, label)
      .locator(':is(.button, .control, .trigger, .seg)')
      .evaluateAll((all) =>
        all.map((el) => {
          const box = el.getBoundingClientRect();
          return {
            field: el.matches('.control, .trigger'),
            height: box.height,
            middle: box.top + box.height / 2
          };
        })
      );
    expect(boxes).toHaveLength(4);
    expect(boxes.filter((box) => box.field)).toHaveLength(2);
    for (const box of boxes) {
      expect(box.height).toBeCloseTo(box.field ? Math.min(height, 36) : height, 1);
      expect(box.middle).toBeCloseTo(boxes[0].middle, 1);
    }
    const lines = await state(page, label)
      .locator(':is(.button, .trigger .word, .opt .text)')
      .evaluateAll((all) =>
        all.map((el) => {
          const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
          let node = walk.nextNode();
          while (node && !node.textContent!.trim()) node = walk.nextNode();
          const range = document.createRange();
          range.selectNodeContents(node!);
          const line = range.getBoundingClientRect();
          return line.top + line.height / 2;
        })
      );
    expect(lines.length).toBeGreaterThan(3);
    expect(Math.max(...lines) - Math.min(...lines)).toBeLessThan(1);
  });

test('Hints and errors start under the text of their control', async ({ warmPage: page }) => {
  for (const [slug, labels] of [
    ['field', ['Hint', 'Error', 'Disabled', 'Long text']],
    ['input', ['Invalid, in a Field with an error']],
    ['textarea', ['Invalid, in a Field with an error']],
    ['select', ['Invalid, in a Field with an error']]
  ] as const) {
    await gotoDocs(page, `/components/forms/${slug}`);
    for (const label of labels) {
      const gap = await state(page, label)
        .locator('.ui-field')
        .evaluate((field) => {
          const control = field.querySelector(':is(.control, .area, .trigger)')!;
          const text =
            control.getBoundingClientRect().left +
            parseFloat(getComputedStyle(control).paddingLeft);
          return field.querySelector('.msg')!.getBoundingClientRect().left - text;
        });
      expect(Math.abs(gap), `${slug}: ${label}`).toBeLessThan(0.5);
    }
  }
});

test('Tabbing to a control rings it and leaves it in place', async ({ warmPage: page }) => {
  for (const [slug, label, target, lifted] of [
    ['button', 'Secondary', '.button', '.button'],
    ['switch', 'Off', '.switch', '.switch'],
    ['checkbox', 'Default', '.native', '.control'],
    ['radio', 'Default', '.native:checked', '.opt--on .dot'],
    ['input', 'Empty', '.control', undefined]
  ] as const) {
    await gotoDocs(page, `/components/forms/${slug}`);
    const control = state(page, label).locator(target).first();
    await control.focus();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');
    await expect(control).toBeFocused();
    const ring = slug === 'radio' ? state(page, label).locator('.opt--on .dot') : control;
    await expect(ring).toHaveCSS('outline-style', 'solid');
    await expect(ring).toHaveCSS('outline-width', '2px');
    if (lifted)
      await expect
        .poll(() =>
          state(page, label)
            .locator(lifted)
            .first()
            .evaluate((node) => new DOMMatrix(getComputedStyle(node).transform).isIdentity)
        )
        .toBe(true);
    else {
      await expect(control).toHaveCSS('transform', 'none');
      await expect(control).toHaveCSS('scale', 'none');
    }
  }
});

const travel = (group: Locator, marks: string[], option: number) =>
  group.evaluate(
    async (root, [marks, option]) => {
      const all = marks.map((mark) => root.querySelector(mark)!);
      const target = root.querySelectorAll<HTMLElement>('[role=radio], input')[option];
      const spots: number[][] = [];
      const read = () => spots.push(all.map((mark) => mark.getBoundingClientRect().left));
      read();
      target.focus();
      target.click();
      for (let i = 0; i < 60; i++) {
        await new Promise(requestAnimationFrame);
        read();
      }
      return spots;
    },
    [marks, option] as const
  );

for (const [slug, label, marks] of [
  ['segmented-control', 'Default', ['.thumb', '.focus-ring-slide']],
  ['radio', 'Cards', ['.picked', '.focus-frame']]
] as const) {
  test(`${label} ${slug}: the selection and its ring travel together`, async ({
    warmPage: page
  }) => {
    await gotoDocs(page, `/components/forms/${slug}?tempo=1.5`);
    const group = state(page, label).getByRole('radiogroup');
    const first = group.getByRole('radio').first();
    await first.evaluate((el: HTMLElement) => el.click());
    await expect(first).toBeChecked();
    await page.waitForTimeout(700);
    const spots = await travel(group, [...marks], 2);
    const from = spots[0][0];
    const to = spots.at(-1)![0];
    expect(to - from).toBeGreaterThan(40);
    const between = spots.filter(([x]) => x > from + 1 && x < to - 1);
    expect(between.length).toBeGreaterThan(3);
    for (const [mark, ring] of spots) expect(Math.abs(mark - ring)).toBeLessThan(2);
  });

  test(`${label} ${slug}: nothing travels with reduced motion`, async ({ warmPage: page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    try {
      await gotoDocs(page, `/components/forms/${slug}`);
      const group = state(page, label).getByRole('radiogroup');
      const first = group.getByRole('radio').first();
      await first.evaluate((el: HTMLElement) => el.click());
      await page.waitForTimeout(300);
      const spots = await travel(group, [...marks], 2);
      expect(new Set(spots.map(([x]) => Math.round(x))).size).toBeLessThanOrEqual(2);
    } finally {
      await page.emulateMedia({ reducedMotion: null });
    }
  });
}

test('Reduced motion keeps controls still', async ({ warmPage: page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  try {
    for (const [slug, label, target, moved] of [
      ['button', 'Secondary', '.button', '.button'],
      ['switch', 'Off', '.switch', '.switch'],
      ['checkbox', 'Default', '.native', '.control']
    ] as const) {
      await gotoDocs(page, `/components/forms/${slug}`);
      const control = state(page, label).locator(target).first();
      await control.focus();
      await page.keyboard.press('Shift+Tab');
      await page.keyboard.press('Tab');
      await control.hover();
      await page.mouse.down();
      await expect(state(page, label).locator(moved).first()).toHaveCSS(
        'transform',
        'matrix(1, 0, 0, 1, 0, 0)'
      );
      await page.mouse.up();
    }
  } finally {
    await page.emulateMedia({ reducedMotion: null });
  }
});

test('A list opens out of its trigger and goes back into it', async ({ warmPage: page }) => {
  await gotoDocs(page, '/components/forms/select');
  for (const label of ['With onchange', 'Option elements']) {
    const frames = await state(page, label)
      .locator(':is(.trigger, .select)')
      .evaluate(async (trigger: HTMLElement) => {
        const seen: { scale: number; opacity: number; gap: number }[] = [];
        const read = () => {
          const list = document.querySelector<HTMLElement>('[role=listbox]:popover-open');
          if (!list) return;
          const { scale, opacity } = getComputedStyle(list);
          seen.push({
            scale: scale === 'none' ? 1 : parseFloat(scale.split(' ').at(-1)!),
            opacity: parseFloat(opacity),
            gap: list.getBoundingClientRect().top - trigger.getBoundingClientRect().bottom
          });
        };
        const watch = async (count: number) => {
          for (let i = 0; i < count; i++) {
            await new Promise(requestAnimationFrame);
            read();
          }
        };
        trigger.scrollIntoView({ block: 'center' });
        trigger.click();
        await watch(50);
        const opened = seen.splice(0);
        document.activeElement!.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
        );
        await watch(50);
        return { opened, closing: seen };
      });
    expect(frames.opened[0].scale, label).toBeLessThan(0.97);
    expect(frames.opened[0].gap, label).toBeGreaterThan(0);
    expect(frames.opened[0].gap, label).toBeLessThan(10);
    expect(Math.abs(frames.opened.at(-1)!.gap - 8), label).toBeLessThan(1);
    expect(frames.opened.at(-1)!.scale, label).toBeCloseTo(1, 2);
    expect(frames.closing.length, label).toBeGreaterThan(2);
    expect(frames.closing.at(-1)!.opacity, label).toBeLessThan(1);
    await expect(page.getByRole('listbox')).toBeHidden();
  }
});

test('An error fades in where the hint was, without moving', async ({ warmPage: page }) => {
  await gotoDocs(page, '/components/forms/field');
  const field = state(page, 'Error');
  await field.getByRole('textbox').fill('storefront');
  await expect(field.locator('.msg')).toHaveCount(1);
  await expect(field.getByRole('alert')).toHaveCount(0);
  const frames = await slowly(page, () =>
    field.locator('.ui-field').evaluate(async (root: HTMLElement) => {
      root.style.minWidth = '26rem';
      const input = root.querySelector('input')!;
      root.scrollIntoView({ block: 'center' });
      input.value = 'Not Valid';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      const top = root.querySelector('.msg')!.getBoundingClientRect().top;
      const seen: { shown: number; moved: number; scaled: boolean; field: number }[] = [];
      const until = performance.now() + 3000;
      while (performance.now() < until) {
        await new Promise(requestAnimationFrame);
        const alert = root.querySelector('[role=alert]')!;
        const style = getComputedStyle(alert);
        seen.push({
          shown: Number(style.opacity),
          moved: Math.abs(alert.getBoundingClientRect().top - top),
          scaled:
            style.transform !== 'none' || style.scale !== 'none' || style.translate !== 'none',
          field: root.getBoundingClientRect().height
        });
      }
      return seen;
    })
  );
  const end = frames.at(-1)!;
  expect(end.shown).toBe(1);
  expect(frames[0].shown).toBeLessThan(0.5);
  expect(frames.filter(({ shown }) => shown > 0.05 && shown < 0.95).length).toBeGreaterThan(2);
  for (const { moved } of frames) expect(moved).toBeLessThan(0.5);
  expect(frames.filter(({ scaled }) => scaled)).toEqual([]);
  for (const { field } of frames) expect(Math.abs(field - end.field)).toBeLessThan(2);
});

test('An error that comes back while it is leaving is still announced', async ({
  warmPage: page
}) => {
  await gotoDocs(page, '/components/forms/field');
  const field = state(page, 'Error');
  await expect(field.getByRole('alert')).toHaveCount(1);
  await field.locator('input').evaluate(async (input: HTMLInputElement) => {
    const type = (value: string) => {
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    };
    type('storefront');
    for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
    type('Not Valid');
  });
  await expect(field.getByRole('alert')).toHaveText('Use lowercase, numbers, dashes');
  await expect(field.locator('.msg')).toHaveCount(1);
});

test('Pressing a button in a row leaves its neighbour in place', async ({ warmPage: page }) => {
  await gotoDocs(page, '/components/forms/button');
  const row = state(page, 'Row').getByRole('button');
  await row.first().hover();
  const before = await row.last().boundingBox();
  await page.mouse.down();
  await expect
    .poll(() => row.first().evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).a))
    .toBeLessThan(0.97);
  expect(await row.last().boundingBox()).toEqual(before);
  await page.mouse.up();
});

test('Select with option elements opens the styled list and changes the value', async ({
  warmPage: page
}) => {
  await gotoDocs(page, '/components/forms/select');
  const select = state(page, 'Option elements').locator('select');
  await select.focus();
  await page.keyboard.press('ArrowDown');
  const list = page.getByRole('listbox', { name: 'Zone' });
  await expect(list).toBeFocused();
  await list.getByRole('option', { name: 'West wing' }).click();
  await expect(list).toBeHidden();
  await expect(select).toHaveValue('west');
  await expect(select).toBeFocused();
});

test('Select says so when there is nothing to pick, and scrolls to a far choice', async ({
  warmPage: page
}) => {
  await gotoDocs(page, '/components/forms/select');
  await state(page, 'Empty list').getByRole('button').click();
  await expect(page.getByRole('listbox')).toContainText('No options');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('listbox')).toBeHidden();
  await state(page, 'Two hundred options').getByRole('button').click();
  await expect(page.getByRole('option', { name: 'Station 150', exact: true })).toBeInViewport();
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
    ['segmented-control', 'Production deployments', 'Production deployments from main'],
    [
      'button',
      'Deploy feature/',
      'Deploy feature/customer-invoices-export-with-timezones to production'
    ]
  ]) {
    await gotoDocs(page, `/components/forms/${name}`);
    const cut = state(page, 'Long text').getByText(text);
    await cut.hover();
    await expect(page.getByRole('tooltip').filter({ visible: true })).toHaveText(full);
    await expect(cut).not.toHaveAttribute('title');
    await page.keyboard.press('Escape');
  }
  const whole = state(page, 'Primary').getByText('Deploy');
  await whole.hover();
  await page.waitForTimeout(900);
  await expect(page.getByRole('tooltip').filter({ visible: true })).toHaveCount(0);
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
  await expect(input).toHaveAccessibleDescription('Use lowercase, numbers, dashes');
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
    expect(
      await contrast('main input[type=checkbox]:not(:checked, .native--mixed)')
    ).toBeGreaterThanOrEqual(3);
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
  await gotoDocs(page, '/components');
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

const zones = (page: Page) => state(page, 'Option elements').locator('select');
const rows = (page: Page, which?: Parameters<Page['getByRole']>[1]) =>
  page.getByRole('listbox').getByRole('option', which);
const names = async (page: Page) => (await rows(page).allTextContents()).map((name) => name.trim());
const lit = (page: Page) =>
  page.getByRole('listbox').evaluate((list) => {
    const id = list.getAttribute('aria-activedescendant');
    return id === null ? null : (document.getElementById(id)?.textContent?.trim() ?? 'missing');
  });

test('Select picks the option clicked after its options move', async ({ warmPage: page }) => {
  await gotoDocs(page, '/components/forms/select');
  const select = zones(page);
  await select.click();
  await expect(rows(page)).toHaveCount(2);
  await select.evaluate((el: HTMLSelectElement) => {
    el.prepend(new Option('North wing', 'north'));
    el.append(el.querySelector('[value=west]')!);
  });
  await expect.poll(() => names(page)).toEqual(['North wing', 'East wing', 'West wing']);
  await expect(rows(page, { selected: true })).toHaveText('East wing');
  await rows(page, { name: 'North wing' }).click();
  await expect(select).toHaveValue('north');
  await select.click();
  await select.evaluate((el: HTMLSelectElement) => {
    el.options[2].disabled = true;
    el.options[1].firstChild!.nodeValue = 'East hall';
  });
  await expect(rows(page, { name: 'West wing' })).toBeDisabled();
  await rows(page, { name: 'East hall' }).click();
  await expect(select).toHaveValue('east');
});

test('Select ignores a click on an option that has just gone', async ({ warmPage: page }) => {
  await gotoDocs(page, '/components/forms/select');
  const select = zones(page);
  await select.click();
  const west = rows(page, { name: 'West wing' });
  await expect(west).toBeVisible();
  const [chosen, sent] = await west.evaluate((row: HTMLElement) => {
    const el = [...document.querySelectorAll('select')].find((each) =>
      each.querySelector('[value=west]')
    )!;
    let sent = 0;
    el.addEventListener('change', () => sent++);
    el.querySelector('[value=west]')!.remove();
    row.click();
    return [el.value, sent];
  });
  expect([chosen, sent]).toEqual(['east', 0]);
});

test('Select fills in when its options arrive while it is open', async ({ warmPage: page }) => {
  await gotoDocs(page, '/components/forms/select');
  const select = zones(page);
  await select.evaluate((el: HTMLSelectElement) => el.replaceChildren());
  await select.click();
  await expect(page.getByRole('listbox')).toContainText('No options');
  expect(await lit(page)).toBe(null);
  await select.evaluate((el: HTMLSelectElement) => {
    const full = new Option('South wing', 'south');
    full.disabled = true;
    el.append(full, new Option('North wing', 'north'), new Option('Attic', 'attic'));
    el.selectedIndex = -1;
  });
  await expect.poll(() => names(page)).toEqual(['South wing', 'North wing', 'Attic']);
  await expect.poll(() => lit(page)).toBe('North wing');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(select).toHaveValue('attic');
});

test('Select takes keys pressed before its list has focus', async ({ warmPage: page }) => {
  await gotoDocs(page, '/components/forms/select');
  const select = zones(page);
  await select.evaluate(async (el: HTMLSelectElement) => {
    el.append(new Option('North wing', 'north'), new Option('Attic', 'attic'));
    el.focus();
    for (const key of ['Enter', 'End', 'ArrowUp']) {
      el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
      await Promise.resolve();
    }
  });
  await expect.poll(() => lit(page)).toBe('North wing');
  await page.keyboard.press('Enter');
  await expect(select).toHaveValue('north');
});

test('Select keeps a highlight that exists as its options shrink', async ({ warmPage: page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await gotoDocs(page, '/components/forms/select');
  const select = zones(page);
  await select.evaluate((el: HTMLSelectElement) =>
    el.append(new Option('North wing', 'north'), new Option('Attic', 'attic'))
  );
  await select.click();
  await expect(page.getByRole('listbox')).toBeFocused();
  await page.keyboard.press('End');
  await page.keyboard.press('ArrowUp');
  await expect.poll(() => lit(page)).toBe('North wing');
  await select.evaluate((el: HTMLSelectElement) => el.querySelector('[value=west]')!.remove());
  await expect(rows(page)).toHaveCount(3);
  expect(await lit(page)).toBe('North wing');
  await page.keyboard.press('End');
  await select.evaluate((el: HTMLSelectElement) => el.querySelector('[value=attic]')!.remove());
  await expect(rows(page)).toHaveCount(2);
  expect(await lit(page)).toBe('East wing');
  await select.evaluate((el: HTMLSelectElement) => el.replaceChildren());
  await expect(rows(page)).toHaveCount(0);
  expect(await lit(page)).toBe(null);
  await page.keyboard.press('Enter');
  expect(errors).toEqual([]);
});

const offsets = (group: Locator, marks: readonly string[], options: string) =>
  group.evaluate(
    (root, [marks, options]) => {
      const chosen = [...root.querySelectorAll<HTMLElement>(options)].find(
        (each) => each.matches('[aria-checked=true]') || each.querySelector('input:checked')
      )!;
      const { offsetLeft, offsetTop, offsetWidth, offsetHeight } = chosen;
      return marks.map((mark) => {
        const el = root.querySelector<HTMLElement>(mark)!;
        const { e, f, a, d } = new DOMMatrix(getComputedStyle(el).transform);
        return Math.max(
          Math.abs(e - offsetLeft),
          Math.abs(f - offsetTop),
          Math.abs(el.offsetWidth * a - offsetWidth),
          Math.abs(el.offsetHeight * d - offsetHeight)
        );
      });
    },
    [marks, options] as const
  );

for (const [slug, label, marks, options, chosen] of [
  [
    'segmented-control',
    'Options that change',
    ['.thumb', '.focus-ring-slide'],
    '[role=radio]',
    'Week'
  ],
  ['radio', 'Cards that change', ['.picked', '.focus-frame'], '.opt', 'Repository']
] as const) {
  test(`${label} ${slug}: the highlight follows its option`, async ({ warmPage: page }) => {
    await gotoDocs(page, `/components/forms/${slug}`);
    const figure = state(page, label);
    const group = figure.getByRole('radiogroup');
    const settled = () =>
      expect
        .poll(async () => Math.max(...(await offsets(group, marks, options))))
        .toBeLessThan(0.5);
    const chosenAt = () =>
      group
        .getByRole('radio', { name: chosen })
        .evaluate((el) => (el.closest('label') ?? el).getBoundingClientRect().left);
    await settled();
    const before = await chosenAt();
    const seen = await figure
      .getByRole('button', { name: 'Reorder' })
      .evaluate(async (button: HTMLElement, mark) => {
        const el = button.closest('figure')!.querySelector(mark)!;
        const spots = new Set<number>();
        button.click();
        for (let i = 0; i < 40; i++) {
          await new Promise(requestAnimationFrame);
          spots.add(Math.round(el.getBoundingClientRect().left));
        }
        return spots.size;
      }, marks[0]);
    expect(Math.abs((await chosenAt()) - before)).toBeGreaterThan(20);
    expect(seen).toBeGreaterThan(4);
    await settled();
    if (slug === 'radio') {
      await group
        .getByText('Runs one you have built')
        .evaluate((el) => (el.firstChild!.nodeValue = 'Runs one you have built. '.repeat(12)));
      await settled();
      return;
    }
    const width = await group.evaluate((el) => el.getBoundingClientRect().width);
    await figure.getByRole('button', { name: 'Add' }).click();
    await expect(group.getByRole('radio')).toHaveCount(4);
    await settled();
    await figure.getByRole('button', { name: 'Remove' }).click();
    await expect(group.getByRole('radio')).toHaveCount(3);
    await settled();
    await group
      .getByText('Month')
      .evaluate((el) => (el.firstChild!.nodeValue = 'Month to date so far'));
    await settled();
    expect(await group.evaluate((el) => el.getBoundingClientRect().width)).toBe(width);
  });
}

test('Icon buttons stay inside a row and a toolbar', async ({ warmPage: page }) => {
  await gotoDocs(page, '/components/forms/icon-button');
  const overhang = (label: string) =>
    state(page, label).evaluate((figure) => {
      const buttons = [...figure.querySelectorAll<HTMLElement>('.button')];
      const row = figure.querySelector<HTMLElement>('.flex.gap-1')!.getBoundingClientRect();
      const styles = [buttons[0], buttons.at(-1)!].map((each) => getComputedStyle(each));
      return {
        out: Math.round(row.left - buttons[0].getBoundingClientRect().left),
        margins: [styles[0].marginLeft, styles[1].marginRight]
      };
    });
  for (const label of ['Row', 'In a toolbar', 'In a toolbar, no tooltips'])
    expect(await overhang(label), label).toEqual({ out: 0, margins: ['0px', '0px'] });
});

const drawn = (el: Element) => {
  const style = getComputedStyle(el);
  const box = el.getBoundingClientRect();
  const scale = parseFloat(style.getPropertyValue('--corner-scale')) || 1;
  return {
    height: box.height,
    width: box.width,
    padding: style.padding,
    weight: style.fontWeight,
    radius: Math.round((parseFloat(style.borderTopLeftRadius) / scale) * 10) / 10,
    shadow: style.boxShadow.replace(/(oklab|oklch|rgba?|color)\([^)]*\) /g, ''),
    image: style.backgroundImage,
    opacity: style.opacity,
    corner: (style as CSSStyleDeclaration & { cornerShape?: string }).cornerShape ?? '',
    outline: style.outlineStyle === 'none' ? 0 : parseFloat(style.outlineWidth)
  };
};

const RAISED = '0px 0px 0px 1px, 0px 1px 2px 0px';
const KNOB = '0px 1px 2px 0px, 0px 2px 6px 0px';
const MARK = '0px 0px 0px 0.5px inset, 0px 1px 0px 0px inset, 0px 1px 2px 0px';
const SQUIRCLE = 'superellipse(1.8)';
const ROUND = 'superellipse(1)';

const MAIN: [string, string | null, string, Partial<ReturnType<typeof drawn>>][] = [
  [
    'button',
    null,
    '.button--primary.ui-control--md:not(.button--icon)',
    { height: 32, padding: '0px 13px', weight: '550', shadow: '0px 1px 2px 0px' }
  ],
  [
    'button',
    'Small',
    '.button:not(.button--icon)',
    { height: 28, padding: '0px 10px', weight: '550' }
  ],
  [
    'button',
    'Large',
    '.button:not(.button--icon)',
    { height: 40, padding: '0px 18px', weight: '550' }
  ],
  ['icon-button', 'Small', '.button--icon', { height: 28, width: 28, radius: 8 }],
  ['icon-button', null, '.button--icon.ui-control--md', { height: 32, width: 32, radius: 10 }],
  ['icon-button', 'Large', '.button--icon', { height: 40, width: 40, radius: 12 }],
  ['icon-button', 'Capsule', '.button--capsule', { height: 32, width: 32 }],
  ['button', 'Disabled', '.button', { opacity: '0.4' }],
  ['button', 'Loading', '.button', { opacity: '0.75' }],
  [
    'input',
    'Empty',
    '.control',
    { height: 32, padding: '0px 11px', weight: '450', radius: 10, corner: SQUIRCLE, opacity: '1' }
  ],
  ['input', 'Disabled', '.control', { opacity: '0.5', corner: SQUIRCLE }],
  ['input', 'Small', '.control', { height: 28, padding: '0px 11px', radius: 8, corner: SQUIRCLE }],
  ['input', 'Large', '.control', { height: 36, padding: '0px 12px' }],
  [
    'textarea',
    'Empty',
    '.area',
    { padding: '6px 11px', weight: '450', radius: 10, corner: SQUIRCLE }
  ],
  ['textarea', 'Disabled', '.area', { opacity: '0.5', corner: SQUIRCLE }],
  ['textarea', 'Small', '.area', { radius: 8, corner: SQUIRCLE }],
  ['field', 'Label', 'label', { height: 18, weight: '550' }],
  ['kbd', 'One key', '.kbd', { height: 20, padding: '0px 6px', weight: '550', shadow: RAISED }],
  [
    'select',
    'Default',
    '.trigger',
    { height: 32, padding: '0px 8px 0px 10px', weight: '450', shadow: RAISED }
  ],
  ['select', 'Disabled', '.trigger', { opacity: '0.5' }],
  ['select', 'Block', '.trigger', { radius: 10, corner: SQUIRCLE }],
  ['select', 'Small, block', '.trigger', { height: 28, radius: 8, corner: SQUIRCLE }],
  ['select', 'Empty', '.trigger', { corner: ROUND }],
  ['segmented-control', 'Default', '.seg', { height: 32, padding: '2px', shadow: 'none' }],
  ['segmented-control', 'Default', '.opt--active', { weight: '550', opacity: '1' }],
  ['segmented-control', 'Disabled', '.seg', { opacity: '0.5' }],
  [
    'segmented-control',
    'Options disabled',
    '.opt[aria-disabled="true"], .opt:disabled',
    { opacity: '0.4' }
  ],
  ['segmented-control', 'Icons only', '.opt--active', { weight: '550' }],
  ['segmented-control', 'Default', '.seg .thumb', { height: 28, shadow: KNOB, image: 'none' }],
  ['checkbox', 'Default', '.native', { height: 16, width: 16, radius: 5 }],
  ['checkbox', 'Checked', '.native', { height: 16, width: 16, shadow: MARK }],
  ['radio', 'Default', '.opt--on .dot', { height: 16, width: 16, shadow: MARK }],
  ['switch', 'Off', '.switch', { height: 22, width: 36, shadow: 'none', image: 'none' }],
  ['switch', 'Off', '.switch .thumb', { height: 18, width: 18, shadow: KNOB, image: 'none' }],
  ['toggle-row', 'On', '.switch', { height: 22, width: 36, shadow: 'none', image: 'none' }],
  ['toggle-row', 'Disabled', '.row', { opacity: '0.6' }],
  ['toggle-row', 'On', '.switch .thumb', { height: 18, width: 18, shadow: KNOB, image: 'none' }],
  ['file-picker', 'One file', '.button', { height: 32, weight: '550' }]
];

test("Every control has main's size, padding, weight and depth", async ({ warmPage: page }) => {
  let slug = '';
  for (const [next, label, selector, expected] of MAIN) {
    if (next !== slug) await gotoDocs(page, `/components/forms/${(slug = next)}`);
    const root = label ? state(page, label).first() : page.locator('main');
    const found = await root.locator(selector).first().evaluate(drawn);
    expect(found, `${slug}: ${label ?? ''} ${selector}`).toMatchObject(expected);
  }
});

test('A hovered input keeps its edge and changes its fill', async ({ warmPage: page }) => {
  await gotoDocs(page, '/components/forms/input');
  const field = state(page, 'Empty').first().locator('.control').first();
  const look = () =>
    field.evaluate((el) => {
      const style = getComputedStyle(el);
      return { edge: style.boxShadow, fill: style.backgroundColor };
    });
  const rest = await look();
  await field.hover();
  await expect.poll(async () => (await look()).fill).not.toBe(rest.fill);
  await page.waitForTimeout(300);
  const hovered = await look();
  expect(hovered.edge).toBe(rest.edge);
  expect(hovered.fill).not.toBe(rest.fill);
});

test("An icons-only segmented control has main's raised thumb and text-coloured glyph", async ({
  warmPage: page
}) => {
  await gotoDocs(page, '/components/forms/segmented-control');
  const look = (label: string) =>
    state(page, label)
      .first()
      .locator('.seg')
      .first()
      .evaluate((seg) => ({
        thumb: getComputedStyle(seg.querySelector('.thumb')!).backgroundColor,
        ink: getComputedStyle(seg.querySelector('.opt--active')!).color
      }));
  const [plain, icons] = [await look('Default'), await look('Icons only')];
  expect(icons.thumb).toBe(plain.thumb);
  expect(icons.ink).toBe(plain.ink);
});

test("A checked box and a picked radio share main's accent fill", async ({ warmPage: page }) => {
  await gotoDocs(page, '/components/forms/checkbox');
  const fill = (el: Element) => {
    const probe = document.createElement('i');
    probe.style.color = 'var(--accent)';
    el.parentElement!.append(probe);
    const accent = getComputedStyle(probe).color;
    probe.remove();
    return { fill: getComputedStyle(el).backgroundColor, accent };
  };
  const box = await state(page, 'Checked').first().locator('.native').first().evaluate(fill);
  expect(box.fill).toBe(box.accent);
  await gotoDocs(page, '/components/forms/radio');
  const dot = await state(page, 'Default').first().locator('.opt--on .dot').first().evaluate(fill);
  expect(dot.fill).toBe(dot.accent);
});

test('A keycap inside a button is a flat tint, so a focused button shows one edge', async ({
  warmPage: page
}) => {
  await gotoDocs(page, '/components/forms/button');
  const keys = page.locator('main button.button .kbd');
  expect(await keys.count()).toBeGreaterThan(0);
  for (const key of await keys.all()) {
    const { shadow } = await key.evaluate(drawn);
    expect(shadow).toBe('none');
    expect(await key.evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe(
      'rgba(0, 0, 0, 0)'
    );
  }
});

test('A select swaps its raised edge for the ring, with and without an error', async ({
  warmPage: page
}) => {
  await gotoDocs(page, '/components/forms/select');
  for (const [label, rest] of [
    ['Default', RAISED],
    ['Invalid, in a Field with an error', '0px 0px 0px 1px inset']
  ] as const) {
    const trigger = state(page, label).first().locator('.trigger').first();
    expect(await trigger.evaluate(drawn), label).toMatchObject({ shadow: rest, outline: 0 });
    await trigger.focus();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');
    await expect(trigger).toBeFocused();
    await expect
      .poll(() => trigger.evaluate(drawn), label)
      .toMatchObject({ shadow: 'none', outline: 2 });
    await trigger.evaluate((el: HTMLElement) => el.blur());
    await expect
      .poll(() => trigger.evaluate(drawn), label)
      .toMatchObject({ shadow: rest, outline: 0 });
  }
});

test.describe('Select on touch', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test('opens on a tap and not on a drag', async ({ page }) => {
    await gotoDocs(page, '/components/forms/select');
    const select = zones(page);
    await select.scrollIntoViewIfNeeded();
    await page.evaluate(() => {
      const seen: [string, boolean][] = [];
      Object.assign(window, { seen });
      window.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
      for (const type of ['touchend', 'mousedown'])
        window.addEventListener(type, (e) =>
          seen.push([type, e.defaultPrevented || !e.cancelable])
        );
    });
    const seen = () =>
      page.evaluate(() => (window as unknown as { seen: [string, boolean][] }).seen);
    const { x, y, width, height } = (await select.boundingBox())!;
    const from = { x: x + width / 2, y: y + height / 2, id: 1 };
    const session = await page.context().newCDPSession(page);
    const send = (type: string, ...touchPoints: { x: number; y: number; id: number }[]) =>
      session.send('Input.dispatchTouchEvent', { type: type as 'touchStart', touchPoints });
    const list = page.getByRole('listbox');

    await send('touchStart', from);
    for (const by of [8, 20, 40, 60]) await send('touchMove', { ...from, x: from.x + by });
    await send('touchEnd');
    await page.waitForTimeout(300);
    await expect(list).toHaveCount(0);

    await send('touchStart', from);
    await send('touchStart', from, { ...from, x: from.x + 30, id: 2 });
    await send('touchEnd');
    await page.waitForTimeout(300);
    await expect(list).toHaveCount(0);

    await send('touchStart', from);
    await send('touchCancel');
    await page.waitForTimeout(300);
    await expect(list).toHaveCount(0);

    await send('touchStart', from);
    await send('touchMove', { ...from, x: from.x + 3 });
    await send('touchEnd');
    await expect(list).toBeVisible();
    expect((await seen()).filter(([, held]) => !held)).toEqual([]);
    expect((await seen()).length).toBeGreaterThan(1);
    await rows(page, { name: 'West wing' }).tap();
    await expect(select).toHaveValue('west');
  });
});
