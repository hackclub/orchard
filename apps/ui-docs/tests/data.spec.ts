import { expect, type Locator, type Page } from '@playwright/test';
import { everyMode, expectNoOverflow, gotoDocs, slowly, test } from '../e2e/helpers';

const at = '/components/data/console';
const live = (page: Page) =>
  page
    .locator('.console')
    .filter({ has: page.getByRole('button', { name: 'Shell', exact: true }) });
const button = (page: Page, name: string) => live(page).getByRole('button', { name, exact: true });
const tab = (page: Page, name: string) => live(page).getByRole('tab', { name, exact: true });

test('console page fits', everyMode, async ({ warmPage: page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await gotoDocs(page, at);
  await expectNoOverflow(page);
  expect(errors).toEqual([]);
});

test('console opens a shell beside the logs and closes it', async ({ page }) => {
  await gotoDocs(page, at);
  await button(page, 'Shell').click();
  await expect(tab(page, 'Shell 1')).toHaveAttribute('aria-selected', 'true');
  await tab(page, 'Shell 1').press('ArrowLeft');
  await expect(tab(page, 'Logs')).toHaveAttribute('aria-selected', 'true');
  await expect(tab(page, 'Logs')).toBeFocused();
  await button(page, 'Close Shell 1').click();
  await expect(tab(page, 'Shell 1')).toHaveCount(0);
});

test('console covers the window until Escape', async ({ page }) => {
  await gotoDocs(page, at);
  const before = await live(page).boundingBox();
  await button(page, 'Expand console').click();
  const size = page.viewportSize()!;
  await expect
    .poll(async () => (await live(page).boundingBox())!.width)
    .toBeGreaterThan(size.width - 40);
  await page.keyboard.press('Escape');
  await expect(button(page, 'Expand console')).toBeVisible();
  await expect
    .poll(async () => Math.round((await live(page).boundingBox())!.height))
    .toBe(Math.round(before!.height));
});

test('console says when its logs are paused', async ({ page }) => {
  await gotoDocs(page, at);
  await button(page, 'Pause logs').click();
  await button(page, 'Resume').click();
  await expect(button(page, 'Resume')).toHaveCount(0);
  await expect(button(page, 'Pause logs')).toBeVisible();
});

const example = (page: Page, name: string | RegExp) =>
  page.locator('figure').filter({ has: page.locator('figcaption', { hasText: name }) });

const opacityOf = (target: Locator) =>
  target.evaluate((el) => Number(getComputedStyle(el).opacity));

async function framesOf(target: Locator, read: 'd' | 'clipPath' | 'transform', act: Locator) {
  const handle = await target.elementHandle();
  const button = await act.elementHandle();
  return target.page().evaluate(
    ([el, trigger, name]) =>
      new Promise<string[]>((done) => {
        const seen: string[] = [];
        const until = performance.now() + 900;
        const step = () => {
          const node = el as Element;
          const value =
            name === 'd' ? node.getAttribute('d')! : getComputedStyle(node)[name as 'transform'];
          if (value !== seen.at(-1)) seen.push(value);
          if (performance.now() < until) requestAnimationFrame(step);
          else done(seen);
        };
        step();
        (trigger as HTMLElement).click();
        requestAnimationFrame(step);
      }),
    [handle, button, read] as const
  );
}

test('pointing at a legend entry dims the other series', async ({ page }) => {
  await gotoDocs(page, '/components/metrics/time-chart');
  const chart = example(page, /^Lines$/);
  await chart.getByRole('button', { name: 'web', exact: true }).hover();
  await expect.poll(() => opacityOf(chart.locator('g[data-series="worker"]'))).toBeLessThan(0.4);
  expect(await opacityOf(chart.locator('g[data-series="web"]'))).toBe(1);
  await page.mouse.move(0, 0);
  await expect.poll(() => opacityOf(chart.locator('g[data-series="worker"]'))).toBe(1);
});

test('pointing at a table row dims the other rows and their lines', async ({ page }) => {
  await gotoDocs(page, '/components/metrics/metric-panel');
  const panel = example(page, 'Move together, memory');
  await panel.getByRole('button', { name: 'web', exact: true }).hover();
  await expect.poll(() => opacityOf(panel.locator('g[data-series="worker"]'))).toBeLessThan(0.4);
  await expect
    .poll(() => opacityOf(panel.locator('tr[data-series="worker"] .swatch')))
    .toBeLessThan(1);
  expect(await opacityOf(panel.locator('tr[data-series="web"] .swatch'))).toBe(1);
});

test('new numbers move the line and the bars over several frames', async ({ page }) => {
  await gotoDocs(page, '/components/metrics/time-chart?tempo=1.5');
  const chart = example(page, 'New numbers');
  const line = chart.locator('g[data-series="web"] path').first();
  const load = chart.getByRole('button', { name: 'Load new numbers' });
  expect((await framesOf(line, 'd', load)).length).toBeGreaterThan(3);
  await gotoDocs(page, '/components/metrics/capacity-list?tempo=1.5');
  const volumes = example(page, 'Fills up');
  const add = volumes.getByRole('button', { name: 'Add 4 GB' });
  const fill = volumes.locator('.fill').first();
  expect((await framesOf(fill, 'transform', add)).length).toBeGreaterThan(3);
});

test('5,000 new log lines draw at once without moving a row', async ({ page }) => {
  await gotoDocs(page, '/components/data/log-viewer');
  const add = page.getByRole('button', { name: 'Add 5,000 lines' });
  await add.scrollIntoViewIfNeeded();
  const log = page
    .locator('div')
    .filter({ has: add })
    .filter({ has: page.locator('[role="log"]') })
    .last()
    .locator('[role="log"]');
  const handle = await log.elementHandle();
  const button = await add.elementHandle();
  const result = await page.evaluate(
    async ([el, trigger]) => {
      const root = el as HTMLElement;
      const frame = () => new Promise(requestAnimationFrame);
      let moving = 0;
      const start = performance.now();
      (trigger as HTMLElement).click();
      await frame();
      await frame();
      const took = performance.now() - start;
      for (let i = 0; i < 8; i += 1) {
        moving += root
          .getAnimations({ subtree: true })
          .filter((one) =>
            (one.effect as KeyframeEffect)
              .getKeyframes()
              .some((step) => 'transform' in step || 'translate' in step || 'scale' in step)
          ).length;
        await frame();
      }
      return { took, moving, drawn: root.querySelectorAll('*').length, height: root.scrollHeight };
    },
    [handle, button] as const
  );
  expect(result.height).toBeGreaterThan(50_000);
  expect(result.moving).toBe(0);
  expect(result.drawn).toBeLessThan(2_000);
  expect(result.took).toBeLessThan(1_500);
});

test('a focused legend entry gets a ring and stays put', async ({ page }) => {
  await gotoDocs(page, '/components/metrics/time-chart');
  const entry = example(page, /^Lines$/).getByRole('button', { name: 'web', exact: true });
  await entry.focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await expect(entry).toBeFocused();
  await expect(entry).toHaveCSS('outline-style', 'solid');
  await expect(entry).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, 0)');
});

