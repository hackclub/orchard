import { expect, type Locator, type Page } from '@playwright/test';
import { bothThemes, everyMode, expectNoOverflow, gotoDocs, setScheme, test } from '../e2e/helpers';

const RECENT = 'orchard-ui:recent-colors';
const state = (page: Page, label: string) =>
  page
    .getByRole('figure')
    .filter({ has: page.locator('figcaption', { hasText: new RegExp(`^${label}$`) }) });

async function open(page: Page) {
  await gotoDocs(page, '/components/settings/color-picker');
  const button = page
    .getByRole('region', { name: 'Preview', exact: true })
    .getByRole('button', { name: /^Accent, / });
  await button.click();
  const panel = page.getByRole('dialog', { name: 'Accent' });
  await expect(panel).toBeVisible();
  return { button, panel, hex: panel.getByRole('textbox', { name: 'Accent hex' }) };
}

const ratio = async (panel: Locator) =>
  Number.parseFloat((await panel.locator('.ratio').innerText()).replace(/[^\d.:]/g, ''));

test(
  'Opens inside the window, and Escape gives focus back',
  everyMode,
  async ({ warmPage: page }) => {
    const { button, panel } = await open(page);
    await expect
      .poll(async () => {
        const box = (await panel.boundingBox())!;
        const { width, height } = page.viewportSize()!;
        return (
          box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= height
        );
      })
      .toBe(true);
    await expect(() => expectNoOverflow(page)).toPass({ timeout: 3000 });
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    await expect(button).toBeFocused();
  }
);

test('Dragging the area changes the color all the way', async ({ warmPage: page }) => {
  const { button, panel, hex } = await open(page);
  const area = panel.locator('.area');
  await expect
    .poll(() =>
      area.evaluate((el) => el.getBoundingClientRect().width - (el as HTMLElement).offsetWidth)
    )
    .toBeCloseTo(0, 1);
  const box = (await area.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width + 40, box.y - 40, { steps: 6 });
  await expect(hex).toHaveValue('#002dff');
  await page.mouse.move(box.x - 40, box.y + box.height + 40, { steps: 6 });
  await expect(hex).toHaveValue('#000000');
  await page.mouse.move(box.x - 40, box.y - 40, { steps: 6 });
  await page.mouse.up();
  await expect(hex).toHaveValue('#ffffff');
  await expect(button).toHaveAccessibleName('Accent, #ffffff');
});

test('Arrow keys move every thumb, and Shift moves them further', async ({ warmPage: page }) => {
  const { panel, hex } = await open(page);
  const thumb = panel.getByRole('slider', { name: 'Accent saturation and brightness' });
  const said = () => thumb.getAttribute('aria-valuetext');
  await thumb.focus();
  const start = await said();
  await page.keyboard.press('ArrowLeft');
  const one = await said();
  expect(one).not.toBe(start);
  await page.keyboard.press('Shift+ArrowDown');
  expect(await said()).not.toBe(one);
  const before = await hex.inputValue();
  const hue = panel.getByRole('slider', { name: 'Accent hue' });
  await hue.focus();
  const at = Number(await hue.getAttribute('aria-valuenow'));
  await page.keyboard.press('ArrowRight');
  await expect(hue).toHaveAttribute('aria-valuenow', String(at + 1));
  await page.keyboard.press('Shift+ArrowRight');
  await expect(hue).toHaveAttribute('aria-valuenow', String(at + 11));
  await expect(hex).not.toHaveValue(before);
});

test('Hex and numbers agree, and a wrong hex goes away', async ({ warmPage: page }) => {
  const { panel, hex } = await open(page);
  await hex.fill('33d6a6');
  await expect(panel.getByRole('textbox', { name: 'Red' })).toHaveValue('51');
  await hex.fill('#zz');
  await expect(hex).toHaveAttribute('aria-invalid', 'true');
  await page.keyboard.press('Tab');
  await expect(hex).toHaveValue('#33d6a6');
  await panel.getByText('HSL', { exact: true }).click();
  await expect(panel.getByRole('textbox', { name: 'Hue' })).toHaveValue('162');
  await panel.getByRole('textbox', { name: 'Lightness' }).fill('0');
  await expect(hex).toHaveValue('#000000');
  await panel.getByRole('textbox', { name: 'Lightness' }).press('Shift+ArrowUp');
  await expect(panel.getByRole('textbox', { name: 'Lightness' })).toHaveValue('10');
  await expect(panel.getByRole('textbox', { name: 'Saturation' })).toHaveValue('67');
});

