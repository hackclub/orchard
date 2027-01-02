import { expect, type Locator, type Page } from '@playwright/test';
import {
  bothThemes,
  bothWidths,
  everyMode,
  expectAllFocusable,
  expectNoOverflow,
  gotoDocs,
  isNarrow,
  slowly,
  slowMotion,
  test
} from '../e2e/helpers';
import { cutTitles, small } from './measure';
import { fails, openAudit, scan, SLID, still, THEMES } from '../../../packages/ui/audit/contrast';

const pages = ['tabs', 'table', 'page-header', 'sidebar', 'nav-item'];
const open = (page: Page, name: string) => gotoDocs(page, `/components/navigation/${name}`);

for (const name of pages) {
  test(
    `${name}: fits and every control shows a focus ring`,
    everyMode,
    async ({ warmPage: page }) => {
      await open(page, name);
      await expectNoOverflow(page);
      await expectAllFocusable(page, page.locator('main'));
    }
  );
}

test.describe('tabs', () => {
  test('arrow keys, Home and End switch tabs', async ({ warmPage: page }) => {
    await open(page, 'tabs');
    const list = page.getByRole('tablist', { name: 'People' });
    const tab = (name: string | RegExp) => list.getByRole('tab', { name });
    await tab(/Members/).focus();
    await page.keyboard.press('ArrowRight');
    await expect(tab(/Invites/)).toBeFocused();
    await expect(tab(/Invites/)).toHaveAttribute('aria-selected', 'true');
    await expect(tab(/Members/)).toHaveAttribute('tabindex', '-1');
    await page.keyboard.press('End');
    await expect(tab('Roles')).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('ArrowRight');
    await expect(tab(/Members/)).toBeFocused();
    await page.keyboard.press('ArrowLeft');
    await expect(tab('Roles')).toBeFocused();
    await page.keyboard.press('Home');
    await expect(tab(/Members/)).toHaveAttribute('aria-selected', 'true');
  });

  test('a list takes one Tab stop', async ({ warmPage: page }) => {
    await open(page, 'tabs');
    await page
      .getByRole('tablist', { name: 'People' })
      .getByRole('tab', { name: /Members/ })
      .focus();
    await page.keyboard.press('Tab');
    await expect(
      page.getByRole('tablist', { name: 'Time range' }).getByRole('tab', { name: '24 hours' })
    ).toBeFocused();
  });

  test('a disabled tab is skipped, cannot be opened and says why', async ({ warmPage: page }) => {
    await open(page, 'tabs');
    const list = page.getByRole('tablist', { name: 'Organization' });
    const locked = list.getByRole('tab', { name: 'Single sign-on' });
    await locked.hover({ force: true });
    await expect(page.getByRole('tooltip')).toHaveText('Only owners can open this');
    await locked.click({ force: true });
    await expect(locked).toHaveAttribute('aria-selected', 'false');
    await list.getByRole('tab', { name: 'Networking' }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(list.getByRole('tab', { name: 'Billing' })).toBeFocused();
  });

  test(
    'the open tab is scrolled into view when there are many',
    everyMode,
    async ({ warmPage: page }) => {
      await open(page, 'tabs');
      const list = page.getByRole('tablist', { name: 'Project, pill' });
      await list.getByRole('tab', { name: 'Overview' }).focus();
      await page.keyboard.press('End');
      await expect(list.getByRole('tab', { name: 'Danger zone' })).toBeInViewport({ ratio: 1 });
    }
  );

  test(
    'buttons at the ends show there are more tabs and bring them in',
    everyMode,
    async ({ warmPage: page }) => {
      await open(page, 'tabs');
      const list = page.getByRole('tablist', { name: 'Project, pill' });
      const track = list.locator('.track');
      const [earlier, more] = [list.locator('.nudge--start'), list.locator('.nudge--end')];
      await expect(more).toBeVisible();
      await expect(earlier).toBeHidden();
      await more.click();
      await expect.poll(() => track.evaluate((el) => el.scrollLeft)).toBeGreaterThan(40);
      await expect(earlier).toBeVisible();
      await expect(list.getByRole('tab', { name: 'Overview' })).toHaveAttribute(
        'aria-selected',
        'true'
      );
      await track.evaluate((el) => el.scrollTo({ left: el.scrollWidth, behavior: 'instant' }));
      await expect(more).toBeHidden();
    }
  );

  for (const touch of [false, true])
    test(`arrows are whole and level with the tabs ${touch ? 'on touch' : 'with a mouse'}`, async ({
      browser,
      baseURL
    }) => {
      const context = await browser.newContext({
        baseURL,
        hasTouch: touch,
        isMobile: touch,
        viewport: { width: 390, height: 844 }
      });
      const page = await context.newPage();
      await open(page, 'tabs');
      const arrows = await page.locator('main [role="tablist"] .nudge').evaluateAll((all) =>
        all.map((el) => {
          const list = el.closest('[role="tablist"]')!;
          const [own, around, tab] = [el, list, list.querySelector('[role="tab"]')!].map((at) =>
            at.getBoundingClientRect()
          );
          return {
            whole: own.top >= around.top && own.bottom <= around.bottom,
            level: Math.abs(own.top + own.bottom - tab.top - tab.bottom) < 1.2
          };
        })
      );
      expect(arrows.length).toBeGreaterThan(4);
      expect(arrows.filter(({ whole, level }) => !whole || !level)).toEqual([]);
      await context.close();
    });

  test(
    'the highlight follows its tab when something is added before it',
    everyMode,
    async ({ warmPage: page }) => {
      await open(page, 'tabs');
      const list = page.getByRole('tablist', { name: 'People' });
      await list.getByRole('tab', { name: 'Roles' }).click();
      const gap = () =>
        list.evaluate((el) => {
          const ink = el.querySelector('.ink')!.getBoundingClientRect();
          const tab = el.querySelector('[aria-selected="true"]')!.getBoundingClientRect();
          return Math.abs(ink.left - tab.left);
        });
      await expect.poll(gap).toBeLessThan(1);
      await list.locator('.ink').evaluate((ink) => {
        const extra = document.createElement('span');
        extra.style.cssText = 'flex: 0 0 40px; height: 1px';
        ink.after(extra);
      });
      await expect.poll(gap).toBeLessThan(1);
    }
  );
});

test.describe('table', () => {
  test('header buttons sort and report the direction', async ({ warmPage: page }) => {
    await open(page, 'table');
    const table = page.getByTestId('sorted');
    const names = () => table.locator('tbody tr td:first-child .text').allTextContents();
    const memory = table.getByRole('columnheader', { name: 'Memory (MB)' });
    const name = table.getByRole('columnheader', { name: 'Name' });
    await expect(memory).toHaveAttribute('aria-sort', 'descending');
    await name.getByRole('button').focus();
    await page.keyboard.press('Enter');
    await expect(name).toHaveAttribute('aria-sort', 'ascending');
    await expect(memory).toHaveAttribute('aria-sort', 'none');
    expect((await names())[0]).toBe('api');
    await page.keyboard.press('Enter');
    await expect(name).toHaveAttribute('aria-sort', 'descending');
    expect((await names())[0]).toBe('web');
    await page.keyboard.press('Enter');
    await expect(name).toHaveAttribute('aria-sort', 'none');
  });

  test('a cut off value is shown in full on hover', bothWidths, async ({ warmPage: page }) => {
    await open(page, 'table');
    const image = page
      .getByTestId('sorted')
      .getByText('flavortown/background-image-processing-worker-high-priority:4be01c77d2a9');
    await image.hover();
    await expect(page.getByRole('tooltip')).toHaveText(
      'flavortown/background-image-processing-worker-high-priority:4be01c77d2a9'
    );
    await page.mouse.move(0, 0);
    await expect(page.getByRole('tooltip')).toBeHidden();
  });

  test('a cut off value can be read with the keyboard', bothWidths, async ({ warmPage: page }) => {
    await open(page, 'table');
    const table = page.getByTestId('sorted');
    const name = table.getByText(/^background-image/);
    await expect(name).toHaveAttribute('tabindex', '0');
    await table.getByRole('columnheader', { name: 'Memory (MB)' }).getByRole('button').focus();
    await page.keyboard.press('Tab');
    await expect(name).toBeFocused();
    await expect(page.getByRole('tooltip')).toHaveText(
      'background-image-processing-worker-high-priority'
    );
    await page.keyboard.press('Tab');
    await expect(page.getByRole('tooltip')).toHaveText(/^flavortown\/background-image.*77d2a9$/);
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Shift+Tab');
    await expect(page.getByRole('tooltip')).toBeHidden();

    const rows = page.getByTestId('actions');
    await rows.getByRole('button', { name: 'Remove web' }).focus();
    await page.keyboard.press('Tab');
    await expect(rows.getByRole('button', { name: /^Open background/ })).toBeFocused();
    await expect(page.getByRole('tooltip')).toHaveText(
      'background-image-processing-worker-high-priority'
    );
  });

  test('the full value goes away with its row', async ({ warmPage: page }) => {
    await open(page, 'table');
    const table = page.getByTestId('actions');
    await table.getByText(/^background-image/).hover({ force: true });
    await expect(page.getByRole('tooltip')).toBeVisible();
    await table
      .getByRole('button', { name: /^Remove background/ })
      .evaluate((button: HTMLElement) => button.click());
    await expect(page.getByRole('tooltip')).toBeHidden();
  });

  test('a cut off value under a row link is shown too', bothWidths, async ({ warmPage: page }) => {
    await open(page, 'table');
    const name = page.getByTestId('actions').getByText(/^background-image/);
    await name.hover({ force: true });
    await expect(page.getByRole('tooltip')).toHaveText(
      'background-image-processing-worker-high-priority'
    );
  });

  test('row actions work without opening the row', async ({ warmPage: page }) => {
    await open(page, 'table');
    const table = page.getByTestId('actions');
    await expect(table.getByRole('row', { selected: true })).toContainText('api');
    await table.getByRole('button', { name: 'Remove web' }).click();
    await expect(table.getByRole('button', { name: 'Open web' })).toHaveCount(0);
    await expect(table.getByRole('row', { selected: true })).toContainText('api');
    await table.getByRole('button', { name: 'Open cron' }).focus();
    await page.keyboard.press('Enter');
    await expect(table.getByRole('row', { selected: true })).toContainText('cron');
  });

  test('the header stays put while the rows scroll', everyMode, async ({ warmPage: page }) => {
    await open(page, 'table');
    const frame = page.getByTestId('scrolling').getByRole('group');
    const head = frame.locator('thead tr');
    const before = await head.boundingBox();
    await frame.evaluate((el) => (el.scrollTop = 300));
    await expect(frame.getByText('#412', { exact: true })).not.toBeInViewport();
    expect((await head.boundingBox())?.y).toBeCloseTo(before!.y, 0);
  });

  test(
    'a wide table scrolls inside its own box when narrow and fits otherwise',
    everyMode,
    async ({ warmPage: page }) => {
      await open(page, 'table');
      const frame = page.getByTestId('sorted').getByRole('group');
      expect(await frame.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(isNarrow(page));
      const empty = page.getByTestId('empty');
      const box = (await empty.boundingBox())!;
      const text = (await empty.getByText('No services yet').boundingBox())!;
      expect(text.x + text.width / 2).toBeCloseTo(box.x + box.width / 2, -1);
    }
  );
});

test.describe('page header', () => {
  test(
    'actions move behind a button when there is no room',
    everyMode,
    async ({ warmPage: page }) => {
      await open(page, 'page-header');
      const header = page.getByTestId('narrow');
      const more = header.getByRole('button', { name: 'Actions' });
      const deploy = header.getByRole('button', { name: 'Deploy' });
      await expect(deploy).toBeHidden();
      const glyph = await more.locator('svg').boundingBox();
      expect([glyph?.width, glyph?.height]).toEqual([16, 16]);
      await more.focus();
      await page.keyboard.press('Enter');
      await expect(header.getByRole('button', { name: 'View logs' })).toBeFocused();
      await page.keyboard.press('ArrowUp');
      await expect(deploy).toBeFocused();
      await expect(deploy).toBeInViewport({ ratio: 1 });
      await page.keyboard.press('Escape');
      await expect(deploy).toBeHidden();
      await expect(more).toBeFocused();
      await page.keyboard.press('Enter');
      await deploy.click();
      await expect(page.getByText('Last pressed: Deploy')).toBeVisible();
      await expect(deploy).toBeHidden();
    }
  );

  test('actions sit in the row only when there is room', everyMode, async ({ warmPage: page }) => {
    await open(page, 'page-header');
    const header = page.getByTestId('actions');
    const narrow = isNarrow(page);
    await expect(header.getByRole('button', { name: 'Deploy' })).toBeVisible({ visible: !narrow });
    await expect(header.getByRole('button', { name: 'Actions' })).toBeVisible({ visible: narrow });
  });

  test('wrapped actions stay visible under the title', everyMode, async ({ warmPage: page }) => {
    await open(page, 'page-header');
    const header = page.getByTestId('wrapped');
    const deploy = header.getByRole('button', { name: 'Deploy' });
    const logs = header.getByRole('button', { name: 'View logs' });
    await expect(deploy).toBeVisible();
    await expect(logs).toBeVisible();
    await expect(header.getByRole('button', { name: 'Actions' })).toHaveCount(0);
    const frame = (await header.boundingBox())!;
    const title = (await header.getByRole('heading', { name: 'flavortown' }).boundingBox())!;
    for (const button of [deploy, logs]) {
      const box = (await button.boundingBox())!;
      expect(box.y).toBeGreaterThanOrEqual(title.y + title.height);
      expect(box.x).toBeGreaterThanOrEqual(frame.x - 0.5);
      expect(box.x + box.width).toBeLessThanOrEqual(frame.x + frame.width + 0.5);
    }
  });

  test('the actions close when Tab leaves them', async ({ warmPage: page }) => {
    await open(page, 'page-header');
    const header = page.getByTestId('narrow');
    const deploy = header.getByRole('button', { name: 'Deploy' });
    await header.getByRole('button', { name: 'Actions' }).focus();
    await page.keyboard.press('Enter');
    await expect(header.getByRole('button', { name: 'View logs' })).toBeFocused();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await expect(deploy).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(deploy).toBeHidden();
    await expect(page.locator(':focus')).toHaveCount(1);
  });
});

test(
  'the open docs menu keeps focus out of the page behind it',
  bothWidths,
  async ({ warmPage: page }) => {
    await open(page, 'tabs');
    const main = page.locator('main');
    const menu = page.getByRole('button', { name: 'Open navigation' });
    const takesFocus = () =>
      main.evaluate((el) => {
        const link = el.querySelector<HTMLElement>('a[href], button')!;
        link.focus();
        return document.activeElement === link;
      });
    await expect(menu).toBeVisible({ visible: isNarrow(page) });
    if (isNarrow(page)) await menu.click();
    expect(await takesFocus()).toBe(!isNarrow(page));
    await page.keyboard.press('Escape');
    await expect.poll(takesFocus).toBe(true);
  }
);

test.describe('sidebar', () => {
  test(
    'the sliding highlight follows its item when one is added above it',
    everyMode,
    async ({ warmPage: page }) => {
      await open(page, 'sidebar');
      const nav = page.getByRole('navigation', { name: 'Stretching example' });
      const gap = () =>
        nav.evaluate((el) => {
          const plate = el.querySelector('.plate')!.getBoundingClientRect();
          const item = el.querySelector('[aria-current]')!.getBoundingClientRect();
          return Math.abs(plate.top - item.top);
        });
      await expect.poll(gap).toBeLessThan(1);
      await nav
        .locator('ul')
        .first()
        .evaluate((list) => {
          const extra = document.createElement('li');
          extra.style.height = '36px';
          list.prepend(extra);
        });
      await expect.poll(gap).toBeLessThan(1);
    }
  );

  test('the drawer is raised and has no fold button', async ({ warmPage: page }) => {
    await open(page, 'sidebar');
    const nav = page.getByRole('navigation', { name: 'Drawer example' });
    await expect(nav.getByRole('button', { name: 'Collapse sidebar' })).toHaveCount(0);
    const panel = page.getByRole('navigation', { name: 'Open example' });
    await expect(panel.getByRole('button', { name: 'Collapse sidebar' })).toBeVisible();
    const fill = (el: Element) => getComputedStyle(el).backgroundColor;
    expect(await nav.evaluate(fill)).not.toBe(await panel.evaluate(fill));
  });

  test('states are written out, not only coloured', async ({ warmPage: page }) => {
    await open(page, 'sidebar');
    const nav = page.getByRole('navigation', { name: 'Open example' });
    await expect(nav.locator('.word')).toHaveText(['Live', 'Down', 'Live', 'Paused']);
    await expect(nav.locator('.word').first()).toBeVisible();
  });

  test('arrow keys move along the items and Enter opens one', async ({ warmPage: page }) => {
    await open(page, 'sidebar');
    const nav = page.getByRole('navigation', { name: 'Open example' });
    const link = (name: string | RegExp) => nav.getByRole('link', { name });
    await link('Projects').focus();
    await page.keyboard.press('ArrowDown');
    await expect(link(/^Jobs/)).toBeFocused();
    await page.keyboard.press('End');
    await expect(link(/terra/)).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(link('Projects')).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(link('Usage')).toHaveAttribute('aria-current', 'page');
    await expect(nav.locator('[aria-current]')).toHaveCount(1);
    await expect(page.getByTestId('open-open')).toHaveText('Usage');
  });

  test('the fold button collapses and expands it', everyMode, async ({ warmPage: page }) => {
    await open(page, 'sidebar');
    const nav = page.getByRole('navigation', { name: 'Open example' });
    await nav.getByRole('button', { name: 'Collapse sidebar' }).click();
    await expect.poll(async () => (await nav.boundingBox())!.width).toBeLessThan(72);
    const expand = nav.getByRole('button', { name: 'Expand sidebar' });
    await expect(expand).toBeFocused();
    await page.keyboard.press('Enter');
    await expect.poll(async () => (await nav.boundingBox())!.width).toBeGreaterThan(220);
  });

  test('the fold button drops its old tooltip when pressed from the keyboard', async ({
    warmPage: page
  }) => {
    await open(page, 'sidebar');
    const nav = page.getByRole('navigation', { name: 'Open example' });
    for (const [key, before, after] of [
      ['Enter', 'Collapse sidebar', 'Expand sidebar'],
      ['Space', 'Expand sidebar', 'Collapse sidebar']
    ]) {
      await nav.getByRole('button', { name: before }).focus();
      await page.keyboard.press('Shift+Tab');
      await page.keyboard.press('Tab');
      await expect(nav.getByRole('button', { name: before })).toBeFocused();
      await expect(page.getByRole('tooltip')).toHaveText(before);
      await page.keyboard.press(key);
      await expect(nav.getByRole('button', { name: after })).toBeFocused();
      await expect(page.getByRole('tooltip').filter({ hasText: before })).toHaveCount(0);
    }
  });

  test('every collapsed item has a tooltip', async ({ warmPage: page }) => {
    await open(page, 'sidebar');
    const nav = page.getByRole('navigation', { name: 'Collapsed example' });
    const links = nav.getByRole('link');
    const expected = [
      'Projects',
      'Jobs, 3',
      'Usage',
      'Members',
      'Settings',
      'flavortown, Live',
      'mercury, Down',
      'background-image-processing-pipeline, Live',
      'terra, Paused'
    ];
    await expect(links).toHaveCount(expected.length);
    await links.first().focus();
    for (const [i, text] of expected.entries()) {
      if (i > 0) await page.keyboard.press('ArrowDown');
      await expect(links.nth(i)).toBeFocused();
      await expect(page.getByRole('tooltip')).toHaveText(text);
    }
    await nav.getByRole('button', { name: 'Search' }).hover();
    await expect(page.getByRole('tooltip')).toHaveText('Search');
  });

  test('the organization menu opens, closes on Escape and returns focus', async ({
    warmPage: page
  }) => {
    await open(page, 'sidebar');
    const nav = page.getByRole('navigation', { name: 'Open example' });
    const org = nav.getByRole('button', { name: /Flavortown Kitchen/ });
    await org.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('menuitem', { name: 'Switch organization' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('menuitem', { name: 'Switch organization' })).toBeHidden();
    await expect(org).toBeFocused();
  });
});

async function follow(page: Page, moving: string, pick: string, within: string, frames = 40) {
  return page.locator(within).evaluate(
    async (root, [mover, target, count]) => {
      const el = root.querySelector(mover as string)!;
      await document.fonts.ready;
      const read = () => {
        const box = el.getBoundingClientRect();
        const from = root.getBoundingClientRect();
        return [box.left - from.left, box.top - from.top, box.width, box.height]
          .map(Math.round)
          .join(' ');
      };
      for (let i = 0, was = ''; i < 5; i++) {
        await new Promise(requestAnimationFrame);
        if (read() !== was) i = 0;
        was = read();
      }
      const seen = [read()];
      root.querySelector<HTMLElement>(target as string)!.click();
      for (let i = 0; i < (count as number) || el.getAnimations().length; i++) {
        await new Promise(requestAnimationFrame);
        seen.push(read());
      }
      return seen;
    },
    [moving, pick, frames] as const
  );
}

test.describe('movement', () => {
  test('the tab highlight travels and stretches on the way', async ({ warmPage: page }) => {
    await open(page, 'tabs');
    const list = '[role=tablist][aria-label="People"]';
    const seen = await follow(page, '.ink', '[role=tab]:last-of-type', list);
    expect(new Set(seen).size).toBeGreaterThan(5);
    const heights = seen.map((one) => Number(one.split(' ')[3]));
    expect(heights[0]).toBe(heights.at(-1));
    expect(Math.min(...heights)).toBeLessThan(heights[0]);
  });

  test('one marker travels between the places in a sidebar', async ({ warmPage: page }) => {
    await open(page, 'sidebar');
    const seen = await slowly(page, () =>
      follow(page, '.list > .plate', 'a[href="#open-settings"]', '[data-testid=open]', 160)
    );
    expect(new Set(seen).size).toBeGreaterThan(5);
    await expect(page.getByTestId('open').locator('.list > .plate')).toHaveCount(1);
  });

  test('sorting moves rows to their new place', async ({ slowPage: page }) => {
    await open(page, 'table');
    const tops = await page.getByTestId('sorted').evaluate(async (root) => {
      const row = root.querySelector('tbody tr')!;
      const seen = [Math.round(row.getBoundingClientRect().top)];
      const buttons = root.querySelectorAll<HTMLElement>('th button');
      buttons[0].click();
      for (let i = 0; i < 150; i++) {
        await new Promise(requestAnimationFrame);
        seen.push(Math.round(row.getBoundingClientRect().top));
      }
      return seen;
    });
    expect(new Set(tops).size).toBeGreaterThan(5);
  });

  test('nothing travels with reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, 'tabs');
    const list = '[role=tablist][aria-label="People"]';
    const tabs = await follow(page, '.ink', '[role=tab]:last-of-type', list, 12);
    expect(new Set(tabs).size).toBe(2);
    expect(tabs[1]).toBe(tabs.at(-1));
    await open(page, 'sidebar');
    const nav = await follow(
      page,
      '.list > .plate',
      'a[href="#open-settings"]',
      '[data-testid=open]',
      12
    );
    expect(new Set(nav).size).toBe(2);
    expect(nav[1]).toBe(nav.at(-1));
  });

  test('sidebar rows come and go, and the marker rides along', async ({ slowPage: page }) => {
    await open(page, 'sidebar');
    const root = page.getByTestId('changing');
    const watch = (name: string) =>
      root.getByRole('button', { name }).evaluate(async (button) => {
        const nav = button.closest('[data-testid]')!.querySelector('nav')!;
        const row = (label: string) => nav.querySelector(`a[href="#changing-${label}"]`);
        const top = (el: Element) => Math.round(el.getBoundingClientRect().top);
        const read = () => {
          const api = row('api')?.closest('li');
          return {
            api: api ? Number(getComputedStyle(api).opacity) : -1,
            open: top(row('mercury')!),
            marker: top(nav.querySelector('.plate')!),
            below: top(row('members')!)
          };
        };
        const seen = [read()];
        (button as HTMLElement).click();
        for (let i = 0; i < 150; i++) {
          await new Promise(requestAnimationFrame);
          await new Promise((next) => setTimeout(next));
          seen.push(read());
        }
        return seen;
      });
    for (const name of ['Pin api', 'Unpin api']) {
      const seen = await watch(name);
      const distinct = (pick: (one: (typeof seen)[number]) => number) =>
        new Set(seen.map(pick)).size;
      expect(seen.some((one) => one.api > 0 && one.api < 1)).toBe(true);
      expect(distinct((one) => one.open)).toBeGreaterThan(5);
      expect(distinct((one) => one.below)).toBeGreaterThan(5);
      expect(Math.abs(seen.at(-1)!.below - seen[0].below)).toBe(40);
      for (const one of seen) expect(Math.abs(one.marker - one.open)).toBeLessThanOrEqual(2);
      expect(seen.at(-1)!.api).toBe(name === 'Pin api' ? 1 : -1);
    }
  });

  test('sidebar rows change without moving with reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, 'sidebar');
    const root = page.getByTestId('changing');
    const tops = await root.getByRole('button', { name: 'Pin api' }).evaluate(async (button) => {
      const row = button.closest('[data-testid]')!.querySelector('a[href="#changing-members"]')!;
      const read = () => Math.round(row.getBoundingClientRect().top);
      await document.fonts.ready;
      const seen = [read()];
      (button as HTMLElement).click();
      for (let i = 0; i < 20; i++) {
        await new Promise(requestAnimationFrame);
        seen.push(read());
      }
      return seen;
    });
    expect(new Set(tops).size).toBe(2);
  });

  test('a status fades to its new color and word', async ({ slowPage: page }) => {
    await open(page, 'sidebar');
    const root = page.getByTestId('changing');
    await slowMotion(page);
    const seen = await root
      .getByRole('button', { name: 'Take mercury down' })
      .evaluate(async (button) => {
        const row = button.closest('[data-testid]')!.querySelector('a[href="#changing-mercury"]')!;
        const dot = row.querySelector('.trail .dot')!;
        const read = () => ({
          color: getComputedStyle(dot).backgroundColor,
          faces: [...row.querySelectorAll('.word .face')].map((el) =>
            Number(getComputedStyle(el).opacity)
          )
        });
        const all = [read()];
        (button as HTMLElement).click();
        for (let i = 0; i < 100; i++) {
          await new Promise(requestAnimationFrame);
          all.push(read());
        }
        return all;
      });
    expect(new Set(seen.map((one) => one.color)).size).toBeGreaterThan(3);
    expect(seen.some((one) => one.faces.some((value) => value > 0 && value < 1))).toBe(true);
    expect(seen.at(-1)!.faces).toEqual([1]);
    await expect(root.getByRole('link', { name: /mercury/ })).toContainText('Down');
  });
});

test('dots on the sidebar use the text tone, mixed under the pointer', async ({
  warmPage: page
}) => {
  await open(page, 'sidebar');
  const row = page.getByTestId('changing').getByRole('link', { name: /flavortown/ });
  const dot = row.locator('.trail .dot');
  const tones = await dot.evaluate((el) => {
    const probe = document.createElement('i');
    el.parentElement!.append(probe);
    const paint = (color: string) => {
      probe.style.background = color;
      return getComputedStyle(probe).backgroundColor;
    };
    const mix = (share: number) =>
      paint(`color-mix(in oklab, var(--status-success-mark), var(--text-default) ${share}%)`);
    const all = { rest: mix(0), hovered: mix(50) };
    probe.remove();
    return all;
  });
  await expect(dot).toHaveCSS('background-color', tones.rest);
  await row.hover();
  await expect(dot).toHaveCSS('background-color', tones.hovered);
});

test.describe('a long table', () => {
  const place = (page: Page) =>
    page
      .getByTestId('long')
      .locator('.frame')
      .evaluate((frame) => {
        const from = frame.getBoundingClientRect();
        const rows = [...frame.querySelectorAll<HTMLElement>('.tr--row')];
        const seen = rows.filter((row) => {
          const box = row.getBoundingClientRect();
          return box.bottom > from.top + 60 && box.top < from.bottom - 10;
        });
        return {
          drawn: rows.length,
          top: frame.scrollTop,
          height: frame.scrollHeight,
          seen: seen.map((row) => Number(row.getAttribute('aria-rowindex')))
        };
      });

  test('draws the rows in view wherever it is scrolled', async ({ warmPage: page }) => {
    await open(page, 'table');
    const frame = page.getByTestId('long').locator('.frame');
    for (const top of [0, 3000, 21000, 1e6, 12000]) {
      await frame.evaluate((el, to) => el.scrollTo(0, to), top);
      await expect.poll(async () => (await place(page)).seen.length).toBeGreaterThanOrEqual(3);
      const now = await place(page);
      expect(now.drawn).toBeLessThan(60);
      expect(now.seen).toEqual(now.seen.map((_, i) => now.seen[0] + i));
    }
    await frame.evaluate((el) => el.scrollTo(0, el.scrollHeight));
    await expect.poll(async () => (await place(page)).seen.at(-1)).toBe(1001);
  });

  test('keeps its place when it grows past 200 rows', async ({ warmPage: page }) => {
    await open(page, 'table');
    const long = page.getByTestId('long');
    await long.getByRole('button', { name: 'Show 150' }).click();
    await expect(long.locator('.tr--row')).toHaveCount(150);
    await long.locator('.frame').evaluate((el) => el.scrollTo(0, 4000));
    await page.waitForTimeout(100);
    const before = await place(page);
    await long.getByRole('button', { name: 'Show all' }).click();
    await expect.poll(async () => (await place(page)).drawn).toBeLessThan(60);
    const after = await place(page);
    expect(Math.abs(after.top - before.top)).toBeLessThanOrEqual(60);
    expect(after.height).toBeGreaterThan(before.height * 4);
    expect(after.seen.length).toBeGreaterThanOrEqual(3);
  });

  test('measures its rows again when it gets wider', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 844 });
    await open(page, 'table');
    const height = async () => (await place(page)).height;
    const single = 1000 * 44;
    const long = page.getByTestId('long');
    await expect.poll(async () => Math.abs((await height()) - single)).toBeLessThan(100);
    await page.setViewportSize({ width: 390, height: 844 });
    await expect.poll(height).toBeGreaterThan(single + 100);
    for (const top of [400, 800, 1200])
      await long.locator('.frame').evaluate(async (el, to) => {
        el.scrollTo(0, to);
        await new Promise((next) => setTimeout(next, 80));
      }, top);
    await long.locator('.frame').evaluate((el) => el.scrollTo(0, 0));
    expect(await height()).toBeGreaterThan(single + 200);
    await page.setViewportSize({ width: 1280, height: 844 });
    await expect.poll(height).toBeLessThan(single + 100);
  });

  test('keeps the focused row through scrolling and loading again', async ({ warmPage: page }) => {
    await open(page, 'table');
    const long = page.getByTestId('long');
    await long.getByRole('button', { name: 'Let rows open' }).click();
    const row = long.getByRole('button', { name: 'Run 997', exact: true });
    await row.focus();
    const frame = long.locator('.frame');
    for (const top of [9000, 30000, 9000, 0]) {
      await frame.evaluate((el, to) => el.scrollTo(0, to), top);
      await page.waitForTimeout(80);
      await expect(row).toBeFocused();
    }
    await long
      .getByRole('button', { name: 'Load again' })
      .evaluate((button) => (button as HTMLElement).click());
    await page.waitForTimeout(80);
    await expect(row).toBeFocused();
  });
});