test('with reduced motion new numbers show at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await gotoDocs(page, '/components/metrics/time-chart');
  const chart = example(page, 'New numbers');
  const line = chart.locator('g[data-series="web"] path').first();
  const load = chart.getByRole('button', { name: 'Load new numbers' });
  expect(await framesOf(line, 'd', load)).toHaveLength(2);
  const entry = chart.getByRole('button', { name: 'web', exact: true });
  await entry.hover();
  expect(await framesOf(entry, 'transform', load)).toEqual(['matrix(1, 0, 0, 1, 0, 0)']);
});

test('a chart hidden and shown again keeps its drawing', async ({ page }) => {
  await gotoDocs(page, '/components/metrics/time-chart');
  const plot = page.locator('.plot').first();
  await expect(plot.locator(':scope > svg')).toBeVisible();
  const kept = await plot.evaluate(async (el) => {
    const settle = () =>
      new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    const drawing = el.querySelector('svg');
    el.style.display = 'none';
    await settle();
    el.style.display = '';
    await settle();
    return el.querySelector('svg') === drawing;
  });
  expect(kept).toBe(true);
});

const press = (scope: Locator, name: string) =>
  scope.getByRole('button', { name, exact: true }).evaluate((el: HTMLElement) => el.click());

test('removing a pinned series brings the others back', async ({ page }) => {
  await gotoDocs(page, '/components/metrics/time-chart');
  const chart = example(page, 'Series come and go');
  const web = chart.locator('g[data-series="web"]');
  for (const name of ['cron', 'worker']) {
    await chart.getByRole('button', { name, exact: true }).click();
    await expect.poll(() => opacityOf(web)).toBeLessThan(0.4);
    await press(chart, 'Remove a series');
    await expect(chart.locator(`g[data-series="${name}"]`)).toHaveCount(0);
    await expect.poll(() => opacityOf(web)).toBe(1);
  }
  await expect(chart.locator('.legend')).toHaveCount(0);
  await press(chart, 'Add a series');
  await expect(chart.getByRole('button', { name: 'worker', exact: true })).toHaveAttribute(
    'aria-pressed',
    'false'
  );
});

