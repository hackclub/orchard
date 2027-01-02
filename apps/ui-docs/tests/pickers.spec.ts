import { expect, type Locator, type Page } from '@playwright/test';
import {
  bothThemes,
  everyMode,
  expectAllFocusable,
  expectFocusTrap,
  expectNoOverflow,
  gotoDocs,
  test
} from '../e2e/helpers';

const PAGES = [
  'access-menu',
  'combobox',
  'command-menu',
  'liquid-new-button',
  'multi-select',
  'search-field',
  'search-picker',
  'tag-input'
];

const at = (name: string) => `/components/pickers/${name}`;
const bottomOf = async (panel: Locator) => {
  const { y, height } = (await panel.boundingBox())!;
  return Math.round(y + height);
};
const button = (page: Page, name: string) =>
  page.getByRole('main').getByRole('button', { name, exact: true });

for (const name of PAGES) {
  test(`${name} page fits and every control takes focus`, everyMode, async ({ warmPage: page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await gotoDocs(page, at(name));
    await expectNoOverflow(page);
    await expectAllFocusable(page, page.getByRole('main'));
    expect(errors).toEqual([]);
  });
}

test('access menu traps focus and gives it back', async ({ warmPage: page }) => {
  await gotoDocs(page, at('access-menu'));
  await expectFocusTrap(page, {
    opener: button(page, 'Slow projects'),
    dialog: page.getByRole('menu', { name: 'Slow projects' })
  });
});

test('access menu revokes with the keyboard and keeps focus', async ({ warmPage: page }) => {
  await gotoDocs(page, at('access-menu'));
  const opener = button(page, '24 sites');
  await opener.focus();
  await page.keyboard.press('Enter');
  const menu = page.getByRole('menu', { name: 'Many sites' });
  await expect(menu.getByRole('menuitem').first()).toBeFocused();
  await menu.getByRole('textbox', { name: 'Search sites' }).focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  const revoke = menu.getByRole('menuitem', { name: /^Revoke / });
  await expect(revoke.first()).toBeFocused();
  const next = await revoke.nth(1).getAttribute('aria-label');
  await page.keyboard.press('Enter');
  await expect(revoke).toHaveCount(23);
  await expect(menu.getByRole('menuitem', { name: next!, exact: true })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(button(page, '23 sites')).toBeFocused();
});

test('access menu leaves focus where someone put it while it opens', async ({ warmPage: page }) => {
  await gotoDocs(page, at('access-menu'));
  await button(page, '24 sites').evaluate((opener: HTMLElement) => {
    const later = window.setTimeout;
    window.setTimeout = ((run: () => void, ms?: number) =>
      later(run, ms || 200)) as typeof window.setTimeout;
    opener.click();
  });
  const search = page
    .getByRole('menu', { name: 'Many sites' })
    .getByRole('textbox', { name: 'Search sites' });
  await search.focus();
  await page.waitForTimeout(500);
  await expect(search).toBeFocused();
});

test('access menu search clears before the menu closes', async ({ warmPage: page }) => {
  await gotoDocs(page, at('access-menu'));
  await button(page, '24 sites').click();
  const menu = page.getByRole('menu', { name: 'Many sites' });
  const search = menu.getByRole('textbox', { name: 'Search sites' });
  await expect(menu).toBeFocused();
  await search.fill('greenhouse');
  await expect(menu).toContainText('Nothing found for “greenhouse”');
  await page.keyboard.press('Escape');
  await expect(search).toHaveValue('');
  await expect(menu).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(button(page, '24 sites')).toBeFocused();
});

test('access menu keeps its search and focus inside what was found', async ({ warmPage: page }) => {
  await gotoDocs(page, at('access-menu'));
  await button(page, '8 projects').click();
  const menu = page.getByRole('menu', { name: 'Kept projects' });
  const search = menu.getByRole('textbox', { name: 'Search projects' });
  const revoke = menu.getByRole('menuitem', { name: /^Revoke / });
  const focused = (name: string) =>
    expect(menu.getByRole('menuitem', { name: `Revoke ${name}` })).toBeFocused();
  await expect(menu).toBeFocused();
  await search.fill('st');
  await expect(revoke).toHaveCount(3);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await focused('Staff rota');
  await page.keyboard.press('Enter');
  await focused('Stock count');
  await expect(search).toHaveValue('st');
  await expect(revoke).toHaveCount(2);
  await page.keyboard.press('Enter');
  await focused('Storefront');
  await page.keyboard.press('Enter');
  await expect(search).toBeFocused();
  await expect(menu).toContainText('Nothing found for “st”');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await button(page, '5 projects').click();
  await expect(revoke).toHaveCount(5);
  await expect(search).toHaveCount(0);
});

test.describe('on touch', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test('access menu shows a full size Revoke in every row', async ({ page }) => {
    await gotoDocs(page, at('access-menu'));
    await button(page, 'Long names').tap();
    const menu = page.getByRole('menu', { name: 'Long projects' });
    await expect(menu).toBeInViewport({ ratio: 0.99 });
    const revoke = menu.getByRole('menuitem', { name: /^Revoke / });
    const count = await revoke.count();
    for (const each of await revoke.all()) {
      await expect
        .poll(async () => (await each.boundingBox())!.height)
        .toBeGreaterThanOrEqual(43.99);
      expect((await each.boundingBox())!.width).toBeGreaterThanOrEqual(44);
    }
    await revoke.first().tap();
    await expect(revoke).toHaveCount(count - 1);
  });

  test('multi select opens as a sheet from the bottom', async ({ page }) => {
    await gotoDocs(page, at('multi-select'));
    const opener = page.getByRole('button', { name: /^Alerts for: / });
    const sheet = page.getByRole('dialog', { name: 'Alerts for' });
    const options = sheet.getByRole('option');
    const search = sheet.getByRole('combobox', { name: 'Search' });
    await opener.tap();
    await expect(search).toBeFocused();
    await expect.poll(async () => bottomOf(sheet)).toBe(844);
    await options.nth(0).tap();
    await options.nth(2).tap();
    await expect(sheet.getByRole('option', { selected: true })).toHaveCount(2);
    for (const each of await options.all())
      expect((await each.boundingBox())!.height).toBeGreaterThanOrEqual(43.99);
    const { y } = (await search.boundingBox())!;
    await search.fill('greenhouse');
    await expect(options).toHaveCount(0);
    expect((await search.boundingBox())!.y).toBe(y);
    await page.keyboard.press('Escape');
    await expect(options).toHaveCount(10);
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    await expect(opener).toBeFocused();
    await expect(opener).toHaveAccessibleName('Alerts for: storefront, delivery-api');
    await opener.tap();
    await search.fill('stock');
    await sheet.getByRole('button', { name: 'Close' }).tap();
    await expect(sheet).toBeHidden();
    await opener.tap();
    await expect(search).toHaveValue('');
  });
});

test('multi select keeps the highlight and names when a server answers', async ({
  warmPage: page
}) => {
  await gotoDocs(page, at('multi-select'));
  const opener = page.getByRole('button', { name: /^Approvers: / });
  await expect(opener).toHaveAccessibleName('Approvers: Priya Raman');
  await opener.click();
  const options = page.getByRole('listbox', { name: 'Approvers' }).getByRole('option');
  const active = page.locator('[role="option"][data-highlighted]').filter({ visible: true });
  await expect(options).toHaveCount(3);
  await expect(page.getByRole('combobox', { name: 'Search people' })).toBeFocused();
  await page.keyboard.type('n');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await expect(active).toContainText('Ansel Okafor');
  await expect(options.nth(1)).toContainText('Ansel Okafor');
  await expect(active).toContainText('Ansel Okafor');
  await page.keyboard.press('Enter');
  await expect(opener).toHaveAccessibleName('Approvers: Priya Raman, Ansel Okafor');
  await page.keyboard.press('Escape');
  await page.keyboard.type('jo');
  await expect(options).toHaveCount(1);
  await expect(opener).toHaveAccessibleName('Approvers: Priya Raman, Ansel Okafor');
});

test('a list takes focus in the same step it opens', async ({ warmPage: page }) => {
  await gotoDocs(page, at('multi-select'));
  const landed = await page.getByRole('button', { name: /^Approvers: / }).evaluate(async (el) => {
    (el as HTMLElement).click();
    await Promise.resolve();
    return document.activeElement?.getAttribute('placeholder');
  });
  expect(landed).toBe('Search people');
});

test('multi select ticks many without closing', async ({ warmPage: page }) => {
  await gotoDocs(page, at('multi-select'));
  const opener = page.getByRole('button', { name: /^Alerts for: / });
  await opener.focus();
  await page.keyboard.press('Enter');
  const list = page.getByRole('listbox', { name: 'Alerts for' });
  await expect(page.getByRole('combobox', { name: 'Search' })).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(list.getByRole('option', { selected: true })).toHaveCount(2);
  await expect(opener).toContainText('storefront, menu-planner');
  await page.keyboard.press('Enter');
  await expect(list.getByRole('option', { selected: true })).toHaveCount(1);
  await page.keyboard.type('greenhouse');
  await expect(list.getByRole('option')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(list.getByRole('option')).toHaveCount(10);
  await page.keyboard.press('Escape');
  await expect(list).toBeHidden();
  await expect(opener).toBeFocused();
});

test('search picker picks the first match and gives focus back', async ({ warmPage: page }) => {
  await gotoDocs(page, at('search-picker'));
  const opener = page.getByRole('main').locator('button[aria-haspopup]').first();
  await opener.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('combobox').last()).toBeFocused();
  await page.keyboard.type('stock');
  await page.keyboard.press('Enter');
  await expect(opener).toContainText('stock-sync');
  await expect(opener).toBeFocused();
});

test('combobox picks with the keyboard', async ({ warmPage: page }) => {
  await gotoDocs(page, at('combobox'));
  const field = page.getByRole('combobox', { name: 'Archive' });
  await field.fill('greenhouse');
  await expect(page.getByText('No matches for “greenhouse”')).toBeVisible();
  await field.fill('stock');
  await page.keyboard.press('Enter');
  await expect(field).toHaveValue('stock-sync');
});

test('tag input adds, removes and clears', async ({ warmPage: page }) => {
  await gotoDocs(page, at('tag-input'));
  const field = page.getByRole('textbox', { name: 'Labels', exact: true });
  await field.focus();
  await page.keyboard.type('web,kitchen ');
  const remove = page.getByRole('button', { name: /^Remove (web|kitchen)$/ });
  const before = await remove.count();
  await page.keyboard.press('Backspace');
  await expect(remove).toHaveCount(before - 1);
  await page.keyboard.type('half');
  await page.keyboard.press('Escape');
  await expect(field).toHaveValue('');
});

test('new button moves with the arrow keys and gives focus back', async ({ warmPage: page }) => {
  await gotoDocs(page, at('liquid-new-button'));
  const opener = button(page, 'Create');
  await opener.focus();
  await page.keyboard.press('Enter');
  const rows = page.getByRole('menu', { name: 'Create' }).getByRole('menuitem');
  await expect(rows.first()).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(rows.nth(1)).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(rows).toHaveCount(0);
  await expect(opener).toBeFocused();
});

test('tag input waits for a composed word to be confirmed', async ({ warmPage: page }) => {
  await gotoDocs(page, at('tag-input'));
  const field = page.getByRole('textbox', { name: 'Labels', exact: true });
  await field.fill('kit');
  for (const key of ['Enter', ' '])
    await field.dispatchEvent('keydown', { key, isComposing: true, bubbles: true });
  await expect(field).toHaveValue('kit');
  await page.keyboard.press('Enter');
  await expect(field).toHaveValue('');
});

test('new button grows when items arrive while it is open', async ({ warmPage: page }) => {
  await gotoDocs(page, at('liquid-new-button'));
  await button(page, 'Invite').click();
  const menu = page.getByRole('menu', { name: 'Invite' });
  await expect(menu).toContainText('Loading');
  const rows = menu.getByRole('menuitem');
  await expect(rows).toHaveCount(4);
  await expect
    .poll(() =>
      menu.evaluate((el) => /inset\(([^)]*?) round/.exec(getComputedStyle(el).clipPath)?.[1])
    )
    .toMatch(/^0px( 0px)*$/);
  const spare = () =>
    menu.evaluate((el) => {
      const drawn = [...el.parentElement!.querySelectorAll('svg > .shape')].map(
        (shape) => shape.getBoundingClientRect().bottom
      );
      return Math.max(...drawn) - el.getBoundingClientRect().bottom;
    });
  await expect.poll(async () => Math.abs(await spare())).toBeLessThan(1);
  for (const row of await rows.all()) await row.click({ trial: true });
  await rows.last().click();
  await expect(menu).toBeHidden();
});

for (const [name, opener] of [
  ['search-picker', '.trigger'],
  ['multi-select', '.trigger'],
  ['combobox', '.control']
] as const)
  test(`${name} list has concentric corners and grows from its trigger`, async ({
    warmPage: page
  }) => {
    await gotoDocs(page, at(name));
    const look = await page
      .getByRole('main')
      .locator(opener)
      .first()
      .evaluate(async (trigger: HTMLElement) => {
        const seen: { scale: number; gap: number }[] = [];
        trigger.scrollIntoView({ block: 'center' });
        trigger.focus();
        trigger.click();
        let list: HTMLElement | null = null;
        for (let i = 0; i < 50; i++) {
          await new Promise(requestAnimationFrame);
          list = document.querySelector<HTMLElement>('.ui-list:popover-open');
          if (!list) continue;
          const { scale } = getComputedStyle(list);
          seen.push({
            scale: scale === 'none' ? 1 : parseFloat(scale.split(' ').at(-1)!),
            gap: list.getBoundingClientRect().top - trigger.getBoundingClientRect().bottom
          });
        }
        const radius = (el: Element) => parseFloat(getComputedStyle(el).borderTopLeftRadius);
        const style = getComputedStyle(list!);
        return {
          seen,
          list: radius(list!),
          option: radius(list!.querySelector('[role=option]')!),
          pad: parseFloat(style.paddingTop) + parseFloat(style.borderTopWidth),
          scale: parseFloat(style.getPropertyValue('--corner-scale'))
        };
      });
    expect(look.list / look.scale).toBeCloseTo(14, 1);
    expect(look.option).toBeCloseTo(14 - look.pad, 1);
    expect(look.seen[0].scale).toBeLessThan(0.97);
    expect(look.seen[0].gap).toBeGreaterThan(0);
    expect(look.seen[0].gap).toBeLessThan(10);
    expect(Math.abs(look.seen.at(-1)!.gap - 8)).toBeLessThan(2);
    expect(look.seen.at(-1)!.scale).toBeCloseTo(1, 2);
  });

test('a removed tag leaves and the next one slides into its place', async ({ warmPage: page }) => {
  await gotoDocs(page, `${at('tag-input')}?tempo=1.5`);
  const spots = await page
    .getByRole('main')
    .locator('.ui-tags')
    .first()
    .evaluate(async (box) => {
      const [first, second] = box.querySelectorAll<HTMLElement>('.tag');
      const seen: number[] = [second.getBoundingClientRect().left];
      first.querySelector('button')!.click();
      for (let i = 0; i < 60; i++) {
        await new Promise(requestAnimationFrame);
        seen.push(second.getBoundingClientRect().left);
      }
      return { seen, gone: !first.isConnected };
    });
  const from = spots.seen[0];
  const to = spots.seen.at(-1)!;
  expect(from - to).toBeGreaterThan(20);
  expect(spots.seen.filter((x) => x < from - 1 && x > to + 1).length).toBeGreaterThan(3);
  expect(spots.gone).toBe(true);
});

test('typing in a picker filters at once', async ({ warmPage: page }) => {
  await gotoDocs(page, at('search-picker'));
  await page.getByRole('main').locator('.trigger').first().click();
  const list = page.locator('.ui-list:popover-open');
  await expect(list).toBeVisible();
  const left = await list.evaluate(async (panel) => {
    const input = panel.querySelector('input')!;
    input.value = 'zzzz';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise(requestAnimationFrame);
    return panel.querySelectorAll('[role=option]').length;
  });
  expect(left).toBe(0);
});

test(
  'access menu example keeps its button at its own width',
  everyMode,
  async ({ warmPage: page }) => {
    await gotoDocs(page, at('access-menu'));
    const opener = button(page, '3 projects').first();
    const [box, text] = await opener.evaluate((el) => {
      const label = document.createRange();
      label.selectNodeContents(el.querySelector('.label')!);
      return [el.getBoundingClientRect().width, label.getBoundingClientRect().width];
    });
    expect(box - text).toBeLessThan(60);
    await opener.click();
    const menu = page.getByRole('menu', { name: 'Projects Jo Li can open' });
    await expect(menu).toBeInViewport({ ratio: 0.99 });
    const from = (await opener.boundingBox())!;
    const to = (await menu.boundingBox())!;
    expect(to.x).toBeLessThan(from.x + from.width);
    expect(to.x + to.width).toBeGreaterThan(from.x);
  }
);

test('liquid new button answers with tint and keeps its box', async ({ warmPage: page }) => {
  await gotoDocs(page, at('liquid-new-button'));
  const opener = button(page, 'New').first();
  await opener.scrollIntoViewIfNeeded();
  await page.mouse.move(0, 0);
  const look = () =>
    opener.evaluate((el) => {
      const { x, y, width, height } = el.getBoundingClientRect();
      const wash = getComputedStyle(el, '::before');
      const layers = [...el.querySelectorAll('.skin')].map((skin) => getComputedStyle(skin).zIndex);
      return {
        box: [x, y, width, height],
        wash: Number(wash.opacity),
        above: layers.every((layer) => layer === 'auto' && Number(wash.zIndex) > 0)
      };
    });
  const rest = await look();
  expect(rest).toMatchObject({ wash: 0, above: true });
  await opener.hover();
  await page.waitForTimeout(400);
  expect((await look()).box).toEqual(rest.box);
  await page.mouse.down();
  await expect.poll(async () => (await look()).wash).toBe(1);
  await page.waitForTimeout(200);
  expect((await look()).box).toEqual(rest.box);
  await page.mouse.up();
  await expect(opener).toHaveAttribute('aria-expanded', 'true');
  await expect.poll(async () => (await look()).wash).toBe(0);
  await expect
    .poll(() =>
      opener.evaluate((el) => {
        const tab = el.parentElement!.querySelector('svg.canvas > rect')!.getBoundingClientRect();
        const box = el.getBoundingClientRect();
        return Math.max(
          Math.abs(tab.left - box.left),
          Math.abs(tab.top - box.top),
          Math.abs(tab.right - box.right)
        );
      })
    )
    .toBeLessThan(0.5);
});

type Look = Record<string, string>;
const PROPS = [
  'height',
  'width',
  'minHeight',
  'paddingTop',
  'paddingRight',
  'paddingBottom',
  'paddingLeft',
  'marginTop',
  'gap',
  'fontSize',
  'fontWeight',
  'lineHeight',
  'color',
  'backgroundColor',
  'boxShadow',
  'backdropFilter',
  'borderTopLeftRadius',
  'borderTopColor',
  'borderBottomColor',
  'opacity'
];
const look = (target: Locator) =>
  target
    .first()
    .evaluate(
      (el, props) =>
        Object.fromEntries(
          props.map((prop) => [prop, getComputedStyle(el)[prop as keyof CSSStyleDeclaration]])
        ),
      PROPS
    ) as Promise<Look>;
const paint = (page: Page, prop: string, value: string) =>
  page.getByRole('main').evaluate(
    (host, [prop, value]) => {
      const probe = host.appendChild(document.createElement('i'));
      probe.style.setProperty(prop, value);
      const seen = getComputedStyle(probe).getPropertyValue(prop);
      probe.remove();
      return seen;
    },
    [prop, value]
  );
const color = (page: Page, token: string) => paint(page, 'color', `var(${token})`);
const scaleOf = (target: Locator) =>
  target
    .first()
    .evaluate((el) => parseFloat(getComputedStyle(el).getPropertyValue('--corner-scale')) || 1);
const open = (page: Page) => page.locator('.ui-list:popover-open');
const GLASS = 'blur(16px) saturate(1.5)';
const alpha = (fill: string) => {
  const part = /\/\s*([\d.]+)\)$/.exec(fill) ?? /^rgba\(.*,\s*([\d.]+)\)$/.exec(fill);
  return part ? Number(part[1]) : 1;
};
const expectGlass = async (page: Page, panel: Locator) => {
  const drawn = await look(panel);
  const dark = await page.evaluate(() => matchMedia('(prefers-color-scheme: dark)').matches);
  expect(drawn.backdropFilter).toBe(GLASS);
  expect(alpha(drawn.backgroundColor)).toBeCloseTo(dark ? 0.82 : 0.78, 2);
  expect(drawn.backgroundColor).toBe(
    await paint(page, 'background-color', 'var(--material-glass-bg)')
  );
  await expect(panel.first()).toHaveCSS('border-top-width', '0px');
};

