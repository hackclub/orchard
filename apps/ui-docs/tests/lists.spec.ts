import { expect, type Locator } from '@playwright/test';
import {
  everyMode,
  expectAllFocusable,
  expectNoOverflow,
  gotoDocs,
  slowly,
  slowMotion,
  test
} from '../e2e/helpers';

const PAGES = [
  ['disclosure', 'Disclosure'],
  ['hover-actions', 'Hover actions'],
  ['item-card', 'Item card'],
  ['item-group', 'Item group'],
  ['item-label', 'Item label'],
  ['item-line', 'Item line'],
  ['item-row', 'Item row'],
  ['item-tile', 'Item tile'],
  ['list', 'List'],
  ['list-row', 'List row'],
  ['section-title', 'Section title'],
  ['widget', 'Widget']
] as const;

const route = (name: string) => `/components/lists/${name}`;

const removal = (list: Locator, ms = 1200) =>
  list.evaluate(async (node, time) => {
    const rows = [...node.querySelectorAll<HTMLElement>('.row')];
    const last = rows.at(-1)!;
    const top = () => last.getBoundingClientRect().top - node.getBoundingClientRect().top;
    const poses = new Set<string>();
    const seen = [top()];
    rows[0].querySelector('button')!.click();
    const started = performance.now();
    while (performance.now() - started < time) {
      await new Promise(requestAnimationFrame);
      seen.push(top());
      const { transform, translate, scale } = getComputedStyle(last);
      poses.add(`${transform} ${translate} ${scale}`);
    }
    return { seen, poses: [...poses] };
  }, ms);

