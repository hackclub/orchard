import { expect } from '@playwright/test';
import { test } from '../e2e/helpers';
import { clipped, type Intended } from './clipping';
import { COMPONENTS, open, shards } from './pages';

const SIZES = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 }
];
const SCHEMES = ['light', 'dark'] as const;

const INTENDED: Intended[] = [
  { clip: '.aura canvas', why: 'The gradient fills its box to every edge' },
  { clip: 'canvas.vine', why: 'The vine grows past its box' },
  { clip: 'svg.setup-crest', why: 'The hills run the full width of the setup screen' },
  {
    clip: '.editor .stage',
    drawn: '.paint *',
    why: 'The code scrolls sideways with the field over it'
  }
];

test('a scrolling box excuses only the way it scrolls', async ({ page }) => {
  const box = (name: string, overflow: string, mark: string, size: string) => `
    <div class="${name}" style="width:100px;height:100px;${overflow}">
      <svg style="display:block;overflow:visible;${size}"><path d="${mark}" stroke="red" stroke-width="8"/></svg>
    </div>`;
  const tall = 'width:80px;height:400px';
  const wide = 'width:400px;height:80px';
  await page.setContent(
    box('left', 'overflow-y:auto', 'M0,20V60', tall) +
      box('below', 'overflow-y:auto', 'M40,20V300', tall) +
      box('top', 'overflow-x:auto', 'M20,0H60', wide) +
      box('beside', 'overflow-x:auto', 'M20,40H300', wide) +
      `<p class="short" style="width:100px;height:10px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font-size:16px;line-height:20px;margin:0">A name too long for its box</p>`
  );
  const found = await clipped(page, []);
  expect(found).toEqual([
    'mark div.left>svg>path is cut by html>body>div.left: left by 4.0',
    'mark div.top>svg>path is cut by html>body>div.top: top by 4.0',
    expect.stringMatching(/^text .*p\.short is cut by .*p\.short: bottom by [\d.]+$/)
  ]);
});

for (const [i, paths] of shards(COMPONENTS, 8).entries())
  test(`nothing drawn is cut by its box, ${i + 1} of 8 (R-CHART-16)`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const found = new Set<string>();
    for (const path of paths) {
      await page.setViewportSize(SIZES[0]);
      await open(page, path);
      for (const size of SIZES) {
        await page.setViewportSize(size);
        for (const colorScheme of SCHEMES) {
          await page.emulateMedia({ colorScheme });
          await page.evaluate(
            () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
          );
          for (const one of await clipped(page, INTENDED))
            found.add(`${path} at ${size.width} in ${colorScheme}: ${one}`);
        }
      }
    }
    expect([...found]).toEqual([]);
  });

for (const size of SIZES)
  test(`a picked time and its tooltip stay in view at ${size.width}`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize(size);
    const found = new Set<string>();
    for (const name of ['time-chart', 'heatmap-chart', 'sparkline', 'metric-panel']) {
      await open(page, `/components/metrics/${name}`);
      const charts = page.locator('[data-plot] .hit, [data-plot][role="slider"]');
      let tips = 0;
      for (const chart of await charts.all()) {
        for (const block of ['start', 'end'] as const) {
          await chart.evaluate((el, at) => el.scrollIntoView({ block: at }), block);
          const box = (await chart.boundingBox())!;
          const y = Math.min(box.y + box.height - 2, size.height - 2);
          for (const x of [box.x + 1, box.x + box.width - 1]) {
            await page.mouse.move(x, Math.max(y, 60));
            const out = await chart.evaluate(async (el) => {
              await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
              return [...el.closest('[data-plot]')!.querySelectorAll('.tip')].map((tip) => {
                const { left, top, right, bottom } = tip.getBoundingClientRect();
                return left < 0 || top < 0 || right > innerWidth || bottom > innerHeight
                  ? `${tip.textContent} at ${[left, top, right, bottom].map(Math.round)}`
                  : '';
              });
            });
            tips += out.length;
            for (const one of out.filter(Boolean)) found.add(`${name} at the ${block}: ${one}`);
            for (const one of await clipped(page, INTENDED, '[data-plot]:hover'))
              found.add(`${name}: ${one}`);
          }
        }
      }
      expect(tips, `${name} shows tooltips`).toBeGreaterThan(0);
    }
    expect([...found]).toEqual([]);
  });

for (const size of SIZES)
  test(`the numbers of a chart keep clear of their box at ${size.width}`, async ({ page }) => {
    await page.setViewportSize(size);
    await open(page, '/components/metrics/chart-data');
    const boxes = await page.getByRole('region', { name: /, numbers$/ }).evaluateAll((regions) =>
      regions.map((region) => {
        const box = region.getBoundingClientRect();
        const cells = [...region.querySelectorAll('th.time, td:last-child')].map((cell) => {
          const range = document.createRange();
          range.selectNodeContents(cell);
          const text = range.getBoundingClientRect();
          return Math.min(text.left - box.left, box.right - text.right);
        });
        const cut = [...region.querySelectorAll('tr')].filter((row) => {
          const { top, bottom } = row.getBoundingClientRect();
          return top < box.bottom - 1 && bottom > box.bottom + 1;
        });
        const wide = region.scrollWidth > region.clientWidth;
        return { near: wide ? 16 : Math.min(...cells), cut: cut.length };
      })
    );
    expect(boxes.length).toBeGreaterThan(3);
    for (const { near, cut } of boxes) {
      expect(near).toBeGreaterThanOrEqual(15.5);
      expect(cut).toBe(0);
    }
  });