test('combobox field and list look like main', async ({ warmPage: page }) => {
  await gotoDocs(page, at('combobox'));
  const main = page.getByRole('main');
  const control = await look(main.locator('.field .control'));
  expect(control).toMatchObject({
    height: '32px',
    fontSize: '14px',
    fontWeight: '450',
    lineHeight: '20px'
  });
  const lead = main.locator('.field .lead');
  expect(await look(lead)).toMatchObject({ color: await color(page, '--text-faint') });
  expect(await look(lead.locator('svg'))).toMatchObject({ width: '14px', height: '14px' });
  const large = main.locator('.field--lg');
  expect(await look(large.locator('.control'))).toMatchObject({ height: '40px', fontSize: '14px' });
  expect(await look(large.locator('.lead svg'))).toMatchObject({ width: '16px' });
  const off = main.locator('.field--disabled');
  expect(await look(off)).toMatchObject({ opacity: '1' });
  expect(await look(off.locator('.end button'))).toMatchObject({
    color: await color(page, '--text-faint')
  });
  const end = main.locator('.field .end button');
  const rest = await look(end);
  expect(rest).toMatchObject({
    width: '24px',
    height: '24px',
    color: await color(page, '--text-faint')
  });
  expect(parseFloat(rest.borderTopLeftRadius)).toBeCloseTo(6 * (await scaleOf(end)), 1);
  expect(await look(end.locator('svg'))).toMatchObject({ width: '14px' });
  await main.getByRole('combobox', { name: 'Member' }).click();
  const list = open(page);
  await expect(list).toBeVisible();
  await expect(list).not.toHaveAttribute('data-material');
  await expectGlass(page, list);
  expect(await look(list)).toMatchObject({
    paddingTop: '6px',
    paddingLeft: '6px',
    boxShadow: await paint(page, 'box-shadow', 'var(--shadow-floating)')
  });
  const rich = await look(list.locator('.ui-dropdown-option--rich'));
  expect(rich).toMatchObject({
    paddingTop: '10px',
    paddingBottom: '10px',
    paddingLeft: '8px',
    gap: '10px',
    fontSize: '14px',
    lineHeight: '20px'
  });
  expect(await look(list.locator('.ui-dropdown-option-main'))).toMatchObject({ gap: '8px' });
  expect(await look(list.locator('.ui-dropdown-option-desc'))).toMatchObject({
    fontSize: '12px',
    lineHeight: '16px',
    color: await color(page, '--material-regular-text-muted')
  });
  await page.keyboard.press('Escape');
  await main.getByRole('combobox', { name: 'Repository' }).first().click();
  const plain = page.locator('.ui-list:popover-open[data-open]');
  await expect(plain).toBeVisible();
  expect(await look(plain.locator('.ui-dropdown-option'))).toMatchObject({
    minHeight: '36px',
    height: '36px',
    paddingTop: '6px',
    paddingRight: '8px',
    paddingBottom: '6px',
    paddingLeft: '8px',
    gap: '10px',
    fontSize: '14px',
    fontWeight: '450'
  });
  expect(await look(plain.locator('.ui-dropdown-option[data-highlighted]'))).toMatchObject({
    backgroundColor: await color(page, '--float-hover')
  });
});

