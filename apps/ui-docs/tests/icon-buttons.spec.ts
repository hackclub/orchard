import { expect } from '@playwright/test';
import { test } from '../e2e/helpers';
import { open, PAGES, shards } from './pages';

for (const [i, paths] of shards(PAGES, 6).entries())
  test(`every icon button is a square with main's corner around a glyph half its size, the sidebar fold a nav row's shape, ${i + 1} of 6`, async ({
    page
  }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const odd: string[] = [];
    let seen = 0;
    for (const path of paths) {
      await open(page, path);
      const found = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('button, a[href], [role="button"]')].flatMap(
          (el) => {
            const glyph = el.querySelector('svg');
            const { offsetWidth: width, offsetHeight: height } = el;
            const short = Math.min(width, height);
            if (!glyph || !short || Math.max(width, height) > 60) return [];
            if (el.innerText.trim() || el.querySelector('img') || !el.checkVisibility()) return [];
            const { borderTopLeftRadius, cornerShape } = getComputedStyle(
              el
            ) as CSSStyleDeclaration & {
              cornerShape?: string;
            };
            const corner = parseFloat(borderTopLeftRadius);
            const radius = borderTopLeftRadius.endsWith('%') ? (corner / 100) * short : corner;
            const share = parseFloat(getComputedStyle(glyph).width) / short;
            const scale = parseFloat(getComputedStyle(el).getPropertyValue('--corner-scale')) || 1;
            const library = el.classList.contains('button--icon');
            const capsule = el.classList.contains('button--capsule');
            const square = { 28: 8, 32: 10, 40: 12 }[height];
            const round = !cornerShape || /^(round|superellipse\(1\))$/.test(cornerShape);
            const circle = round && radius >= short / 2 - 0.5;
            const squircle = !round && Math.abs(radius / scale - (square ?? 0)) <= 0.1;
            const full = circle || (!round && radius / scale >= short / 2 - 0.5);
            const inset = el.matches('.search .clear');
            const small = inset || el.matches('.field > .end > .ui-inset');
            const [least, most] = small
              ? [0.4, 0.7]
              : [0.45, el.classList.contains('clear') ? 0.66 : 0.6];
            const row = el.classList.contains('fold') && el.closest('nav')?.querySelector('.item');
            const wrong = (
              row
                ? [
                    Math.abs(width - height) > 1 && `${width} by ${height}`,
                    borderTopLeftRadius !== getComputedStyle(row).borderTopLeftRadius &&
                      `radius ${radius}`,
                    getComputedStyle(glyph).width !== '16px' &&
                      `glyph ${getComputedStyle(glyph).width}`
                  ]
                : [
                    el.role !== 'radio' && Math.abs(width - height) > 1 && `${width} by ${height}`,
                    library && !capsule && !squircle && `radius ${radius} ${cornerShape}`,
                    library && capsule && !circle && `capsule radius ${radius} ${cornerShape}`,
                    !library &&
                      !inset &&
                      !full &&
                      `no known shape, radius ${radius} ${cornerShape}`,
                    (share < least || share > most) && `glyph ${Math.round(share * 100)}%`
                  ]
            ).filter(Boolean);
            return [{ name: `${el.classList[0]} "${el.ariaLabel}"`, wrong: wrong.join(', ') }];
          }
        )
      );
      seen += found.length;
      odd.push(
        ...found.filter(({ wrong }) => wrong).map((one) => `${path}: ${one.name} ${one.wrong}`)
      );
    }
    expect(seen).toBeGreaterThan(paths.length);
    expect(odd).toEqual([]);
  });