test.describe('list components', () => {
  for (const [name, title] of PAGES) {
    test(
      `${name} fits the window and is reachable by keyboard`,
      everyMode,
      async ({ warmPage: page }) => {
        const errors: string[] = [];
        page.on('pageerror', (error) => errors.push(error.message));
        await gotoDocs(page, route(name));
        await expect(
          page.getByRole('heading', { level: 1, name: title, exact: true })
        ).toBeVisible();
        await expectNoOverflow(page);
        await expectAllFocusable(page, page.getByRole('main'));
        expect(errors).toEqual([]);
      }
    );
  }

  test('separators start with the text and stay put', everyMode, async ({ warmPage: page }) => {
    await gotoDocs(page, route('list'));
    for (const name of ['App', 'Domains by use']) {
      const lines = await page.getByRole('list', { name, exact: true }).evaluate((list) =>
        [...list.querySelectorAll('.row')].map((row) => {
          const content = row.querySelector('.content')!;
          const line = getComputedStyle(content, '::before');
          const box = content.getBoundingClientRect();
          const edge = {
            left: row.querySelector('.text')!.getBoundingClientRect().left,
            right: box.right
          };
          return {
            shown: line.content === 'none' ? '0' : line.opacity,
            height: line.height,
            left: box.left + parseFloat(line.left),
            right: box.right - parseFloat(line.right),
            start: edge.left,
            end: edge.right
          };
        })
      );
      expect(lines.length).toBeGreaterThan(1);
      lines.forEach(({ shown, height, left, right, start, end }, index) => {
        expect(shown, name).toBe(index ? '1' : '0');
        if (!index) return;
        expect(height, name).toBe('1px');
        expect(left, name).toBeCloseTo(start, 1);
        expect(right, name).toBeCloseTo(end, 1);
      });
    }
  });

  test('rows follow the corners of their card', async ({ warmPage: page }) => {
    await gotoDocs(page, route('list'));
    const corners = await page.getByRole('list', { name: 'Domains by use' }).evaluate((list) => {
      const card = getComputedStyle(list);
      return {
        scale: parseFloat(card.getPropertyValue('--corner-scale')),
        outer: parseFloat(card.borderRadius),
        rows: [...list.querySelectorAll('[data-row-face]')].map((face) => ({
          gap: face.getBoundingClientRect().left - list.getBoundingClientRect().left,
          radius: parseFloat(getComputedStyle(face).borderRadius)
        }))
      };
    });
    expect(corners.rows).toHaveLength(2);
    for (const { gap, radius } of corners.rows) {
      expect(gap).toBe(4);
      expect(radius).toBeCloseTo(corners.outer / corners.scale - gap, 1);
    }
  });

  test('one highlight sits on the row in use and never travels', async ({ warmPage: page }) => {
    await gotoDocs(page, route('list'));
    const list = page.getByRole('list', { name: 'App', exact: true });
    const plate = list.locator('[data-group-plate]');
    await expect(plate).toHaveCount(1);
    await list.getByRole('link', { name: 'Region' }).hover();
    await expect(plate).not.toHaveCSS('opacity', '0');
    const top = () =>
      plate.evaluate(
        (node) =>
          node.getBoundingClientRect().top -
          node.closest('[role=list], ul')!.getBoundingClientRect().top
      );
    const from = await top();
    const seen = await slowly(page, async () => {
      const path = plate.evaluate(async (node) => {
        const seen: number[] = [];
        const list = node.closest('[role=list], ul')!;
        const started = performance.now();
        while (performance.now() - started < 3500) {
          await new Promise(requestAnimationFrame);
          seen.push(
            Math.round(node.getBoundingClientRect().top - list.getBoundingClientRect().top)
          );
        }
        return seen;
      });
      await list.getByRole('link', { name: 'Storage' }).hover();
      return path;
    });
    const to = seen.at(-1)!;
    expect(to - from).toBeCloseTo(104, 0);
    expect(seen.filter((at) => at > from + 1 && at < to - 1)).toEqual([]);
    const fills = await list
      .locator('[data-row-face]')
      .evaluateAll((faces) => faces.map((face) => getComputedStyle(face).backgroundColor));
    expect(new Set(fills)).toEqual(new Set(['rgba(0, 0, 0, 0)']));
    await page.mouse.move(0, 0);
    await expect(plate).toHaveCSS('opacity', '0', { timeout: 1000 });
  });

  test('tabbing to a row shows a ring and leaves it in place', async ({ warmPage: page }) => {
    await gotoDocs(page, route('list'));
    const row = page
      .getByRole('list', { name: 'App', exact: true })
      .locator('[data-row-face]')
      .nth(1);
    const hit = row.getByRole('link');
    await hit.focus();
    await page.keyboard.press('Shift+Tab');
    await expect(row).toHaveCSS('outline-style', 'none');
    await page.keyboard.press('Tab');
    await expect(hit).toBeFocused();
    await expect(row).toHaveCSS('outline-style', 'solid');
    await expect(row).toHaveCSS('outline-width', '2px');
    await expect(row).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, 0)');
  });

  test('removing a row moves the rows below over several frames', async ({ slowPage: page }) => {
    await gotoDocs(page, route('list'));
    const { seen } = await removal(page.getByRole('list', { name: 'Notifications' }), 2600);
    const [from, to] = [seen[0], seen.at(-1)!];
    expect(from - to).toBeCloseTo(52, 0);
    const between = seen.filter((at) => at < from - 1 && at > to + 1);
    expect(new Set(between.map(Math.round)).size).toBeGreaterThan(3);
  });

  test('actions arrive without moving the row', async ({ warmPage: page }) => {
    await gotoDocs(page, route('hover-actions'));
    const row = page.locator('.row', { hasText: 'v2.13.2' });
    const place = () =>
      row.evaluate((node) => {
        const { width, height } = node.getBoundingClientRect();
        const title = node.querySelector('.title')!.getBoundingClientRect();
        const left = title.left - node.getBoundingClientRect().left;
        return [width, height, left, title.height].map((n) => Math.round(n * 100) / 100);
      });
    const before = await place();
    await row.hover();
    const actions = row.locator('[data-hover-actions] > *');
    await expect(actions.first()).toHaveCSS('opacity', '1');
    expect(await place()).toEqual(before);
  });

  test('buttons on a card share a line', async ({ warmPage: page }) => {
    await gotoDocs(page, route('hover-actions'));
    const tops = await page
      .locator('.fan--corner')
      .evaluateAll((groups) =>
        groups.map((group) => [...group.children].map((item) => (item as HTMLElement).offsetTop))
      );
    expect(Math.max(...tops.map((row) => row.length))).toBeGreaterThan(2);
    for (const row of tops) expect(new Set(row).size).toBe(1);
    await expect(page.locator('.fan--pinned .item').first()).toHaveCSS('transform', 'none');
  });

  test('a disclosure opens over several frames', async ({ slowPage: page }) => {
    await gotoDocs(page, route('disclosure'));
    const summary = page.getByRole('main').getByRole('button', { name: 'Resources' });
    await summary.scrollIntoViewIfNeeded();
    const heights = await summary.evaluate(async (node) => {
      const disclosure = node.parentElement!;
      const seen = [disclosure.getBoundingClientRect().height];
      node.click();
      const started = performance.now();
      while (performance.now() - started < 2600) {
        await new Promise(requestAnimationFrame);
        seen.push(disclosure.getBoundingClientRect().height);
      }
      return seen.map(Math.round);
    });
    const [from, to] = [heights[0], heights.at(-1)!];
    expect(to).toBeGreaterThan(from + 20);
    expect(new Set(heights.filter((at) => at > from + 1 && at < to - 1)).size).toBeGreaterThan(3);
  });

  test(
    'a disclosure note stays whole beside a long title',
    everyMode,
    async ({ warmPage: page }) => {
      await gotoDocs(page, route('disclosure'));
      const note = page.getByRole('main').getByText('128 set', { exact: true });
      expect(await note.evaluate((node) => node.scrollWidth - node.clientWidth)).toBe(0);
    }
  );

  test('rows only fade with reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await gotoDocs(page, route('list'));
    const list = page.getByRole('list', { name: 'Notifications' });
    const { poses } = await removal(list);
    for (const pose of poses) expect(pose).toMatch(/^none (none|0px) (none|1)$/);
    const face = page
      .getByRole('list', { name: 'App', exact: true })
      .locator('[data-row-face]')
      .first();
    await face.hover();
    await page.mouse.down();
    for (let frame = 0; frame < 10; frame++) {
      expect(
        await face.evaluate(async (node) => {
          await new Promise(requestAnimationFrame);
          return getComputedStyle(node).transform;
        })
      ).toMatch(/^(none|matrix\(1, 0, 0, 1, 0, 0\))$/);
    }
    await page.mouse.up();
  });

  test('removing the focused row moves focus to the next one', async ({ warmPage: page }) => {
    await gotoDocs(page, route('list'));
    const list = page.getByRole('list', { name: 'Notifications' });
    const remove = (name: string) => list.getByRole('button', { name: `Remove ${name}` });
    await remove('Failed builds to #on-call').focus();
    await page.keyboard.press('Enter');
    await expect(remove('Database backups to #storage')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(remove('Deploys to #releases')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(list).toBeFocused();
    await expect(list).toHaveAttribute('tabindex', '-1');
    await expect(list.getByRole('listitem')).toHaveCount(0);
    await expect(list).toBeFocused();
  });

  test('holding Enter removes one row only', async ({ warmPage: page }) => {
    await gotoDocs(page, route('list'));
    const list = page.getByRole('list', { name: 'Notifications' });
    await list.getByRole('button').first().focus();
    for (let press = 0; press < 5; press++) await page.keyboard.down('Enter');
    await page.keyboard.up('Enter');
    await expect(list.getByRole('listitem')).toHaveCount(2);
    await page.keyboard.press('Enter');
    await expect(list.getByRole('listitem')).toHaveCount(1);
  });

  test('focus the page moved itself stays where it is', async ({ warmPage: page }) => {
    await gotoDocs(page, route('list'));
    const list = page.getByRole('list', { name: 'Notifications' });
    const add = page.getByRole('button', { name: 'Add notification' });
    await list.evaluate((node) => {
      const first = node.querySelector('button')!;
      first.focus();
      first.addEventListener('click', () =>
        [...document.querySelectorAll('button')]
          .find(({ textContent }) => textContent!.trim() === 'Add notification')!
          .focus()
      );
    });
    await page.keyboard.press('Enter');
    await expect(list.getByRole('listitem')).toHaveCount(2);
    await expect(add).toBeFocused();
  });

  for (const how of ['Enter', 'click'] as const)
    test(`a row added with ${how} right after typing arrives over several frames`, async ({
      warmPage: page
    }) => {
      await gotoDocs(page, route('list'));
      await slowMotion(page);
      const list = page.getByRole('list', { name: 'Notifications' });
      await list.scrollIntoViewIfNeeded();
      const poses = list.evaluate(async (node) => {
        const seen = new Set<string>();
        const started = performance.now();
        while (performance.now() - started < 3000 && seen.size < 6) {
          await new Promise(requestAnimationFrame);
          const row = node.querySelectorAll('.row')[3];
          if (row) seen.add(getComputedStyle(row).opacity);
        }
        return seen.size;
      });
      const field = page.getByRole('textbox', { name: 'New notification' });
      await field.pressSequentially('Alerts');
      if (how === 'Enter') await field.press('Enter');
      else await page.getByRole('button', { name: 'Add notification' }).click();
      expect(await poses).toBeGreaterThan(3);
      await expect(list.getByRole('listitem')).toHaveCount(4);
    });

  test('filtering on each letter is instant', async ({ warmPage: page }) => {
    await gotoDocs(page, route('list'));
    const list = page.getByRole('list', { name: 'Members' });
    const field = page.getByRole('searchbox', { name: 'Search members' });
    const settled = () =>
      list.evaluate(async (node) => {
        await new Promise(requestAnimationFrame);
        return {
          rows: node.querySelectorAll('.row').length,
          moving: node
            .getAnimations({ subtree: true })
            .filter(
              ({ effect }) =>
                effect instanceof KeyframeEffect &&
                (effect.target === node || (effect.target as Element).matches('.row'))
            ).length
        };
      });
    await field.press('i');
    await field.press('n');
    expect(await settled()).toEqual({ rows: 1, moving: 0 });
    await field.press('Backspace');
    await field.press('Backspace');
    expect(await settled()).toEqual({ rows: 3, moving: 0 });
  });

  test('focus survives a button that loads before its row goes', async ({ warmPage: page }) => {
    await gotoDocs(page, route('list'));
    const list = page.getByRole('list', { name: 'Invitations' });
    const revoke = (name: string) => list.getByRole('button', { name: `Revoke ${name}` });
    await revoke('theodora@example.com').focus();
    await page.keyboard.press('Enter');
    await expect(revoke('theodora@example.com')).toBeDisabled();
    await expect(revoke('marlowe@example.com')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(revoke('ines@example.com')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(list).toBeFocused();
  });

  test('focus the person moved while a row was going stays put', async ({ warmPage: page }) => {
    await gotoDocs(page, route('list'));
    const list = page.getByRole('list', { name: 'Invitations' });
    const field = page.getByRole('searchbox', { name: 'Search members' });
    await list.getByRole('button').first().focus();
    await page.keyboard.press('Enter');
    await field.focus();
    await expect(list.getByRole('listitem')).toHaveCount(2);
    await expect(field).toBeFocused();
  });

  test('focus survives a confirmation before the row goes', async ({ warmPage: page }) => {
    await gotoDocs(page, route('list'));
    const list = page.getByRole('list', { name: 'Domains to delete' });
    const remove = (name: string) =>
      list.getByRole('button', { name: `Delete ${name}`, exact: true });
    const dialog = page.getByRole('dialog');
    await remove('www.shop.example.com').focus();
    for (const next of ['old-shop.example.com', 'shop.example.com', undefined]) {
      await page.keyboard.press('Enter');
      const confirm = dialog.getByRole('button', { name: 'Delete', exact: true });
      await confirm.focus();
      await page.keyboard.press('Enter');
      await expect(dialog).toHaveCount(0);
      await expect(next ? remove(next) : list).toBeFocused();
    }
  });

  for (const layout of ['cards', 'rows'] as const)
    test(`removing the focused item of a group in ${layout} moves focus on`, async ({
      warmPage: page
    }) => {
      await gotoDocs(page, route('item-group'));
      const group = page.getByRole('region', { name: new RegExp(`^${layout} to clear`, 'i') });
      const actions = (name: string) =>
        group.getByRole('group', { name: `Actions for ${name}` }).getByRole('button');
      const dialog = page.getByRole('dialog');
      const remove = async () => {
        await page.keyboard.press('Enter');
        if (layout === 'rows') return;
        await dialog.getByRole('button', { name: 'Remove', exact: true }).focus();
        await page.keyboard.press('Enter');
        await expect(dialog).toHaveCount(0);
      };
      await actions('checkout-api').focus();
      await remove();
      await expect(actions('orders-primary')).toBeFocused();
      await remove();
      await expect(actions('storefront')).toBeFocused();
      await remove();
      await expect(group.locator('.toggle')).toBeFocused();
    });
});

test('a clickable row or card can be pressed anywhere on it', async ({ warmPage: page }) => {
  test.setTimeout(90_000);
  const paths = [
    ...PAGES.map(([name]) => route(name)),
    '/components/navigation/table',
    '/components/content/card',
    '/components/content/status-dot',
    '/screens/jobs',
    '/screens/your-apps'
  ];
  let pressed = 0;
  const covered: string[] = [];
  for (const path of paths) {
    await gotoDocs(page, path);
    if (path.endsWith('/table')) await page.getByRole('button', { name: 'Let rows open' }).click();
    const { tried, blocked } = await page.evaluate(() => {
      const blocked = new Set<string>();
      let tried = 0;
      const own =
        'a[href], button, input, select, label, .actions, .item, [role=button], [role=switch], [title], [tabindex]';
      for (const hit of document.querySelectorAll<HTMLElement>('main .hit')) {
        if (!hit.checkVisibility() || hit.closest('[inert]')) continue;
        hit.scrollIntoView({ block: 'center', behavior: 'instant' });
        const box = hit.getBoundingClientRect();
        const host = hit.parentElement!.closest('tr, li') ?? hit.parentElement!;
        for (let y = box.top + 4; y < box.bottom - 2; y += 4)
          for (let x = Math.max(4, box.left + 4); x < Math.min(innerWidth, box.right) - 4; x += 4) {
            const top = document.elementFromPoint(x, y);
            if (!top || !host.contains(top)) continue;
            tried++;
            const control = top.closest(own);
            if (hit.contains(top) || (control && control !== host && host.contains(control)))
              continue;
            if (top.contains(hit) || top.closest('.row--clickable, .chart')) continue;
            blocked.add(`${host.textContent!.trim().slice(0, 30)}: ${top.className}`);
          }
      }
      return { tried, blocked: [...blocked] };
    });
    pressed += tried;
    covered.push(...blocked.map((what) => `${path} ${what}`));
  }
  expect(covered).toEqual([]);
  expect(pressed).toBeGreaterThan(1000);
});
