import { expect, type Locator, type Page } from '@playwright/test';
import {
  bothThemes,
  everyMode,
  expectAllFocusable,
  expectNoOverflow,
  gotoDocs,
  isNarrow,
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

const drawn = (page: Page, property: string, value: string) =>
  page.evaluate(
    ([property, value]) => {
      const probe = document.createElement('span');
      probe.style.setProperty(property, value);
      document.body.append(probe);
      const out = getComputedStyle(probe).getPropertyValue(property);
      probe.remove();
      return out;
    },
    [property, value]
  );

const weight = async (page: Page, role: 'medium' | 'semibold') => {
  const value = await drawn(page, 'font-weight', `var(--weight-${role})`);
  if (!test.info().project.name.endsWith('dark')) {
    expect(value).toBe(role === 'medium' ? '550' : '650');
  }
  return value;
};

const look = (target: Locator, names: string[]) =>
  target.evaluate((node, names) => {
    const style = getComputedStyle(node);
    const box = node.getBoundingClientRect();
    const out: Record<string, string | number> = {};
    if (!names.includes('width')) Object.assign(out, { width: box.width, height: box.height });
    for (const name of names) out[name] = style.getPropertyValue(name);
    return out;
  }, names);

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

  test('separators cross the whole row and stay put', everyMode, async ({ warmPage: page }) => {
    await gotoDocs(page, route('list'));
    for (const name of ['App', 'Domains by use']) {
      const list = page.getByRole('list', { name, exact: true });
      const line = await drawn(page, 'box-shadow', 'inset 0 1px 0 var(--border-default)');
      const read = () =>
        list.evaluate((node) => {
          const box = node.getBoundingClientRect();
          return [...node.querySelectorAll('.row')].map((row) => {
            const at = row.getBoundingClientRect();
            return {
              shadow: getComputedStyle(row).boxShadow,
              left: at.left - box.left,
              right: box.right - at.right,
              inner: getComputedStyle(row.querySelector('.content')!, '::before').content
            };
          });
        });
      const lines = await read();
      expect(lines.length).toBeGreaterThan(1);
      lines.forEach(({ shadow, left, right, inner }, index) => {
        expect(shadow, name).toBe(index ? line : 'none');
        expect(left, name).toBeCloseTo(0, 1);
        expect(right, name).toBeCloseTo(0, 1);
        expect(inner, name).toBe('none');
      });
      if (isNarrow(page)) continue;
      await list.locator('.row').nth(1).hover();
      expect((await read()).map(({ shadow }) => shadow)).toEqual(lines.map(({ shadow }) => shadow));
      await page.mouse.move(0, 0);
    }
  });

  test('rows follow the corners of their card', async ({ warmPage: page }) => {
    await gotoDocs(page, route('list'));
    const corners = await page.getByRole('list', { name: 'Domains by use' }).evaluate((list) => {
      const card = getComputedStyle(list);
      return {
        outer: parseFloat(card.borderRadius),
        clip: card.overflow,
        rows: [...list.querySelectorAll('[data-row-face]')].map((face) => {
          const style = getComputedStyle(face);
          return {
            gap: face.getBoundingClientRect().left - list.getBoundingClientRect().left,
            top: parseFloat(style.borderTopLeftRadius),
            bottom: parseFloat(style.borderBottomRightRadius)
          };
        })
      };
    });
    expect(corners.rows).toHaveLength(2);
    expect(corners.outer).toBeCloseTo(
      parseFloat(
        await drawn(page, 'border-radius', 'calc(var(--radius-card) * var(--corner-scale))')
      ),
      1
    );
    expect(corners.clip).toBe('clip');
    for (const { gap } of corners.rows) expect(gap).toBe(0);
    expect(corners.rows.map(({ top }) => top)).toEqual([corners.outer, 0]);
    expect(corners.rows.map(({ bottom }) => bottom)).toEqual([0, corners.outer]);
  });

  test('one highlight sits on the row in use and never travels', async ({ warmPage: page }) => {
    await gotoDocs(page, route('list'));
    const list = page.getByRole('list', { name: 'App', exact: true });
    const plate = list.locator('[data-group-plate]');
    await expect(plate).toHaveCount(1);
    await list.getByRole('link', { name: 'Region' }).hover();
    await expect(plate).toHaveCSS('opacity', '1');
    await expect(plate).toHaveCSS(
      'background-color',
      await drawn(page, 'background-color', 'var(--bg-hover)')
    );
    expect(
      await plate.evaluate(
        (node) =>
          node.getBoundingClientRect().width -
          node.closest('[role=list]')!.getBoundingClientRect().width
      )
    ).toBe(0);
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

test.describe('lists look as they do on main', () => {
  const figure = (page: Page, label: string) =>
    page.getByRole('main').locator('figure', {
      has: page.locator('figcaption', { hasText: new RegExp(`^${label}$`, 'i') })
    });

  test('list and rows', bothThemes, async ({ warmPage: page }) => {
    await gotoDocs(page, route('list'));
    const raised = await drawn(page, 'box-shadow', 'var(--shadow-raised)');
    const surface = await drawn(page, 'background-color', 'var(--bg-surface)');
    const list = page.getByRole('list', { name: 'App', exact: true });
    expect(await look(list, ['box-shadow', 'background-color', 'overflow'])).toMatchObject({
      'box-shadow': raised,
      'background-color': surface,
      overflow: 'clip'
    });
    const row = list.locator('.row').first();
    expect(await look(row, ['min-height', 'padding'])).toMatchObject({
      height: 52,
      'min-height': '52px',
      padding: '0px'
    });
    expect(await look(row.locator('.face'), ['padding', 'column-gap'])).toMatchObject({
      padding: '10px 16px',
      'column-gap': '12px'
    });
    expect(
      await look(row.locator('.title'), ['font-size', 'font-weight', 'line-height'])
    ).toMatchObject({
      'font-size': '14px',
      'font-weight': await weight(page, 'medium'),
      'line-height': '20px'
    });
    expect(await look(row.locator('.trailing'), ['font-size', 'color'])).toMatchObject({
      'font-size': '13px',
      color: await drawn(page, 'color', 'var(--text-muted)')
    });
    const two = figure(page, 'One row').locator('.row');
    expect(await look(two, [])).toMatchObject({ height: 60 });
    expect(await look(two.locator('.text'), ['row-gap'])).toMatchObject({ 'row-gap': '2px' });
    expect(await look(two.locator('.subtitle'), ['font-size', 'line-height'])).toMatchObject({
      'font-size': '13px',
      'line-height': '18px'
    });
    await gotoDocs(page, route('list-row'));
    const chosen = figure(page, 'Selected, with selectable text').locator('.row--selected');
    expect(await look(chosen.locator('.title'), ['font-weight'])).toMatchObject({
      'font-weight': await weight(page, 'semibold')
    });
    const flushList = figure(page, 'Flush').locator('.list');
    const flush = flushList.locator('.row').first();
    expect(await look(flush.locator('.face'), ['padding'])).toMatchObject({ padding: '12px 8px' });
    const edges = await flushList.evaluate((list) => {
      const style = getComputedStyle(list);
      const box = list.getBoundingClientRect();
      const left = box.left + parseFloat(style.borderLeftWidth) + parseFloat(style.paddingLeft);
      const right = box.right - parseFloat(style.borderRightWidth) - parseFloat(style.paddingRight);
      return [...list.querySelectorAll('.row')].map((row) => {
        const at = row.getBoundingClientRect();
        const face = row.querySelector('.face')!.getBoundingClientRect();
        const title = row.querySelector('.title')!.getBoundingClientRect();
        return {
          row: [at.left - left, at.right - right],
          face: [face.left - left, face.right - right],
          text: title.left - left
        };
      });
    });
    expect(edges.length).toBeGreaterThan(1);
    for (const edge of edges) {
      expect(edge.row).toEqual([0, 0]);
      expect(edge.face).toEqual([-8, 8]);
      expect(edge.text).toBe(0);
    }
  });

  test('item card, tile and hover actions', bothThemes, async ({ warmPage: page }) => {
    await gotoDocs(page, route('item-card'));
    const card = figure(page, 'Link with actions').locator('.card');
    expect(
      await look(card, ['padding', 'row-gap', 'background-color', 'box-shadow', 'border-radius'])
    ).toMatchObject({
      padding: '16px',
      'row-gap': '14px',
      'background-color': await drawn(page, 'background-color', 'var(--bg-raised)'),
      'box-shadow': await drawn(page, 'box-shadow', 'var(--shadow-raised)'),
      'border-radius': await drawn(
        page,
        'border-radius',
        'calc(var(--radius-card) * var(--corner-scale))'
      )
    });
    await card.hover({ position: { x: 8, y: 8 } });
    await expect
      .poll(() => card.evaluate((node) => getComputedStyle(node, '::after').boxShadow))
      .toBe(await drawn(page, 'box-shadow', 'var(--shadow-floating)'));
    await page.mouse.move(0, 0);
    expect(await look(card.locator('.name'), ['font-size', 'font-weight'])).toMatchObject({
      'font-size': '15px',
      'font-weight': await weight(page, 'medium')
    });
    expect(await look(card.locator('.detail'), ['font-size', 'color'])).toMatchObject({
      'font-size': '13px',
      color: await drawn(page, 'color', 'var(--text-faint)')
    });
    expect(await look(card.locator('.text'), ['row-gap'])).toMatchObject({ 'row-gap': '8px' });
    expect(
      await look(card.locator('.bottom'), ['padding-top', 'margin-left', 'column-gap', 'font-size'])
    ).toMatchObject({
      'padding-top': '14px',
      'margin-left': '0px',
      'column-gap': '8px',
      'font-size': '12px'
    });
    expect(await look(card.locator('.status'), ['column-gap'])).toMatchObject({
      'column-gap': '8px'
    });
    expect(await look(card.locator('.reading'), ['color'])).toMatchObject({
      color: await drawn(page, 'color', 'var(--text-faint)')
    });
    const tile = card.locator('[data-tile]');
    const soft = await drawn(
      page,
      'box-shadow',
      '0 1px 2px color-mix(in oklab, var(--neutral-10) 8%, transparent)'
    );
    const tiled = await look(tile, ['box-shadow', 'background-image']);
    expect(tiled).toMatchObject({ width: 44, height: 44, 'box-shadow': soft });
    expect(tiled['background-image']).toBe('none');
    expect(await tile.evaluate((el) => getComputedStyle(el, '::before').backgroundImage)).toContain(
      'linear-gradient'
    );
    await gotoDocs(page, route('item-tile'));
    const small = figure(page, 'Running').locator('[data-tile]');
    expect(await look(small, ['box-shadow'])).toMatchObject({
      width: 32,
      height: 32,
      'box-shadow': soft
    });
    expect(await look(small.locator('> .dot'), ['padding', 'right'])).toMatchObject({
      padding: '2px',
      right: '-3px'
    });
    expect(await look(figure(page, 'Image').locator('[data-tile] img'), [])).toMatchObject({
      width: 20,
      height: 20
    });
    expect(await look(figure(page, 'Large image').locator('[data-tile] img'), [])).toMatchObject({
      width: 44,
      height: 44
    });
    await gotoDocs(page, route('hover-actions'));
    const button = figure(page, 'Pinned').locator('.fan--corner .item .button').first();
    expect(await look(button, ['background-color', 'box-shadow', 'color'])).toMatchObject({
      width: 28,
      height: 28,
      'background-color': await drawn(page, 'background-color', 'var(--bg-hover)'),
      'box-shadow': await drawn(page, 'box-shadow', 'var(--shadow-raised)'),
      color: await drawn(page, 'color', 'var(--text-muted)')
    });
    await button.hover();
    await expect(button).toHaveCSS(
      'background-color',
      await drawn(page, 'background-color', 'var(--bg-active)')
    );
    await page.mouse.move(0, 0);
  });

  test('item line, row and label', bothThemes, async ({ warmPage: page }) => {
    await gotoDocs(page, route('item-line'));
    const line = figure(page, 'Several').locator('.line').first();
    expect(
      await look(line, ['padding', 'column-gap', 'font-size', 'line-height', 'min-height'])
    ).toMatchObject({
      height: 28,
      'min-height': '28px',
      padding: '0px 8px',
      'column-gap': '10px',
      'font-size': '12px',
      'line-height': '16px'
    });
    const faint = await drawn(page, 'color', 'var(--text-faint)');
    expect(await look(line.locator('.detail'), ['color'])).toMatchObject({ color: faint });
    expect(await look(line.locator('.meta'), ['color', 'min-width'])).toMatchObject({
      color: faint,
      'min-width': '52px'
    });
    const name = await line.locator('.name').evaluate((node) => {
      const range = document.createRange();
      range.selectNodeContents(node);
      return node.getBoundingClientRect().width - range.getBoundingClientRect().width;
    });
    expect(name).toBeLessThan(1);
    await gotoDocs(page, route('item-row'));
    const tag = figure(page, 'Tags').locator('.tag').first();
    expect(await look(tag, ['background-color', 'font-size', 'padding'])).toMatchObject({
      height: 18,
      'background-color': await drawn(page, 'background-color', 'var(--bg-active)'),
      'font-size': '12px',
      padding: '0px 6px'
    });
    const row = figure(page, 'Healthy').locator('.row');
    expect(await look(row, [])).toMatchObject({ height: 60 });
    expect(await look(row.locator('[data-tile]'), [])).toMatchObject({ width: 32, height: 32 });
    await gotoDocs(page, route('item-label'));
    const label = page.getByRole('main').locator('.item').first();
    expect(await look(label, ['padding-top', 'padding-bottom', 'min-height'])).toMatchObject({
      'padding-top': '10px',
      'padding-bottom': '10px',
      'min-height': 'auto'
    });
    expect(await look(label.locator('.text'), ['row-gap'])).toMatchObject({ 'row-gap': '2px' });
    expect(await look(label.locator('.title'), ['font-size', 'font-weight'])).toMatchObject({
      'font-size': '14px',
      'font-weight': await weight(page, 'medium')
    });
  });

  test('item group', bothThemes, async ({ warmPage: page }) => {
    await gotoDocs(page, route('item-group'));
    const group = figure(page, 'Cards').locator('.group');
    expect(await look(group, ['border-radius', 'background-color', 'box-shadow'])).toMatchObject({
      'border-radius': await drawn(
        page,
        'border-radius',
        'calc(var(--radius-card) * var(--corner-scale))'
      ),
      'background-color': await drawn(page, 'background-color', 'var(--bg-raised)'),
      'box-shadow': await drawn(page, 'box-shadow', 'var(--shadow-raised)')
    });
    const head = group.locator('.head');
    expect(await look(head, ['padding', 'column-gap'])).toMatchObject({
      height: 80,
      padding: '0px 20px 0px 12px',
      'column-gap': '12px'
    });
    expect(await look(head.locator('.chevron'), [])).toMatchObject({ width: 28, height: 28 });
    expect(await look(head.locator('.toggle'), ['column-gap'])).toMatchObject({
      'column-gap': '12px'
    });
    expect(
      await look(head.locator('.name'), ['font-size', 'font-weight', 'letter-spacing'])
    ).toMatchObject({
      'font-size': '17px',
      'font-weight': await weight(page, 'semibold'),
      'letter-spacing': '-0.204px'
    });
    expect(await look(head.locator('.details'), ['font-size'])).toMatchObject({
      'font-size': '13px'
    });
    const status = head.locator('.status:not(.status--narrow)');
    expect(await look(status, ['column-gap'])).toMatchObject({
      width: 104,
      'column-gap': '8px'
    });
    expect(
      await status.evaluate(
        (node) =>
          node.firstElementChild!.getBoundingClientRect().left - node.getBoundingClientRect().left
      )
    ).toBeLessThan(4);
    const order = await head.evaluate((node) => {
      const left = (selector: string) => node.querySelector(selector)!.getBoundingClientRect().left;
      return left('.status:not(.status--narrow)') < left('[data-hover-actions]');
    });
    expect(order).toBe(true);
    const items = group.locator('.items');
    const tray = await look(items, [
      'padding',
      'column-gap',
      'row-gap',
      'grid-template-columns',
      'background-color'
    ]);
    expect(tray).toMatchObject({
      padding: '14px',
      'column-gap': '12px',
      'row-gap': '12px',
      'background-color': await drawn(page, 'background-color', 'var(--bg-sunken)')
    });
    expect(String(tray['grid-template-columns']).split(' ')).toHaveLength(2);
    expect(await look(items.locator('.card').first(), ['border-radius', 'padding'])).toMatchObject({
      'border-radius': await drawn(
        page,
        'border-radius',
        'calc(var(--radius-card) * var(--corner-scale))'
      ),
      padding: '16px'
    });
    await head.hover();
    const action = head.locator('[data-hover-actions] .button').first();
    await expect(action).toHaveCSS('opacity', '1');
    expect(await look(action, ['background-color', 'width', 'height'])).toMatchObject({
      width: '32px',
      height: '32px',
      'background-color': await drawn(
        page,
        'background-color',
        'color-mix(in oklab, var(--neutral-10) 6%, transparent)'
      )
    });
    await page.mouse.move(0, 0);
    const small = figure(page, 'Lines, small').locator('.group');
    expect(await look(small, ['border-radius'])).toMatchObject({
      'border-radius': await drawn(
        page,
        'border-radius',
        'calc(var(--radius-card) * var(--corner-scale))'
      )
    });
    expect(
      await look(figure(page, 'Cards, small').locator('.card').first(), ['border-radius'])
    ).toMatchObject({
      'border-radius': await drawn(
        page,
        'border-radius',
        'calc(var(--radius-card) * var(--corner-scale))'
      )
    });
    expect(await look(small.locator('.head'), ['padding'])).toMatchObject({
      height: 44,
      padding: '0px 14px 0px 6px'
    });
    expect(await look(small.locator('.head .chevron'), [])).toMatchObject({
      width: 24,
      height: 24
    });
    expect(await look(small.locator('.head .name'), ['font-size', 'font-weight'])).toMatchObject({
      'font-size': '13px',
      'font-weight': await weight(page, 'medium')
    });
    expect(await look(small.locator('.items'), ['padding'])).toMatchObject({
      padding: '4px 6px'
    });
    expect(await look(figure(page, 'Rows').locator('.items').first(), ['padding'])).toMatchObject({
      padding: '6px 8px'
    });
  });

  test('section title, widget and disclosure', bothThemes, async ({ warmPage: page }) => {
    await gotoDocs(page, route('section-title'));
    const small = figure(page, 'Small');
    expect(await look(small.locator('.row'), ['min-height', 'padding-left'])).toMatchObject({
      height: 28,
      'min-height': '28px',
      'padding-left': '0px'
    });
    expect(
      await look(small.locator('.title'), ['font-size', 'font-weight', 'color', 'text-box-trim'])
    ).toMatchObject({
      'font-size': '13px',
      'font-weight': await weight(page, 'medium'),
      color: await drawn(page, 'color', 'var(--text-muted)'),
      'text-box-trim': 'trim-both'
    });
    expect(
      await look(figure(page, 'Medium').locator('.title'), ['font-size', 'font-weight'])
    ).toMatchObject({ 'font-size': '15px', 'font-weight': await weight(page, 'semibold') });
    await gotoDocs(page, route('widget'));
    const widget = figure(page, 'Text in the header').locator('.widget');
    expect(
      await look(widget, ['padding', 'row-gap', 'background-color', 'box-shadow'])
    ).toMatchObject({
      padding: '16px',
      'row-gap': '16px',
      'background-color': await drawn(page, 'background-color', 'var(--bg-surface)'),
      'box-shadow': await drawn(page, 'box-shadow', 'var(--shadow-raised)')
    });
    expect(await look(widget.locator('.head'), ['margin-bottom'])).toMatchObject({
      'margin-bottom': '-4px'
    });
    expect(
      await look(widget.locator('.title'), ['font-size', 'font-weight', 'text-box-trim'])
    ).toMatchObject({
      'font-size': '15px',
      'font-weight': await weight(page, 'medium'),
      'text-box-trim': 'none'
    });
    expect(await look(widget.locator('.meta'), ['font-size', 'color'])).toMatchObject({
      'font-size': '12px',
      color: await drawn(page, 'color', 'var(--text-muted)')
    });
    await gotoDocs(page, route('disclosure'));
    const summary = figure(page, 'Closed').locator('.summary');
    expect(
      await look(summary, ['column-gap', 'font-size', 'font-weight', 'padding-left'])
    ).toMatchObject({
      height: 32,
      'column-gap': '6px',
      'font-size': '14px',
      'font-weight': await weight(page, 'medium'),
      'padding-left': '8px'
    });
    const large = figure(page, 'Large');
    expect(await look(large.locator('.summary'), ['column-gap', 'font-size'])).toMatchObject({
      height: 36,
      'column-gap': '8px',
      'font-size': '15px'
    });
    const faint = await drawn(page, 'color', 'var(--text-faint)');
    expect(await look(large.locator('.chevron'), ['color'])).toMatchObject({ color: faint });
    expect(await look(large.locator('.note'), ['color', 'margin-left'])).toMatchObject({
      color: faint,
      'margin-left': '4px'
    });
    expect(await look(large.locator('.body'), ['padding-top'])).toMatchObject({
      'padding-top': '8px'
    });
  });
});
