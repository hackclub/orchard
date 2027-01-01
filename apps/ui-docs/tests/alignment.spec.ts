import { expect, type Page } from '@playwright/test';
import { bothWidths, isNarrow, test } from '../e2e/helpers';
import { COMPONENTS, FOUNDATIONS, PAGES, RETICLE, SCREENS, open, shards } from './pages';

type Issue = { rule: string; at: string; detail: string };
type Reticle = {
  audit: () => Issue[];
  cornerIssues: (root: Element) => Issue[];
  linesOf: (node: Text) => { left: number; cap: number; ex: number; base: number }[];
  textNodes: (root: Element) => Text[];
  painted: (el: Element) => boolean;
  radiusOf: (el: Element) => number;
  visible: (el: Element) => boolean;
  trayRadius: (el: Element) => number | null;
};
declare global {
  interface Window {
    reticle: Reticle;
  }
}

const measured = async (page: Page, path: string) => {
  await open(page, path);
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every(
        ({ effect, playState }) =>
          playState !== 'running' || effect?.getComputedTiming().endTime === Infinity
      )
  );
  await page.evaluate(RETICLE);
};

for (const [i, paths] of shards(
  [...FOUNDATIONS, '/components', ...COMPONENTS, ...SCREENS],
  8
).entries())
  test(
    `corners, tiles, padding, insets and centre lines hold on every page, ${i + 1} of 8 (R-CURVE-6, R-INSET-1)`,
    bothWidths,
    async ({ page }) => {
      test.setTimeout(120_000);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      const found: string[] = [];
      for (const path of paths) {
        await measured(page, path);
        const issues = await page.evaluate(() => [
          ...window.reticle.audit(),
          ...window.reticle.cornerIssues(document.body)
        ]);
        found.push(...issues.map(({ rule, at, detail }) => `${path} ${rule}: ${at}: ${detail}`));
      }
      expect(found).toEqual([]);
    }
  );

const OPENERS: [string, string | RegExp][] = [
  ['/components/overlays/dialog', 'Edit project'],
  ['/components/overlays/sheet', /./],
  ['/components/overlays/menu', /./],
  ['/components/overlays/popover', /./],
  ['/components/overlays/dropdown', /./],
  ['/components/overlays/toast', /./],
  ['/components/pickers/search-picker', /./],
  ['/components/pickers/multi-select', /./],
  ['/components/pickers/command-menu', /./]
];