for (const motion of ['motion-full', 'motion-off']) {
  test(`removing a hovered row brings the others back with ${motion}`, async ({ page }) => {
    await gotoDocs(page, '/components/metrics/top-list');
    await page.evaluate((name) => document.documentElement.classList.add(name), motion);
    const list = example(page, 'Rows come and go');
    const menu = list.locator('li[data-series="menu"] .fill');
    await list.locator('li[data-series="cart"]').hover();
    await expect.poll(() => opacityOf(menu)).toBeLessThan(0.4);
    await press(list, 'Remove /cart');
    await expect(list.locator('li')).toHaveCount(2);
    await expect.poll(() => opacityOf(menu)).toBe(1);
  });
}

test('a panel forgets its pin with the series or the chart type', async ({ page }) => {
  await gotoDocs(page, '/components/metrics/metric-panel');
  const panel = example(page, 'Series come and go');
  const row = (at: number) => panel.locator(`tr[data-series="pod-${at}"]`);
  const line = panel.locator('g[data-series="pod-0"]');
  await row(2).locator('button.who').click();
  await expect.poll(() => opacityOf(row(0).locator('.swatch'))).toBeLessThan(0.4);
  await press(panel, 'Remove a pod');
  await expect.poll(() => opacityOf(row(0).locator('.swatch'))).toBe(1);
  await expect.poll(() => opacityOf(line)).toBe(1);
  await row(1).locator('button.who').click();
  await expect.poll(() => opacityOf(line)).toBeLessThan(0.4);
  await panel.getByRole('radio', { name: 'Bars' }).click();
  await expect.poll(() => opacityOf(line)).toBe(1);
  await expect(row(1).locator('button.who')).toHaveAttribute('aria-pressed', 'false');
});

for (const [path, label, target, remove, add] of [
  ['metrics/top-list', 'Rows come and go', 'li[data-series="cart"]', 'Remove /cart', 'Add /cart'],
  ['metrics/capacity-list', 'Rows come and go', 'li:first-child', 'Remove uploads', 'Add uploads'],
  ['activity/activity-group', 'Live', '.ui-arow', 'Remove the newest', 'Add a release']
] as const) {
  test(`a row that returns while it leaves keeps its columns in ${path}`, async ({ page }) => {
    await gotoDocs(page, `/components/${path}`);
    const list = example(page, new RegExp(`^${label}$`));
    const row = (await list.locator(target).first().elementHandle())!;
    const columns = () =>
      row.evaluate((el) => {
        const node = el as HTMLElement;
        const tracks = getComputedStyle(node).gridTemplateColumns.match(/[\d.]+(?=px)/g) ?? [];
        const width = tracks.reduce((sum, track) => sum + parseFloat(track), 0);
        return [node.isConnected, node.style.cssText, tracks.length, Math.round(width)];
      });
    const before = await columns();
    await press(list, remove);
    await expect.poll(async () => (await columns())[1]).toContain('grid-template-columns');
    await press(list, add);
    await expect.poll(columns).toEqual(before);
  });
}

