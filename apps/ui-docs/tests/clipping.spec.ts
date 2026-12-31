import { expect, type Page } from '@playwright/test';
import { test } from '../e2e/helpers';
import { clipped, type Intended } from './clipping';
import { COMPONENTS, open, shards } from './pages';

const SIZES = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 }
];
const LIMIT_END = 'IN EVERY REGION';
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

async function tableEdges(page: Page) {
  return page.getByRole('region', { name: /, numbers$/ }).evaluateAll((regions) =>
    regions.map((region) => {
      const rounded = [region, region.parentElement!].filter(
        (el) => parseFloat(getComputedStyle(el).borderBottomLeftRadius) > 0
      );
      const surface = region.parentElement!.getBoundingClientRect();
      const view = region.getBoundingClientRect();
      const cells = [...region.querySelectorAll('th.time, td:last-child')].map((cell) => {
        const range = document.createRange();
        range.selectNodeContents(cell);
        const text = range.getBoundingClientRect();
        return Math.min(text.left - surface.left, surface.right - text.right);
      });
      const rows = [...region.querySelectorAll('tr')];
      const cut = rows.filter((row) => {
        const { top, bottom } = row.getBoundingClientRect();
        return top < view.bottom - 1 && bottom > view.bottom + 1;
      });
      const outside = (x: number, y: number) =>
        rounded.some((el) => {
          const box = el.getBoundingClientRect();
          const style = getComputedStyle(el);
          const low = y > (box.top + box.bottom) / 2;
          const r = Math.min(
            parseFloat(low ? style.borderBottomLeftRadius : style.borderTopLeftRadius),
            box.height / 2,
            box.width / 2
          );
          const across = r - Math.min(x - box.left, box.right - x);
          const along = r - Math.min(y - box.top, box.bottom - y);
          return across > 0 && along > 0 && Math.hypot(across, along) > r;
        });
      const rules = rows.flatMap((row) => {
        const cell = row.querySelector('th, td')!;
        const { borderBottomColor, borderBottomWidth } = getComputedStyle(cell);
        const { left, right, bottom } = row.getBoundingClientRect();
        const seen = bottom > view.top + 1 && bottom <= view.bottom + 0.5;
        if (!seen || !parseFloat(borderBottomWidth) || /, 0\)$|\/ 0\)$/.test(borderBottomColor))
          return [];
        return [
          [Math.max(left, view.left), bottom],
          [Math.min(right, view.right), bottom]
        ];
      });
      const wide = region.scrollWidth > region.clientWidth;
      return {
        near: wide ? Infinity : Math.min(...cells),
        cut: cut.length,
        rules: rules.length / 2,
        rounded: rules.filter(([x, y]) => outside(x, y)).length
      };
    })
  );
}

async function scrollTables(page: Page, share: number) {
  await page.getByRole('region', { name: /, numbers$/ }).evaluateAll((regions, share) => {
    for (const region of regions)
      region.scrollTop = (region.scrollHeight - region.clientHeight) * share;
  }, share);
}

for (const size of SIZES)
  test(`the numbers of a chart keep clear of their box at ${size.width}`, async ({ page }) => {
    await page.setViewportSize(size);
    await open(page, '/components/metrics/chart-data');
    const boxes = await tableEdges(page);
    expect(boxes.length).toBeGreaterThan(3);
    for (const { near, cut } of boxes) {
      expect(near).toBeGreaterThanOrEqual(15.5);
      expect(cut).toBe(0);
    }
    for (const share of [0, 0.5, 1]) {
      await scrollTables(page, share);
      for (const { rules, rounded } of await tableEdges(page)) {
        expect(rules).toBeGreaterThan(1);
        expect(rounded, `rules in a rounded corner, scrolled ${share}`).toBe(0);
      }
    }
  });