test.describe('on touch', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test('tabs and sort buttons take a 44px touch', async ({ page }) => {
    await open(page, 'tabs');
    expect(await small(page, '.tab')).toEqual([]);
    const arrows = page.locator('main .nudge').filter({ visible: true });
    await expect(arrows.first()).toBeVisible();
    expect(await arrows.count()).toBeGreaterThan(0);
    await arrows.evaluateAll((all) => all.forEach((el) => el.setAttribute('data-shown', '')));
    expect(await small(page, '.nudge[data-shown]')).toEqual([]);
    await open(page, 'table');
    expect(await small(page, '.sorter')).toEqual([]);
  });

  test('sidebar search, account and fold take a 44px touch', async ({ page }) => {
    await open(page, 'sidebar');
    for (const control of ['button.search', 'button.me', '.fold']) {
      expect(await page.locator(`main ${control}`).count(), control).toBeGreaterThan(1);
      expect(await small(page, control), control).toEqual([]);
    }
  });

  test('page header back and folded actions take a 44px touch', async ({ page }) => {
    await open(page, 'page-header');
    for (const control of ['.more', '.back']) {
      await expect(page.locator(`main ${control}`).filter({ visible: true }).first()).toBeVisible();
      expect(await small(page, control), control).toEqual([]);
    }
  });
});