test('search field looks like main', async ({ warmPage: page }) => {
  await gotoDocs(page, at('search-field'));
  const main = page.getByRole('main');
  const field = main.locator('.search--md');
  expect(await look(field)).toMatchObject({ height: '32px', gap: '8px' });
  expect(await look(field.locator('.icon'))).toMatchObject({
    color: await color(page, '--text-muted')
  });
  expect(await look(field.locator('.icon svg'))).toMatchObject({ width: '15px', height: '15px' });
  expect(await look(field.locator('.field'))).toMatchObject({
    fontSize: '14px',
    fontWeight: '450',
    color: await color(page, '--text-default')
  });
  const small = main.locator('.search--sm');
  expect(await look(small)).toMatchObject({ height: '28px' });
  expect(await look(small.locator('.icon svg'))).toMatchObject({ width: '14px' });
  expect(await look(small.locator('.field'))).toMatchObject({ fontSize: '13px' });
  expect(await look(main.locator('.search .kbd'))).toMatchObject({
    fontSize: '11px',
    fontWeight: '550',
    paddingLeft: '6px',
    backgroundColor: await color(page, '--bg-surface'),
    color: await color(page, '--text-muted'),
    boxShadow: await paint(page, 'box-shadow', 'var(--shadow-raised)')
  });
  const clear = main.getByRole('button', { name: 'Clear search' });
  expect(await look(clear)).toMatchObject({
    width: '18px',
    height: '18px',
    backgroundColor: await color(page, '--text-muted'),
    color: await color(page, '--bg-surface')
  });
  expect(await look(clear.locator('svg'))).toMatchObject({ width: '12px' });
  const filled = main.getByRole('searchbox', { name: 'Search projects' });
  await clear.first().click();
  await expect(filled).toHaveValue('');
  await expect(filled).toBeFocused();
});