for (const size of SIZES)
  test(`the numbers in a panel keep clear of its corners at ${size.width}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize(size);
    await open(page, '/components/metrics/metric-panel');
    await expect(page.getByRole('region', { name: 'Queue, numbers' })).toBeVisible();
    const check = async (where: string) => {
      for (const share of [0, 0.5, 1]) {
        await scrollTables(page, share);
        for (const { rules, rounded } of await tableEdges(page)) {
          expect(rules).toBeGreaterThan(1);
          expect(rounded, `rules in a rounded corner of the ${where}, scrolled ${share}`).toBe(0);
        }
      }
    };
    await check('panel');
    await page.getByRole('button', { name: 'Open Queue' }).click();
    await expect(
      page.getByRole('dialog').getByRole('region', { name: /, numbers$/ })
    ).toBeVisible();
    await check('open panel');
  });

for (const size of SIZES)
  test(`a time picked by keyboard keeps its tooltip in view at ${size.width}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize(size);
    await open(page, '/components/metrics/time-chart');
    const chart = page
      .locator('figure', { hasText: 'A limit with a long, wide name' })
      .last()
      .getByRole('slider');
    await chart.scrollIntoViewIfNeeded();
    await chart.focus();
    await page.keyboard.press('ArrowLeft');
    const tip = chart.locator('..').locator('.tip');
    await expect(tip).toBeVisible();
    await expect(tip).toContainText(LIMIT_END);
    const steps = [0.97, 0.6, 0.3, -0.08];
    const place = (share: number) =>
      chart.evaluate(async (el, share) => {
        scrollBy(0, el.getBoundingClientRect().top - innerHeight * share);
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      }, share);
    const outside = () =>
      tip.evaluate((el) => {
        const { left, top, right, bottom } = el.getBoundingClientRect();
        return left < 0 || top < 0 || right > innerWidth || bottom > innerHeight
          ? [left, top, right, bottom].map(Math.round)
          : null;
      });
    for (const share of steps) {
      await place(share);
      await expect(tip).toBeVisible();
      expect(await outside(), `chart ${share} down the window`).toBeNull();
    }
    await place(0.5);
    const { top } = (await chart.evaluate((el) => el.getBoundingClientRect().toJSON())) as DOMRect;
    await page.setViewportSize({ width: size.width - 40, height: Math.round(top + 60) });
    await expect.poll(outside).toBeNull();
    await chart.evaluate((el) => scrollBy(0, el.getBoundingClientRect().bottom + 200));
    await expect(tip).toBeHidden();
  });

test('a shortened limit name reads in full near its line', async ({ page }) => {
  await open(page, '/components/metrics/time-chart');
  const figure = page.locator('figure', { hasText: 'A limit with a long, wide name' }).last();
  const line = figure.locator('line.limit');
  await line.scrollIntoViewIfNeeded();
  await expect(figure.locator('.limit-name')).toHaveText(/…$/);
  const box = (await line.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + 3);
  await expect(figure.locator('.tip')).toContainText(LIMIT_END);
  await page.mouse.move(box.x + box.width / 2, box.y + 60);
  await expect(figure.locator('.tip')).not.toContainText(LIMIT_END);
});

test('charts in a group share one time line', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, '/components/metrics/metric-group');
  const group = page.locator('section.group[aria-label="Batches"]');
  const plots = group.locator('[data-plot]');
  await expect(plots).toHaveCount(3);
  await group.scrollIntoViewIfNeeded();
  const box = (await group.getByRole('slider', { name: 'Time on Memory' }).boundingBox())!;
  for (const share of [0.02, 0.5, 0.98]) {
    await page.mouse.move(box.x + box.width * share, box.y + box.height / 2);
    await expect(group.locator('line.cross')).toHaveCount(3);
    const xs = await group
      .locator('line.cross')
      .evaluateAll((all) => all.map((line) => line.getBoundingClientRect().left));
    expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan(0.5);
  }
});

test('a tooltip in an opened panel ignores the box the panel sits in', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, '/components/metrics/metric-panel');
  const opener = page.getByRole('button', { name: 'Open Memory' }).first();
  await opener.evaluate((el) => {
    const box = el.closest<HTMLElement>('.panel')!.parentElement!;
    box.style.overflow = 'auto';
    box.style.height = '120px';
  });
  await opener.click();
  const chart = page.getByRole('dialog').getByRole('slider').first();
  await expect(chart).toBeVisible();
  await page.waitForTimeout(500);
  const box = (await chart.boundingBox())!;
  for (const share of [0.1, 0.9]) {
    const x = box.x + box.width * share;
    await page.mouse.move(x, box.y + box.height / 2);
    const tip = chart.locator('..').locator('.tip');
    await expect(tip).toBeVisible();
    const near = await tip.evaluate((el, x) => {
      const { left, right } = el.getBoundingClientRect();
      return Math.min(Math.abs(left - x), Math.abs(right - x));
    }, x);
    expect(near).toBeLessThan(40);
  }
});