test('a stacked amount stays under its bar while it leaves', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoDocs(page, '/components/metrics/capacity-list');
  const list = example(page, 'Rows come and go');
  const seen = await list.evaluate(async (box) => {
    const row = box.querySelector('li')!;
    const place = () => {
      const from = row.getBoundingClientRect();
      const scale = from.width / row.offsetWidth;
      const track = row.querySelector('.track')!.getBoundingClientRect();
      const value = row.querySelector('.amount')!.getBoundingClientRect();
      return [(value.left - from.left) / scale, (value.top - track.bottom) / scale];
    };
    const places = [place()];
    [...box.querySelectorAll('button')].find((el) => el.textContent!.includes('Remove'))!.click();
    for (;;) {
      await new Promise(requestAnimationFrame);
      if (!row.isConnected) return places;
      places.push(place());
    }
  });
  expect(seen.length).toBeGreaterThan(2);
  for (const [left, top] of seen) {
    expect(left).toBeCloseTo(seen[0][0], 0);
    expect(top).toBeCloseTo(seen[0][1], 0);
  }
});

function legendMotion(chart: Locator) {
  return chart.evaluate(async (box) => {
    const entry = [...box.querySelectorAll('.entry')].at(-1) as HTMLElement;
    const faded = new Set<string>();
    const scaled = new Set<string>();
    [...box.querySelectorAll('button')].find((el) => el.textContent!.includes('Remove'))!.click();
    for (;;) {
      await new Promise(requestAnimationFrame);
      if (!entry.isConnected) return { faded: faded.size, scaled: scaled.size };
      for (const one of entry.getAnimations())
        for (const frame of (one.effect as KeyframeEffect).getKeyframes()) {
          faded.add(String(frame.opacity));
          scaled.add(String(frame.scale));
        }
    }
  });
}

test('a legend entry fades away with its series', async ({ page }) => {
  await gotoDocs(page, '/components/metrics/time-chart');
  const chart = example(page, 'Series come and go');
  const full = await legendMotion(chart);
  expect(full.faded).toBeGreaterThan(2);
  expect(full.scaled).toBeGreaterThan(2);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await gotoDocs(page, '/components/metrics/time-chart');
  const reduced = await legendMotion(chart);
  expect(reduced.faded).toBeGreaterThan(2);
  expect(reduced.scaled).toBe(1);
});

test('new log lines wait behind a button while someone reads', async ({ page }) => {
  await gotoDocs(page, '/components/data/log-viewer');
  const add = page.getByRole('button', { name: 'Add 5,000 lines' });
  const viewer = page.locator('.grid').filter({ has: add }).last();
  const log = viewer.getByRole('log');
  const latest = viewer.getByRole('button', { name: 'New lines' });
  const left = () => log.evaluate((el) => el.scrollHeight - el.clientHeight - el.scrollTop);
  await add.scrollIntoViewIfNeeded();
  await expect.poll(left).toBeLessThan(2);
  await log.hover();
  await page.mouse.wheel(0, -200);
  await expect.poll(left).toBeGreaterThan(100);
  await expect(latest).toHaveCount(0);
  const top = await log.evaluate((el) => el.scrollTop);
  await add.evaluate((el: HTMLElement) => el.click());
  await expect(latest).toBeVisible();
  expect(await log.evaluate((el) => el.scrollTop)).toBe(top);
  await latest.click();
  await expect.poll(left).toBeLessThan(2);
  await expect(latest).toHaveCount(0);
});

test('a ring keeps its number in the middle', async ({ page }) => {
  await gotoDocs(page, '/components/metrics/ring');
  const off = await page.locator('[role="meter"]:has(> .center)').evaluateAll((dials) =>
    dials.map((dial) => {
      const middle = (el: Element) => {
        const box = el.getBoundingClientRect();
        return [box.left + box.width / 2, box.top + box.height / 2];
      };
      const [dialX, dialY] = middle(dial);
      return [...dial.children].map((child) => {
        const [x, y] = middle(child);
        return Math.max(Math.abs(x - dialX), Math.abs(y - dialY));
      });
    })
  );
  expect(off.length).toBeGreaterThan(5);
  expect(Math.max(...off.flat())).toBeLessThan(1);
});