test('what opens keeps its content off the curve (R-INSET-1)', bothWidths, async ({ page }) => {
  test.setTimeout(120_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const found: string[] = [];
  for (const [path, name] of OPENERS) {
    await open(page, path);
    const opener = page
      .locator('main .layer.sheet')
      .first()
      .locator('button, [role=combobox]')
      .and(page.locator(typeof name === 'string' ? `:text-is("${name}")` : ':visible'))
      .or(page.getByRole('button', { name, exact: true }).and(page.locator('.layer.sheet button')))
      .first();
    await opener.click();
    const layer = page
      .locator('dialog[open], [popover]:popover-open, [role=dialog], [role=menu], [role=listbox]')
      .or(page.locator('[data-toast], .toast'))
      .filter({ visible: true })
      .first();
    await expect(layer, path).toBeVisible();
    await page.evaluate(RETICLE);
    const issues = await page.evaluate(() => window.reticle.cornerIssues(document.body));
    found.push(...issues.map(({ at, detail }) => `${path}: ${at}: ${detail}`));
  }
  expect(found).toEqual([]);
});

type Columns = { path: string; rows: string; left: string[]; right?: string; head?: string };
const COLUMNS: Columns[] = [
  {
    path: '/screens/project',
    rows: '.row[role=listitem]',
    left: ['[data-tile]', '.title', '.subtitle']
  },
  {
    path: '/screens/project',
    rows: '.list a.row',
    left: ['.row-icon', '.row-app', '.row-msg'],
    right: '.row-when',
    head: '.widget .title'
  },
  {
    path: '/components/activity/needs-attention',
    rows: '.rows .row',
    left: ['[data-tile]', '.name', '.reason'],
    head: '.widget .title'
  },
  {
    path: '/components/activity/recent-builds',
    rows: '.list a.row',
    left: ['.row-icon', '.row-app', '.row-msg'],
    right: '.row-when',
    head: '.widget .title'
  },
  {
    path: '/components/lists/item-group',
    rows: '.items .line',
    left: ['.dot', '.icon', '.name'],
    right: '.meta'
  }
];

test('icons, names and values share columns down a list', bothWidths, async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const { path, rows, left, right, head } of COLUMNS) {
    await measured(page, path);
    const lists = await page.locator(`main ${rows}`).evaluateAll(
      (all, [left, right, head]) => {
        const seen = all.filter((row) => window.reticle.visible(row));
        const shown = (row: Element, part: string) => {
          const el = [...row.querySelectorAll(part)].find((one) => window.reticle.visible(one));
          return el?.getBoundingClientRect();
        };
        return [...new Set(seen.map((row) => row.parentElement!))].map((list) => {
          const own = seen.filter((row) => row.parentElement === list);
          const spread = (values: (number | undefined)[]) => {
            const known = values.filter((value) => value !== undefined);
            return known.length ? Math.max(...known) - Math.min(...known) : 0;
          };
          const title = head && list.closest(head.split(' ')[0])?.querySelector(head.split(' ')[1]);
          const start = shown(own[0], left[0])!.left;
          return {
            rows: own.length,
            left: left.map((part) => spread(own.map((row) => shown(row, part)?.left))),
            right: right ? spread(own.map((row) => shown(row, right)?.right)) : 0,
            inset: title ? Math.abs(title.getBoundingClientRect().left - start) : 0,
            middle: Math.max(
              ...own.map((row) => {
                const icon = shown(row, left[0])!;
                const box = row.getBoundingClientRect();
                return Math.abs((icon.top + icon.bottom - box.top - box.bottom) / 2);
              })
            )
          };
        });
      },
      [left, right, head] as const
    );
    expect(lists.length, path).toBeGreaterThan(0);
    expect(Math.max(...lists.map((list) => list.rows)), path).toBeGreaterThan(
      path.startsWith('/screens') ? 0 : 1
    );
    const off = lists.filter(
      (list) => Math.max(...list.left, list.right, list.inset, list.middle) > 1
    );
    expect(off, `${path} ${rows}`).toEqual([]);
  }
});

test(
  'lines inside a card start under the title and end as far from the other edge',
  bothWidths,
  async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await measured(page, '/screens/app');
    const rows = await page.locator('main .widget').evaluateAll((all) =>
      all.flatMap((widget) => {
        const box = widget.getBoundingClientRect();
        const title = widget.querySelector('.title')!.getBoundingClientRect();
        return [...widget.querySelectorAll('li')]
          .filter((row) => parseFloat(getComputedStyle(row).borderTopWidth) > 0)
          .map((row) => {
            const at = row.getBoundingClientRect();
            const lines = window.reticle.textNodes(row).flatMap(window.reticle.linesOf);
            return {
              left: at.left - title.left,
              right: box.right - at.right - (title.left - box.left),
              start: Math.min(...lines.map((line) => line.left)) - title.left
            };
          });
      })
    );
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows)
      for (const [side, off] of Object.entries(row))
        expect(Math.abs(off), side).toBeLessThanOrEqual(1);
  }
);

