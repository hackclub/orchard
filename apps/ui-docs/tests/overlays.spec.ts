import { expect, type Locator, type Page } from '@playwright/test';
import {
  bothThemes,
  everyMode,
  expectAllFocusable,
  expectFocusTrap,
  expectNoOverflow,
  gotoDocs,
  isNarrow,
  test
} from '../e2e/helpers';

const PAGES = [
  'menu',
  'dropdown',
  'dialog',
  'sheet',
  'popover',
  'tooltip',
  'toast',
  'command-palette'
];

const at = (name: string) => `/components/overlays/${name}`;
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

const moving = (panel: Locator) => panel.evaluate((el) => el.getAnimations().length);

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

for (const opener of ['Rename project', 'Edit settings', 'Finish setup', 'Delete deployment']) {
  test(`dialog "${opener}" traps focus and gives it back`, async ({ warmPage: page }) => {
    await gotoDocs(page, at('dialog'));
    await expectFocusTrap(page, {
      opener: button(page, opener),
      dialog: page.locator('dialog[open]')
    });
  });
}

for (const opener of ['Open details', 'Open filters', 'Open share options']) {
  test(`sheet "${opener}" traps focus and gives it back`, async ({ warmPage: page }) => {
    await gotoDocs(page, at('sheet'));
    await expectFocusTrap(page, {
      opener: button(page, opener),
      dialog: page.locator('dialog[open]')
    });
  });
}

for (const [opener, label] of [
  ['Actions', 'Deployment actions'],
  ['More actions', 'More actions'],
  ['View', 'View options']
]) {
  test(`menu "${opener}" traps focus and gives it back`, async ({ warmPage: page }) => {
    await gotoDocs(page, at('menu'));
    await expectFocusTrap(page, {
      opener: button(page, opener),
      dialog: page.getByRole('menu', { name: label, exact: true })
    });
  });
}

for (const opener of [
  'Search',
  'Browse everything',
  'Search a new project',
  'Open before it loads',
  'Open after it fails',
  'Open after part of it fails'
]) {
  test(`palette "${opener}" traps focus and gives it back`, async ({ warmPage: page }) => {
    await gotoDocs(page, at('command-palette'));
    await expectFocusTrap(page, {
      opener: page.getByRole('main').getByRole('button', { name: opener, exact: true }),
      dialog: page.getByRole('dialog', { name: 'Command palette' })
    });
  });
}