test('chart and session rings are whole', async ({ page }) => {
  await gotoDocs(page, '/components/metrics/time-chart');
  const time = example(page, /^Lines$/).getByRole('slider');
  await time.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(time).toHaveCSS('outline', /2px/);
  await expect(time).toHaveCSS('outline-offset', '2px');
  await gotoDocs(page, at);
  await button(page, 'Shell').click();
  await tab(page, 'Shell 1').focus();
  await page.keyboard.press('Tab');
  const close = button(page, 'Close Shell 1');
  await expect(close).toBeFocused();
  await expect(close).toHaveCSS('outline-offset', '-2px');
  await page.keyboard.press('Shift+Tab');
  await expect(tab(page, 'Shell 1')).toHaveCSS('outline-offset', '2px');
  const room = await tab(page, 'Shell 1').evaluate((el) => {
    const list = el.closest('[role="tablist"]')!.getBoundingClientRect();
    const own = el.getBoundingClientRect();
    return [own.top - list.top, list.bottom - own.bottom];
  });
  for (const side of room) expect(Math.round(side)).toBeGreaterThanOrEqual(4);
});

test('corners in the console bar follow the console', async ({ page }) => {
  await gotoDocs(page, at);
  await button(page, 'Shell').click();
  const read = () =>
    live(page).evaluate((box) => {
      const radius = (el: Element) => {
        const style = getComputedStyle(el);
        const round = /^(round|superellipse\(1\))$/.test(
          style.getPropertyValue('corner-top-left-shape')
        );
        const scale = round ? 1 : Number(style.getPropertyValue('--corner-scale'));
        return parseFloat(style.borderTopLeftRadius) / scale;
      };
      const bar = box.querySelector('.bar')!;
      return {
        outer: radius(box),
        gap: parseFloat(getComputedStyle(bar).paddingTop),
        buttons: [...bar.querySelectorAll('.tools :is(.button, .trigger)')].map((el) => ({
          icon: !el.textContent!.trim(),
          corner: getComputedStyle(el).borderTopLeftRadius,
          at: radius(el)
        })),
        tabs: [...bar.querySelectorAll('.session')].map(radius),
        close: [...bar.querySelectorAll('.close')].map(radius)
      };
    });
  const corners = await read();
  expect(corners.gap).toBe(12);
  expect(corners.buttons.length).toBeGreaterThan(1);
  expect(corners.tabs).toHaveLength(2);
  expect(corners.outer).toBeCloseTo(12, 1);
  const most = Math.max(6, corners.outer - corners.gap);
  const wordy = (found: typeof corners) =>
    found.buttons.filter(({ icon }) => !icon).map(({ at }) => at);
  for (const { icon, corner } of corners.buttons) if (icon) expect(corner).toBe('50%');
  for (const inner of [...wordy(corners), ...corners.tabs]) expect(inner).toBeCloseTo(most, 1);
  for (const inner of corners.close) expect(inner).toBeCloseTo(Math.max(6, most - 4), 1);
  await live(page).evaluate((el) => el.style.setProperty('--radius-card', '10px'));
  const small = await read();
  for (const inner of [...wordy(small), ...small.tabs, ...small.close])
    expect(inner).toBeCloseTo(6, 1);
});

test('a picked point goes when its value does', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await gotoDocs(page, '/components/metrics/sparkline');
  const box = example(page, 'Interactive, fewer values');
  const spark = box.getByRole('slider');
  await spark.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(spark).toHaveAttribute('aria-valuenow', '8');
  await press(box, 'Show 4 days');
  await expect(spark).toHaveAttribute('aria-valuenow', '3');
  await expect(box.locator('.pick')).toHaveCount(0);
  await page.keyboard.press('ArrowLeft');
  await expect(spark).toHaveAttribute('aria-valuenow', '2');
  expect(errors).toEqual([]);
});