test('tag input looks like main', async ({ warmPage: page }) => {
  await gotoDocs(page, at('tag-input'));
  const box = page.getByRole('main').locator('.ui-tags:has(.tag)');
  expect(await look(box)).toMatchObject({ minHeight: '32px', gap: '4px' });
  expect(await look(box.locator('.tag'))).toMatchObject({
    height: '24px',
    gap: '2px',
    paddingLeft: '8px',
    paddingRight: '2px',
    fontSize: '13px',
    fontWeight: '450',
    backgroundColor: await color(page, '--bg-raised'),
    boxShadow: await paint(page, 'box-shadow', 'var(--shadow-raised)')
  });
  const remove = box.locator('.tag-remove');
  const shape = await look(remove);
  expect(shape).toMatchObject({
    width: '20px',
    height: '20px',
    color: await color(page, '--text-muted')
  });
  expect(parseFloat(shape.borderTopLeftRadius)).toBeCloseTo(6 * (await scaleOf(remove)), 1);
  expect(await look(remove.locator('svg'))).toMatchObject({ width: '12px', height: '12px' });
  expect(await look(box.locator('.entry'))).toMatchObject({
    height: '24px',
    paddingLeft: '8px',
    fontSize: '14px'
  });
  await remove.first().hover();
  await expect
    .poll(async () => (await look(remove)).backgroundColor)
    .toBe(await paint(page, 'background-color', 'var(--bg-hover)'));
});

