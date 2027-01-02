import { readdirSync } from 'node:fs';
import { expect } from '@playwright/test';
import { everyMode, gotoDocs, isNarrow, test } from './helpers';

const PAGES = [
  '/',
  '/rules',
  '/patterns',
  '/motion',
  '/tokens',
  '/components',
  '/components/forms/button'
];

const routes = readdirSync(new URL('../src/routes', import.meta.url), {
  recursive: true,
  encoding: 'utf8'
})
  .filter((file) => file.endsWith('+page.svelte'))
  .map((file) => `/${file.replace(/\/?\+page\.svelte$/, '')}`)
  .sort();
const SHARDS = 8;

for (let shard = 0; shard < SHARDS; shard++) {
  test(`every page sits on one grid, part ${shard + 1}`, everyMode, async ({ warmPage: page }) => {
    const narrow = isNarrow(page);
    if (narrow) await page.setViewportSize({ width: 390, height: 844 });
    const width = page.viewportSize()!.width;
    const mine = routes.filter((_, i) => i % SHARDS === shard);
    expect(mine.length).toBeGreaterThan(5);
    for (const path of mine) {
      await gotoDocs(page, path);
      const seen = await page.evaluate(() => {
        const box = (selector: string) => {
          const rect = document.querySelector(selector)?.getBoundingClientRect();
          return rect?.width
            ? { left: rect.left, bottom: rect.bottom, width: rect.width, height: rect.height }
            : null;
        };
        const clipped = (el: Element) => {
          for (let up = el.parentElement; up && up !== document.body; up = up.parentElement)
            if (getComputedStyle(up).overflowX !== 'visible') return true;
          return false;
        };
        return {
          sidebar: box('aside[data-material]'),
          head: box('aside[data-material] nav > .top'),
          bar: box('header[data-material]'),
          title: box('main[data-page] h1'),
          column: box('main[data-page] .sections'),
          tools: box('[data-page] .page > .bar > :first-child'),
          scrolls: document.documentElement.scrollWidth > innerWidth,
          wide: [...document.querySelectorAll('[data-page] *')]
            .filter((el) => el.getBoundingClientRect().width > innerWidth && !clipped(el))
            .map((el) => `${el.tagName}.${el.getAttribute('class')}`)
        };
      });
      const left = narrow ? 16 : 288;
      expect(seen.scrolls, path).toBe(false);
      expect(seen.wide, path).toEqual([]);
      expect(seen.bar!.height, path).toBe(48);
      expect(seen.bar!.left, path).toBe(narrow ? 0 : 256);
      expect(seen.bar!.width, path).toBe(narrow ? width : width - 256);
      if (narrow) expect(seen.sidebar, path).toBeNull();
      else {
        expect(seen.sidebar!.width, path).toBe(256);
        expect(seen.sidebar!.left, path).toBe(0);
        expect(seen.head!.bottom, path).toBe(seen.bar!.bottom);
      }
      if (path.startsWith('/screens/')) expect(seen.tools!.left, path).toBe(left);
      else {
        expect(seen.title!.left, path).toBe(left);
        expect(seen.column!.left, path).toBe(left);
        expect(seen.column!.width, path).toBe(narrow ? width - 32 : 768);
      }
    }
  });
}

test('pages keep one rhythm', everyMode, async ({ warmPage: page }) => {
  for (const path of PAGES) {
    await gotoDocs(page, path);
    const seen = await page.evaluate(() => {
      const bar = document.querySelector('header[data-material]')!.getBoundingClientRect();
      const head = document.querySelector('main .head')!.getBoundingClientRect();
      const parts = [...document.querySelector('main .sections')!.children].map((el) =>
        el.getBoundingClientRect()
      );
      return {
        top: head.top - bar.bottom,
        title: parts[0].top - head.bottom,
        gaps: [...new Set(parts.slice(1).map((part, i) => Math.round(part.top - parts[i].bottom)))]
      };
    });
    expect(seen, path).toEqual({ top: 32, title: 32, gaps: [48] });
  }
});

test('every page starts on the same left edge', everyMode, async ({ warmPage: page }) => {
  const edges: Record<string, number[]> = {};
  for (const path of PAGES) {
    await gotoDocs(page, path);
    edges[path] = await page.locator('main :is(h1, h2, .frame-box)').evaluateAll((all) => [
      ...new Set(
        all
          .filter((el) => !el.closest('.art, .sheet'))
          .map((el) => {
            const inset = el.matches('h1, h2') ? parseFloat(getComputedStyle(el).paddingLeft) : 0;
            return Math.round(el.getBoundingClientRect().left + inset);
          })
      )
    ]);
  }
  const [first] = edges['/'];
  expect(edges).toEqual(Object.fromEntries(PAGES.map((path) => [path, [first]])));
});

test('sidebar titles sit 8px over rows that are 4px apart', async ({ warmPage: page }) => {
  await gotoDocs(page, '/');
  const groups = await page.locator('aside nav .list > .heading').evaluateAll((all) =>
    all.map((heading, at) => {
      const title = heading.firstElementChild!.getBoundingClientRect();
      const above = heading.previousElementSibling!.getBoundingClientRect();
      const rows = [...heading.nextElementSibling!.querySelectorAll('a')].map((row) =>
        row.getBoundingClientRect()
      );
      return {
        above: at ? Math.round(title.top - above.bottom) : 24,
        title: Math.round(rows[0].top - title.bottom),
        rows: [...new Set(rows.slice(1).map((row, i) => Math.round(row.top - rows[i].bottom)))],
        heights: [...new Set(rows.map((row) => Math.round(row.height)))]
      };
    })
  );
  expect(groups.length).toBeGreaterThan(5);
  for (const group of groups) {
    expect(group.above).toBe(24);
    expect(group.title).toBe(8);
    expect(group.rows.every((gap) => gap === 4)).toBe(true);
    expect(group.heights).toEqual([36]);
  }
});