test('a tip leaves with the focus or the row it names', async ({ page }) => {
  await gotoDocs(page, '/components/metrics/metric-panel');
  const panel = example(page, 'Series come and go');
  const eye = panel.locator('tr[data-series="pod-2"] .eye');
  const tip = page.getByRole('tooltip').filter({ visible: true });
  await panel.locator('tr[data-series="pod-2"] button.who').focus();
  await page.keyboard.press('Tab');
  await expect(eye).toBeFocused();
  await expect(tip).toHaveText('Hide');
  await eye.evaluate((el: HTMLElement) => el.blur());
  await expect(tip).toHaveCount(0);
  await panel.locator('tr[data-series="pod-2"] button.who').focus();
  await page.keyboard.press('Tab');
  await expect(tip).toHaveText('Hide');
  await panel
    .getByRole('button', { name: 'Remove a pod' })
    .evaluate((el: HTMLElement) => el.click());
  await expect(eye).toHaveCount(0);
  await expect(tip).toHaveCount(0);
});

test('a panel forgets its pin when its numbers stop', async ({ page }) => {
  await gotoDocs(page, '/components/metrics/metric-panel');
  const panel = example(page, 'Numbers stop and return');
  const line = panel.locator('g[data-series="ok"]');
  await panel.locator('tr[data-series="missing"]').locator('button.who').click();
  await expect.poll(() => opacityOf(line)).toBeLessThan(0.4);
  await press(panel, 'Stop requests');
  await expect(panel.locator('table')).toHaveCount(0);
  await expect.poll(() => opacityOf(line)).toBe(1);
});

test('a search ends when its field goes', async ({ page }) => {
  await gotoDocs(page, '/components/metrics/metric-panel');
  const panel = example(page, 'Many series');
  const rows = panel.locator('tbody tr');
  const left = await rows.first().evaluate((el) => {
    const body = el.parentElement!;
    const field = body.closest('.series')!.querySelector('input')!;
    field.value = '7f9c-7';
    field.dispatchEvent(new Event('input', { bubbles: true }));
    return new Promise((done) => queueMicrotask(() => setTimeout(done))).then(
      () => document.querySelectorAll('tr[data-leaving]').length
    );
  });
  expect(left).toBe(0);
  await expect(rows).toHaveCount(1);
  await press(panel, 'Show 5 pods');
  await expect(panel.getByRole('textbox')).toHaveCount(0);
  await expect(rows).toHaveCount(5);
});

function rowLeaves(panel: Locator, id: string, name: string, time = 1200) {
  return panel.evaluate(
    async (box, [id, name, ms]) => {
      const row = box.querySelector<HTMLElement>(`tr[data-series="${id}"]`)!;
      const after = row.nextElementSibling;
      const button = [...box.querySelectorAll('button')].find(
        (el) => el.textContent!.trim() === name
      )!;
      const seen = {
        fades: new Set<string>(),
        scales: new Set<string>(),
        cells: [] as number[][],
        after: new Set<number>(),
        below: new Set<number>()
      };
      const read = () => {
        if (row.isConnected) {
          for (const one of row.getAnimations())
            for (const frame of (one.effect as KeyframeEffect).getKeyframes()) {
              if (frame.opacity !== undefined) seen.fades.add(String(frame.opacity));
              if (frame.scale !== undefined) seen.scales.add(String(frame.scale));
            }
          const from = row.getBoundingClientRect();
          const scale = from.width / row.offsetWidth;
          seen.cells.push(
            [...row.children]
              .map((cell) => cell.getBoundingClientRect())
              .filter((cell) => cell.width)
              .map((cell) => (cell.left - from.left) / scale)
          );
        }
        if (after) seen.after.add(Math.round(after.getBoundingClientRect().top));
        seen.below.add(Math.round(button.getBoundingClientRect().top + scrollY));
      };
      read();
      button.click();
      const until = performance.now() + ms;
      while (performance.now() < until) {
        await new Promise((painted) => requestAnimationFrame(() => setTimeout(painted)));
        read();
      }
      return {
        fades: seen.fades.size,
        scales: seen.scales.size,
        cells: seen.cells,
        after: seen.after.size,
        below: seen.below.size
      };
    },
    [id, name, time] as const
  );
}