for (const name of ['search-picker', 'multi-select'])
  test(`${name} list looks like main`, async ({ warmPage: page }) => {
    await gotoDocs(page, at(name));
    await page.getByRole('main').locator('.trigger').first().click();
    const list = open(page);
    await expect(list).toBeVisible();
    await expectGlass(page, list);
    expect(await look(list.locator('.ui-picker-head .lead, .ui-picker-head svg'))).toMatchObject({
      color: await color(page, '--material-regular-text-muted')
    });
    expect(await look(list)).toMatchObject({
      paddingTop: '6px',
      paddingRight: '6px',
      paddingBottom: '6px',
      paddingLeft: '6px',
      boxShadow: await paint(page, 'box-shadow', 'var(--shadow-floating)')
    });
    expect(await look(list.locator('.ui-picker-head'))).toMatchObject({
      paddingTop: '2px',
      paddingRight: '2px',
      paddingBottom: '6px',
      paddingLeft: '2px'
    });
    expect(await look(list.locator('.ui-picker-head input'))).toMatchObject({
      height: '28px',
      fontSize: '13px',
      fontWeight: '450'
    });
    expect(await look(list.locator('.ui-dropdown-option'))).toMatchObject({
      minHeight: '36px',
      height: '36px',
      paddingTop: '6px',
      paddingRight: '8px',
      paddingBottom: '6px',
      paddingLeft: '8px',
      gap: '10px',
      fontSize: '14px',
      fontWeight: '450',
      lineHeight: '20px'
    });
    expect(await look(list.locator('.ui-dropdown-option[data-highlighted]'))).toMatchObject({
      backgroundColor: await color(page, '--float-hover')
    });
  });