test('a long page title keeps both ends', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, 'page-header');
  expect(await cutTitles(page, 'h1.title')).toBeGreaterThan(0);
});

test('a collapsed nav item is a square around its icon', everyMode, async ({ warmPage: page }) => {
  await open(page, 'nav-item');
  const items = page.locator('main .item--collapsed');
  await expect(items).toHaveCount(2);
  const boxes = await items.evaluateAll((all) =>
    all.map((item) => {
      const box = item.getBoundingClientRect();
      const icon = item.querySelector('svg')!.getBoundingClientRect();
      return {
        width: box.width,
        height: box.height,
        x: icon.x + icon.width / 2 - box.x - box.width / 2,
        y: icon.y + icon.height / 2 - box.y - box.height / 2
      };
    })
  );
  for (const { width, height, x, y } of boxes) {
    expect(height).toBeGreaterThan(24);
    expect(Math.abs(width - height)).toBeLessThan(0.5);
    expect(Math.abs(x)).toBeLessThan(1);
    expect(Math.abs(y)).toBeLessThan(1);
  }
});

test('every icon in a folded sidebar is whole', bothWidths, async ({ warmPage: page }) => {
  await open(page, 'sidebar');
  const cut = await page.getByRole('navigation', { name: 'Collapsed example' }).evaluate((rail) => {
    const edge = rail.getBoundingClientRect();
    const icons = [...rail.querySelectorAll('svg, .avatar, .item .tile, .pip')].filter(
      (el) => el.getBoundingClientRect().width > 0
    );
    return {
      width: edge.width,
      count: icons.length,
      cut: icons.filter((el) => {
        const box = el.getBoundingClientRect();
        return (
          box.left < edge.left ||
          box.right > edge.right ||
          box.top < edge.top ||
          box.bottom > edge.bottom
        );
      }).length,
      hidden: rail.querySelector('.list')!.scrollHeight - rail.querySelector('.list')!.clientHeight
    };
  });
  expect(cut).toEqual({ width: 52, count: cut.count, cut: 0, hidden: 0 });
  expect(cut.count).toBeGreaterThan(10);
});