test('hover grows around the centre', async ({ page }) => {
  for (const [path, target] of [
    ['/components/content/card', '[data-testid=card-group] a'],
    ['/components/lists/item-card', '[data-lift=card], [data-lift=tile]'],
    ['/components/lists/item-group', '[data-lift=row]'],
    ['/components/forms/button', '.layer.sheet .button'],
    ['/screens/jobs', '[data-lift=row]']
  ]) {
    await open(page, path);
    const item = page.locator(`main ${target}`).filter({ visible: true }).first();
    await item.scrollIntoViewIfNeeded();
    const middle = () =>
      item.evaluate((el) => {
        const { left, top, width, height } = el.getBoundingClientRect();
        return { x: left + width / 2, y: top + height / 2, width };
      });
    await page.mouse.move(0, 0);
    await expect.poll(async () => (await middle()).x).toBeGreaterThan(0);
    const before = await middle();
    for (const at of [0.1, 0.9]) {
      const { x, y, width, height } = (await item.boundingBox())!;
      await page.mouse.move(x + width * at, y + height * at);
      await expect.poll(() => item.evaluate((el) => el.matches(':hover')), path).toBe(true);
      await item.evaluate(async (el) => {
        await new Promise((next) => requestAnimationFrame(() => requestAnimationFrame(next)));
        await Promise.allSettled(el.getAnimations().map(({ finished }) => finished));
      });
      const after = await middle();
      expect(Math.abs(after.x - before.x), path).toBeLessThan(1);
      expect(Math.abs(after.y - before.y), path).toBeLessThan(1);
      expect(after.width / before.width, path).toBeLessThanOrEqual(1.0205);
    }
  }
});

test('the pages cover the whole site', () => {
  expect(PAGES.length).toBeGreaterThan(150);
});

test(
  'a group title and its status start on one edge, centred on the tile',
  bothWidths,
  async ({ page }) => {
    await measured(page, '/components/lists/item-group');
    const rows = await page.locator('main [data-tile]').evaluateAll((tiles) =>
      tiles
        .map((tile) => tile.closest<HTMLElement>('.head'))
        .filter((head) => head !== null)
        .map((head) => {
          const { linesOf, textNodes } = window.reticle;
          const tile = head.querySelector('[data-tile]')!.getBoundingClientRect();
          const title = head.querySelector('.title, .name');
          const state = [...head.querySelectorAll('.state, .status')].find(
            (el) => getComputedStyle(el).display !== 'none'
          );
          const box = head.getBoundingClientRect();
          const dot = (
            state?.querySelector('.dot .gauge') ?? state?.querySelector('.dot .core')
          )?.getBoundingClientRect();
          const first = title && textNodes(title).flatMap(linesOf)[0];
          const status = state && textNodes(state).flatMap(linesOf)[0];
          return {
            title: first,
            status,
            under: !!state?.closest('.text'),
            dot: dot && { left: dot.left, middle: (dot.top + dot.bottom) / 2, height: dot.height },
            tile: { middle: (tile.top + tile.bottom) / 2 },
            box: { middle: (box.top + box.bottom) / 2 }
          };
        })
    );
    expect(rows.length).toBeGreaterThan(0);
    const stacked = rows.filter(({ title, status, dot, under }) => title && status && dot && under);
    if (isNarrow(page)) expect(stacked.length).toBeGreaterThan(0);
    for (const { title, status, dot, tile, box, under } of rows) {
      expect(Math.abs(tile.middle - box.middle)).toBeLessThan(1);
      if (!title || !status || !dot || !under) continue;
      expect(Math.abs(dot.left - title.left), 'status starts on the title').toBeLessThan(1);
      expect(Math.abs(dot.middle - (status.ex + status.base) / 2), 'dot on x-height').toBeLessThan(
        1
      );
      expect(Math.abs((title.cap + status.base) / 2 - tile.middle), 'block centred').toBeLessThan(
        1.5
      );
    }
  }
);

test('a group header has the same space at both ends', bothWidths, async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await measured(page, '/components/lists/item-group');
  await page.locator('main [data-hover-host]').evaluateAll((heads) => {
    for (const head of heads) head.setAttribute('data-hover-host', 'pinned');
  });
  await page.waitForFunction(() =>
    [...document.querySelectorAll('main .head .fan .item')].every(
      (item) =>
        getComputedStyle(item).opacity === '1' && getComputedStyle(item).transform === 'none'
    )
  );
  const ends = await page.locator('main .head:has([data-tile])').evaluateAll((heads) =>
    heads
      .filter((head) => window.reticle.visible(head))
      .map((head) => {
        const row = head.getBoundingClientRect();
        const edges = (el: Element) => el.getBoundingClientRect();
        const chevron = head.querySelector('.chevron')!;
        const last = [...head.querySelectorAll('button:not(.toggle), a, .status')]
          .filter((el) => edges(el).width > 0 && getComputedStyle(el).display !== 'none')
          .sort((a, b) => edges(b).right - edges(a).right)[0];
        const words = !!last?.matches('.status');
        return {
          name: head.textContent!.trim().slice(0, 24),
          words,
          narrow: !!last?.closest('.toggle'),
          left: edges(words ? chevron.querySelector('svg')! : chevron).left - row.left,
          right: last ? row.right - edges(last).right : null
        };
      })
      .filter(({ narrow, right }) => right !== null && !narrow)
  );
  expect(ends.length).toBeGreaterThan(0);
  const odd = ends.filter(
    ({ left, right }) =>
      Math.abs(left - right!) > 0.6 || Math.abs(left / 4 - Math.round(left / 4)) > 0.1
  );
  expect(odd).toEqual([]);
});