test('search picker keeps main’s action under the list', async ({ warmPage: page }) => {
  await gotoDocs(page, at('search-picker'));
  await page
    .getByRole('main')
    .locator('figure')
    .filter({ hasText: 'Action under the list' })
    .locator('.trigger')
    .first()
    .click();
  const foot = open(page).locator('.ui-picker-foot');
  await expect(foot).toBeVisible();
  expect(await look(foot)).toMatchObject({
    marginTop: '6px',
    paddingTop: '6px',
    borderTopColor: await color(page, '--rule')
  });
});

test('command menu looks like main', async ({ warmPage: page }) => {
  await gotoDocs(page, at('command-menu'));
  const menu = page
    .getByRole('main')
    .locator('figure')
    .filter({ hasText: 'Groups, hints and keys' })
    .locator('.command');
  expect(await look(menu)).toMatchObject({
    backgroundColor: await paint(page, 'background-color', 'var(--material-glass-bg)'),
    backdropFilter: await paint(page, 'backdrop-filter', 'var(--material-glass-filter)'),
    boxShadow: await paint(page, 'box-shadow', 'var(--shadow-overlay)')
  });
  await expect(menu).not.toHaveAttribute('data-material');
  expect(await look(menu.locator('.search'))).toMatchObject({
    height: '52px',
    paddingLeft: '16px',
    gap: '12px',
    borderBottomColor: await color(page, '--rule')
  });
  expect(await look(menu.locator('.search-icon svg'))).toMatchObject({ width: '16px' });
  expect(await look(menu.locator('.field'))).toMatchObject({ fontSize: '15px', fontWeight: '450' });
  expect(await look(menu.locator('.list'))).toMatchObject({
    paddingTop: '6px',
    paddingLeft: '6px'
  });
  expect(await look(menu.locator('.group-label'))).toMatchObject({
    paddingTop: '8px',
    paddingLeft: '8px',
    paddingBottom: '10px',
    fontSize: '12px',
    fontWeight: '550',
    color: await color(page, '--material-regular-text-muted')
  });
  expect(await look(menu.locator('.item'))).toMatchObject({
    height: '40px',
    paddingLeft: '12px',
    paddingRight: '12px',
    gap: '12px'
  });
  expect(await look(menu.locator('.item--active'))).toMatchObject({
    backgroundColor: await color(page, '--float-hover')
  });
  expect(await look(menu.locator('.item--active .item-label'))).toMatchObject({
    fontSize: '14px',
    fontWeight: '650'
  });
  const resting = menu.locator('.item').nth(1);
  await expect(resting).toHaveAttribute('aria-selected', 'false');
  expect(await look(resting.locator('.item-label'))).toMatchObject({
    fontSize: '14px',
    fontWeight: '450'
  });
  const place = () =>
    resting.evaluate((row) =>
      [...row.children].map((part) => {
        const { left, width } = part.getBoundingClientRect();
        return [left, width];
      })
    );
  const before = await place();
  await resting.hover();
  await expect(resting).toHaveAttribute('aria-selected', 'true');
  expect(await place()).toEqual(before);
  expect(await look(menu.locator('.item-hint'))).toMatchObject({
    fontSize: '13px',
    color: await color(page, '--material-regular-text-muted')
  });
  expect(await look(menu.locator('.foot'))).toMatchObject({
    paddingTop: '10px',
    paddingBottom: '10px',
    paddingLeft: '16px',
    gap: '16px',
    borderTopColor: await color(page, '--rule')
  });
  expect(await look(menu.locator('.hint-text'))).toMatchObject({
    fontSize: '12px',
    color: await color(page, '--material-regular-text-muted')
  });
});

