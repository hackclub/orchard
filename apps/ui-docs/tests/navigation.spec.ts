import { expect, type Page } from '@playwright/test';
import {
  bothWidths,
  everyMode,
  expectAllFocusable,
  expectNoOverflow,
  gotoDocs,
  isNarrow,
  test
} from '../e2e/helpers';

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
      const nav = page.getByRole('navigation', { name: 'Sliding example' });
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
      const read = () => {
        const box = el.getBoundingClientRect();
        const from = root.getBoundingClientRect();
        return [box.left - from.left, box.top - from.top, box.width].map(Math.round).join(' ');
      };
      const seen = [read()];
      root.querySelector<HTMLElement>(target as string)!.click();
      for (let i = 0; i < (count as number); i++) {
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
    const widths = seen.map((one) => Number(one.split(' ')[2]));
    expect(Math.max(...widths)).toBeGreaterThan(Math.max(widths[0], widths.at(-1)!));
  });

  test('one marker travels between the places in a sidebar', async ({ warmPage: page }) => {
    await open(page, 'sidebar');
    const seen = await follow(
      page,
      '.list > .plate',
      'a[href="#open-settings"]',
      '[data-testid=open]'
    );
    expect(new Set(seen).size).toBeGreaterThan(5);
    await expect(page.getByTestId('open').locator('.list > .plate')).toHaveCount(1);
  });

  test('sorting moves rows to their new place', async ({ warmPage: page }) => {
    await open(page, 'table');
    const tops = await page.getByTestId('sorted').evaluate(async (root) => {
      const row = root.querySelector('tbody tr')!;
      const seen = [Math.round(row.getBoundingClientRect().top)];
      const buttons = root.querySelectorAll<HTMLElement>('th button');
      buttons[0].click();
      for (let i = 0; i < 40; i++) {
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
    expect(new Set(tabs).size).toBeLessThanOrEqual(2);
    await open(page, 'sidebar');
    const nav = await follow(
      page,
      '.list > .plate',
      'a[href="#open-settings"]',
      '[data-testid=open]',
      12
    );
    expect(new Set(nav).size).toBeLessThanOrEqual(2);
  });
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