const CARD_RADIUS = 12;
const DATA_RADIUS = 10;
const CARDS = [
  '/',
  '/components',
  '/components/content/card',
  '/components/data/code-block',
  '/components/jobs/job-card',
  '/components/lists/item-card',
  '/components/lists/item-group',
  '/components/lists/list',
  '/components/lists/widget',
  '/components/metrics/metric-panel',
  '/components/navigation/table',
  '/components/settings/dns-record',
  '/components/shell/project-spotlight',
  '/components/shell/setup-card',
  '/screens/jobs',
  '/screens/your-apps'
];

for (const [i, paths] of shards(PAGES, 6).entries())
  test(`cards share one radius, ${i + 1} of 6 (R-CURVE-6)`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const odd: string[] = [];
    for (const path of paths) {
      await measured(page, path);
      const cards = await page.evaluate(() =>
        [...document.querySelectorAll('[data-surface="card"]')]
          .filter((el) => window.reticle.visible(el) && window.reticle.painted(el))
          .map((el) => {
            const { width } = el.getBoundingClientRect();
            const scale = el instanceof HTMLElement ? width / el.offsetWidth : 1;
            return {
              name: `${el.localName}.${el.classList[0]}`,
              radius: window.reticle.radiusOf(el) / scale,
              data: el.tagName === 'TABLE' || !!el.querySelector(':scope table'),
              tray: window.reticle.trayRadius(el)
            };
          })
      );
      if (CARDS.includes(path) && !cards.length) odd.push(`${path}: no cards`);
      for (const { name, radius, data, tray } of cards) {
        const want =
          name.endsWith('.code') || (data && name === 'div.frame') ? DATA_RADIUS : CARD_RADIUS;
        if (Math.abs(radius - want) > 0.75 && !(tray && Math.abs(radius - tray) <= 0.75))
          odd.push(`${path}: ${name} ${radius}, not ${want}`);
      }
    }
    expect(odd).toEqual([]);
  });

test('every page that has cards is walked', () => {
  expect(CARDS.filter((path) => !PAGES.includes(path))).toEqual([]);
});

test('the reticle opens from the top bar on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, '/components/lists/item-group');
  const bar = page.locator('header[data-material]').first();
  const toggle = bar.getByRole('button', { name: 'Show alignment' });
  const boxes = await bar.locator('.tools button:visible').evaluateAll((buttons) =>
    buttons.map((button) => {
      const { left, right, width, height } = button.getBoundingClientRect();
      return { left, right, size: [width, height] };
    })
  );
  expect(boxes.length).toBe(4);
  for (const { size } of boxes) expect(size).toEqual(boxes[0].size);
  const gaps = boxes.slice(1).map(({ left }, i) => left - boxes[i].right);
  for (const gap of gaps) expect(gap).toBeCloseTo(gaps[0], 1);
  const title = bar.locator('.crumbs .item--last');
  expect(await title.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
  await toggle.click();
  await expect(page.locator('[data-reticle]')).toBeVisible();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await toggle.click();
  await expect(page.locator('[data-reticle]')).toHaveCount(0);
});