test('gallery tiles are even, centred and whole', everyMode, async ({ warmPage: page }) => {
  await gotoDocs(page, '/components');
  const tiles = await page.locator('.tiles > li').evaluateAll((all) =>
    all.map((tile) => {
      const art = tile.querySelector('.art')!.getBoundingClientRect();
      const style = getComputedStyle(tile.querySelector('.art')!);
      const shown = tile.querySelector('.art > *')!.getBoundingClientRect();
      const top = art.top + parseFloat(style.paddingTop);
      const bottom = art.bottom - parseFloat(style.paddingBottom);
      return {
        name: tile.lastElementChild!.textContent!.trim(),
        height: Math.round(tile.getBoundingClientRect().height),
        x: Math.abs(shown.left + shown.width / 2 - art.left - art.width / 2),
        y: Math.abs(shown.top + shown.height / 2 - (top + bottom) / 2),
        fits: shown.width <= art.width && shown.height <= art.height
      };
    })
  );
  expect(tiles.length).toBeGreaterThan(30);
  expect(tiles.filter((tile) => tile.x > 1 || tile.y > 1 || !tile.fits)).toEqual([]);
  if (!isNarrow(page)) expect(new Set(tiles.map((tile) => tile.height)).size).toBe(1);
});

test("controls keep main's corners: pills, square icon buttons and field corners", async ({
  warmPage: page
}) => {
  await gotoDocs(page, '/components?view=all');
  const { wrong, seen } = await page
    .locator('main :is(.button, .control, .trigger, .select)')
    .evaluateAll((all) => {
      const wrong: string[] = [];
      const seen: Record<string, number> = {};
      for (const el of all) {
        if (
          el.closest(
            '.section, .alerts :is(.acts, .end), .surface > .bar, .surface :is(.notice, .island), .code > :is(.head, .actions), dialog, [popover]'
          ) ||
          el.matches('.tooltip, svg, svg *')
        )
          continue;
        const height = Math.round(el.getBoundingClientRect().height);
        if (![28, 32, 40].includes(height)) continue;
        const style = getComputedStyle(el) as CSSStyleDeclaration & { cornerShape?: string };
        const { backgroundColor, borderTopLeftRadius, cornerShape } = style;
        if (borderTopLeftRadius === '0px' && backgroundColor === 'rgba(0, 0, 0, 0)') continue;
        const round = !cornerShape || /^(round|superellipse\(1\))$/.test(cornerShape);
        const scale = parseFloat(style.getPropertyValue('--corner-scale')) || 1;
        const radius = parseFloat(borderTopLeftRadius);
        const pill = round && radius >= height / 2 - 0.5;
        const squircle = (corner: number) => !round && Math.abs(radius / scale - corner) <= 0.1;
        const field = !!el.closest('.wrap--block') || el.matches('.select, .control');
        const icon = el.classList.contains('button--icon');
        const circle =
          icon && (el.classList.contains('button--capsule') || !!el.closest('.ui-control-group'));
        const [kind, right] = field
          ? el.matches('.select') || height !== 28
            ? ['field', squircle(10)]
            : ['small field', squircle(8)]
          : circle
            ? ['round icon button', pill]
            : icon
              ? ['square icon button', squircle({ 28: 8, 32: 10, 40: 12 }[height]!)]
              : [`pill ${height}`, pill];
        seen[kind] = (seen[kind] ?? 0) + 1;
        const found = `${kind}: ${el.classList[0]} ${height}px has ${borderTopLeftRadius} ${cornerShape ?? ''}`;
        if (!right && !wrong.includes(found)) wrong.push(found);
      }
      return { wrong, seen };
    });
  expect(wrong).toEqual([]);
  for (const kind of [
    'pill 28',
    'pill 32',
    'pill 40',
    'square icon button',
    'round icon button',
    'field',
    'small field'
  ])
    expect(seen[kind] ?? 0, kind).toBeGreaterThan(0);
});

test('icons sit level with their text', async ({ warmPage: page }) => {
  await gotoDocs(page, '/components?view=all');
  const off = await page
    .locator('main :is(.button, .trigger, .item:not(.item--collapsed))')
    .evaluateAll((all) => {
      const pen = document.createElement('canvas').getContext('2d')!;
      return all.flatMap((el) => {
        const icon = el.querySelector('svg')?.getBoundingClientRect();
        const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        let node = walk.nextNode();
        while (node && !node.textContent!.trim()) node = walk.nextNode();
        if (!icon?.width || !node || el.closest('dialog, [popover]')) return [];
        const range = document.createRange();
        range.selectNodeContents(node);
        const line = range.getClientRects()[0];
        if (!line || line.width < 2) return [];
        const style = getComputedStyle(node.parentElement!);
        pen.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
        const m = pen.measureText('H');
        const height = m.fontBoundingBoxAscent + m.fontBoundingBoxDescent;
        const cap =
          line.top +
          (line.height - height) / 2 +
          m.fontBoundingBoxAscent -
          m.actualBoundingBoxAscent / 2;
        const gap = icon.top + icon.height / 2 - cap;
        return Math.abs(gap) > 1
          ? [`${el.textContent!.trim().slice(0, 30)}: ${gap.toFixed(1)}px`]
          : [];
      });
    });
  expect(off).toEqual([]);
});