test('A hue typed on grey and a saturation typed on black stay', async ({ warmPage: page }) => {
  const { panel, hex } = await open(page);
  await hex.fill('#808080');
  await panel.getByText('OKLCH', { exact: true }).click();
  const hue = panel.getByRole('textbox', { name: 'Hue' });
  await hue.fill('200');
  await hue.press('Tab');
  await expect(hue).toHaveValue('200');
  await panel.getByRole('textbox', { name: 'Chroma' }).fill('0.08');
  await expect(hue).toHaveValue('200');
  await expect(hex).toHaveValue(/^#[0-4]/);
  await hex.fill('#000000');
  await panel.getByText('HSL', { exact: true }).click();
  const saturation = panel.getByRole('textbox', { name: 'Saturation' });
  await saturation.fill('80');
  await saturation.press('Tab');
  await expect(saturation).toHaveValue('80');
  await panel.getByRole('textbox', { name: 'Lightness' }).fill('50');
  await expect(saturation).toHaveValue('80');
});

test('The contrast follows the theme, open or closed', async ({ warmPage: page }) => {
  const { panel, button } = await open(page);
  const ground = panel.locator('.sample');
  const light = await ground.evaluate((el) => getComputedStyle(el).backgroundColor);
  const first = await ratio(panel);
  await setScheme(page, 'dark');
  await expect(ground).not.toHaveCSS('background-color', light);
  await expect.poll(() => ratio(panel)).not.toBe(first);
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await setScheme(page, 'light');
  await button.click();
  await expect(ground).toHaveCSS('background-color', light);
  await expect.poll(() => ratio(panel)).toBe(first);
  await setScheme(page, 'light');
});

test('Swatches apply, and what was picked is offered next time', async ({ warmPage: page }) => {
  const { panel, hex, button } = await open(page);
  await expect(panel.getByText('Recent')).toHaveCount(0);
  await panel.getByRole('radio', { name: 'Green' }).click();
  await expect(hex).not.toHaveValue('#4f6bed');
  await hex.fill('#123456');
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await button.click();
  await expect(panel.getByRole('radio', { name: '#123456' })).toBeVisible();
  expect(await page.evaluate((key) => localStorage.getItem(key), RECENT)).toBe('["#123456"]');
});

test('The page can change the color while the picker is open', async ({ warmPage: page }) => {
  await gotoDocs(page, '/components/settings/color-picker');
  await state(page, 'Button').getByRole('button').click();
  const hex = page
    .getByRole('dialog', { name: 'Accent' })
    .getByRole('textbox', { name: 'Accent hex' });
  await expect(hex).toHaveValue('#4f6bed');
  await state(page, 'In the page')
    .getByRole('textbox', { name: 'Accent hex' })
    .evaluate((el: HTMLInputElement) => {
      el.value = '#abcdef';
      el.dispatchEvent(new Event('input', { bubbles: true }));
    });
  await expect(hex).toHaveValue('#abcdef');
});

test('Opacity adds two digits and drops them when full', async ({ warmPage: page }) => {
  await gotoDocs(page, '/components/settings/color-picker');
  const panel = state(page, 'Opacity');
  const hex = panel.getByRole('textbox', { name: 'Overlay hex' });
  const opacity = panel.getByRole('slider', { name: 'Overlay opacity' });
  await expect(hex).toHaveValue('#1476dd99');
  expect(await hex.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await opacity.focus();
  await page.keyboard.press('End');
  await expect(hex).toHaveValue('#1476dd');
  await page.keyboard.press('Home');
  await expect(hex).toHaveValue('#1476dd00');
});

for (const has of [true, false])
  test(`The eyedropper is ${has ? 'there' : 'gone'} when the browser ${has ? 'has' : 'lacks'} one`, async ({
    page
  }) => {
    await page.addInitScript((present) => {
      const host = window as { EyeDropper?: unknown };
      if (!present) delete host.EyeDropper;
      else
        host.EyeDropper = class {
          open = () => Promise.resolve({ sRGBHex: '#FF8C37' });
        };
    }, has);
    const { panel, hex } = await open(page);
    const dropper = panel.getByRole('button', { name: 'Pick a color from the screen' });
    await expect(dropper).toHaveCount(has ? 1 : 0);
    if (!has) return;
    await dropper.click();
    await expect(hex).toHaveValue('#ff8c37');
  });

test('Opens at once with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const { panel } = await open(page);
  const moved = await panel.evaluate(
    (el) =>
      el
        .getAnimations()
        .filter((one) => Number(one.effect?.getComputedTiming().duration ?? 0) > 200).length
  );
  expect(moved).toBe(0);
});

const GLASS = {
  'background-color': 'var(--material-glass-bg)',
  'backdrop-filter': 'var(--material-glass-filter)',
  'box-shadow':
    'inset 0 0.5px 0 color-mix(in oklab, var(--on-solid) 14%, transparent), var(--shadow-floating)',
  'border-top-width': '0px',
  color: 'var(--text-default)',
  'padding-top': '0.75rem',
  'padding-right': '0.75rem',
  'padding-bottom': '0.75rem',
  'padding-left': '0.75rem'
};

async function expectGlass(panel: Locator) {
  await expect.poll(() => panel.evaluate((el) => el.getAnimations().length)).toBe(0);
  const { got, expected } = await panel.evaluate((node, want) => {
    const probe = document.createElement('div');
    for (const [name, value] of Object.entries(want)) probe.style.setProperty(name, value);
    probe.style.position = 'fixed';
    probe.style.visibility = 'hidden';
    node.parentElement!.append(probe);
    const drawn = getComputedStyle(node);
    const wanted = getComputedStyle(probe);
    const got: Record<string, string> = {};
    const expected: Record<string, string> = {};
    for (const name of Object.keys(want)) {
      got[name] = drawn.getPropertyValue(name).replaceAll(' none', ' 0');
      expected[name] = wanted.getPropertyValue(name).replaceAll(' none', ' 0');
    }
    probe.remove();
    return { got, expected };
  }, GLASS);
  expect(got).toEqual(expected);
  expect(await panel.getAttribute('data-material')).toBe('regular');
}

test("The color panel is main's popover glass", bothThemes, async ({ warmPage: page }) => {
  const { panel } = await open(page);
  expect(await panel.evaluate((el) => el.matches('.ui-popover'))).toBe(true);
  await expectGlass(panel);
});

test("The calendar is main's popover glass", bothThemes, async ({ warmPage: page }) => {
  await gotoDocs(page, '/components/forms/input');
  const box = page
    .locator('figure')
    .filter({ has: page.locator('figcaption', { hasText: /^Date and time$/ }) });
  await box.getByRole('button', { name: 'Open calendar' }).click();
  const calendar = page.getByRole('dialog', { name: 'Calendar' });
  await expect(calendar).toBeVisible();
  expect(await calendar.evaluate((el) => el.matches('.ui-popover'))).toBe(true);
  await expectGlass(calendar);
});