test('liquid new button looks like main', async ({ warmPage: page }) => {
  await gotoDocs(page, at('liquid-new-button'));
  const root = page.getByRole('main').locator('.new-menu').first();
  const opener = root.locator('.trigger');
  expect(await look(opener)).toMatchObject({
    height: '32px',
    paddingLeft: '13px',
    paddingRight: '13px',
    fontSize: '14px',
    fontWeight: '550',
    color: await color(page, '--on-solid')
  });
  expect(await look(root.locator('.face').first())).toMatchObject({ gap: '6px' });
  expect(await look(root.locator('.skin--accent'))).toMatchObject({
    backgroundColor: await color(page, '--accent-solid'),
    boxShadow: await paint(
      page,
      'box-shadow',
      '0 1px 2px color-mix(in oklab, var(--neutral-10) 14%, transparent)'
    )
  });
  await opener.click();
  const sheet = root.getByRole('menu');
  await expect(sheet.getByRole('menuitem').first()).toBeVisible();
  expect(await look(sheet)).toMatchObject({
    paddingTop: '6px',
    paddingLeft: '6px',
    gap: '2px'
  });
  expect(await look(sheet.locator('.option'))).toMatchObject({
    height: '44px',
    paddingTop: '6px',
    paddingLeft: '6px',
    gap: '12px'
  });
  expect(await look(sheet.locator('.tile'))).toMatchObject({ width: '32px', height: '32px' });
  expect(await look(sheet.locator('.title'))).toMatchObject({
    fontSize: '14px',
    fontWeight: '550'
  });
  expect(await look(sheet.locator('.hint'))).toMatchObject({
    fontSize: '12px',
    color: await color(page, '--text-muted')
  });
  await expect.poll(async () => (await look(root.locator('.skin--accent'))).boxShadow).toBe('none');
});