test('the reticle is off until asked for, and measures what is under the pointer', async ({
  page
}) => {
  await open(page, '/components/lists/item-group');
  const layer = page.locator('[data-reticle]');
  await expect(layer).toHaveCount(0);
  await page.keyboard.press('Alt+Shift+KeyG');
  await expect(layer).toBeVisible();
  await page.locator('main [data-tile]').first().hover();
  await expect(layer.locator('.tag').first()).toContainText('×');
  expect(await layer.locator('.base').count()).toBeGreaterThan(10);
  await page.keyboard.press('Alt+Shift+KeyG');
  await expect(layer).toHaveCount(0);
  await page.getByRole('button', { name: 'Show alignment' }).click();
  await expect(layer).toBeVisible();
});

test('the reticle marks text at the end of a long page', async ({ page }) => {
  await open(page, '/components?view=all');
  await page.evaluate(RETICLE);
  expect(await page.evaluate(() => window.reticle.textNodes(document.body).length)).toBeGreaterThan(
    600
  );
  await page.keyboard.press('Alt+Shift+KeyG');
  await expect(page.locator('[data-reticle]')).toBeVisible();
  await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
  await expect
    .poll(() =>
      page.evaluate(() => {
        const { linesOf, textNodes } = window.reticle;
        const last = textNodes(document.querySelector('main')!).flatMap(linesOf).at(-1)!;
        return [...document.querySelectorAll('[data-reticle] .base')].some((path) => {
          const [, left, base] = path.getAttribute('d')!.match(/^M(\S+) (\S+)H/)!;
          return Math.abs(+left - last.left) < 1 && Math.abs(+base - last.base) < 1;
        });
      })
    )
    .toBe(true);
});

test('the reticle follows text moved by a class alone', async ({ page }) => {
  await open(page, '/components/lists/item-group');
  await page.evaluate(() => {
    const style = document.createElement('style');
    style.textContent = `
      #mover { position: fixed; z-index: 50; top: 100px; left: 300px; }
      #mover.jumped { top: 240px; }
      #mover.eased { transition: translate 300ms; translate: 0 90px; }`;
    const mover = document.createElement('p');
    mover.id = 'mover';
    mover.textContent = 'Moves without resizing the page';
    document.head.append(style);
    document.body.append(mover);
  });
  await page.evaluate(RETICLE);
  await page.keyboard.press('Alt+Shift+KeyG');
  await page.mouse.move(2, 2);
  const offset = () =>
    page.evaluate(() => {
      const { linesOf, textNodes } = window.reticle;
      const [line] = textNodes(document.querySelector('#mover')!).flatMap(linesOf);
      const drawn = [...document.querySelectorAll('[data-reticle] .base')]
        .map((path) => path.getAttribute('d')!.match(/^M(\S+) (\S+)H/)!)
        .filter(([, left]) => Math.abs(+left - line.left) < 1)
        .map(([, , base]) => Math.abs(+base - line.base));
      return Math.min(...drawn);
    });
  await expect.poll(offset).toBeLessThan(1);
  for (const name of ['jumped', 'eased']) {
    await page.evaluate((name) => document.querySelector('#mover')!.classList.add(name), name);
    await page.evaluate(() =>
      Promise.all(
        document
          .querySelector('#mover')!
          .getAnimations()
          .map((a) => a.finished)
      )
    );
    await expect.poll(offset).toBeLessThan(1);
  }
});

test('the reticle marks a bad corner after hundreds of elements', async ({ page }) => {
  await open(page, '/components/lists/item-group');
  await page.evaluate(() => {
    const box = document.createElement('div');
    box.id = 'crowd';
    box.style.cssText =
      'position:fixed;inset:80px auto auto 300px;z-index:50;width:400px;height:200px;padding:8px;border-radius:24px;background:#888';
    for (let i = 0; i < 450; i++) box.append(document.createElement('i'));
    const bad = document.createElement('b');
    bad.style.cssText = 'display:block;height:100px;border-radius:40px;background:#fff';
    box.append(bad);
    document.body.append(box);
  });
  await page.keyboard.press('Alt+Shift+KeyG');
  await page.locator('#crowd').hover({ position: { x: 200, y: 190 } });
  await expect(page.locator('[data-reticle] .flag')).toHaveCount(1);
  await expect(page.locator('[data-reticle] .tag--flag')).toHaveText('40 > 16');
});

