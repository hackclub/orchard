import { expect, type Page } from '@playwright/test';
import {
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
    await open(page, 'table');
    expect(await small(page, '.sorter')).toEqual([]);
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
  await expect(head).toHaveAttribute('data-material', 'chrome');
  expect(await head.evaluate((el) => getComputedStyle(el).backdropFilter)).not.toBe('none');
});