test('access menu rows and search sit on main’s menu padding', async ({ warmPage: page }) => {
  await gotoDocs(page, at('access-menu'));
  await button(page, '24 sites').click();
  const menu = page.getByRole('menu', { name: 'Many sites' });
  await expect(menu).toBeVisible();
  expect(await look(menu)).toMatchObject({ paddingTop: '6px', paddingLeft: '6px' });
  expect(await look(menu.locator('.search'))).toMatchObject({
    paddingTop: '2px',
    paddingLeft: '2px',
    paddingBottom: '6px'
  });
  expect(await look(menu.locator('.search input'))).toMatchObject({
    height: '28px',
    fontSize: '13px'
  });
  expect(await look(menu.locator('.revoke'))).toMatchObject({
    fontSize: '13px',
    fontWeight: '450',
    color: (await look(menu.locator('.role'))).color
  });
});

const GLASSY: [string, string, (page: Page) => Promise<Locator>][] = [
  [
    'combobox list',
    'combobox',
    async (page) => {
      await page.getByRole('main').getByRole('combobox', { name: 'Member' }).click();
      return page.getByRole('listbox', { name: 'Member' });
    }
  ],
  [
    'search picker list',
    'search-picker',
    async (page) => {
      await page.getByRole('main').locator('.trigger').first().click();
      return open(page);
    }
  ],
  [
    'multi select list',
    'multi-select',
    async (page) => {
      await page.getByRole('main').locator('.trigger').first().click();
      return open(page);
    }
  ],
  [
    'command menu',
    'command-menu',
    async (page) => page.getByRole('main').locator('.command.ui-command').first()
  ]
];

for (const [name, path, show] of GLASSY)
  test(`${name} is main’s glass, and solid when asked`, bothThemes, async ({ page }) => {
    await gotoDocs(page, at(path));
    const ground = async () => {
      const panel = await show(page);
      await expect(panel.first()).toBeVisible();
      const drawn = await look(panel);
      if (name !== 'command menu') {
        await page.keyboard.press('Escape');
        await expect(panel.first()).toBeHidden();
      }
      return drawn;
    };
    const dark = await page.evaluate(() => matchMedia('(prefers-color-scheme: dark)').matches);
    const glass = await ground();
    expect(glass.backdropFilter).toBe(GLASS);
    expect(alpha(glass.backgroundColor)).toBeCloseTo(dark ? 0.82 : 0.78, 2);

    const session = await page.context().newCDPSession(page);
    await session.send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }]
    });
    const plain = await ground();
    expect(plain.backdropFilter).toBe('none');
    expect(alpha(plain.backgroundColor)).toBe(1);
    await session.send('Emulation.setEmulatedMedia', { features: [] });

    await page.emulateMedia({ contrast: 'more' });
    const strong = await ground();
    expect(strong.backdropFilter).toBe('none');
    expect(alpha(strong.backgroundColor)).toBe(1);
    await page.emulateMedia({ contrast: null });

    expect((await ground()).backdropFilter).toBe(GLASS);
  });