for (const [where, id, name] of [
  ['first', 'pod-0', 'Remove the first'],
  ['last', 'pod-2', 'Remove a pod']
] as const) {
  test(`the ${where} table row leaves on its columns and the panel follows`, async ({ page }) => {
    await gotoDocs(page, '/components/metrics/metric-panel?tempo=2');
    const panel = example(page, 'Series come and go');
    await expect(panel.locator('.plot > svg')).toBeVisible();
    await panel.scrollIntoViewIfNeeded();
    const full = await slowly(page, () => rowLeaves(panel, id, name, 3600));
    expect(full.fades).toBeGreaterThan(2);
    expect(full.below).toBeGreaterThan(2);
    if (where === 'first') expect(full.after).toBeGreaterThan(2);
    expect(full.cells.length).toBeGreaterThan(1);
    for (const cells of full.cells)
      cells.forEach((left, at) => expect(Math.abs(left - full.cells[0][at])).toBeLessThan(1));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await gotoDocs(page, '/components/metrics/metric-panel');
    await expect(panel.locator('.plot > svg')).toBeVisible();
    await panel.scrollIntoViewIfNeeded();
    const reduced = await rowLeaves(panel, id, name);
    expect(reduced.fades).toBeGreaterThan(2);
    expect(reduced.scales).toBe(0);
    expect(reduced.below).toBeLessThanOrEqual(2);
    expect(reduced.after).toBeLessThanOrEqual(2);
  });
}

test('a table row that returns while it leaves is a table row again', async ({ page }) => {
  await gotoDocs(page, '/components/metrics/metric-panel');
  const panel = example(page, 'Series come and go');
  const row = (await panel.locator('tr[data-series="pod-2"]').elementHandle())!;
  const read = () =>
    row.evaluate((el) => {
      const node = el as HTMLElement;
      return [node.isConnected, node.style.cssText, getComputedStyle(node).display];
    });
  for (let turn = 0; turn < 2; turn++) {
    const midway = await panel.evaluate(async (box) => {
      const find = (name: string) =>
        [...box.querySelectorAll('button')].find((el) => el.textContent!.trim() === name)!;
      const frame = () => new Promise(requestAnimationFrame);
      const node = box.querySelector<HTMLElement>('tr[data-series="pod-2"]')!;
      find('Remove a pod').click();
      await frame();
      await frame();
      const { display } = node.style;
      find('Add a pod').click();
      return display;
    });
    expect(midway).toBe('grid');
    await expect.poll(read).toEqual([true, '', 'table-row']);
  }
});

function switchesTo(panel: Locator, names: string[]) {
  return panel.evaluate(async (box, names) => {
    const fades = new Map<string, Set<string>>();
    const moves = new Set<string>();
    const heights = new Set<number>();
    const loose = [] as string[];
    const views = { '.drawn': 'chart', '.ranked': 'list' };
    const read = () => {
      heights.add(Math.round(box.querySelector('.stack')!.getBoundingClientRect().height));
      for (const [selector, name] of Object.entries(views))
        for (const el of box.querySelectorAll<HTMLElement>(selector)) {
          if (el.style.position === 'absolute' && !el.inert) loose.push(name);
          for (const one of el.getAnimations())
            for (const frame of (one.effect as KeyframeEffect).getKeyframes()) {
              const key = `${name} ${el.inert ? 'out' : 'in'}`;
              if (!fades.has(key)) fades.set(key, new Set());
              fades.get(key)!.add(String(frame.opacity));
              for (const move of ['transform', 'scale', 'translate', 'height'])
                if (frame[move] !== undefined) moves.add(move);
            }
        }
      for (const one of box.querySelector('.stack')!.getAnimations())
        for (const frame of (one.effect as KeyframeEffect).getKeyframes())
          if (frame.height !== undefined) moves.add('height');
    };
    for (const name of names) {
      box.querySelector<HTMLElement>(`[role="radio"][aria-label="${name}"]`)!.click();
      await new Promise((painted) => requestAnimationFrame(() => setTimeout(painted)));
      read();
    }
    const until = performance.now() + 900;
    while (performance.now() < until) {
      await new Promise((painted) => requestAnimationFrame(() => setTimeout(painted)));
      read();
    }
    return {
      fades: Object.fromEntries([...fades].map(([key, set]) => [key, set.size])),
      moves: [...moves],
      heights: heights.size,
      loose,
      charts: box.querySelectorAll('.drawn').length,
      lists: box.querySelectorAll('.ranked').length,
      tables: box.querySelectorAll('table').length,
      left: box.querySelector<HTMLElement>('.drawn, .ranked')!.style.position,
      opacity: getComputedStyle(box.querySelector('.drawn, .ranked')!).opacity
    };
  }, names);
}