test('a focused row in a sidebar gets the ring and the highlight', async ({ warmPage: page }) => {
  await open(page, 'sidebar');
  const nav = page.getByRole('navigation', { name: 'Open example' });
  await nav.getByRole('link', { name: 'Projects' }).focus();
  await page.keyboard.press('ArrowDown');
  const row = nav.getByRole('link', { name: 'Jobs' });
  await expect(row).toBeFocused();
  await expect(row).toHaveCSS('outline-width', '2px');
  await expect(row).toHaveCSS('outline-style', 'solid');
  await expect(nav.locator('.list > [data-group-plate]')).toHaveAttribute('data-on', '');
});

test('a sticky table header lets the rows through', everyMode, async ({ warmPage: page }) => {
  await open(page, 'table');
  const head = page.getByTestId('scrolling').locator('.tr--head');
  await expect(head).not.toHaveAttribute('data-material');
  expect(await head.evaluate((el) => getComputedStyle(el).backdropFilter)).toBe(
    'blur(12px) saturate(1.4)'
  );
});

const look = (target: Locator, names: string[]) =>
  target.evaluate((el, props) => {
    const style = getComputedStyle(el);
    return Object.fromEntries(props.map((name) => [name, style.getPropertyValue(name)]));
  }, names);

const tokenColor = (target: Locator, token: string) =>
  target.evaluate((el, name) => {
    const probe = document.createElement('i');
    probe.style.color = `var(${name})`;
    el.append(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
  }, token);

test.describe("the sidebar has main's look", () => {
  test('a row is 36px tall around a 17px icon', async ({ warmPage: page }) => {
    await open(page, 'sidebar');
    const nav = page.getByRole('navigation', { name: 'Open example' });
    const row = nav.locator('.item:not(.item--active)').first();
    expect(
      await look(row, [
        'height',
        'padding-left',
        'padding-right',
        'column-gap',
        'font-size',
        'font-weight',
        'letter-spacing'
      ])
    ).toEqual({
      height: '36px',
      'padding-left': '6px',
      'padding-right': '8px',
      'column-gap': '10px',
      'font-size': '14px',
      'font-weight': '550',
      'letter-spacing': '-0.084px'
    });
    expect(await look(row.locator('.tile'), ['width', 'height'])).toEqual({
      width: '24px',
      height: '24px'
    });
    expect(await look(row.locator('.tile svg'), ['width', 'height', 'stroke-width'])).toEqual({
      width: '17px',
      height: '17px',
      'stroke-width': '1.75px'
    });
    const rows = await nav
      .locator('.items')
      .first()
      .locator('.item')
      .evaluateAll((all) => all.map((item) => Math.round(item.getBoundingClientRect().top)));
    expect(rows[1] - rows[0]).toBe(40);
  });

  test('the open page keeps the weight of its label and sits on a raised plate', async ({
    warmPage: page
  }) => {
    await open(page, 'sidebar');
    const nav = page.getByRole('navigation', { name: 'Open example' });
    const active = nav.locator('.item--active');
    await expect(active.locator('.label')).toHaveCSS('font-weight', '550');
    await expect(active).toHaveCSS('font-weight', '550');
    expect(await active.locator('.tile').evaluate((el) => getComputedStyle(el).color)).toBe(
      await tokenColor(nav, '--nav-active-icon')
    );
    const plate = nav.locator('.list > .plate');
    expect(await plate.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(
      await nav.evaluate((el) => {
        const probe = document.createElement('i');
        probe.style.backgroundColor = 'var(--nav-active-bg)';
        el.append(probe);
        const color = getComputedStyle(probe).backgroundColor;
        probe.remove();
        return color;
      })
    );
    expect(await plate.evaluate((el) => getComputedStyle(el).boxShadow)).toMatch(
      /0px 1px 3px 0px$/
    );
  });

  test(
    'a section label is small, semibold and dimmed, in sentence case',
    bothThemes,
    async ({ warmPage: page }) => {
      await open(page, 'sidebar');
      const nav = page.getByRole('navigation', { name: 'Open example' });
      const heading = nav.locator('.heading').first();
      expect(
        await look(heading, [
          'height',
          'padding-left',
          'padding-bottom',
          'font-size',
          'line-height',
          'text-transform',
          'letter-spacing'
        ])
      ).toEqual({
        height: '36px',
        'padding-left': '8px',
        'padding-bottom': '4px',
        'font-size': '12px',
        'line-height': '18px',
        'text-transform': 'none',
        'letter-spacing': 'normal'
      });
      const weight = await page.evaluate(() =>
        getComputedStyle(document.documentElement).getPropertyValue('--weight-semibold').trim()
      );
      await expect(heading).toHaveCSS('font-weight', weight);
      const faint = await tokenColor(page.locator('body'), '--text-faint');
      const color = await heading.evaluate((el) => getComputedStyle(el).color);
      expect(color).toBe(faint);
      expect(color).not.toBe(await tokenColor(nav, '--text-muted'));
      expect(color).not.toBe(await tokenColor(page.locator('body'), '--text-muted'));
      expect(await nav.locator('.plan').evaluate((el) => getComputedStyle(el).color)).toBe(faint);
      const tops = await nav
        .locator('.heading, .item')
        .evaluateAll((all) => all.slice(0, 2).map((el) => el.getBoundingClientRect()));
      expect(Math.round(tops[1].top - tops[0].bottom)).toBe(4);
    }
  );

  test('the head, search and foot have the sizes of main', async ({ warmPage: page }) => {
    await open(page, 'sidebar');
    const nav = page.getByRole('navigation', { name: 'Open example' });
    expect(await look(nav, ['row-gap', 'padding-left', 'padding-bottom'])).toEqual({
      'row-gap': '10px',
      'padding-left': '8px',
      'padding-bottom': '8px'
    });
    expect(await look(nav.locator('.head'), ['height', 'padding-left', 'column-gap'])).toEqual({
      height: '44px',
      'padding-left': '6px',
      'column-gap': '12px'
    });
    expect(await look(nav.locator('.avatar--org'), ['width', 'height', 'font-size'])).toEqual({
      width: '32px',
      height: '32px',
      'font-size': '15px'
    });
    expect(await look(nav.locator('.name'), ['font-size', 'font-weight'])).toEqual({
      'font-size': '14px',
      'font-weight': '650'
    });
    expect(await look(nav.locator('.plan'), ['font-size', 'font-weight'])).toEqual({
      'font-size': '12px',
      'font-weight': '450'
    });
    expect(
      await look(nav.locator('.search'), [
        'height',
        'padding-left',
        'padding-right',
        'column-gap',
        'font-size'
      ])
    ).toEqual({
      height: '28px',
      'padding-left': '10px',
      'padding-right': '6px',
      'column-gap': '8px',
      'font-size': '13px'
    });
    expect(await look(nav.locator('.search svg'), ['width', 'stroke-width'])).toEqual({
      width: '14px',
      'stroke-width': '2px'
    });
    expect(await look(nav.locator('.dot').first(), ['width', 'height'])).toEqual({
      width: '7px',
      height: '7px'
    });
    const app = nav.locator('.item', { hasText: 'terra' }).locator('.tile:has(.state)');
    expect(await look(app.locator('.state'), ['right', 'bottom', 'padding-left'])).toEqual({
      right: '-2px',
      bottom: '-2px',
      'padding-left': '2px'
    });
    const [tile, icon, state] = await Promise.all(
      [app, app.locator('.icon'), app.locator('.state')].map((part) => part.boundingBox())
    );
    expect(tile).toEqual(icon);
    expect(state!.x + state!.width - (icon!.x + icon!.width)).toBe(2);
    expect(state!.y + state!.height - (icon!.y + icon!.height)).toBe(2);
    expect(
      await look(nav.locator('.me'), [
        'height',
        'padding-left',
        'column-gap',
        'font-size',
        'font-weight'
      ])
    ).toEqual({
      height: '40px',
      'padding-left': '6px',
      'column-gap': '12px',
      'font-size': '13px',
      'font-weight': '450'
    });
    const fold = nav.locator('.fold');
    expect(await look(fold, ['width', 'height'])).toEqual({ width: '36px', height: '36px' });
    expect(await fold.evaluate((el) => getComputedStyle(el).borderRadius)).not.toBe('50%');
    expect(await look(fold.locator('svg'), ['width', 'stroke-width'])).toEqual({
      width: '16px',
      'stroke-width': '2px'
    });
    const head = (await nav.locator('.head').boundingBox())!;
    const bar = (await nav.boundingBox())!;
    expect(Math.round(head.y - bar.y)).toBe(8);
    expect(Math.round(head.x - bar.x)).toBe(8);
  });

  test("the folded rail keeps main's places", async ({ warmPage: page }) => {
    await open(page, 'sidebar');
    const nav = page.getByRole('navigation', { name: 'Collapsed example' });
    const at = async (selector: string) => {
      const bar = (await nav.boundingBox())!;
      const box = (await nav.locator(selector).first().boundingBox())!;
      return [box.x - bar.x, box.width, box.height].map(Math.round);
    };
    expect(await at('.avatar--org')).toEqual([10, 32, 32]);
    expect(await at('.search')).toEqual([8, 36, 36]);
    expect(await at('.search svg')).toEqual([19, 14, 14]);
    expect(await at('.item')).toEqual([8, 36, 36]);
    expect(await at('.item .tile svg')).toEqual([18, 17, 17]);
    expect(await at('.fold')).toEqual([8, 36, 36]);
    expect(await at('.me .avatar')).toEqual([14, 24, 24]);
    const fold = (await nav.locator('.fold').boundingBox())!;
    const me = (await nav.locator('.me').boundingBox())!;
    expect(Math.round(me.y - fold.y - fold.height)).toBe(4);
    await expect(nav.locator('.heading').first()).toHaveCSS('height', '36px');
    expect(
      await nav
        .locator('.heading')
        .first()
        .evaluate((el) => getComputedStyle(el, '::after').content)
    ).toBe('none');
  });
});

test('icons draw the same stroke in light and dark', bothThemes, async ({ warmPage: page }) => {
  await open(page, 'sidebar');
  const nav = page.getByRole('navigation', { name: 'Open example' });
  const stroke = (selector: string) =>
    nav
      .locator(selector)
      .first()
      .evaluate((el) => [getComputedStyle(el).strokeWidth, el.getAttribute('stroke-width')]);
  expect(await stroke('.fold svg')).toEqual(['2px', '2']);
  expect(await stroke('.search svg')).toEqual(['2px', '2']);
  expect(await stroke('.chev svg')).toEqual(['2px', '2']);
  expect(await stroke('.item .tile svg')).toEqual(['1.75px', '1.75']);
  expect(
    await page.evaluate(() =>
      [...document.querySelectorAll('svg.ui-icon')]
        .filter((el) => getComputedStyle(el).strokeWidth !== `${el.getAttribute('stroke-width')}px`)
        .map((el) => el.getAttribute('class'))
    )
  ).toEqual([]);
});

async function folding(page: Page, frames: number) {
  return page.getByTestId('open').evaluate(async (root, count) => {
    const nav = root.querySelector('nav')!;
    const size = (selector: string, side: 'width' | 'height') =>
      Math.round(nav.querySelector(selector)!.getBoundingClientRect()[side] * 10) / 10;
    const read = () => ({
      bar: Math.round(nav.getBoundingClientRect().width * 10) / 10,
      search: size('.search', 'height'),
      pill: size('.search', 'width'),
      plate: size('.list > .plate', 'width'),
      row: size('.item', 'width'),
      me: size('.me', 'height')
    });
    await document.fonts.ready;
    for (let i = 0, was = ''; i < 5; i++) {
      await new Promise(requestAnimationFrame);
      const now = JSON.stringify(read());
      if (now !== was) i = 0;
      was = now;
    }
    const seen = [read()];
    nav.querySelector<HTMLElement>('.fold')!.click();
    for (let i = 0, still = 0; i < count && still < 12; i++) {
      await new Promise(requestAnimationFrame);
      seen.push(read());
      still = JSON.stringify(seen.at(-1)) === JSON.stringify(seen.at(-2)) ? still + 1 : 0;
    }
    return seen;
  }, frames);
}

test.describe('folding the sidebar', () => {
  const parts = ['bar', 'search', 'pill', 'plate', 'row', 'me'] as const;

  test('the search pill, the marker and the rows glide with the bar both ways', async ({
    slowPage: page
  }) => {
    await open(page, 'sidebar');
    for (const way of ['collapsing', 'expanding']) {
      const seen = await folding(page, 400);
      const first = seen[0];
      const last = seen.at(-1)!;
      for (const part of parts) {
        const low = Math.min(first[part], last[part]);
        const high = Math.max(first[part], last[part]);
        expect(high - low, `${part} changes while ${way}`).toBeGreaterThan(4);
        const between = seen.filter((one) => one[part] > low + 0.5 && one[part] < high - 0.5);
        expect(between.length, `${part} is seen on the way while ${way}`).toBeGreaterThan(2);
        const early = seen[2];
        const span = high - low;
        expect(
          Math.abs(early[part] - first[part]),
          `${part} has not jumped two frames into ${way}`
        ).toBeLessThan(span * 0.5);
      }
    }
  });

  test('every part changes at once with reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, 'sidebar');
    for (let turn = 0; turn < 2; turn++) {
      const seen = await folding(page, 30);
      const last = seen.at(-1)!;
      for (const part of parts) {
        expect(seen[0][part]).not.toBe(last[part]);
        expect(seen[3][part], `${part} is settled three frames in`).toBe(last[part]);
      }
    }
  });
});

test.describe("tabs have main's look", () => {
  const list = (page: Page, name: string) => page.locator(`[role=tablist][aria-label="${name}"]`);

  test('a pill is a 40px glass capsule around 32px tabs', async ({ warmPage: page }) => {
    await open(page, 'tabs');
    const tabs = list(page, 'Deployment');
    await expect(tabs).toHaveCSS('height', '40px');
    await expect(tabs).toHaveCSS('backdrop-filter', 'blur(16px) saturate(1.5)');
    expect(await look(tabs.locator('.track'), ['padding-left', 'column-gap'])).toEqual({
      'padding-left': '4px',
      'column-gap': '2px'
    });
    const active = tabs.locator('.tab--active');
    expect(
      await look(active, ['height', 'padding-left', 'column-gap', 'font-size', 'font-weight'])
    ).toEqual({
      height: '32px',
      'padding-left': '14px',
      'column-gap': '7px',
      'font-size': '14px',
      'font-weight': '550'
    });
    const rest = tabs.locator('.tab:not(.tab--active)').first();
    await expect(rest).toHaveCSS('font-weight', '550');
    expect(await rest.evaluate((el) => getComputedStyle(el).color)).toBe(
      await tokenColor(tabs, '--text-muted')
    );
    expect(await look(tabs.locator('.tab svg').first(), ['width', 'stroke-width'])).toEqual({
      width: '15px',
      'stroke-width': '1.75px'
    });
    expect(await tabs.locator('.ink').evaluate((el) => getComputedStyle(el).boxShadow)).toBe(
      'rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0.1) 0px 1px 2px 0px, rgba(0, 0, 0, 0.06) 0px 3px 8px 0px'
    );
  });

  test('an underline is a 40px row with a 2px line in the text colour', async ({
    warmPage: page
  }) => {
    await open(page, 'tabs');
    const tabs = list(page, 'People');
    expect(await look(tabs.locator('.track'), ['height', 'column-gap', 'padding-bottom'])).toEqual({
      height: '40px',
      'column-gap': '4px',
      'padding-bottom': '0px'
    });
    const active = tabs.locator('.tab--active');
    expect(
      await look(active, [
        'height',
        'padding-left',
        'padding-right',
        'column-gap',
        'font-size',
        'font-weight'
      ])
    ).toEqual({
      height: '40px',
      'padding-left': '10px',
      'padding-right': '10px',
      'column-gap': '6px',
      'font-size': '14px',
      'font-weight': '550'
    });
    const line = await tabs.locator('.ink').evaluate((el) => {
      const style = getComputedStyle(el, '::after');
      return [style.height, style.left, style.bottom, style.backgroundColor];
    });
    expect(line).toEqual(['2px', '8px', '0px', await tokenColor(tabs, '--text-default')]);
    expect(line[3]).not.toBe(await tokenColor(tabs, '--accent'));
    const count = tabs.locator('.count').first();
    expect(await look(count, ['font-size', 'padding-left'])).toEqual({
      'font-size': '12px',
      'padding-left': '5px'
    });
  });

  test('a toolbar is a 44px strip around 36px semibold tabs', async ({ warmPage: page }) => {
    await open(page, 'tabs');
    const tabs = list(page, 'Time range');
    await expect(tabs).toHaveCSS('height', '44px');
    expect(await look(tabs.locator('.track'), ['padding-left', 'column-gap'])).toEqual({
      'padding-left': '4px',
      'column-gap': '4px'
    });
    for (const tab of await tabs.locator('.tab').all()) {
      expect(
        await look(tab, [
          'height',
          'padding-left',
          'padding-top',
          'column-gap',
          'font-size',
          'line-height',
          'font-weight'
        ])
      ).toEqual({
        height: '36px',
        'padding-left': '12px',
        'padding-top': '8px',
        'column-gap': '8px',
        'font-size': '13px',
        'line-height': '18px',
        'font-weight': '650'
      });
    }
  });

  test('accent and card are looks of their own', async ({ warmPage: page }) => {
    await open(page, 'tabs');
    const accent = list(page, 'Workload');
    expect(
      await look(accent.locator('.tab').first(), [
        'padding-left',
        'padding-top',
        'column-gap',
        'font-size',
        'font-weight'
      ])
    ).toEqual({
      'padding-left': '12px',
      'padding-top': '8px',
      'column-gap': '8px',
      'font-size': '13px',
      'font-weight': '650'
    });
    const line = await accent.locator('.ink').evaluate((el) => {
      const style = getComputedStyle(el, '::after');
      return [style.height, style.left, style.backgroundColor];
    });
    expect(line).toEqual(['2px', '0px', await tokenColor(accent, '--accent')]);
    await expect(accent.locator('.track')).toHaveCSS('border-bottom-width', '1px');
    const card = list(page, 'Access');
    await expect(card).toHaveCSS('padding-left', '8px');
    expect(await look(card.locator('.tab').first(), ['padding-left', 'font-size'])).toEqual({
      'padding-left': '12px',
      'font-size': '13px'
    });
    await expect(card.locator('.ink')).toHaveCSS('box-shadow', 'rgba(0, 0, 0, 0) 0px 0px 0px 0px');
  });

  test('a pill and a card thumb gain an edge in high contrast', async ({ warmPage: page }) => {
    await open(page, 'tabs');
    await page.evaluate(() => document.documentElement.classList.add('contrast-high'));
    const strong = await tokenColor(page.locator('body'), '--border-strong');
    for (const name of ['Deployment', 'Access']) {
      const shadow = await list(page, name)
        .locator('.ink')
        .evaluate((el) => getComputedStyle(el).boxShadow);
      expect(shadow, name).toContain(`${strong} 0px 0px 0px 1px inset`);
    }
  });
});

test.describe("a page header has main's look", () => {
  test('the title is 17px in a 32px row with its actions at the right end', async ({
    warmPage: page
  }) => {
    await open(page, 'page-header');
    const header = page.getByTestId('actions').locator('header');
    await expect(header).toHaveCSS('row-gap', '8px');
    await expect(header).toHaveCSS('height', '60px');
    expect(
      await look(header.locator('h1'), ['font-size', 'line-height', 'font-weight', 'height'])
    ).toEqual({ 'font-size': '17px', 'line-height': '22px', 'font-weight': '650', height: '22px' });
    expect(await header.locator('h1').evaluate((el) => getComputedStyle(el).color)).toBe(
      await tokenColor(header, '--text-default')
    );
    expect(await look(header.locator('.row'), ['height', 'column-gap'])).toEqual({
      height: '32px',
      'column-gap': '12px'
    });
    expect(await look(header.locator('.description'), ['font-size', 'line-height'])).toEqual({
      'font-size': '14px',
      'line-height': '20px'
    });
    expect(await header.locator('.description').evaluate((el) => getComputedStyle(el).color)).toBe(
      await tokenColor(header, '--text-muted')
    );
    await expect(header.locator('.actions')).toHaveCSS('column-gap', '8px');
    const row = (await header.locator('.row').boundingBox())!;
    const actions = (await header.locator('.actions').boundingBox())!;
    expect(Math.round(row.x + row.width - actions.x - actions.width)).toBe(0);
  });

  test('a title without actions takes only its own height', async ({ warmPage: page }) => {
    await open(page, 'page-header');
    const header = page.getByTestId('mono').locator('header');
    await expect(header.locator('.row')).toHaveCSS('height', '20px');
    expect(await look(header.locator('h1'), ['font-size', 'line-height'])).toEqual({
      'font-size': '15px',
      'line-height': '20px'
    });
    const back = page.locator('main .back').first();
    expect(await look(back, ['column-gap', 'font-size', 'margin-bottom'])).toEqual({
      'column-gap': '8px',
      'font-size': '13px',
      'margin-bottom': '8px'
    });
    expect(await look(back.locator('svg'), ['width', 'stroke-width'])).toEqual({
      width: '14px',
      'stroke-width': '2px'
    });
  });
});

test("a table has main's rows, padding and header type", async ({ warmPage: page }) => {
  await open(page, 'table');
  const table = page.getByTestId('sorted');
  expect(
    await look(table.locator('.th').first(), [
      'padding-left',
      'padding-right',
      'font-size',
      'line-height',
      'font-weight',
      'text-transform'
    ])
  ).toEqual({
    'padding-left': '16px',
    'padding-right': '12px',
    'font-size': '12px',
    'line-height': '16px',
    'font-weight': '550',
    'text-transform': 'none'
  });
  const head = (await table.locator('.th').first().boundingBox())!;
  expect(Math.round(head.height)).toBe(41);
  expect(
    await table
      .locator('.th')
      .first()
      .evaluate((el) => getComputedStyle(el).color)
  ).toBe(await tokenColor(table, '--text-muted'));
  const row = table.locator('.tr--row').first();
  await expect(row).toHaveCSS('height', '44px');
  expect(
    await look(row.locator('.td').first(), [
      'padding-left',
      'padding-right',
      'font-size',
      'line-height',
      'font-weight'
    ])
  ).toEqual({
    'padding-left': '16px',
    'padding-right': '12px',
    'font-size': '14px',
    'line-height': '20px',
    'font-weight': '450'
  });
  expect(await look(table.locator('.chev svg').first(), ['width', 'stroke-width'])).toEqual({
    width: '12px',
    'stroke-width': '2.5px'
  });
  const tops = await table
    .locator('.tr--row')
    .evaluateAll((rows) => rows.slice(0, 3).map((one) => one.getBoundingClientRect().top));
  expect(tops[1] - tops[0]).toBe(44);
  expect(tops[2] - tops[1]).toBe(44);
});

test.describe("layout pieces have main's gaps and measures on a wide page", () => {
  test('a page stops at 1600 with 24 around it and 20 between its parts', async ({
    warmPage: page
  }) => {
    await gotoDocs(page, '/components/layout/page-layout');
    const shell = page.getByTestId('gutters').locator('.page');
    expect(
      await look(shell, [
        'max-width',
        'padding-top',
        'padding-left',
        'padding-right',
        'padding-bottom',
        'row-gap'
      ])
    ).toEqual({
      'max-width': '1600px',
      'padding-top': '24px',
      'padding-left': '24px',
      'padding-right': '24px',
      'padding-bottom': '24px',
      'row-gap': '20px'
    });
    await expect(shell.locator('> .body')).toHaveCSS('row-gap', '20px');
    await expect(page.locator('main .page--flush').first()).toHaveCSS('max-width', '1552px');
    await expect(page.locator('main .page--form').first()).toHaveCSS('max-width', '768px');
  });

  test('a section title is 15px semibold with a faint count and detail', async ({
    warmPage: page
  }) => {
    await gotoDocs(page, '/components/layout/section');
    const section = page.locator('main .section').first();
    await expect(section).toHaveCSS('row-gap', '12px');
    expect(await look(section.locator('> .head'), ['height', 'column-gap'])).toEqual({
      height: '28px',
      'column-gap': '16px'
    });
    expect(
      await look(section.locator('> .title, > .head > .title, > .head .title').first(), [
        'font-size',
        'line-height',
        'font-weight'
      ])
    ).toEqual({ 'font-size': '15px', 'line-height': '20px', 'font-weight': '650' });
    const faint = await tokenColor(section, '--text-faint');
    const count = page.locator('main .section .count').first();
    await expect(count).toHaveCSS('margin-left', '8px');
    expect(await count.evaluate((el) => getComputedStyle(el).color)).toBe(faint);
    const detail = page.locator('main .section .detail').first();
    expect(await detail.evaluate((el) => getComputedStyle(el).color)).toBe(faint);
    expect(await look(detail, ['font-size', 'line-height'])).toEqual({
      'font-size': '13px',
      'line-height': '18px'
    });
    await expect(section.locator('> .content')).toHaveCSS('row-gap', '16px');
  });

  test('a lead figure is a 68px stack of label, value and detail', async ({ warmPage: page }) => {
    await gotoDocs(page, '/components/layout/stat-group');
    const lead = page.locator('main .stats--lead .lead').first();
    expect(await look(lead, ['height', 'row-gap'])).toEqual({ height: '68px', 'row-gap': '4px' });
    expect(
      await look(lead.locator('.value'), [
        'font-size',
        'line-height',
        'font-weight',
        'letter-spacing'
      ])
    ).toEqual({
      'font-size': '20px',
      'line-height': '26px',
      'font-weight': '650',
      'letter-spacing': '-0.28px'
    });
    expect(await look(lead.locator('.label'), ['font-size', 'line-height'])).toEqual({
      'font-size': '13px',
      'line-height': '18px'
    });
    expect(
      await look(page.locator('main .stats .detail').first(), ['font-size', 'line-height'])
    ).toEqual({ 'font-size': '12px', 'line-height': '16px' });
  });
});

test('a selected tab or row is still measured against its neighbours', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const cdp = await openAudit(page);
  const box = 'position:relative;width:80px;height:32px;border:0;padding:0;background:none';
  const tabs = (name: string, kind: string, ink: string) =>
    `<div class="track" style="position:relative;display:flex;width:160px;height:32px;margin-bottom:12px">
      <span class="ink ink--${kind}" style="position:absolute;top:0;height:32px;${ink}"></span>
      <button role="tab" class="tab" aria-selected="true" style="${box}">${name}</button>
      <button role="tab" class="tab" aria-selected="false" style="${box}">other</button>
    </div>`;
  const rows = (name: string, plate: string) =>
    `<nav style="position:relative;width:160px;margin-bottom:12px">
      <span class="plate" style="position:absolute;top:0;left:0;height:32px;${plate}"></span>
      <a class="item" aria-current="page" style="position:relative;display:block;height:32px">${name}</a>
      <a class="item" style="position:relative;display:block;height:32px">other</a>
    </nav>`;
  await page.setContent(`<html><body style="margin:20px;background:#e8e8e8;font:16px sans-serif">
    ${tabs('drawn', 'pill', 'left:0;width:80px;background:#fff')}
    ${tabs('faint', 'pill', 'left:0;width:80px;background:#ececec')}
    ${tabs('absent', 'pill', 'left:0;width:0;background:#fff')}
    ${tabs('astray', 'pill', 'left:80px;width:80px;background:#fff')}
    ${tabs('unseen', 'pill', 'left:0;width:80px;background:#fff;opacity:0')}
    ${tabs('line', 'underline', 'left:0;width:80px;background:#fff')}
    ${rows('plated', 'width:160px;background:#fff')}
    ${rows('bare', 'width:0;background:#fff')}
  </body></html>`);
  await still(page);
  const read = async (theme: (typeof THEMES)[number]) => {
    const found = await scan(page, cdp, { component: 'self', scope: 'body', theme });
    const chosen = found.filter(({ kind }) => kind === 'selected');
    return Object.fromEntries(
      chosen.map((one) => [one.what.match(/"(\w+)"/)![1], [one.need, fails(one)]])
    );
  };
  expect(await read(THEMES[0])).toEqual({
    drawn: [SLID.thumb, false],
    faint: [SLID.thumb, true],
    absent: [3, true],
    astray: [3, true],
    unseen: [3, true],
    line: [3, true],
    plated: [SLID.plate, false],
    bare: [3, true]
  });
  const high = await read(THEMES[2]);
  expect(Object.values(high).map(([need]) => need)).toEqual(Array(8).fill(3));
  expect(Object.values(high).every(([, short]) => short)).toBe(true);
  expect(SLID).toEqual({ thumb: 1.1, plate: 1.08, row: 1.25 });
});