test('an action at the end of a header reads whole', async ({ page }) => {
  await open(page, '/screens/app');
  for (const name of ['Details', 'All errors']) {
    const label = page.getByRole('button', { name, exact: true }).first().locator('.label');
    await expect(label).toBeVisible();
    expect(await label.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
  }
});

test('buttons on a hovered card are evenly spaced and end on its inset (R-OPTICAL-2)', async ({
  page
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, '/components/lists/item-card');
  const card = page
    .locator('main .card--acts')
    .filter({ has: page.locator('.item--quick') })
    .filter({ has: page.locator('[aria-haspopup]') })
    .first();
  await card.scrollIntoViewIfNeeded();
  await card.hover();
  await expect
    .poll(() =>
      card
        .locator('.item')
        .last()
        .evaluate((el) => getComputedStyle(el).opacity)
    )
    .toBe('1');
  const { gaps, end, inset, wanted } = await card.evaluate((el) => {
    const fan = el.querySelector('[data-hover-actions]')!;
    const boxes = [...fan.querySelectorAll('.item .button')].map((one) =>
      one.getBoundingClientRect()
    );
    const scale = el.getBoundingClientRect().width / (el as HTMLElement).offsetWidth;
    return {
      gaps: boxes.slice(1).map((box, i) => (box.left - boxes[i].right) / scale),
      end: (el.getBoundingClientRect().right - boxes.at(-1)!.right) / scale,
      inset: parseFloat(getComputedStyle(fan).right),
      wanted: parseFloat(getComputedStyle(fan).columnGap)
    };
  });
  expect(gaps.length).toBeGreaterThan(0);
  for (const gap of gaps) expect(Math.abs(gap - wanted)).toBeLessThan(1);
  expect(inset).toBe(16);
  expect(Math.abs(end - inset)).toBeLessThan(1);
});

test('buttons in the inline and corner layouts are evenly spaced at every size', async ({
  page
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const seen = new Set<string>();
  for (const path of [
    '/components/lists/hover-actions',
    '/components/lists/item-card',
    '/components/lists/item-group'
  ]) {
    await open(page, path);
    const fans = await page.locator('main [data-hover-actions]').evaluateAll((all) =>
      all
        .filter((fan) => fan.checkVisibility())
        .map((fan) => {
          const items = [...fan.querySelectorAll<HTMLElement>('.item')];
          return {
            kind: [...fan.classList]
              .filter((one) => /^fan--(corner|inline|md)$/.test(one))
              .join(' '),
            off: items.map((item) => {
              const [box, button] = [item, item.querySelector('.button')!].map((el) =>
                el.getBoundingClientRect()
              );
              return Math.max(Math.abs(box.left - button.left), Math.abs(box.right - button.right));
            })
          };
        })
    );
    for (const { kind, off } of fans) {
      seen.add(kind);
      expect(Math.max(...off), `${path} ${kind}`).toBeLessThan(1);
    }
  }
  expect([...seen].join(' ')).toMatch(/corner/);
  expect([...seen].join(' ')).toMatch(/inline/);
});

for (const path of ['/screens/app', '/screens/logs'])
  test(`the setup ring starts where the header text does on a phone, ${path}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, path);
    const setup = page.getByRole('button', { name: /^Set up, / }).first();
    const row = setup.locator('xpath=ancestor::div[contains(@class, "basis-full")]/..');
    const ring = (await setup.locator('.leading svg').first().boundingBox())!;
    const edge = (await row.boundingBox())!.x;
    const lefts = await row
      .getByRole('button')
      .evaluateAll((all) =>
        all
          .filter((el) => !el.getAttribute('aria-label')?.startsWith('Set up'))
          .map((el) => el.getBoundingClientRect().left)
      );
    expect(lefts.length).toBeGreaterThan(0);
    expect(Math.abs(Math.min(...lefts) - edge)).toBeLessThan(1);
    expect(Math.abs(ring.x - edge)).toBeLessThan(1);
  });