test('popover takes focus, closes on Escape and gives focus back', async ({ warmPage: page }) => {
  await gotoDocs(page, at('popover'));
  const opener = button(page, 'Share');
  await opener.click();
  const panel = page.getByRole('dialog', { name: 'Share' });
  await expect(panel).toBeVisible();
  await expect.poll(() => panel.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(opener).toBeFocused();
});

test('open overlays stay inside the window', everyMode, async ({ warmPage: page }) => {
  await gotoDocs(page, at('dialog'));
  await button(page, 'Edit settings').click();
  const dialog = page.locator('dialog[open]');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Save settings' })).toBeInViewport({ ratio: 1 });
  await expectNoOverflow(page, dialog);

  await gotoDocs(page, at('sheet'));
  await button(page, 'Open details').click();
  await expect(dialog.getByRole('button', { name: 'Redeploy' })).toBeInViewport({ ratio: 1 });
  await expectNoOverflow(page, dialog);

  await gotoDocs(page, at('menu'));
  await button(page, 'Frankfurt').click();
  const menu = page.getByRole('menu', { name: 'Region' });
  await expect(menu).toBeInViewport({ ratio: 0.99 });
  await expectNoOverflow(page, menu);

  await gotoDocs(page, at('command-palette'));
  await button(page, 'Browse everything').click();
  const palette = page.getByRole('dialog', { name: 'Command palette' });
  await expect(palette).toBeInViewport({ ratio: 1 });
  await expect(palette.getByText(/results/).last()).toBeInViewport({ ratio: 1 });
});

test('menu moves with the arrow keys and opens on the first row', async ({ warmPage: page }) => {
  await gotoDocs(page, at('menu'));
  const opener = button(page, 'Actions');
  await opener.focus();
  await page.keyboard.press('Enter');
  const menu = page.getByRole('menu', { name: 'Deployment actions' });
  await expect(menu.getByRole('menuitem', { name: 'Edit' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(menu.getByRole('menuitem', { name: 'Duplicate' })).toBeFocused();
  await page.keyboard.press('End');
  await expect(menu.getByRole('menuitem', { name: 'Delete' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(menu).toBeHidden();
  await expect(opener).toBeFocused();
});

test('menu opened with the mouse still opens on the first row by keyboard', async ({
  warmPage: page
}) => {
  await gotoDocs(page, at('menu'));
  const opener = button(page, 'Actions');
  const menu = page.getByRole('menu', { name: 'Deployment actions' });
  await opener.click();
  await expect(menu).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(opener).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(menu.getByRole('menuitem', { name: 'Edit' })).toBeFocused();
});

test('dropdown with nothing to pick says it is loading', async ({ warmPage: page }) => {
  await gotoDocs(page, at('dropdown'));
  await page.getByRole('button', { name: /^Repository/ }).click();
  await expect(page.getByRole('listbox', { name: 'Repository' })).toContainText('Loading');
});

test('dropdown picks with the keyboard', async ({ warmPage: page }) => {
  await gotoDocs(page, at('dropdown'));
  const opener = page.getByRole('button', { name: /^Size/ }).first();
  await opener.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('listbox', { name: 'Size' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('listbox', { name: 'Size' })).toBeHidden();
  await expect(opener).toContainText(/Small|Medium/);
  await expect(opener).toBeFocused();
});

test('a dialog that must be answered ignores Escape', async ({ warmPage: page }) => {
  await gotoDocs(page, at('dialog'));
  await button(page, 'Show recovery code').click();
  const dialog = page.locator('dialog[open]');
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Hide code' }).click();
  await expect(dialog).toBeHidden();
});

test('a typed confirm stays off until the name matches', async ({ warmPage: page }) => {
  await gotoDocs(page, at('dialog'));
  await button(page, 'Delete project').first().click();
  const dialog = page.locator('dialog[open]');
  await expect(dialog.getByRole('heading', { name: 'Delete riverside' })).toBeVisible();
  const confirm = dialog.getByRole('button', { name: 'Delete project' });
  await expect(confirm).toBeDisabled();
  await dialog.getByRole('textbox').fill('riverside');
  await confirm.click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText('Project deleted')).toBeVisible();
});

test('a destructive confirm starts on Cancel', async ({ warmPage: page }) => {
  await gotoDocs(page, at('dialog'));
  const opener = button(page, 'Delete deployment');
  await opener.focus();
  await page.keyboard.press('Enter');
  const dialog = page.locator('dialog[open]');
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
});

test('a confirm answers once however fast it is clicked', async ({ warmPage: page }) => {
  await gotoDocs(page, at('dialog'));
  await button(page, 'Restart service').click();
  const dialog = page.locator('dialog[open]');
  await dialog.getByRole('button', { name: 'Restart service' }).dblclick();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('status')).toHaveText('Service restarted');
});

test('side panel fits beside a visible scrollbar', everyMode, async ({ warmPage: page }) => {
  await gotoDocs(page, at('sheet'));
  await page.addStyleTag({
    content: 'html { overflow-y: scroll; } ::-webkit-scrollbar { width: 15px; }'
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await button(page, 'Open details').click();
  const sheet = page.locator('dialog[open]');
  await expect(sheet.getByRole('button', { name: 'Redeploy' })).toBeVisible();
  await expect.poll(() => moving(sheet)).toBe(0);
  expect(await sheet.boundingBox()).toMatchObject({ x: 0, width: 390 });
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();

  await page.setViewportSize({ width: 768, height: 844 });
  await button(page, 'Open details').click();
  await expect(sheet.getByRole('button', { name: 'Redeploy' })).toBeVisible();
  await expect.poll(() => moving(sheet)).toBe(0);
  const box = (await sheet.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(8);
  expect(box.x + box.width).toBe(768 - 8);
});

test('tooltip shows on focus and Escape hides it', async ({ warmPage: page }) => {
  await gotoDocs(page, at('tooltip'));
  await page
    .getByRole('figure', { name: 'Icon button' })
    .getByRole('button', { name: 'Copy link' })
    .focus();
  const tip = page.getByRole('tooltip').filter({ hasText: 'Copy link' });
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await expect(tip).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(tip).toBeHidden();
});

test('errors stay in a polite region until dismissed', async ({ page }) => {
  await page.clock.install();
  await gotoDocs(page, at('toast'));
  const region = page.getByRole('region', { name: 'Notifications' });
  await expect(region).toHaveAttribute('aria-live', 'polite');
  await button(page, 'Show success').click();
  await button(page, 'Show error').click();
  await expect(region.getByText('Build failed').first()).toBeVisible();
  await page.mouse.move(5, 5);
  await button(page, 'Show error').blur();
  await page.clock.runFor(60_000);
  await expect(region.getByText('Deployment is live')).toHaveCount(0);
  await expect(region.getByText('Build failed').first()).toBeVisible();
  await region.getByRole('button', { name: 'Dismiss' }).click();
  await page.clock.runFor(2000);
  await expect(region.getByText('Build failed')).toHaveCount(0);
});

test('dismissing a toast by keyboard moves on, then goes back', async ({ warmPage: page }) => {
  await gotoDocs(page, at('toast'));
  const opener = button(page, 'Show error');
  const dismiss = page.getByRole('region', { name: 'Notifications' }).getByRole('button', {
    name: 'Dismiss'
  });
  await opener.focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(dismiss).toHaveCount(2);
  await page.keyboard.press('F8');
  await expect(dismiss.last()).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(dismiss).toHaveCount(1);
  await expect(dismiss).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(opener).toBeFocused();
});

test('toasts keep leaving after the hovered one is dismissed', async ({ page }) => {
  await gotoDocs(page, at('toast'));
  const region = page.getByRole('region', { name: 'Notifications' });
  await button(page, 'Show error').click();
  await region.getByRole('button', { name: 'Dismiss' }).click();
  await expect(region.getByText('Build failed')).toHaveCount(0);
  await page.mouse.move(5, 5);
  await page.clock.install();
  await button(page, 'Show success').focus();
  await page.keyboard.press('Enter');
  await expect(region.getByText('Deployment is live').first()).toBeVisible();
  await page.clock.runFor(8000);
  await expect(region.getByText('Deployment is live')).toHaveCount(0);
});

test('palette opens with its shortcut, filters, and runs the top result', async ({
  warmPage: page
}) => {
  await gotoDocs(page, at('command-palette'));
  await page.keyboard.press('Control+j');
  const palette = page.getByRole('dialog', { name: 'Command palette' });
  await expect(palette.getByRole('combobox')).toBeFocused();
  await page.keyboard.type('sett');
  await expect(palette.getByRole('option')).toHaveCount(1);
  await page.keyboard.press('Enter');
  await expect(palette).toBeHidden();
  await expect(page.getByText('Chose settings')).toBeVisible();
});

test('palette says when nothing matches and Escape clears first', async ({ warmPage: page }) => {
  await gotoDocs(page, at('command-palette'));
  await button(page, 'Search for zebra').click();
  const palette = page.getByRole('dialog', { name: 'Command palette' });
  await expect(palette.getByText('No matches for “zebra”')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(palette.getByRole('option').first()).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(palette).toBeHidden();
});

test('palette says what failed to load and tries again', async ({ warmPage: page }) => {
  await gotoDocs(page, at('command-palette'));
  await button(page, 'Open after it fails').click();
  const palette = page.getByRole('dialog', { name: 'Command palette' });
  await expect(palette.getByText("Couldn't load your apps.")).toBeVisible();
  await expect(page.locator('input:focus')).toHaveCount(1);
  await page.keyboard.type('web');
  await expect(palette.getByText('No matches')).toHaveCount(0);
  await palette.getByRole('button', { name: 'Try again' }).click();
  await expect(palette.getByRole('combobox')).toBeFocused();
  await expect(palette.getByText('Loading')).toBeVisible();
  await expect(palette.getByRole('option', { name: 'web' }).first()).toBeVisible();
  await expect(palette.getByText("Couldn't load your apps.")).toHaveCount(0);
});

test('palette keeps what did load beside the error', async ({ warmPage: page }) => {
  await gotoDocs(page, at('command-palette'));
  await button(page, 'Open after part of it fails').click();
  const palette = page.getByRole('dialog', { name: 'Command palette' });
  await expect(palette.getByText("Couldn't load everything.")).toBeVisible();
  await expect(palette.getByRole('option', { name: 'New deployment' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.getByText('Chose web')).toBeVisible();
});

for (const [opener, indented] of [
  ['Pick a region', true],
  ['Pick a flush region', false]
] as const) {
  test(
    `palette "${opener}" ${indented ? 'keeps' : 'drops'} the icon column`,
    everyMode,
    async ({ warmPage: page }) => {
      await gotoDocs(page, at('command-palette'));
      await page.getByRole('button', { name: opener, exact: true }).click();
      const row = page.getByRole('dialog', { name: opener }).getByRole('option').first();
      await expect(row).toHaveText('Amsterdam');
      const inset = await row.evaluate(
        (el) =>
          el.querySelector('.name')!.getBoundingClientRect().left - el.getBoundingClientRect().left
      );
      if (indented) expect(inset).toBeGreaterThan(24);
      else expect(inset).toBeLessThan(12);
    }
  );
}

test('palette runs the chosen row once', async ({ warmPage: page }) => {
  await gotoDocs(page, at('command-palette'));
  await button(page, 'Search').click();
  const palette = page.getByRole('dialog', { name: 'Command palette' });
  await palette.getByRole('option', { name: 'New deployment' }).dblclick();
  await expect(palette).toBeHidden();
  await expect(page.getByText('Created a deployment')).toBeVisible();
});

test('a plain key opens the palette but still types in it', async ({ warmPage: page }) => {
  await gotoDocs(page, at('command-palette'));
  await page.keyboard.press('/');
  const palette = page.getByRole('dialog', { name: 'Find a project' });
  const field = palette.getByRole('combobox');
  await expect(field).toBeFocused();
  await page.keyboard.press('/');
  await expect(field).toHaveValue('/');
  await expect(palette).toBeVisible();
});

for (const width of [768, 1024, 1100, 1440]) {
  test(
    `dropdown shows whole descriptions at ${width} wide`,
    everyMode,
    async ({ warmPage: page }) => {
      await page.setViewportSize({ width, height: 800 });
      await gotoDocs(page, at('dropdown'));
      await page.getByRole('button', { name: /^Type/ }).click();
      const list = page.getByRole('listbox', { name: 'Type' });
      await expect(list).toBeVisible();
      await expectNoOverflow(page, list);
    }
  );
}

for (const key of ['ArrowDown', 'PageDown', 'Space', 'End']) {
  test(`${key} scrolls an open side panel, not the page behind`, async ({ warmPage: page }) => {
    await gotoDocs(page, at('sheet'));
    await button(page, 'Open logs').focus();
    await page.keyboard.press('Enter');
    const body = page.locator('dialog[open] [data-sheet-body]');
    await expect(body).toBeVisible();
    const behind = await page.evaluate(() => window.scrollY);
    await page.keyboard.press(key);
    await expect.poll(() => body.evaluate((el) => el.scrollTop)).toBeGreaterThan(20);
    expect(await page.evaluate(() => window.scrollY)).toBe(behind);
  });
}

test('a long side panel can be tabbed to and scrolled from its close button', async ({
  warmPage: page
}) => {
  await gotoDocs(page, at('sheet'));
  await button(page, 'Open logs').focus();
  await page.keyboard.press('Enter');
  const body = page.locator('dialog[open] [data-sheet-body]');
  await page.keyboard.press('Tab');
  await expect(page.locator('dialog[open]').getByRole('button', { name: 'Close' })).toBeFocused();
  await page.keyboard.press('PageDown');
  await expect.poll(() => body.evaluate((el) => el.scrollTop)).toBeGreaterThan(20);
  await page.keyboard.press('Tab');
  await expect(body).toBeFocused();
  await page.keyboard.press('Home');
  await expect.poll(() => body.evaluate((el) => el.scrollTop)).toBe(0);
});

test('a long popover scrolls with the keyboard', async ({ warmPage: page }) => {
  await gotoDocs(page, at('popover'));
  await button(page, 'Release notes').focus();
  await page.keyboard.press('Enter');
  const panel = page.getByRole('dialog', { name: 'Release notes' });
  const body = panel.locator('.ui-scroll-body');
  await expect(panel).toBeFocused();
  await page.keyboard.press('PageDown');
  await expect.poll(() => body.evaluate((el) => el.scrollTop)).toBeGreaterThan(20);
  await page.keyboard.press('Tab');
  await expect(body).toBeFocused();
  await expect(panel).toBeVisible();
  await page.keyboard.press('Home');
  await expect.poll(() => body.evaluate((el) => el.scrollTop)).toBe(0);
});

for (const key of ['Tab', 'Escape']) {
  test(`${key} leaves a toast for where you were`, async ({ warmPage: page }) => {
    await gotoDocs(page, at('toast'));
    const opener = button(page, 'Show info');
    await opener.focus();
    await page.keyboard.press('Enter');
    const reload = page.getByRole('region', { name: 'Notifications' }).getByRole('button');
    await expect(reload).toHaveCount(1);
    await page.keyboard.press('F8');
    await expect(reload).toBeFocused();
    await page.keyboard.press(key);
    await expect(opener).toBeFocused();
  });
}

test('an open navigation keeps focus off the page under it', async ({ warmPage: page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await gotoDocs(page, at('menu'));
  await button(page, 'Open navigation').click();
  await page.getByRole('navigation').getByRole('link').last().focus();
  await page.keyboard.press('Tab');
  const hidden = await page.evaluate(() => !!document.activeElement?.closest('main'));
  expect(hidden).toBe(false);
  await page.keyboard.press('Escape');
  await expect(button(page, 'Open navigation')).toBeFocused();
});

type Pose = {
  left: number;
  top: number;
  width: number;
  height: number;
  scale: number;
  opacity: number;
  shift: number;
};

type Recorded = { on: string; frames: Keyframe[]; duration: number };

type Held = Window & {
  e2eRelease?: () => void;
  e2eSeek?: (part: number) => void;
  e2ePin?: () => void;
  e2eAnimated?: Recorded[];
};

const pose = (panel: Locator) =>
  panel.evaluate((el): Pose => {
    const style = getComputedStyle(el);
    const rect = el.getBoundingClientRect();
    const [, y = '0'] = style.translate === 'none' ? [] : style.translate.split(' ');
    return {
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height,
      scale: style.scale === 'none' ? 1 : parseFloat(style.scale.split(' ').at(-1)!),
      opacity: Number(style.opacity),
      shift: parseFloat(y) || 0
    };
  });

async function hold(page: Page, at: 'start' | 'end', scope = '[data-grow]') {
  await page.evaluate(
    ({ point, scope }) => {
      const held = window as Held;
      held.e2eRelease?.();
      const pinned = new Set<Animation>();
      const end = (animation: Animation) => Number(animation.effect?.getComputedTiming().endTime);
      const pin = () => {
        for (const animation of document.getAnimations()) {
          const target = (animation.effect as KeyframeEffect | null)?.target;
          if (!target?.closest(scope) || pinned.has(animation)) continue;
          if (!Number.isFinite(end(animation))) continue;
          pinned.add(animation);
          animation.pause();
          animation.currentTime = point === 'start' ? 0 : end(animation) - 1;
        }
      };
      document.addEventListener('transitionrun', pin, true);
      held.e2ePin = pin;
      held.e2eSeek = (part) => {
        pin();
        for (const animation of pinned) animation.currentTime = end(animation) * part;
      };
      held.e2eRelease = () => {
        document.removeEventListener('transitionrun', pin, true);
        for (const animation of pinned) if (animation.effect) animation.finish();
        held.e2eRelease = undefined;
        held.e2eSeek = undefined;
        held.e2ePin = undefined;
      };
    },
    { point: at, scope }
  );
}

const seek = (page: Page, part: number) =>
  page.evaluate((part) => (window as Held).e2eSeek?.(part), part);

const record = (page: Page) =>
  page.evaluate(() => {
    const seen: Recorded[] = [];
    (window as Held).e2eAnimated = seen;
    const { animate } = Element.prototype;
    Element.prototype.animate = function (frames, options) {
      seen.push({
        on: this.getAttribute('class') ?? '',
        frames: (frames ?? []) as Keyframe[],
        duration: Number(typeof options === 'object' ? options.duration : options)
      });
      return animate.call(this, frames, options);
    };
  });

const recorded = (page: Page, name: string) =>
  page.evaluate(
    (name) =>
      ((window as Held).e2eAnimated ?? []).filter((entry) => entry.on.split(/\s+/).includes(name)),
    name
  );

const lasts = (panel: Locator, property: string) =>
  panel.evaluate((el, property) => {
    const found = el
      .getAnimations()
      .find(
        (animation) =>
          animation instanceof CSSTransition && animation.transitionProperty === property
      );
    return found ? Number(found.effect?.getComputedTiming().endTime) : 0;
  }, property);

const caught = async (page: Page, panel: Locator) => {
  await page.evaluate(() => (window as Held).e2ePin?.());
  return panel.evaluate(
    (el) => el.getAnimations().filter((animation) => animation.playState === 'paused').length
  );
};

const release = (page: Page) => page.evaluate(() => (window as Held).e2eRelease?.());

const originOf = (small: Pose, full: Pose) => {
  const wide = small.width / full.width;
  const tall = small.height / full.height;
  return {
    x: (small.left - wide * full.left) / (1 - wide),
    y: (small.top - small.shift - tall * full.top) / (1 - tall)
  };
};

const centreOf = async (target: Locator) => {
  const box = (await target.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

const within = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

type Grown = {
  name: string;
  path: string;
  trigger: (page: Page) => Locator;
  panel: (page: Page) => Locator;
  from: 'centre' | 'nearest';
  ground: 'glass' | 'solid';
  open?: (page: Page) => Promise<void>;
  close?: (page: Page) => Promise<void>;
  refocus?: boolean;
};

const GROWN: Grown[] = [
  {
    name: 'dialog',
    path: 'dialog',
    trigger: (page) => button(page, 'Rename project'),
    panel: (page) => page.locator('dialog.ui-modal'),
    from: 'centre',
    ground: 'solid'
  },
  {
    name: 'confirm dialog',
    path: 'dialog',
    trigger: (page) => button(page, 'Restart service'),
    panel: (page) => page.locator('dialog.ui-modal'),
    from: 'centre',
    ground: 'solid'
  },
  {
    name: 'sheet',
    path: 'sheet',
    trigger: (page) => button(page, 'Open details'),
    panel: (page) => page.locator('dialog.sheet'),
    from: 'centre',
    ground: 'solid'
  },
  {
    name: 'popover',
    path: 'popover',
    trigger: (page) => button(page, 'Share'),
    panel: (page) => page.locator('.ui-popover[aria-label="Share"]'),
    from: 'centre',
    ground: 'glass'
  },
  {
    name: 'menu',
    path: 'menu',
    trigger: (page) => button(page, 'Actions'),
    panel: (page) => page.locator('.ui-menu[aria-label="Deployment actions"]'),
    from: 'nearest',
    ground: 'glass'
  },
  {
    name: 'dropdown',
    path: 'dropdown',
    trigger: (page) => page.getByRole('button', { name: /^Type:/ }),
    panel: (page) => page.locator('.ui-popover[aria-label="Type"]'),
    from: 'nearest',
    ground: 'glass'
  },
  {
    name: 'command palette',
    path: 'command-palette',
    trigger: (page) => button(page, 'Search').last(),
    panel: (page) => page.locator('dialog.palette'),
    from: 'centre',
    ground: 'solid'
  },
  {
    name: 'tooltip',
    path: 'tooltip',
    trigger: (page) => button(page, 'Restart'),
    panel: (page) => page.getByRole('tooltip', { name: 'Restart', includeHidden: true }),
    from: 'nearest',
    ground: 'solid',
    open: (page) => button(page, 'Restart').hover(),
    close: (page) => page.mouse.move(2, 2),
    refocus: false
  }
];

const SMALL: Record<string, number> = {
  dialog: 0.94,
  'confirm dialog': 0.94,
  sheet: 0.94
};

for (const grown of GROWN) {
  test(`${grown.name} grows out of what opened it and goes back there`, async ({
    warmPage: page
  }) => {
    await gotoDocs(page, at(grown.path));
    const trigger = grown.trigger(page);
    const panel = grown.panel(page);
    await trigger.scrollIntoViewIfNeeded();
    const centre = await centreOf(trigger);

    await hold(page, 'start');
    await (grown.open ? grown.open(page) : trigger.click());
    await expect(panel).toHaveAttribute('data-open', '');
    await expect.poll(() => caught(page, panel)).toBeGreaterThan(0);
    const first = await pose(panel);
    const entrance = await lasts(panel, 'scale');
    await release(page);
    await expect.poll(() => moving(panel)).toBe(0);
    const full = await pose(panel);

    const expected =
      grown.from === 'centre'
        ? centre
        : {
            x: within(centre.x, full.left, full.left + full.width),
            y: within(centre.y, full.top, full.top + full.height)
          };

    expect(first.opacity).toBe(0);
    expect(first.scale).toBeCloseTo(SMALL[grown.name] ?? 0.92, 2);
    expect(full.scale).toBe(1);
    expect(full.opacity).toBe(1);
    const start = originOf(first, full);
    expect(Math.abs(start.x - expected.x)).toBeLessThan(2);
    expect(Math.abs(start.y - expected.y)).toBeLessThan(2);

    await hold(page, 'end');
    await (grown.close ? grown.close(page) : page.keyboard.press('Escape'));
    await expect(panel).not.toHaveAttribute('data-open', '');
    await expect.poll(() => caught(page, panel)).toBeGreaterThan(0);
    const last = await pose(panel);
    const exit = await lasts(panel, 'scale');
    expect(entrance).toBeGreaterThan(150);
    expect(exit).toBeGreaterThan(100);
    expect(exit).toBeLessThan(entrance);
    expect(last.scale).toBeCloseTo(SMALL[grown.name] ?? 0.92, 2);
    expect(last.opacity).toBeLessThan(0.05);
    const end = originOf(last, full);
    expect(Math.abs(end.x - expected.x)).toBeLessThan(2);
    expect(Math.abs(end.y - expected.y)).toBeLessThan(2);
    expect(await panel.evaluate((el) => getComputedStyle(el).pointerEvents)).toBe('none');
    if (grown.refocus !== false) await expect(trigger).toBeFocused();
    await release(page);
    await expect(panel).toBeHidden();
  });
}

test('a palette opened by its shortcut grows from its own centre', async ({ warmPage: page }) => {
  await gotoDocs(page, at('command-palette'));
  const panel = page.locator('dialog.palette');
  await hold(page, 'start');
  await page.keyboard.press('Control+j');
  await expect(panel).toHaveAttribute('data-open', '');
  await expect.poll(() => caught(page, panel)).toBeGreaterThan(0);
  const first = await pose(panel);
  await release(page);
  await expect.poll(() => moving(panel)).toBe(0);
  const full = await pose(panel);
  const start = originOf(first, full);
  expect(first.scale).toBeCloseTo(0.92, 2);
  expect(Math.abs(start.x - (full.left + full.width / 2))).toBeLessThan(2);
  expect(Math.abs(start.y - (full.top + full.height / 2))).toBeLessThan(2);
});

for (const [name, path, opener, selector] of [
  ['sheet', 'sheet', 'Open details', 'dialog.sheet'],
  ['popover', 'popover', 'Share', '.ui-popover[aria-label="Share"]']
] as const) {
  test(`on a phone a ${name} comes up from the bottom edge and leaves by it`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await gotoDocs(page, at(path));
    const panel = page.locator(selector);
    await hold(page, 'start');
    await button(page, opener).click();
    await expect(panel).toHaveAttribute('data-open', '');
    await expect.poll(() => caught(page, panel)).toBeGreaterThan(0);
    const first = await pose(panel);
    await release(page);
    await expect.poll(() => moving(panel)).toBe(0);
    const full = await pose(panel);
    const screen = page.viewportSize()!;
    expect(first.scale).toBe(1);
    expect(first.opacity).toBe(1);
    expect(first.top).toBeCloseTo(screen.height, 0);
    expect(full.scale).toBe(1);
    expect(full.left).toBe(0);
    expect(full.width).toBe(screen.width);
    expect(full.top + full.height).toBeCloseTo(screen.height, 0);
    expect(full.height).toBeLessThanOrEqual(screen.height - 48);

    await hold(page, 'end');
    await page.keyboard.press('Escape');
    await expect(panel).not.toHaveAttribute('data-open', '');
    await expect.poll(() => caught(page, panel)).toBeGreaterThan(0);
    const last = await pose(panel);
    expect(last.scale).toBe(1);
    expect(last.top).toBeGreaterThan(screen.height - full.height * 0.02);
    await release(page);
    await expect(panel).toBeHidden();
  });
}

const TOGGLED = [
  ['dialog', 'dialog', 'Rename project', 'dialog.ui-modal', 'escape'],
  ['sheet', 'sheet', 'Open details', 'dialog.sheet', 'escape'],
  ['command palette', 'command-palette', 'Browse everything', 'dialog.palette', 'escape'],
  ['popover', 'popover', 'Share', '.ui-popover[aria-label="Share"]', 'trigger'],
  ['menu', 'menu', 'Actions', '.ui-menu[aria-label="Deployment actions"]', 'trigger']
] as const;

for (const [name, path, opener, selector, closes] of TOGGLED) {
  test(`toggling a ${name} five times quickly never jumps or sticks`, async ({
    warmPage: page
  }) => {
    await gotoDocs(page, at(path));
    const trigger = button(page, opener);
    const panel = page.locator(selector);
    await trigger.scrollIntoViewIfNeeded();
    await trigger.evaluate((el) => el.setAttribute('data-e2e-trigger', ''));

    const toggle = (open: boolean) =>
      page.evaluate(
        async ({ selector, escape }) => {
          const read = () => {
            const el = document.querySelector(selector);
            if (!el) return null;
            const style = getComputedStyle(el);
            if (style.display === 'none') return null;
            return {
              scale: style.scale === 'none' ? 1 : parseFloat(style.scale.split(' ').at(-1)!),
              opacity: Number(style.opacity)
            };
          };
          const before = read();
          if (escape)
            document.activeElement?.dispatchEvent(
              new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
            );
          else {
            const trigger = document.querySelector<HTMLElement>('[data-e2e-trigger]')!;
            trigger.focus();
            trigger.click();
          }
          for (let turn = 0; turn < 20; turn++) await Promise.resolve();
          return { before, after: read() };
        },
        { selector, escape: !open && closes === 'escape' }
      );

    const seen: Awaited<ReturnType<typeof toggle>>[] = [];
    for (let i = 0; i < 5; i++) {
      const opening = i % 2 === 0;
      const { before, after } = await toggle(opening);
      seen.push({ before, after });
      await page.waitForFunction(
        ({ selector, opening, from }) => {
          const el = document.querySelector(selector);
          if (!el || getComputedStyle(el).display === 'none') return true;
          const scale = parseFloat(getComputedStyle(el).scale.split(' ').at(-1)!) || 1;
          return opening ? scale > 0.95 : scale < from - 0.004;
        },
        { selector, opening, from: after?.scale ?? 1 },
        { polling: 'raf' }
      );
    }
    let midway = 0;
    for (const [i, { before, after }] of seen.entries()) {
      expect(after, `toggle ${i + 1} left it on screen`).not.toBeNull();
      if (!before) {
        expect(after!.opacity, `toggle ${i + 1} started faded`).toBe(0);
        expect(after!.scale, `toggle ${i + 1} started small`).toBeCloseTo(SMALL[name] ?? 0.92, 2);
        continue;
      }
      if (before.scale > (SMALL[name] ?? 0.92) && before.scale < 1) midway += 1;
      expect(Math.abs(after!.scale - before.scale), `toggle ${i + 1} jumped`).toBeLessThan(0.005);
      expect(Math.abs(after!.opacity - before.opacity), `toggle ${i + 1} flashed`).toBeLessThan(
        0.02
      );
    }
    expect(midway).toBeGreaterThan(1);

    await expect(panel).toHaveAttribute('data-open', '');
    await expect.poll(() => moving(panel)).toBe(0);
    const open = await pose(panel);
    expect(open.scale).toBe(1);
    expect(open.opacity).toBe(1);
    await expect.poll(() => panel.evaluate((el) => el.contains(document.activeElement))).toBe(true);

    await toggle(false);
    await expect(panel).toBeHidden();
    await expect(trigger).toBeFocused();
    if (closes === 'escape') await expect(panel).toHaveCount(0);
    else expect(await panel.evaluate((el) => getComputedStyle(el).display)).toBe('none');
  });
}

const alpha = (color: string) => {
  const parts = color.match(/[\d.]+%?/g) ?? [];
  if (color.startsWith('rgb(') || parts.length < 4) return 1;
  const last = parts[parts.length - 1];
  return last.endsWith('%') ? parseFloat(last) / 100 : parseFloat(last);
};

const ground = (panel: Locator) =>
  panel.evaluate((el) => {
    const style = getComputedStyle(el);
    return { filter: style.backdropFilter, fill: style.backgroundColor };
  });

const GLASS_BLUR = 'blur(16px) saturate(1.5)';

for (const grown of [
  ...GROWN,
  {
    name: 'toast',
    path: 'toast',
    trigger: (page: Page) => button(page, 'Show error'),
    panel: (page: Page) => page.getByRole('region', { name: 'Notifications' }).locator('.plate'),
    from: 'centre',
    ground: 'solid'
  } satisfies Grown
]) {
  test(
    `${grown.name} has main's ground, and is solid when asked`,
    bothThemes,
    async ({ page, colorScheme }) => {
      await gotoDocs(page, at(grown.path));
      const panel = grown.panel(page).first();
      const show = async () => {
        await (grown.open ? grown.open(page) : grown.trigger(page).click());
        await expect(panel).toBeVisible();
      };
      const hide = async () => {
        if (grown.name === 'toast') return;
        await (grown.close ? grown.close(page) : page.keyboard.press('Escape'));
        await expect(panel).toBeHidden();
      };

      await show();
      const drawn = await ground(panel);
      expect(await panel.getAttribute('data-material')).toBe(
        grown.ground === 'glass' ? 'regular' : null
      );
      if (grown.ground === 'glass') {
        expect(drawn.filter).toBe(GLASS_BLUR);
        expect(alpha(drawn.fill)).toBeCloseTo(colorScheme === 'dark' ? 0.82 : 0.78, 2);
      } else {
        expect(drawn.filter).toBe('none');
        expect(alpha(drawn.fill)).toBe(1);
      }
      await hide();

      const session = await page.context().newCDPSession(page);
      await session.send('Emulation.setEmulatedMedia', {
        features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }]
      });
      await show();
      const plain = await ground(panel);
      expect(plain.filter).toBe('none');
      expect(alpha(plain.fill)).toBe(1);
      await hide();
      await session.send('Emulation.setEmulatedMedia', { features: [] });

      await page.emulateMedia({ contrast: 'more' });
      await show();
      const strong = await ground(panel);
      expect(strong.filter).toBe('none');
      expect(alpha(strong.fill)).toBe(1);
      await page.emulateMedia({ contrast: null });
    }
  );
}

test('what opens from a dialog is the same glass as anywhere else', async ({ warmPage: page }) => {
  await gotoDocs(page, at('dialog'));
  await button(page, 'Invite member').click();
  const dialog = page.locator('dialog.ui-modal');
  await dialog.getByRole('button', { name: /^Role:/ }).click();
  const list = dialog.locator('.ui-popover[aria-label="Role"]');
  await expect(list).toBeVisible();
  const fill = await ground(list);
  expect(fill.filter).toBe(GLASS_BLUR);
  expect(alpha(fill.fill)).toBeCloseTo(0.78, 2);
  expect(await dialog.evaluate((el) => getComputedStyle(el).backdropFilter)).toBe('none');
});

const radius = (target: Locator) =>
  target.evaluate((el) => {
    const style = getComputedStyle(el);
    const round = /^(round|superellipse\(1\))$/.test(
      style.getPropertyValue('corner-top-left-shape')
    );
    const scale = round ? 1 : parseFloat(style.getPropertyValue('--corner-scale'));
    const half = (el as HTMLElement).offsetHeight / 2;
    return {
      radius: Math.min(half, parseFloat(style.borderTopLeftRadius) / scale),
      pad: parseFloat(style.paddingTop),
      shape: style.getPropertyValue('corner-shape') || style.getPropertyValue('--corner')
    };
  });

test('a menu, a popover and a tooltip sit 8 from their trigger and from the window', async ({
  warmPage: page
}) => {
  const gapBelow = async (trigger: Locator, panel: Locator) => {
    await expect(panel).toBeVisible();
    await expect.poll(() => moving(panel)).toBe(0);
    const from = (await trigger.boundingBox())!;
    const to = (await panel.boundingBox())!;
    const gap = to.y > from.y ? to.y - (from.y + from.height) : from.y - (to.y + to.height);
    return { gap, left: to.x, right: to.x + to.width };
  };
  await gotoDocs(page, at('menu'));
  await button(page, 'Actions').click();
  expect(
    (
      await gapBelow(
        button(page, 'Actions'),
        page.getByRole('menu', { name: 'Deployment actions' })
      )
    ).gap
  ).toBe(8);
  await page.keyboard.press('Escape');

  await gotoDocs(page, at('popover'));
  await button(page, 'Share').click();
  expect(
    (await gapBelow(button(page, 'Share'), page.locator('.ui-popover[aria-label="Share"]'))).gap
  ).toBe(8);
  await page.keyboard.press('Escape');

  await gotoDocs(page, at('tooltip'));
  await button(page, 'Restart').hover();
  expect(
    (await gapBelow(button(page, 'Restart'), page.getByRole('tooltip', { name: 'Restart' }))).gap
  ).toBe(8);

  await page.setViewportSize({ width: 320, height: 700 });
  await gotoDocs(page, at('menu'));
  await button(page, 'Account').click();
  const edge = await gapBelow(button(page, 'Account'), page.getByRole('menu', { name: 'Account' }));
  expect(edge.left).toBeGreaterThanOrEqual(8);
  expect(edge.right).toBeLessThanOrEqual(320 - 8);
});

test(
  'menu, dropdown and palette rows are concentric with their panel',
  everyMode,
  async ({ warmPage: page }) => {
    await gotoDocs(page, at('menu'));
    await button(page, 'Actions').click();
    const menu = page.getByRole('menu', { name: 'Deployment actions' });
    await expect(menu).toBeVisible();
    const outer = await radius(menu);
    const inner = await radius(menu.getByRole('menuitem').first());
    expect(outer.radius).toBeCloseTo(14, 1);
    expect(outer.pad).toBe(6);
    expect(inner.radius).toBeCloseTo(outer.radius - outer.pad, 1);
    const cap = menu.locator('.ui-kbd').first();
    expect(await cap.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(
      'rgba(0, 0, 0, 0)'
    );
    expect(await cap.evaluate((el) => getComputedStyle(el).boxShadow)).toBe('none');
    await page.keyboard.press('Escape');

    await gotoDocs(page, at('dropdown'));
    await page.getByRole('button', { name: /^Type:/ }).click();
    const list = page.getByRole('listbox', { name: 'Type' });

    await expect(list).toBeVisible();
    const box = await radius(list);
    const row = await radius(list.getByRole('option').first());
    expect(row.radius).toBeCloseTo(box.radius - box.pad, 1);
    await page.keyboard.press('Escape');

    await gotoDocs(page, at('command-palette'));
    await button(page, 'Browse everything').click();
    const palette = page.locator('dialog.palette');
    await expect(palette).toBeVisible();
    const panel = await radius(palette);
    const scroller = await radius(palette.getByRole('listbox'));
    const option = await radius(palette.getByRole('option').first());
    expect(panel.radius).toBeCloseTo(14, 1);
    expect(scroller.pad).toBe(6);
    expect(option.radius).toBeCloseTo(panel.radius - scroller.pad, 1);
  }
);

test('dialogs and sheets have the sheet radius, a tooltip the small control one', async ({
  warmPage: page
}) => {
  await gotoDocs(page, at('dialog'));
  await button(page, 'Rename project').click();
  const dialog = page.locator('dialog.ui-modal');
  await expect(dialog).toBeVisible();
  expect((await radius(dialog)).radius).toBeCloseTo(20, 1);
  expect((await radius(dialog.getByRole('button', { name: 'Close' }))).radius).toBeCloseTo(16, 1);

  await gotoDocs(page, at('sheet'));
  await button(page, 'Open details').click();
  await expect(page.locator('dialog.sheet')).toBeVisible();
  expect((await radius(page.locator('dialog.sheet'))).radius).toBeCloseTo(20, 1);

  await gotoDocs(page, at('tooltip'));
  await button(page, 'Restart').hover();
  const tip = page.getByRole('tooltip', { name: 'Restart' });
  await expect(tip).toBeVisible();
  expect((await radius(tip)).radius).toBeCloseTo(
    (await tip.evaluate((el: HTMLElement) => el.offsetHeight)) / 2,
    1
  );
});

test('a tooltip leaves the page running, a menu holds it', async ({ warmPage: page }) => {
  const held = () => page.evaluate(() => document.documentElement.hasAttribute('data-overlay'));
  await gotoDocs(page, at('tooltip'));
  await button(page, 'Restart').hover();
  await expect(page.getByRole('tooltip', { name: 'Restart' })).toBeVisible();
  expect(await held()).toBe(false);

  await gotoDocs(page, at('menu'));
  await button(page, 'Actions').click();
  await expect(page.getByRole('menu', { name: 'Deployment actions' })).toBeVisible();
  expect(await held()).toBe(true);
  await page.keyboard.press('Escape');
  await expect.poll(held).toBe(false);
});

test('menu rows share a height and their columns', everyMode, async ({ warmPage: page }) => {
  await gotoDocs(page, at('menu'));
  await button(page, 'Actions').click();
  const menu = page.getByRole('menu', { name: 'Deployment actions' });
  await expect(menu).toBeVisible();
  await expect.poll(() => moving(menu)).toBe(0);
  const rows = await menu.getByRole('menuitem').evaluateAll((items) =>
    items.map((item) => {
      const left = (selector: string) => item.querySelector(selector)?.getBoundingClientRect();
      const row = item.getBoundingClientRect();
      return {
        height: row.height,
        icon: left('.ui-menu-icon')?.left,
        label: left('.label')?.left,
        keys: left('.ui-menu-keys')?.right,
        end: row.right
      };
    })
  );
  expect(rows.length).toBeGreaterThan(3);
  const coarse = await page.evaluate(() => matchMedia('(pointer: coarse)').matches);
  expect(new Set(rows.map((row) => row.height))).toEqual(new Set([coarse ? 44 : 36]));
  expect(new Set(rows.map((row) => row.icon)).size).toBe(1);
  expect(new Set(rows.map((row) => row.label)).size).toBe(1);
  const keyed = rows.filter((row) => row.keys !== undefined);
  expect(keyed.length).toBeGreaterThan(1);
  expect(new Set(keyed.map((row) => row.keys)).size).toBe(1);
  expect(keyed[0].end - keyed[0].keys!).toBe(8);
});

test('rows without an icon start at the row padding and the rest share a column', async ({
  warmPage: page
}) => {
  await gotoDocs(page, at('menu'));
  await button(page, 'Mixed').click();
  const menu = page.getByRole('menu', { name: 'Project' });
  await expect(menu).toBeVisible();
  const lefts = await menu.getByRole('menuitem').evaluateAll((items) =>
    items.map((item) => {
      const range = document.createRange();
      const label = item.querySelector('.label') ?? item;
      range.selectNodeContents(label);
      return {
        icon: item.querySelector('.ui-menu-icon') !== null,
        left: Math.round(range.getBoundingClientRect().left - item.getBoundingClientRect().left)
      };
    })
  );
  expect(lefts.length).toBeGreaterThan(2);
  const bare = lefts.filter((row) => !row.icon).map((row) => row.left);
  const marked = lefts.filter((row) => row.icon).map((row) => row.left);
  expect(bare.length).toBeGreaterThan(0);
  expect(marked.length).toBeGreaterThan(0);
  expect(new Set(bare)).toEqual(new Set([8]));
  expect(new Set(marked).size).toBe(1);
  expect(marked[0]).toBeGreaterThan(8);
});

test('one highlight follows the pointer and the keys in a menu', async ({ warmPage: page }) => {
  await gotoDocs(page, at('menu'));
  await button(page, 'Actions').click();
  const menu = page.getByRole('menu', { name: 'Deployment actions' });
  const items = menu.getByRole('menuitem');
  await expect(menu).toBeVisible();
  await expect.poll(() => moving(menu)).toBe(0);
  const lit = () =>
    items.evaluateAll((rows) =>
      rows
        .filter((row) => {
          const fill = getComputedStyle(row).backgroundColor;
          const parts = fill.match(/[\d.e-]+/g) ?? [];
          return fill.includes('/') || fill.startsWith('rgba')
            ? parseFloat(parts[parts.length - 1]) > 0
            : fill !== 'transparent';
        })
        .map((row) => row.textContent?.trim().split(/\s+/)[0])
    );
  await items.nth(1).hover();
  await expect.poll(lit).toEqual(['Duplicate']);
  expect(await items.nth(1).evaluate((row) => getComputedStyle(row).transitionDuration)).toBe('0s');
  await page.keyboard.press('ArrowDown');
  await expect.poll(lit).toEqual(['Restart']);
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await expect.poll(lit).toEqual(['Edit']);
  await items.nth(2).hover();
  await expect.poll(lit).toEqual(['Restart']);
});

test(
  'a dialog keeps one rhythm and its actions on one edge',
  everyMode,
  async ({ warmPage: page }) => {
    await gotoDocs(page, at('dialog'));
    await button(page, 'Rename project').click();
    const dialog = page.locator('dialog.ui-modal');
    await expect(dialog).toBeVisible();
    await expect.poll(() => moving(dialog)).toBe(0);
    const narrow = isNarrow(page);
    const pad = 24;
    const layout = await dialog.evaluate((el) => {
      const box = (selector: string) => el.querySelector(selector)!.getBoundingClientRect();
      const panel = el.getBoundingClientRect();
      const actions = [...el.querySelectorAll('.ui-modal-footer > *')].map((node) =>
        node.getBoundingClientRect()
      );
      const title = el.querySelector('.ui-modal-title')!;
      return {
        width: panel.width,
        titleLeft: box('.ui-modal-title').left - panel.left,
        titleTop: box('.ui-modal-title').top - panel.top,
        titleSize: getComputedStyle(title).fontSize,
        titleLine: getComputedStyle(title).lineHeight,
        header: box('.ui-modal-header').height,
        toSubtitle: box('.ui-modal-description').top - box('.ui-modal-header').bottom,
        subtitleLine: getComputedStyle(el.querySelector('.ui-modal-description')!).lineHeight,
        toBody:
          el.querySelector('.ui-modal-description')!.nextElementSibling!.getBoundingClientRect()
            .top - box('.ui-modal-description').bottom,
        toActions: actions[0].top - box('.ui-modal-content').bottom,
        heights: actions.map((action) => action.height),
        widths: actions.map((action) => Math.round(action.width)),
        gap: actions[1].left - actions[0].right,
        end: panel.right - actions[actions.length - 1].right,
        bottom: panel.bottom - actions[0].bottom,
        start: actions[0].left - panel.left
      };
    });
    expect(layout.width).toBe(Math.min(352, page.viewportSize()!.width - 32));
    expect(layout.titleLeft).toBe(pad);
    expect(layout.header).toBe(44);
    expect(layout.titleTop).toBeCloseTo(22.5, 0);
    expect(layout.titleSize).toBe('15px');
    expect(layout.titleLine).toBe('20px');
    expect(layout.toSubtitle).toBe(12);
    expect(layout.subtitleLine).toBe('20px');
    expect(layout.toBody).toBe(16);
    expect(layout.toActions).toBe(24);
    expect(new Set(layout.heights).size).toBe(1);
    expect(layout.gap).toBe(8);
    expect(layout.end).toBe(pad);
    expect(layout.bottom).toBe(pad);
    if (narrow) {
      expect(layout.start).toBe(pad);
      expect(new Set(layout.widths).size).toBe(1);
    }
  }
);

test('a dialog with a form is 448 wide and a sheet 448, 8 from the edges', async ({
  warmPage: page
}) => {
  await gotoDocs(page, at('dialog'));
  await button(page, 'Edit settings').click();
  const dialog = page.locator('dialog.ui-modal');
  await expect(dialog).toBeVisible();
  await expect.poll(() => moving(dialog)).toBe(0);
  expect((await pose(dialog)).width).toBe(448);

  await gotoDocs(page, at('sheet'));
  await button(page, 'Open details').click();
  const sheet = page.locator('dialog.sheet');
  await expect(sheet).toBeVisible();
  await expect.poll(() => moving(sheet)).toBe(0);
  const box = await pose(sheet);
  const screen = page.viewportSize()!;
  expect(box.width).toBe(448);
  expect(box.top).toBe(8);
  expect(screen.width - box.left - box.width).toBe(8);
  expect(screen.height - box.top - box.height).toBe(8);
});

test('a dialog resizes smoothly between steps and still returns to its trigger', async ({
  warmPage: page
}) => {
  await gotoDocs(page, at('dialog'));
  await button(page, 'Add domain').click();
  const dialog = page.locator('dialog.ui-modal');
  await expect(dialog).toBeVisible();
  await expect.poll(() => moving(dialog)).toBe(0);
  const morph = dialog.locator('.ui-modal-morph');
  const before = await morph.evaluate((el) => el.getBoundingClientRect().height);
  await record(page);
  await dialog.getByRole('button', { name: 'Next' }).click();
  await expect(dialog.getByRole('button', { name: 'Check records' })).toBeVisible();
  await expect.poll(async () => (await recorded(page, 'ui-modal-morph')).length).toBe(1);
  const [resize] = await recorded(page, 'ui-modal-morph');
  await expect.poll(() => morph.evaluate((el) => el.getAnimations().length)).toBe(0);
  const after = await morph.evaluate((el) => el.getBoundingClientRect().height);
  expect(after - before).toBeGreaterThan(40);
  const heights = resize.frames.map((frame) => parseFloat(String(frame.height)));
  expect(heights[0]).toBeCloseTo(before, 1);
  expect(heights.at(-1)).toBeCloseTo(after, 1);
  expect(resize.duration).toBeGreaterThan(150);
  await expect(dialog.getByRole('button', { name: 'Check records' })).toBeInViewport({ ratio: 1 });

  const full = await pose(dialog);
  const centre = await centreOf(button(page, 'Add domain'));
  await hold(page, 'end');
  await page.keyboard.press('Escape');
  await expect(dialog).not.toHaveAttribute('data-open', '');
  await expect.poll(() => caught(page, dialog)).toBeGreaterThan(0);
  const last = await pose(dialog);
  const end = originOf(last, full);
  expect(last.scale).toBeCloseTo(0.94, 2);
  expect(Math.abs(end.x - centre.x)).toBeLessThan(2);
  expect(Math.abs(end.y - centre.y)).toBeLessThan(2);
  await release(page);
  await expect(dialog).toBeHidden();
});

test('the palette resizes at once while typing and smoothly when results load', async ({
  warmPage: page
}) => {
  await gotoDocs(page, at('command-palette'));
  await button(page, 'Browse everything').click();
  const palette = page.locator('dialog.palette');
  const morph = palette.locator('.morph');
  const options = palette.getByRole('option');
  const height = () => morph.evaluate((el) => el.getBoundingClientRect().height);
  await expect(palette).toBeVisible();
  await expect.poll(() => moving(palette)).toBe(0);
  const tall = await height();
  await record(page);
  await page.keyboard.type('billing');
  await expect(options).toHaveCount(1);
  await expect.poll(height).toBeLessThan(tall - 40);
  expect(await morph.evaluate((el) => el.getAnimations().length)).toBe(0);
  expect(await recorded(page, 'morph')).toEqual([]);
  expect(await recorded(page, 'option')).toEqual([]);
  expect(await options.first().evaluate((row) => row.getAnimations().length)).toBe(0);

  await gotoDocs(page, at('command-palette'));
  await button(page, 'Open after it fails').click();
  await expect(palette).toBeVisible();
  await expect.poll(() => moving(palette)).toBe(0);
  const short = await height();
  await record(page);
  await palette.getByRole('button', { name: 'Try again' }).click();
  await expect.poll(() => options.count()).toBeGreaterThan(3);
  await expect.poll(async () => (await recorded(page, 'morph')).length).toBeGreaterThan(0);
  const resizes = await recorded(page, 'morph');
  const grew = resizes.at(-1)!;
  const grown = grew.frames.map((frame) => parseFloat(String(frame.height)));
  const from = grown[0];
  const to = grown.at(-1)!;
  expect(to - from).toBeGreaterThan(40);
  expect(grew.duration).toBeGreaterThan(150);
  expect(to).toBeGreaterThan(short + 40);
});

test('the palette highlight moves at once', async ({ warmPage: page }) => {
  await gotoDocs(page, at('command-palette'));
  await button(page, 'Browse everything').click();
  const palette = page.locator('dialog.palette');
  await expect(palette.getByRole('option').first()).toBeVisible();
  await expect.poll(() => moving(palette)).toBe(0);
  const pill = palette.locator('.pill');
  const top = () => pill.evaluate((el) => el.getBoundingClientRect().top);
  const first = await top();
  await page.keyboard.press('ArrowDown');
  await expect.poll(top).toBeGreaterThan(first);
  expect(await pill.evaluate((el) => el.getAnimations().length)).toBe(0);
  expect(await palette.locator('.pill').count()).toBe(1);
});

const toastsOf = (page: Page) =>
  page.getByRole('region', { name: 'Notifications' }).locator('.toast:not([data-exiting])');

const tops = (items: Locator) =>
  items.evaluateAll((all) => all.map((item) => item.getBoundingClientRect().top));

const still = (items: Locator) =>
  items.evaluateAll((all) =>
    all.every((item) => item.hasAttribute('data-ready') && item.getAnimations().length === 0)
  );

const rising = (values: number[]) =>
  values.every((value, i) => i === 0 || Math.abs(value) > Math.abs(values[i - 1]));

test('a toast arrives from its screen edge on a spring and leaves quicker', async ({
  warmPage: page
}) => {
  await gotoDocs(page, at('toast'));
  const toast = toastsOf(page).first();
  await hold(page, 'start', '.toast');
  await button(page, 'Show error').click();
  await expect(toast).toHaveAttribute('data-ready');
  await expect.poll(() => caught(page, toast)).toBeGreaterThan(0);
  const first = await pose(toast);
  const entrance = await lasts(toast, 'scale');
  const curve = await toast.evaluate((el) => getComputedStyle(el).transitionTimingFunction);
  const path: number[] = [];
  for (const part of [0.05, 0.1, 0.15, 0.2, 0.25]) {
    await seek(page, part);
    path.push((await pose(toast)).scale - first.scale);
  }
  await release(page);
  await expect.poll(() => still(toastsOf(page))).toBe(true);
  const full = await pose(toast);
  expect(first.scale).toBeCloseTo(0.92, 2);
  expect(first.opacity).toBe(0);
  expect(Math.abs(first.shift - full.shift)).toBe(60);
  expect(first.top).toBeGreaterThanOrEqual(page.viewportSize()!.height);
  expect(full.scale).toBe(1);
  expect(full.opacity).toBe(1);
  expect(curve).toContain('linear(');
  expect(path.every((step) => step > 0 && step < 0.1)).toBe(true);
  expect(rising(path)).toBe(true);

  await hold(page, 'end', '.toast');
  await toast.getByRole('button', { name: 'Dismiss' }).click();
  const leaving = page.locator('.toast[data-exiting]');
  await expect.poll(() => caught(page, leaving)).toBeGreaterThan(0);
  const exit = await lasts(leaving, 'scale');
  const last = await pose(leaving);
  expect(exit).toBeLessThan(entrance);
  expect(last.scale).toBeCloseTo(0.92, 2);
  expect(last.opacity).toBeLessThan(0.05);
  await release(page);
  await expect(page.getByRole('region', { name: 'Notifications' }).locator('.toast')).toHaveCount(
    0
  );
});

test('dismissing the middle of three toasts lets the others close the gap', async ({
  warmPage: page
}) => {
  await gotoDocs(page, at('toast'));
  const live = toastsOf(page);
  for (let i = 0; i < 3; i++) {
    await button(page, 'Show error').click();
    await expect(live).toHaveCount(i + 1);
  }
  await expect.poll(() => still(live)).toBe(true);
  const rest = await tops(live);
  expect(rest[1] - rest[0]).toBe(10);
  await live.last().hover();
  await expect.poll(async () => (await tops(live))[1] - (await tops(live))[0]).toBe(52);
  await expect.poll(() => still(live)).toBe(true);
  const before = await tops(live);
  expect(before[1] - before[0]).toBe(52);
  expect(before[2] - before[1]).toBe(52);

  await hold(page, 'start', '.toast');
  await live.nth(1).getByRole('button', { name: 'Dismiss' }).click();
  await expect(live).toHaveCount(2);
  await expect.poll(() => caught(page, live.first())).toBeGreaterThan(0);
  expect(await tops(live)).toEqual([before[0], before[2]]);
  expect(await lasts(live.first(), 'translate')).toBeGreaterThan(150);
  expect(await lasts(live.first(), 'transform')).toBe(0);
  const path: number[] = [];
  for (const part of [0.05, 0.1, 0.15, 0.2, 0.25, 0.3]) {
    await seek(page, part);
    const now = await tops(live);
    expect(now[1]).toBe(before[2]);
    path.push(now[0] - before[0]);
  }
  await release(page);
  await expect.poll(() => still(live)).toBe(true);
  const after = await tops(live);

  expect(after).toEqual([before[1], before[2]]);
  expect(path.every((step) => step > 0 && step < 52)).toBe(true);
  expect(rising(path)).toBe(true);
  expect(new Set(path.map((step) => step.toFixed(1))).size).toBe(path.length);
});

test('a new toast pushes the others along', async ({ warmPage: page }) => {
  await gotoDocs(page, at('toast'));
  const live = toastsOf(page);
  await button(page, 'Show error').click();
  await expect(live).toHaveCount(1);
  await expect.poll(() => still(live)).toBe(true);
  const [start] = await tops(live);

  await hold(page, 'start', '.toast');
  await button(page, 'Show error').click();
  await expect(live).toHaveCount(2);
  await expect.poll(() => caught(page, live.first())).toBeGreaterThan(0);
  expect((await tops(live))[0]).toBe(start);
  expect(await lasts(live.first(), 'translate')).toBeGreaterThan(150);
  expect(await lasts(live.first(), 'transform')).toBe(0);
  const path: number[] = [];
  for (const part of [0.05, 0.1, 0.15, 0.2, 0.25, 0.3]) {
    await seek(page, part);
    path.push(start - (await tops(live))[0]);
  }
  await expect(live.nth(1)).toHaveAttribute('data-ready');
  await expect.poll(() => caught(page, live.nth(1))).toBeGreaterThan(0);
  await release(page);
  await expect.poll(() => still(live)).toBe(true);
  const after = await tops(live);

  expect(start - after[0]).toBe(10);
  expect(after[1]).toBe(start);
  expect(path.every((step) => step > 0 && step < 10)).toBe(true);
  expect(rising(path)).toBe(true);
});

test('a tooltip works out its wait again on every hover', async ({ warmPage: page }) => {
  await gotoDocs(page, at('tooltip'));
  await button(page, 'Redeploy').scrollIntoViewIfNeeded();
  await page.evaluate(() => {
    const times: Record<string, number> = {};
    (window as Window & { e2eWaits?: typeof times }).e2eWaits = times;
    for (const name of ['Redeploy', 'Roll back']) {
      const host = document.querySelector(`button[aria-label="${name}"]`)!.parentElement!;
      host.addEventListener('pointerenter', () => {
        times[`${name} in`] = performance.now();
        delete times[`${name} open`];
      });
      const tip = [...document.querySelectorAll('[role="tooltip"]')].find(
        (el) => el.textContent?.trim() === name
      )!;
      new MutationObserver(() => {
        if (!tip.hasAttribute('data-open') || times[`${name} open`]) return;
        times[`${name} open`] = performance.now();
      }).observe(tip, { attributes: true, attributeFilter: ['data-open'] });
    }
  });
  const tip = (name: string) => page.getByRole('tooltip', { name, includeHidden: true });
  const waited = (name: string) =>
    page.evaluate((name) => {
      const times = (window as Window & { e2eWaits?: Record<string, number> }).e2eWaits!;
      return times[`${name} open`] - times[`${name} in`];
    }, name);
  const rest = async () => {
    await page.mouse.move(4, 4);
    await expect(tip('Redeploy')).not.toHaveAttribute('data-open', '');
    await expect(tip('Roll back')).not.toHaveAttribute('data-open', '');
    await page.waitForTimeout(450);
  };

  await button(page, 'Redeploy').hover();
  await expect(tip('Redeploy')).toHaveAttribute('data-open', '');
  expect(await waited('Redeploy')).toBeGreaterThanOrEqual(480);
  await button(page, 'Roll back').hover();
  await expect(tip('Roll back')).toHaveAttribute('data-open', '');
  expect(await waited('Roll back')).toBeLessThan(150);

  await rest();
  await button(page, 'Roll back').hover();
  await expect(tip('Roll back')).toHaveAttribute('data-open', '');
  expect(await waited('Roll back')).toBeGreaterThanOrEqual(480);
  await button(page, 'Redeploy').hover();
  await expect(tip('Redeploy')).toHaveAttribute('data-open', '');
  expect(await waited('Redeploy')).toBeLessThan(150);
  await rest();
});

test('the first tooltip waits and the next one in the group shows at once', async ({
  warmPage: page
}) => {
  await gotoDocs(page, at('tooltip'));
  const first = page.getByRole('tooltip', { name: 'Redeploy', includeHidden: true });
  const second = page.getByRole('tooltip', { name: 'Roll back', includeHidden: true });
  await button(page, 'Redeploy').scrollIntoViewIfNeeded();
  await record(page);
  await page.evaluate(() => {
    const times: Record<string, number> = {};
    (window as Window & { e2eTips?: typeof times }).e2eTips = times;
    for (const name of ['Redeploy', 'Roll back']) {
      const host = document.querySelector(`button[aria-label="${name}"]`)!.parentElement!;
      host.addEventListener('pointerenter', () => (times[`${name} in`] = performance.now()));
      const tip = [...document.querySelectorAll('[role="tooltip"]')].find(
        (el) => el.textContent?.trim() === name
      )!;
      new MutationObserver(() => {
        if (!tip.hasAttribute('data-open') || times[`${name} open`]) return;
        times[`${name} open`] = performance.now();
        const style = getComputedStyle(tip);
        times[`${name} opacity`] = Number(style.opacity);
        times[`${name} scale`] = style.scale === 'none' ? 1 : parseFloat(style.scale);
      }).observe(tip, { attributes: true, attributeFilter: ['data-open'] });
    }
  });
  await button(page, 'Redeploy').hover();
  await expect(first).toHaveAttribute('data-open', '');
  await expect.poll(() => moving(first)).toBe(0);
  const from = await pose(first);
  expect(await recorded(page, 'tip')).toEqual([]);

  await button(page, 'Roll back').hover();
  await expect(second).toHaveAttribute('data-open', '');
  await expect.poll(async () => (await recorded(page, 'tip')).length).toBe(1);
  await expect(first).not.toHaveAttribute('data-open', '');
  expect(await first.evaluate((el) => getComputedStyle(el).display)).toBe('none');
  await expect.poll(() => second.evaluate((el) => el.getAnimations().length)).toBe(0);
  const to = await pose(second);

  const times = await page.evaluate(
    () => (window as Window & { e2eTips?: Record<string, number> }).e2eTips!
  );
  expect(times['Redeploy open'] - times['Redeploy in']).toBeGreaterThanOrEqual(480);
  expect(times['Redeploy opacity']).toBe(0);
  expect(times['Roll back open'] - times['Roll back in']).toBeLessThan(150);
  expect(times['Roll back opacity']).toBe(1);
  expect(times['Roll back scale']).toBe(1);
  const [glide] = await recorded(page, 'tip');
  const [dx, dy = 0] = String(glide.frames[0].translate).split(' ').map(parseFloat);
  expect(dx).toBeCloseTo(from.left - to.left, 0);
  expect(dy).toBeCloseTo(from.top - to.top, 0);
  expect(String(glide.frames[1].translate)).toBe('0 0');
});

for (const tier of ['media', 'motion-reduce'] as const) {
  for (const grown of GROWN) {
    test(`with reduced motion (${tier}) a ${grown.name} only fades`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: tier === 'media' ? 'reduce' : 'no-preference' });
      await gotoDocs(page, at(grown.path));
      if (tier !== 'media')
        await page.evaluate(() => document.documentElement.classList.add('motion-reduce'));
      const panel = grown.panel(page);
      await grown.trigger(page).scrollIntoViewIfNeeded();
      await page.evaluate(() => {
        const seen: string[] = [];
        (window as Window & { e2eCalm?: string[] }).e2eCalm = seen;
        const tick = () => {
          for (const el of document.querySelectorAll('[data-grow]')) {
            const style = getComputedStyle(el);
            if (style.display === 'none') continue;
            seen.push(`${style.scale} ${style.translate} ${style.transform}`);
          }
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
      await hold(page, 'start');
      await (grown.open ? grown.open(page) : grown.trigger(page).click());
      await expect(panel).toHaveAttribute('data-open', '');
      await expect.poll(() => caught(page, panel)).toBeGreaterThan(0);
      const first = await pose(panel);
      expect(first.opacity).toBe(0);
      expect(first.scale).toBe(1);
      expect(first.shift).toBe(0);
      await release(page);
      await expect.poll(() => moving(panel)).toBe(0);
      const full = await pose(panel);
      expect(first.left).toBe(full.left);
      expect(first.top).toBe(full.top);
      expect(first.width).toBe(full.width);
      await (grown.close ? grown.close(page) : page.keyboard.press('Escape'));
      await expect(panel).toBeHidden();
      const seen = await page.evaluate(
        () => (window as Window & { e2eCalm?: string[] }).e2eCalm ?? []
      );
      expect(seen.length).toBeGreaterThan(0);
      expect([...new Set(seen)]).toEqual([seen[0]]);
    });
  }
}

for (const grown of GROWN.filter(({ name }) => ['popover', 'menu', 'dropdown'].includes(name))) {
  test(`opening a ${grown.name} near the bottom edge leaves the page where it was`, async ({
    page
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 1440, height: 700 });
    await gotoDocs(page, at(grown.path));
    const trigger = grown.trigger(page);
    const panel = grown.panel(page);
    await trigger.click();
    await expect(panel).toBeFocused();
    const room = 8 + (await panel.evaluate((el: HTMLElement) => el.offsetHeight)) + 4;
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    const before = await trigger.evaluate((el, room) => {
      const below = () => innerHeight - el.getBoundingClientRect().bottom;
      scrollBy({ top: room - below(), behavior: 'instant' });
      return { below: below(), scroll: scrollY };
    }, room);
    expect(Math.abs(before.below - room)).toBeLessThan(1);
    await trigger.click();
    await expect(panel).toBeFocused();
    await expect.poll(() => moving(panel)).toBe(0);
    expect(await page.evaluate(() => scrollY)).toBe(before.scroll);
    await expect(panel).toBeInViewport({ ratio: 1 });
  });
}

test('a calendar in a short window opens on its day and leaves the page still', async ({
  page
}) => {
  await page.setViewportSize({ width: 1440, height: 340 });
  await gotoDocs(page, '/components/forms/input');
  const box = page
    .locator('figure')
    .filter({ has: page.locator('figcaption', { hasText: /^Date$/ }) });
  await box.locator('input').fill('2026-12-31');
  const opener = box.getByRole('button', { name: 'Open calendar' });
  const before = await opener.evaluate((el) => {
    scrollBy({ top: el.getBoundingClientRect().top - 80, behavior: 'instant' });
    return scrollY;
  });
  await opener.click();
  const calendar = page.getByRole('dialog', { name: 'Calendar' });
  const day = calendar.getByRole('button', { name: /December 31, 2026/ });
  await expect(day).toBeFocused();
  await expect.poll(() => moving(calendar)).toBe(0);
  const body = calendar.locator('.ui-float-body');
  expect(await body.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeGreaterThan(20);
  await expect(day).toBeInViewport({ ratio: 0.95 });
  expect(await page.evaluate(() => scrollY)).toBe(before);
});

test('a dropdown too tall for a short window is scrolled into view', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 300 });
  await gotoDocs(page, at('dropdown'));
  const trigger = page.getByRole('button', { name: /^Type:/ });
  await trigger.evaluate((el) => {
    const box = el.getBoundingClientRect();
    scrollBy({ top: box.top + box.height / 2 - innerHeight / 2, behavior: 'instant' });
  });
  await trigger.click();
  const panel = page.locator('.ui-popover[aria-label="Type"]');
  await expect(panel).toBeFocused();
  await expect(panel).toBeInViewport({ ratio: 1 });
});

test('with reduced motion toasts fade in place and the stack jumps', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await gotoDocs(page, at('toast'));
  const live = toastsOf(page);
  await hold(page, 'start', '.toast');
  await button(page, 'Show error').click();
  await expect(live.first()).toHaveAttribute('data-ready');
  await expect.poll(() => moving(live.first())).toBeGreaterThan(0);
  const first = await pose(live.first());
  const running = await live
    .first()
    .evaluate((el) =>
      el.getAnimations().map((animation) => (animation as CSSTransition).transitionProperty)
    );
  await release(page);
  await expect.poll(() => still(live)).toBe(true);
  const full = await pose(live.first());
  expect(running).toEqual(['opacity']);
  expect(first.opacity).toBe(0);
  expect(
    await live.first().evaluate((el) => {
      const style = getComputedStyle(el);
      return [style.getPropertyValue('--motion-move').trim(), style.translate, style.scale];
    })
  ).toEqual(['0', expect.stringMatching(/^0px/), '1']);
  expect({ ...first, opacity: 1 }).toEqual(full);

  await hold(page, 'start', '.toast');
  await button(page, 'Show error').click();
  await expect(live).toHaveCount(2);
  await expect(live.nth(1)).toHaveAttribute('data-ready');
  await page.evaluate(() => (window as Held).e2ePin?.());
  expect(await lasts(live.first(), 'translate')).toBeLessThan(1);
  await release(page);
  await expect.poll(async () => full.top - (await pose(live.first())).top).toBe(10);
});

test('focus goes back to the trigger the moment a dialog starts to close', async ({
  warmPage: page
}) => {
  await gotoDocs(page, at('dialog'));
  const trigger = button(page, 'Rename project');
  await trigger.click();
  const dialog = page.locator('dialog.ui-modal');
  await expect(dialog).toHaveAttribute('data-open', '');
  await expect.poll(() => moving(dialog)).toBe(0);
  const state = await page.evaluate(async () => {
    document.activeElement!.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
    );
    await new Promise((done) => requestAnimationFrame(done));
    const el = document.querySelector('dialog.ui-modal');
    return {
      present: !!el,
      modal: !!el?.matches(':modal'),
      inert: (el as HTMLElement | null)?.inert,
      pointer: el ? getComputedStyle(el).pointerEvents : '',
      focus: document.activeElement?.textContent?.trim()
    };
  });
  expect(state).toEqual({
    present: true,
    modal: false,
    inert: true,
    pointer: 'none',
    focus: 'Rename project'
  });
  await expect(dialog).toHaveCount(0);
});

test('the page takes clicks again the moment a dialog starts to close', async ({
  warmPage: page
}) => {
  await gotoDocs(page, at('dialog'));
  await button(page, 'Rename project').click();
  const closing = page.locator('dialog.ui-modal', { hasText: 'The address stays the same.' });
  await expect(closing).toHaveAttribute('data-open', '');
  await expect.poll(() => moving(closing)).toBe(0);
  await hold(page, 'start');
  await page.keyboard.press('Escape');
  await expect.poll(() => caught(page, closing)).toBeGreaterThan(0);
  expect((await pose(closing)).opacity).toBe(1);
  await button(page, 'Restart service').click();
  const next = page.getByRole('dialog', { name: 'Restart worker' });
  await expect(next).toBeVisible();
  await expect(closing).toHaveCount(1);
  await release(page);
  await expect(closing).toHaveCount(0);
  await expect(next).toBeVisible();
  await expect(next).toHaveAttribute('data-open', '');
});

test('the second click of a double click never lands behind a closing dialog', async ({
  warmPage: page
}) => {
  await gotoDocs(page, at('dialog'));
  await button(page, 'Rename project').click();
  const dialog = page.locator('dialog.ui-modal');
  await expect(dialog).toHaveAttribute('data-open', '');
  await expect.poll(() => moving(dialog)).toBe(0);
  await page.evaluate(() => {
    const seen: number[] = [];
    (window as { e2eClicks?: number[] }).e2eClicks = seen;
    document.addEventListener('click', (event) => seen.push(event.detail));
  });
  await dialog.getByRole('button', { name: 'Cancel' }).dblclick();
  await expect(dialog).toHaveCount(0);
  expect(await page.evaluate(() => (window as { e2eClicks?: number[] }).e2eClicks)).toEqual([1]);
  await button(page, 'Restart service').click();
  await expect(page.getByRole('dialog', { name: 'Restart worker' })).toBeVisible();
});

test('a click outside closes a dialog, a sheet and a popover', async ({ warmPage: page }) => {
  for (const [path, opener, selector] of [
    ['dialog', 'Rename project', 'dialog.ui-modal'],
    ['sheet', 'Open details', 'dialog.sheet'],
    ['popover', 'Share', '.ui-popover[aria-label="Share"]']
  ] as const) {
    await gotoDocs(page, at(path));
    await button(page, opener).click();
    const panel = page.locator(selector);
    await expect(panel).toBeVisible();
    await expect.poll(() => moving(panel)).toBe(0);
    await page.mouse.click(8, page.viewportSize()!.height - 8);
    await expect(panel).toBeHidden();
  }
});

test('an open dialog keeps the page behind it from scrolling', async ({ warmPage: page }) => {
  await gotoDocs(page, at('dialog'));
  await button(page, 'Edit settings').click();
  const dialog = page.locator('dialog.ui-modal');
  await expect(dialog).toBeVisible();
  await expect.poll(() => moving(dialog)).toBe(0);
  const before = await page.evaluate(() => scrollY);
  await dialog.locator('.ui-modal-body').hover();
  for (let i = 0; i < 12; i++) await page.mouse.wheel(0, 400);
  await page.waitForTimeout(150);
  expect(await page.evaluate(() => scrollY)).toBe(before);
  expect(await dialog.locator('.ui-modal-body').evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
});

type Stroke = { y: number; at: number };

async function phoneSheet(page: Page) {
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoDocs(page, at('sheet'));
  const sheet = page.locator('dialog.sheet');
  const top = () => sheet.evaluate((el) => el.getBoundingClientRect().top);
  const open = async () => {
    await button(page, 'Open details').click();
    await expect(sheet).toHaveAttribute('data-open', '');
    await expect.poll(() => moving(sheet)).toBe(0);
    const box = (await sheet.boundingBox())!;
    return { rest: box.y, height: box.height, x: box.x + box.width / 2, y: box.y + 12 };
  };
  const input = await page.context().newCDPSession(page);
  let clock = Date.now() / 1000;
  const send = (type: string, x: number, y: number, held: boolean) =>
    input.send('Input.dispatchMouseEvent', {
      type: type as 'mouseMoved',
      x,
      y,
      button: type === 'mouseMoved' && !held ? 'none' : 'left',
      buttons: type === 'mouseReleased' || !held ? 0 : 1,
      clickCount: type === 'mouseMoved' ? 0 : 1,
      timestamp: clock
    });
  const press = async (x: number, y: number) => {
    clock += 1;
    await send('mouseMoved', x, y, false);
    await send('mousePressed', x, y, true);
  };
  const drag = async (x: number, from: number, strokes: Stroke[]) => {
    const start = clock;
    for (const stroke of strokes) {
      clock = start + stroke.at / 1000;
      await send('mouseMoved', x, from + stroke.y, true);
    }
    return { start, last: from + strokes[strokes.length - 1]!.y };
  };
  const lift = async (x: number, y: number, after: number) => {
    clock += after / 1000;
    await send('mouseReleased', x, y, false);
  };
  const steady = (to: number, speed: number, from = 0, step = 10): Stroke[] => {
    const strokes: Stroke[] = [];
    const count = Math.max(1, Math.round(Math.abs(to - from) / ((Math.abs(speed) * step) / 1000)));
    for (let i = 1; i <= count; i++)
      strokes.push({ y: from + ((to - from) * i) / count, at: i * step });
    return strokes;
  };
  const watch = () =>
    sheet.evaluate((el) => {
      const seen: number[] = [];
      (window as { e2eDragged?: number[] }).e2eDragged = seen;
      new MutationObserver(() => {
        const set = (el as HTMLElement).style.transform;
        seen.push(set ? new DOMMatrix(set).m42 : 0);
      }).observe(el, { attributes: true, attributeFilter: ['style'] });
    });
  const watched = () => page.evaluate(() => (window as { e2eDragged?: number[] }).e2eDragged ?? []);
  const shut = async () => {
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
  };
  return { sheet, top, open, press, drag, lift, steady, watch, watched, shut };
}

test('a dragged sheet starts after 10 px, follows 1:1 and resists past its edge', async ({
  page
}) => {
  const { sheet, top, open, press, drag, lift, shut } = await phoneSheet(page);
  const { rest, x, y } = await open();
  await press(x, y);
  await drag(x, y, [{ y: 8, at: 20 }]);
  expect(await top()).toBe(rest);
  await drag(x, y, [{ y: 40, at: 200 }]);
  expect(await top()).toBeCloseTo(rest + 30, 1);
  await drag(x, y, [{ y: 100, at: 400 }]);
  expect(await top()).toBeCloseTo(rest + 90, 1);
  await drag(x, y, [{ y: -30, at: 800 }]);
  expect(await top()).toBeCloseTo(rest - 20 * 0.55, 1);
  await lift(x, y - 30, 200);
  await expect(sheet).toHaveAttribute('data-open', '');
  await expect.poll(top).toBe(rest);
  await expect.poll(() => sheet.evaluate((el) => el.style.transform)).toBe('');
  await shut();
});

test('a slow drag closes a sheet from 40% of its height, and a cancelled one never does', async ({
  page
}) => {
  const { sheet, top, open, press, drag, lift, steady, shut } = await phoneSheet(page);
  let { rest, height, x, y } = await open();

  await press(x, y);
  let at = Math.floor(height * 0.35) + 10;
  await drag(x, y, steady(at, 200, 0, 40));
  await lift(x, y + at, 200);
  await expect(sheet).toHaveAttribute('data-open', '');
  await expect.poll(top).toBe(rest);

  await press(x, y);
  at = Math.ceil(height * 0.45) + 10;
  await drag(x, y, steady(at, 200, 0, 40));
  await sheet.evaluate((el) => {
    for (const each of [el, ...el.querySelectorAll('*')])
      each.dispatchEvent(new PointerEvent('pointercancel', { pointerId: 1 }));
  });
  await lift(x, y + at, 200);
  await expect(sheet).toHaveAttribute('data-open', '');
  await expect.poll(top).toBe(rest);
  await shut();

  ({ rest, height, x, y } = await open());
  await press(x, y);
  await drag(x, y, steady(at, 200, 0, 40));
  await lift(x, y + at, 200);
  await expect(sheet).not.toHaveAttribute('data-open', '');
  await expect(sheet).toBeHidden();
});

test('a short quick flick down closes a sheet, a quick flick up keeps it open', async ({
  page
}) => {
  const { sheet, top, open, press, drag, lift, steady } = await phoneSheet(page);
  let { rest, height, x, y } = await open();

  await press(x, y);
  let at = Math.ceil(height * 0.7);
  await drag(x, y, steady(at, 200, 0, 40));
  await drag(x, y, steady(at - 30, -1000, at));
  expect(await top()).toBeGreaterThan(rest + height * 0.4);
  await lift(x, y + at - 30, 5);
  await expect(sheet).toHaveAttribute('data-open', '');
  await expect.poll(top).toBe(rest);

  await press(x, y);
  at = 60;
  expect(at).toBeLessThan(height * 0.4);
  await drag(x, y, steady(at, 1000));
  await lift(x, y + at, 5);
  await expect(sheet).not.toHaveAttribute('data-open', '');
  expect(await lasts(sheet, 'translate')).toBe(0);
  expect(await lasts(sheet, 'display')).toBeGreaterThan(0);
  await expect(sheet).toBeHidden();

  ({ rest, height, x, y } = await open());
  await press(x, y);
  await drag(x, y, steady(at, 1000));
  await lift(x, y + at, 80);
  await expect(sheet).toHaveAttribute('data-open', '');
  await expect.poll(top).toBe(rest);
});

test('a released sheet keeps the speed it was let go at', async ({ page }) => {
  const { sheet, top, open, press, drag, lift, steady, watch, watched } = await phoneSheet(page);
  const { rest, x, y } = await open();
  await watch();

  await press(x, y);
  await drag(x, y, steady(40, 450));
  const let_go = (await top()) - rest;
  expect(let_go).toBeCloseTo(30, 1);
  await lift(x, y + 40, 5);
  await expect.poll(top).toBe(rest);
  const back = await watched();
  expect(Math.max(...back)).toBeGreaterThan(let_go + 2);
  expect(back[back.length - 1]).toBe(0);
  await expect(sheet).toHaveAttribute('data-open', '');

  await press(x, y);
  await drag(x, y, steady(40, 450));
  await lift(x, y + 40, 80);
  await expect.poll(top).toBe(rest);
  const paused = (await watched()).slice(back.length);
  expect(Math.max(...paused)).toBeCloseTo(30, 1);
});

test('a sheet grabbed while it opens stays under the finger', async ({ page }) => {
  const { sheet, top, open, press, drag, lift, shut } = await phoneSheet(page);
  const { rest, height } = await open();
  await shut();

  await button(page, 'Open details').click();
  await expect
    .poll(() =>
      sheet.evaluate((el) => {
        const slide = el
          .getAnimations()
          .find((each) => each instanceof CSSTransition && each.transitionProperty === 'translate');
        if (!slide) return false;
        slide.pause();
        slide.currentTime = Number(slide.effect?.getComputedTiming().endTime) * 0.45;
        return true;
      })
    )
    .toBe(true);
  const caughtAt = await top();
  expect(caughtAt).toBeGreaterThan(rest + 10);
  expect(caughtAt).toBeLessThan(rest + height * 0.25);
  const x = 195;
  const y = caughtAt + 12;
  await press(x, y);
  expect(await top()).toBeCloseTo(caughtAt, 1);
  expect(await lasts(sheet, 'translate')).toBe(0);
  await drag(x, y, [{ y: 30, at: 100 }]);
  expect(await top()).toBeCloseTo(caughtAt + 20, 1);
  await lift(x, y + 30, 200);
  await expect(sheet).toHaveAttribute('data-open', '');
  await expect.poll(top).toBe(rest);
});

test('with reduced motion a dragged sheet follows, then fades instead of being thrown', async ({
  page
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const { sheet, top, open, press, drag, lift, steady, watch, watched } = await phoneSheet(page);
  const { rest, x, y } = await open();
  await record(page);
  await watch();

  await press(x, y);
  await drag(x, y, steady(40, 450));
  expect(await top()).toBeCloseTo(rest + 30, 1);
  const before = (await watched()).length;
  await lift(x, y + 40, 5);
  await expect.poll(top).toBe(rest);
  expect((await watched()).slice(before)).toEqual([0]);
  const fades = await recorded(page, 'sheet');
  expect(fades).toHaveLength(1);
  expect(fades[0]!.duration).toBe(110);
  expect(fades[0]!.frames.map((frame) => Number(frame.opacity))).toEqual([1, 0, 0, 1]);

  await press(x, y);
  await drag(x, y, steady(60, 1000));
  const thrown = (await watched()).length;
  await lift(x, y + 60, 5);
  await expect(sheet).toBeHidden();
  expect((await watched()).slice(thrown)).toEqual([]);
  expect(await recorded(page, 'sheet')).toHaveLength(1);
});

test("a combobox list is on main's glass too", async ({ page }) => {
  await gotoDocs(page, '/components/pickers/combobox');
  const field = page.getByRole('combobox', { name: 'Repository' }).first();
  await field.click();
  const list = page.locator('.ui-list:popover-open').first();
  await expect(list).toBeVisible();
  expect(await list.getAttribute('data-material')).toBeNull();
  const glass = await ground(list);
  expect(glass.filter).toBe(GLASS_BLUR);
  expect(alpha(glass.fill)).toBeCloseTo(0.78, 2);
  expect(await list.evaluate((el) => getComputedStyle(el).borderTopWidth)).toBe('0px');
});

test('a tooltip shown at once still leaves with its exit, and waits again later', async ({
  warmPage: page
}) => {
  await gotoDocs(page, at('tooltip'));
  const first = page.getByRole('tooltip', { name: 'Redeploy', includeHidden: true });
  const second = page.getByRole('tooltip', { name: 'Roll back', includeHidden: true });
  await button(page, 'Redeploy').scrollIntoViewIfNeeded();
  await button(page, 'Redeploy').hover();
  await expect(first).toHaveAttribute('data-open', '');
  await button(page, 'Roll back').hover();
  await expect(second).toHaveAttribute('data-open', '');
  await expect(second).not.toHaveAttribute('data-warm', '');
  await expect.poll(() => moving(second)).toBe(0);

  await hold(page, 'end');
  await page.mouse.move(2, 400);
  await expect(second).not.toHaveAttribute('data-open', '');
  await expect.poll(() => caught(page, second)).toBeGreaterThan(0);
  expect(await lasts(second, 'opacity')).toBeGreaterThan(50);
  expect(await second.evaluate((el) => getComputedStyle(el).display)).not.toBe('none');
  await release(page);
  await expect(second).toBeHidden();
});

test('the tooltip page shows one tooltip open at rest', everyMode, async ({ warmPage: page }) => {
  await gotoDocs(page, at('tooltip'));
  const open = page.locator('[role="tooltip"][data-open]');
  await expect(open).toHaveCount(1);
  await expect(open).toHaveText(/Switch branch/);
  await expect(open).toBeVisible();
  await expect.poll(() => moving(open)).toBe(0);
  const tip = (await open.boundingBox())!;
  const host = (await page.getByRole('button', { name: 'main' }).first().boundingBox())!;
  expect(tip.y - (host.y + host.height)).toBeCloseTo(8, 0);
  expect(tip.x).toBeCloseTo(host.x, 0);
  const code = (await page
    .getByRole('button', { name: /^Show code/ })
    .first()
    .boundingBox())!;
  const frame = (await page.locator('.frame-box').first().boundingBox())!;
  expect(tip.y).toBeGreaterThan(code.y + code.height);
  expect(tip.y + tip.height).toBeLessThan(frame.y + frame.height);
  await page.mouse.move(host.x + 4, host.y + 4);
  await page.mouse.move(2, 400);
  await expect(open).toHaveCount(1);
});

test('on a phone the popover content fills the sheet, 24 from each edge', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const [path, opener, label] of [
    ['popover', 'Share', 'Share'],
    ['popover', 'Invite someone', 'Invite someone']
  ] as const) {
    await gotoDocs(page, at(path));
    await button(page, opener).click();
    const panel = page.locator(`.ui-popover[aria-label="${label}"]`);
    await expect(panel).toHaveAttribute('data-open', '');
    await expect.poll(() => moving(panel)).toBe(0);
    const field = (await panel.getByRole('textbox').boundingBox())!;
    expect(field.x).toBe(24);
    expect(field.x + field.width).toBe(390 - 24);
    const last = (await panel.getByRole('button').last().boundingBox())!;
    expect(last.x + last.width).toBe(390 - 24);
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
  }

  await page.setViewportSize({ width: 1280, height: 800 });
  await gotoDocs(page, at('popover'));
  await button(page, 'Share').click();
  const panel = page.locator('.ui-popover[aria-label="Share"]');
  await expect(panel).toHaveAttribute('data-open', '');
  await expect.poll(() => moving(panel)).toBe(0);
  const box = (await panel.boundingBox())!;
  const field = (await panel.getByRole('textbox').boundingBox())!;
  expect(field.width).toBe(256);
  expect(field.x - box.x).toBe(12);
  expect(box.width).toBe(256 + 24);
});

test('a docked popover stays above the on-screen keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    const screen = new EventTarget() as EventTarget & Record<string, number>;
    Object.assign(screen, { width: 390, height: 844, offsetTop: 0, offsetLeft: 0, scale: 1 });
    Object.defineProperty(window, 'visualViewport', { value: screen, configurable: true });
  });
  await gotoDocs(page, at('popover'));
  await button(page, 'Share').click();
  const panel = page.locator('.ui-popover[aria-label="Share"]');
  await expect(panel).toHaveAttribute('data-open', '');
  await expect.poll(() => moving(panel)).toBe(0);
  const bottom = () => panel.evaluate((el) => el.getBoundingClientRect().bottom);
  expect(await bottom()).toBe(844);
  await page.evaluate(() => {
    const screen = window.visualViewport as unknown as EventTarget & { height: number };
    screen.height = 500;
    screen.dispatchEvent(new Event('resize'));
  });
  await expect.poll(bottom).toBe(500);
  expect(await panel.evaluate((el) => parseFloat(getComputedStyle(el).maxHeight))).toBe(500 - 48);
});

test.describe('on touch', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  for (const name of ['Small branch', 'Medium branch', 'Large branch']) {
    test(`dropdown rows are 44 or more: ${name}`, async ({ page }) => {
      await gotoDocs(page, at('dropdown'));
      expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true);
      await page
        .getByRole('button', { name: new RegExp(`^${name}: `) })
        .first()
        .tap();
      const rows = page.getByRole('option');
      await expect(rows.first()).toBeVisible();
      await expect.poll(() => moving(page.locator('.ui-popover[data-open]').first())).toBe(0);
      for (const row of await rows.all())
        expect((await row.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    });
  }

  test('select rows are 44 or more', async ({ page }) => {
    await gotoDocs(page, '/components/forms/select');
    await page
      .getByRole('button', { name: /^Region: / })
      .first()
      .tap();
    const list = page.locator('.ui-list:popover-open');
    const rows = list.getByRole('option');
    await expect(rows.first()).toBeVisible();
    await expect.poll(() => moving(list)).toBe(0);
    for (const row of await rows.all())
      expect((await row.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  });
});

type Look = Record<string, string>;

const look = (el: Locator, want: Look, pseudo?: string) =>
  el.evaluate(
    (node, { want, pseudo }) => {
      const probe = document.createElement('div');
      for (const [name, value] of Object.entries(want)) probe.style.setProperty(name, value);
      probe.style.position = 'fixed';
      probe.style.visibility = 'hidden';
      (node.parentElement ?? document.body).append(probe);
      const drawn = getComputedStyle(node, pseudo);
      const wanted = getComputedStyle(probe);
      const got: Record<string, string> = {};
      const expected: Record<string, string> = {};
      for (const name of Object.keys(want)) {
        got[name] = drawn.getPropertyValue(name).replaceAll(' none', ' 0');
        expected[name] = wanted.getPropertyValue(name).replaceAll(' none', ' 0');
      }
      probe.remove();
      return { got, expected };
    },
    { want, pseudo }
  );

async function expectLook(el: Locator, want: Look, pseudo?: string) {
  const { got, expected } = await look(el, want, pseudo);
  expect(got).toEqual(expected);
}

const GLASS: Look = {
  'background-color': 'var(--material-glass-bg)',
  'backdrop-filter': 'var(--material-glass-filter)',
  'box-shadow':
    'inset 0 0.5px 0 color-mix(in oklab, var(--on-solid) 14%, transparent), var(--shadow-floating)',
  'border-top-width': '0px',
  color: 'var(--text-default)'
};

const ROW: Look = {
  'min-height': '2.25rem',
  'padding-top': '0.375rem',
  'padding-bottom': '0.375rem',
  'padding-left': '0.5rem',
  'padding-right': '0.5rem',
  'column-gap': '0.625rem',
  'font-size': 'var(--text-body)',
  'line-height': 'var(--lh-body)',
  'font-weight': 'var(--weight-regular)',
  color: 'var(--text-default)',
  'background-color': 'transparent'
};

test("a menu has main's glass, shadow, rows and type", bothThemes, async ({ warmPage: page }) => {
  await gotoDocs(page, at('menu'));
  await button(page, 'Actions').click();
  const menu = page.getByRole('menu', { name: 'Deployment actions' });
  await expect(menu).toBeVisible();
  await expect.poll(() => moving(menu)).toBe(0);
  await page.mouse.move(2, 2);
  await expectLook(menu, { ...GLASS, 'padding-top': '0.375rem', 'padding-left': '0.375rem' });
  expect(await menu.evaluate((el) => getComputedStyle(el).backdropFilter)).toBe(
    'blur(16px) saturate(1.5)'
  );
  expect(await menu.getAttribute('data-material')).toBe('regular');
  expect(
    await menu.evaluate((el) => {
      const probe = document.createElement('i');
      probe.style.color = 'var(--material-regular-text-muted)';
      document.body.append(probe);
      const readable = getComputedStyle(probe).color;
      probe.remove();
      const icon = el.querySelector('.ui-menu-icon')!;
      return getComputedStyle(icon).color === readable;
    })
  ).toBe(true);
  const row = menu.getByRole('menuitem', { name: 'Duplicate' });
  await expectLook(row, ROW);
  expect((await row.boundingBox())!.height).toBe(36);
  await expectLook(row.locator('.ui-menu-icon'), { color: 'var(--material-regular-text-muted)' });
  await expectLook(row.locator('.ui-kbd').first(), {
    'background-color': 'transparent',
    'box-shadow': 'none',
    'padding-left': '0px',
    'font-size': 'var(--text-callout)',
    'font-weight': 'var(--weight-regular)',
    color: 'var(--material-regular-text-muted)'
  });
  await expectLook(row.locator('.ui-menu-keys'), { 'padding-left': '1.5rem' });
  await expectLook(menu.getByRole('menuitem', { name: 'Delete' }), {
    color: 'var(--material-soft-error)'
  });
  await menu.getByRole('menuitem', { name: 'Delete' }).focus();
  await expectLook(menu.getByRole('menuitem', { name: 'Delete' }), {
    'background-color': 'color-mix(in oklab, var(--red-7) 12%, transparent)'
  });
  await row.focus();
  await expectLook(row, { 'background-color': 'var(--float-hover)' });
  await page.keyboard.press('Escape');

  await button(page, 'View').click();
  const view = page.getByRole('menu', { name: 'View options' });
  await expect(view).toBeVisible();
  await expectLook(view.locator('.label:not(span)').first(), {
    'padding-top': '0.5rem',
    'padding-left': '0.5rem',
    'padding-bottom': '0.5rem',
    'font-size': 'var(--text-caption)',
    'line-height': 'var(--lh-caption)',
    'font-weight': 'var(--weight-medium)',
    color: 'var(--material-regular-text-muted)'
  });
  await page.keyboard.press('Escape');

  await button(page, 'Account').click();
  const account = page.getByRole('menu', { name: 'Account' });
  await expect(account).toBeVisible();
  await expectLook(account.locator('.header'), {
    'padding-top': '0.5rem',
    'padding-left': '0.5rem',
    'padding-bottom': '0.625rem',
    'column-gap': '0.625rem'
  });
  await expectLook(account.locator('.desc').first(), {
    'margin-top': '0.125rem',
    'font-size': 'var(--text-caption)',
    color: 'var(--material-regular-text-muted)'
  });
  await expectLook(account.locator('.separator').first(), {
    height: '1px',
    'margin-top': '0.25rem',
    'margin-left': '0.5rem',
    'background-color': 'color-mix(in oklab, var(--ink) 10%, transparent)'
  });
});

test(
  "a dropdown list and a popover have main's glass and rows",
  bothThemes,
  async ({ warmPage: page }) => {
    await gotoDocs(page, at('dropdown'));
    await page.getByRole('button', { name: /^Plan:/ }).click();
    const list = page.getByRole('listbox', { name: 'Plan' });
    await expect(list).toBeVisible();
    await expect.poll(() => moving(list)).toBe(0);
    await expectLook(list, { ...GLASS, 'padding-top': '0.375rem', 'padding-left': '0.375rem' });
    expect(await list.getAttribute('data-material')).toBe('regular');
    const option = list.getByRole('option').nth(1);
    await expectLook(option, {
      'min-height': '2.25rem',
      'padding-top': '0.625rem',
      'padding-bottom': '0.625rem',
      'padding-left': '0.5rem',
      'padding-right': '0.5rem',
      'column-gap': '0.625rem',
      'font-size': 'var(--text-body)',
      'line-height': 'var(--lh-body)',
      color: 'var(--text-default)'
    });
    await expectLook(option.locator('.ui-dropdown-option-main'), { 'row-gap': '0.5rem' });
    await expectLook(option.locator('.ui-dropdown-option-desc'), {
      'font-size': 'var(--text-caption)',
      color: 'var(--material-regular-text-muted)'
    });
    await expectLook(list.locator('[data-highlighted]').first(), {
      'background-color': 'var(--float-hover)'
    });
    await page.keyboard.press('Escape');

    await gotoDocs(page, at('popover'));
    await button(page, 'Share').click();
    const panel = page.locator('.ui-popover[aria-label="Share"]');
    await expect(panel).toBeVisible();
    await expect.poll(() => moving(panel)).toBe(0);
    await expectLook(panel, {
      ...GLASS,
      'padding-top': '0.75rem',
      'padding-left': '0.75rem',
      'padding-bottom': '0.75rem'
    });
    expect(await panel.getAttribute('data-material')).toBe('regular');
  }
);

test(
  "a dialog has main's surface, header, body, footer and backdrop",
  bothThemes,
  async ({ warmPage: page, colorScheme }) => {
    await gotoDocs(page, at('dialog'));
    await button(page, 'Edit settings').click();
    const dialog = page.getByRole('dialog', { name: 'Edit settings' });
    await expect(dialog).toBeVisible();
    await expect.poll(() => moving(dialog)).toBe(0);
    await expectLook(dialog, {
      'background-color': 'var(--bg-raised)',
      'backdrop-filter': 'none',
      'box-shadow':
        'inset 0 0.5px 0 color-mix(in oklab, var(--on-solid) 10%, transparent), var(--shadow-overlay)',
      'border-top-width': '0px',
      color: 'var(--text-default)',
      width: '28rem'
    });
    expect(await dialog.getAttribute('data-material')).toBeNull();
    expect(
      alpha(await dialog.evaluate((el) => getComputedStyle(el, '::backdrop').backgroundColor))
    ).toBeCloseTo(colorScheme === 'dark' ? 0.5 : 0.28, 3);
    const header = dialog.locator('.ui-modal-header');
    await expectLook(header, {
      'flex-direction': 'row',
      'align-items': 'center',
      'padding-top': '0.75rem',
      'padding-right': '0.75rem',
      'padding-bottom': '0px',
      'padding-left': '1.5rem',
      'column-gap': '0.75rem'
    });
    await expectLook(dialog.locator('.ui-modal-title'), {
      'font-size': 'var(--text-headline)',
      'line-height': 'var(--lh-headline)',
      'font-weight': 'var(--weight-semibold)',
      color: 'var(--text-default)'
    });
    const close = dialog.getByRole('button', { name: 'Close' });
    await expectLook(close, {
      width: '2rem',
      height: '2rem',
      'border-top-left-radius': 'var(--radius-pill)',
      'margin-top': '0px',
      color: 'var(--text-muted)'
    });
    await expectLook(dialog.locator('.ui-modal-body'), {
      'padding-top': '0.75rem',
      'padding-left': '1.5rem',
      'padding-right': '1.5rem',
      'padding-bottom': '1.5rem'
    });
    await expectLook(dialog.locator('.ui-modal-footer'), {
      'padding-top': '0px',
      'padding-left': '1.5rem',
      'padding-bottom': '1.5rem',
      'column-gap': '0.5rem',
      'justify-content': 'flex-end'
    });
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();

    await button(page, 'Rename project').click();
    const small = page.getByRole('dialog', { name: 'Rename project' });
    await expect(small).toBeVisible();
    await expectLook(small, { width: '22rem' });
    const description = small.locator('.ui-modal-body .ui-modal-description');
    await expect(description).toHaveText('The address stays the same.');
    await expectLook(description, {
      'margin-bottom': '1rem',
      'font-size': 'var(--text-callout)',
      'line-height': 'var(--lh-body)',
      color: 'var(--text-muted)'
    });
    await page.keyboard.press('Escape');
    await expect(small).toBeHidden();

    await button(page, 'Delete project').first().click();
    const confirm = page.getByRole('alertdialog').or(page.getByRole('dialog')).last();
    await expect(confirm).toBeVisible();
    await expectLook(confirm.locator('.icon[data-tone]'), {
      width: '2.75rem',
      height: '2.75rem',
      'background-color': 'var(--status-error-bg)',
      color: 'var(--status-error)'
    });
    await expectLook(confirm.locator('.title'), {
      'font-size': 'var(--text-title-3)',
      'line-height': 'var(--lh-headline)',
      'font-weight': 'var(--weight-semibold)'
    });
  }
);

test(
  "a sheet has main's surface, header, body, footer and backdrop",
  bothThemes,
  async ({ warmPage: page, colorScheme }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await gotoDocs(page, at('sheet'));
    await button(page, 'Open details').click();
    const sheet = page.getByRole('dialog', { name: 'Deployment details' });
    await expect(sheet).toBeVisible();
    await expect.poll(() => moving(sheet)).toBe(0);
    await expectLook(sheet, {
      'background-color': 'var(--bg-raised)',
      'backdrop-filter': 'none',
      'box-shadow': 'var(--shadow-overlay)',
      'border-top-width': '0px',
      color: 'var(--text-default)',
      width: '28rem'
    });
    expect(await sheet.getAttribute('data-material')).toBeNull();
    await expectLook(
      sheet,
      {
        'background-color': `color-mix(in oklab, black ${colorScheme === 'dark' ? 45 : 22}%, transparent)`
      },
      '::backdrop'
    );
    await expectLook(sheet.locator('.head'), {
      'padding-top': '0.5rem',
      'padding-right': '0.5rem',
      'padding-bottom': '1rem',
      'padding-left': '1.25rem'
    });
    await expectLook(sheet.locator('.title-row'), {
      'align-items': 'center',
      'min-height': '2rem',
      'column-gap': '0.75rem'
    });
    await expectLook(sheet.locator('.title'), {
      'font-size': 'var(--text-title-3)',
      'line-height': 'var(--lh-title-3)',
      'font-weight': 'var(--weight-semibold)',
      color: 'var(--text-default)'
    });
    await expectLook(sheet.locator('.desc'), {
      'margin-top': '0.375rem',
      'padding-right': '0.75rem',
      'font-size': 'var(--text-callout)',
      'line-height': 'var(--lh-body)',
      color: 'var(--text-muted)'
    });
    await expectLook(sheet.locator('.close'), {
      width: '2rem',
      height: '2rem',
      'margin-top': '0px',
      'border-top-left-radius': 'calc((var(--radius-sheet) - 0.5rem) * var(--corner-scale))',
      color: 'var(--text-muted)'
    });
    await expectLook(sheet.locator('.body'), {
      'padding-top': '0.25rem',
      'padding-left': '1.25rem',
      'padding-right': '1.25rem',
      'padding-bottom': '1.5rem'
    });
    await expectLook(sheet.locator('.foot'), {
      'padding-top': '0.75rem',
      'padding-bottom': '0.75rem',
      'padding-left': '1.25rem',
      'column-gap': '0.5rem',
      'box-shadow': 'inset 0 1px 0 var(--border-default)'
    });
  }
);

test(
  "the command palette has main's panel, input, group labels and rows",
  bothThemes,
  async ({ warmPage: page, colorScheme }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await gotoDocs(page, at('command-palette'));
    await button(page, 'Browse everything').click();
    const palette = page.locator('dialog.palette');
    await expect(palette).toBeVisible();
    await expect.poll(() => moving(palette)).toBe(0);
    await expectLook(palette, {
      'background-color': 'var(--bg-raised)',
      'backdrop-filter': 'none',
      color: 'var(--text-default)'
    });
    expect(await palette.getAttribute('data-material')).toBeNull();
    const shadow = await palette.evaluate((el) => getComputedStyle(el).boxShadow);
    expect(shadow).toContain('0px 0.5px 0px 0px inset');
    expect(shadow).toContain('0px 4px 12px');
    expect(shadow).toContain('0px 12px 32px');
    expect((await palette.boundingBox())!.y).toBe(128);
    expect(
      alpha(await palette.evaluate((el) => getComputedStyle(el, '::backdrop').backgroundColor))
    ).toBeCloseTo(colorScheme === 'dark' ? 0.45 : 0.12, 2);

    const bar = palette.locator('.bar');
    expect((await bar.boundingBox())!.height).toBe(52);
    await expectLook(bar, {
      'padding-left': '1.0625rem',
      'padding-right': '1rem',
      'column-gap': '0.625rem'
    });
    const input = palette.getByRole('combobox');
    await expectLook(input, {
      'font-size': 'var(--text-headline)',
      color: 'var(--text-default)'
    });
    await expectLook(input, { color: 'var(--text-faint)' }, '::placeholder');

    const heading = palette.locator('.heading').first();
    await expectLook(heading, {
      'padding-top': '0.5rem',
      'padding-left': '0.5rem',
      'padding-bottom': '0.375rem',
      'font-size': 'var(--text-caption)',
      'font-weight': 'var(--weight-semibold)',
      color: 'var(--text-faint)'
    });

    const option = palette.getByRole('option').first();
    expect((await option.boundingBox())!.height).toBe(38);
    await expectLook(option, {
      'padding-left': '0.4375rem',
      'padding-right': '0.625rem',
      'column-gap': '0.625rem',
      'font-size': 'var(--text-body)',
      cursor: 'default'
    });
    await expectLook(palette.getByRole('option').nth(1), { 'margin-top': '0.25rem' });
    const pill = palette.locator('.pill');
    expect((await pill.boundingBox())!.height).toBe(38);
    expect(alpha(await pill.evaluate((el) => getComputedStyle(el).backgroundColor))).toBeCloseTo(
      0.06,
      2
    );

    const foot = palette.locator('.foot');
    expect((await foot.boundingBox())!.height).toBe(38);
    await expectLook(foot, {
      'padding-left': '1.0625rem',
      'padding-right': '0.875rem',
      'font-size': 'var(--text-caption)',
      color: 'var(--text-faint)'
    });

    await input.fill('web');
    await expectLook(palette.locator('mark.hit').first(), {
      'font-weight': 'var(--weight-medium)'
    });
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await expect(palette).toBeHidden();

    await button(page, 'Search for zebra').click();
    await expect(palette).toBeVisible();
    await expect(palette.locator('.ui-empty')).toHaveCount(0);
    await expectLook(palette.locator('.none'), {
      'padding-top': '0.875rem',
      'padding-left': '0.5rem',
      color: 'var(--text-muted)'
    });
  }
);

test(
  "a tooltip and a toast have main's surface, type and padding",
  bothThemes,
  async ({ warmPage: page }) => {
    await gotoDocs(page, at('tooltip'));
    await button(page, 'Restart').hover();
    const tip = page.getByRole('tooltip', { name: 'Restart' });
    await expect(tip).toBeVisible();
    await expect.poll(() => moving(tip)).toBe(0);
    await expectLook(tip, {
      'background-color': 'var(--ink)',
      color: 'var(--bg-app)',
      'backdrop-filter': 'none',
      'box-shadow': 'var(--shadow-floating)',
      'border-top-width': '0px',
      'padding-top': '0.3125rem',
      'padding-bottom': '0.3125rem',
      'padding-left': '0.5rem',
      'padding-right': '0.5rem',
      'font-size': 'var(--text-caption)',
      'line-height': 'var(--lh-caption)',
      'font-weight': 'var(--weight-medium)'
    });
    expect(await tip.getAttribute('data-material')).toBeNull();
    expect(await tip.evaluate((el: HTMLElement) => el.offsetHeight)).toBe(26);
    await page.mouse.move(2, 2);
    await expect(tip).toBeHidden();
    await button(page, 'Search').first().hover();
    const cap = page.getByRole('tooltip').filter({ visible: true }).locator('.cap').first();
    await expect(cap).toBeVisible();
    await expectLook(cap, { 'background-color': 'transparent', 'padding-left': '0px' });

    await gotoDocs(page, at('toast'));
    await button(page, 'Show info').click();
    const toast = page
      .getByRole('region', { name: 'Notifications' })
      .locator('.toast[data-ready]:not([data-exiting])')
      .first();
    await expect(toast).toBeVisible();
    const plate = toast.locator('.plate');
    await expectLook(plate, {
      'background-color': 'var(--toast-fill)',
      'backdrop-filter': 'none',
      'box-shadow': 'none'
    });
    expect(alpha(await plate.evaluate((el) => getComputedStyle(el).backgroundColor))).toBe(1);
    const filter = await plate.evaluate((el) => getComputedStyle(el).filter);
    expect(filter).toContain('0px 0px 0.5px');
    expect(filter).toContain('0px 8px 20px');
    expect(await plate.getAttribute('data-material')).toBeNull();
    const glyph = toast.locator('.glyph').first();
    await expectLook(glyph, {
      'background-color': 'var(--toast-info)',
      color: 'var(--toast-info-on)',
      width: '1.5rem',
      height: '1.5rem'
    });
    expect(await glyph.locator('svg').evaluate((el) => getComputedStyle(el).width)).toBe('14px');
    await expectLook(toast.locator('.label').first(), {
      'font-size': 'var(--text-callout)',
      'line-height': 'var(--lh-caption)',
      'font-weight': 'var(--weight-medium)'
    });
  }
);