test('the chart and the top list fade into each other', async ({ page }) => {
  for (const reduced of [false, true]) {
    await page.emulateMedia({ reducedMotion: reduced ? 'reduce' : 'no-preference' });
    await gotoDocs(page, '/components/metrics/metric-panel');
    const panel = example(page, 'Series come and go');
    await expect(panel.locator('.plot > svg')).toBeVisible();
    const there = await switchesTo(panel, ['Top list']);
    expect(there.fades['chart out']).toBeGreaterThan(2);
    expect(there.fades['list in']).toBeGreaterThan(2);
    expect(there).toMatchObject({ loose: [], charts: 0, lists: 1, tables: 0, opacity: '1' });
    const back = await switchesTo(panel, ['Lines']);
    expect(back.fades['list out']).toBeGreaterThan(2);
    expect(back.fades['chart in']).toBeGreaterThan(2);
    expect(back).toMatchObject({ loose: [], charts: 1, lists: 0, tables: 1, opacity: '1' });
    for (const each of [there, back]) {
      if (reduced) {
        expect(each.moves).toEqual([]);
        expect(each.heights).toBeLessThanOrEqual(2);
      } else {
        expect(each.moves).toEqual(['height']);
        expect(each.heights).toBeGreaterThan(2);
      }
    }
    const twice = await switchesTo(panel, ['Top list', 'Areas', 'Top list', 'Lines']);
    expect(twice).toMatchObject({
      loose: [],
      charts: 1,
      lists: 0,
      tables: 1,
      left: '',
      opacity: '1'
    });
  }
});

test('bars jump to new numbers with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const path of ['metrics/top-list', 'metrics/capacity-list', 'metrics/ring']) {
    await gotoDocs(page, `/components/${path}`);
    const moving = page.locator(path === 'metrics/ring' ? '.arc' : '.fill').first();
    await expect(moving).not.toHaveCSS('transition-property', /clip-path|dashoffset|transform/);
  }
});

test('arrow keys pass over a session that is closing', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await gotoDocs(page, at);
  await button(page, 'Shell').click();
  await button(page, 'Shell').click();
  await tab(page, 'Shell 1').waitFor();
  const chosen = await live(page).evaluate(async (box) => {
    const tabs = () => [...box.querySelectorAll<HTMLElement>('[role="tab"]')];
    box.querySelector<HTMLElement>('[aria-label="Close Shell 1"]')!.click();
    await new Promise((done) => setTimeout(done));
    const leaving = box.querySelectorAll('.session[data-leaving]').length;
    const last = tabs().at(-1)!;
    last.focus();
    last.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    return { leaving, focused: document.activeElement!.textContent!.trim() };
  });
  expect(chosen).toEqual({ leaving: 1, focused: 'Logs' });
  await expect(tab(page, 'Logs')).toHaveAttribute('aria-selected', 'true');
  expect(errors).toEqual([]);
});

test('the paused notice keeps its button corner inside its own', async ({ page }) => {
  await gotoDocs(page, at);
  await button(page, 'Pause logs').click();
  const corners = await button(page, 'Resume').evaluate((el) => {
    const radius = (node: Element) => {
      const style = getComputedStyle(node);
      const round = /^(round|superellipse\(1\))$/.test(
        style.getPropertyValue('corner-top-left-shape')
      );
      const scale = round ? 1 : Number(style.getPropertyValue('--corner-scale'));
      return parseFloat(style.borderTopLeftRadius) / scale;
    };
    const notice = el.closest('.notice')!;
    return [radius(el), radius(notice) - parseFloat(getComputedStyle(notice).paddingRight)];
  });
  expect(corners[0]).toBeCloseTo(Math.max(6, corners[1]), 1);
});
