import { expect, type Locator, type Page } from '@playwright/test';
import { everyMode, gotoDocs, isNarrow, test } from '../e2e/helpers';

const topBar = '/components/shell/top-bar';
const framed = [topBar, '/components/forms/button', '/components/forms/segmented-control'];

function shape(el: Element) {
  const probe = document.createElement('i');
  probe.style.cssText = 'position:absolute;width:calc(1000px * var(--corner-scale))';
  document.body.append(probe);
  const surface = probe.getBoundingClientRect().width / 1000;
  probe.remove();
  const { left, right, top, bottom, width, height } = el.getBoundingClientRect();
  const style = getComputedStyle(el);
  const capsule = /^(round|superellipse\(1\))$/.test(
    style.getPropertyValue('corner-top-left-shape')
  );
  const scale = capsule ? 1 : surface;
  return {
    left,
    right,
    top,
    bottom,
    width,
    height,
    middle: (top + bottom) / 2,
    pad: parseFloat(style.paddingLeft),
    radius: parseFloat(style.borderBottomLeftRadius) / scale,
    topRadius: parseFloat(style.borderTopLeftRadius) / scale
  };
}

const measure = (target: Locator) => target.evaluate(shape);
const circles = (target: Locator) =>
  target.evaluate((el) => {
    const { borderTopLeftRadius: radius } = getComputedStyle(el);
    const half = (el as HTMLElement).offsetWidth / 2;
    return radius.endsWith('%') ? parseFloat(radius) === 50 : parseFloat(radius) >= half;
  });
const preview = (page: Page) => page.locator('main .frame-box').first();

test(
  'controls in the top bar share one size, one line and the corner',
  everyMode,
  async ({ warmPage: page }) => {
    await gotoDocs(page, topBar);
    const bar = page.locator('main .topbar').first();
    const outer = await measure(bar);
    const parts = await bar.locator('.topbar-btn, .topbar-org-avatar').all();
    expect(parts).toHaveLength(3);
    expect(outer.radius).toBeGreaterThan(0);
    for (const target of parts) {
      const part = await measure(target);
      expect(part.width).toBeCloseTo(32, 1);
      expect(part.height).toBeCloseTo(32, 1);
      expect(Math.abs(part.middle - outer.middle)).toBeLessThanOrEqual(0.5);
      if (await target.evaluate((el) => el.localName === 'button'))
        expect(await circles(target)).toBe(true);
      else expect(part.radius).toBeCloseTo(outer.radius - outer.pad, 1);
    }
  }
);

test(
  'the bar floats on the page gutter and stays put while the page scrolls',
  everyMode,
  async ({ warmPage: page }) => {
    await gotoDocs(page, '/components/shell/app-frame');
    const bar = page.locator('.frame:has(nav[aria-label="Bar frame example"]) .topbar');
    const sides = () =>
      bar.evaluate((el) => {
        const content = el.closest('.content')!;
        const [inner, outer] = [el.getBoundingClientRect(), content.getBoundingClientRect()];
        const scale = inner.width / (el as HTMLElement).offsetWidth;
        return {
          left: Math.round((inner.left - outer.left) / scale),
          right: Math.round((outer.right - inner.right) / scale),
          top: Math.round((inner.top - outer.top) / scale),
          gutter: parseFloat(getComputedStyle(content.querySelector('.frame')!).paddingLeft)
        };
      });
    const before = await sides();
    expect(before.left).toBe(before.gutter);
    expect(before.right).toBe(before.left);
    expect(before.left % 4).toBe(0);
    expect(before.top).toBe(8);
    await bar.evaluate((el) => el.closest('.content')!.scrollTo(0, 120));
    expect(await sides()).toEqual(before);
  }
);

test('an attached bar is round only inside the window', everyMode, async ({ warmPage: page }) => {
  await gotoDocs(page, topBar);
  const bar = await measure(page.locator('main .topbar--attached'));
  expect(bar.topRadius).toBe(0);
  expect(bar.radius).toBeGreaterThan(0);
});

for (const path of framed) {
  test(`the preview frame nests on ${path}`, everyMode, async ({ warmPage: page }) => {
    await gotoDocs(page, path);
    const box = preview(page);
    const frame = await measure(box);
    const control = await measure(box.locator('.switch'));
    const panel = await measure(box.locator('> .view'));
    const copy = await measure(box.getByRole('button', { name: /^Copy code/ }));

    expect(frame.pad).toBe(isNarrow(page) ? 0 : 8);
    expect(panel.top - control.bottom).toBeCloseTo(8, 1);
    expect(control.left - frame.left).toBeCloseTo(isNarrow(page) ? 0 : frame.pad + 8, 1);
    expect(control.top - frame.top).toBeCloseTo(frame.pad, 1);
    expect(panel.left - frame.left).toBeCloseTo(isNarrow(page) ? -16 : frame.pad, 1);
    expect(panel.left - frame.left).toBeCloseTo(frame.right - panel.right, 1);
    expect(frame.bottom - panel.bottom).toBeCloseTo(frame.pad, 1);
    expect(copy.height).toBeCloseTo(control.height, 1);
    expect(Math.abs(copy.middle - control.middle)).toBeLessThanOrEqual(0.5);
    expect(frame.right - copy.right).toBeCloseTo(control.left - frame.left, 1);
    expect(panel.radius).toBeCloseTo(frame.radius - frame.pad, 1);
    if (!isNarrow(page)) {
      const reach = control.radius * (1 - Math.SQRT1_2);
      const [x, y] = [control.left - frame.left + reach, control.top - frame.top + reach];
      const out = Math.hypot(Math.max(0, frame.radius - x), Math.max(0, frame.radius - y));
      expect(frame.radius - out).toBeGreaterThanOrEqual(4);
    }
  });
}

test('preview content sits in the middle', everyMode, async ({ warmPage: page }) => {
  await gotoDocs(page, topBar);
  const panel = await measure(preview(page).locator('> .view'));
  const bar = await measure(preview(page).locator('.topbar'));
  expect(Math.abs(bar.middle - panel.middle)).toBeLessThanOrEqual(0.5);
  expect(bar.left - panel.left).toBeCloseTo(panel.right - bar.right, 1);
});

test(
  'good and bad examples have a word, an icon and a reason',
  everyMode,
  async ({ warmPage: page }) => {
    await gotoDocs(page, topBar);
    const lines = page.locator('main .verdict .why');
    await expect(lines).toHaveCount(2);
    for (const [index, word] of ['Do', "Don't"].entries()) {
      const line = lines.nth(index);
      await expect(line.locator('strong')).toHaveText(word);
      await expect(line.locator('strong svg')).toBeVisible();
      expect((await line.locator('span').innerText()).length).toBeGreaterThan(10);
    }
    const [first, second] = [await measure(lines.nth(0)), await measure(lines.nth(1))];
    if (isNarrow(page)) expect(second.top).toBeGreaterThan(first.bottom);
    else expect(second.top).toBeCloseTo(first.top, 1);
  }
);

test('switching to code moves nothing above the panel', everyMode, async ({ warmPage: page }) => {
  await gotoDocs(page, topBar);
  const box = preview(page);
  const read = async () => {
    const at = [box.locator('.switch'), box.getByRole('button', { name: /^Copy code/ }), box];
    return (await Promise.all(at.map(measure))).map(({ left, top, width }) => ({
      left,
      top,
      width
    }));
  };
  const before = await read();
  await box.getByRole('button', { name: /^Show code/ }).click();
  await expect(box.locator('.layer.source')).toBeVisible();
  expect(await read()).toEqual(before);
});

const switchers = [
  { path: '/components/navigation/tabs', track: '.tabs[data-switcher]', thumb: '.ink' },
  { path: '/components/forms/segmented-control', track: '.seg', thumb: '.thumb' },
  { path: topBar, track: '.frame-box .switch', thumb: '.thumb' }
];

for (const { path, track, thumb } of switchers) {
  test(`the thumb nests in its track: ${track}`, everyMode, async ({ warmPage: page }) => {
    await gotoDocs(page, path);
    const all = await page.locator(`main ${track}:visible`).all();
    expect(all.length).toBeGreaterThan(0);
    for (const target of all) {
      const mark = target.locator(thumb);
      if ((await mark.evaluate((el) => getComputedStyle(el).opacity)) === '0') continue;
      const outer = await measure(target);
      const inner = await measure(mark);
      const inset = inner.top - outer.top;
      expect([2, 4]).toContain(Math.round(inset));
      expect(outer.bottom - inner.bottom).toBeCloseTo(inset, 0);
      expect(outer.radius / outer.height).toBeGreaterThan(0.4);
      expect(inner.radius).toBeCloseTo(outer.radius - inset, 0);
      const sides = [inner.left - outer.left, outer.right - inner.right];
      expect(Math.min(...sides)).toBeGreaterThanOrEqual(inset - 0.5);
    }
  });
}

test('a tab bar fades where it goes on and shows the picked tab', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoDocs(page, '/components/navigation/tabs');
  const list = page.getByRole('tablist', { name: 'Project, pill' });
  const read = () =>
    list.evaluate((el) => {
      const track = el.querySelector('.track')!;
      const button = el.querySelector('.nudge--end')!.getBoundingClientRect();
      const ink = el.querySelector('.ink')!.getBoundingClientRect();
      const picked = el.querySelector('[aria-selected="true"]')!.getBoundingClientRect();
      const box = track.getBoundingClientRect();
      const { left, right } = picked;
      return {
        before: track.scrollLeft > 1,
        after: track.scrollLeft + track.clientWidth < track.scrollWidth - 1,
        mask: getComputedStyle(track).maskImage,
        square: Math.round(button.width - button.height),
        thumb: Math.round(button.height - ink.height),
        inside: left >= box.left && right <= box.right + 0.5,
        gap: Math.round(box.right - right)
      };
    });
  const start = await read();
  expect(start.after).toBe(true);
  expect(start.before).toBe(false);
  expect(start.mask).toContain('to right');
  expect(start.square).toBe(0);
  expect(start.thumb).toBe(0);
  const last = list.getByRole('tab').last();
  await last.evaluate((el: HTMLElement) => el.click());
  await expect.poll(async () => (await read()).after).toBe(false);
  await expect.poll(async () => (await read()).gap).toBe(4);
  const end = await read();
  expect(end.inside).toBe(true);
  expect(end.before).toBe(true);
  expect(end.mask).toContain('to left');
});

const specimen = (page: Page, name: string) =>
  page
    .locator('figure[data-specimen]')
    .filter({ has: page.getByText(name, { exact: true }) })
    .first();

const token = (page: Page, value: string) =>
  page.evaluate((value) => {
    const probe = document.createElement('i');
    probe.style.cssText = `position:absolute;color:${value};font-weight:${value}`;
    document.body.append(probe);
    const { color, fontWeight } = getComputedStyle(probe);
    probe.remove();
    return { color, weight: fontWeight };
  }, value);

test("latency bars have main's bar, gaps and type", everyMode, async ({ warmPage: page }) => {
  await gotoDocs(page, '/components/metrics/latency-bars');
  const bars = specimen(page, 'Slow, long tail and fast').locator('.latency');
  const track = bars.locator('.track').first();
  await expect(track).toHaveCSS('height', '6px');
  await expect(track).toHaveCSS('background-color', (await token(page, 'var(--bg-active)')).color);
  await expect(track).toHaveCSS('border-top-left-radius', '999px');
  await expect(bars.locator('.row').first()).toHaveCSS('row-gap', '8px');
  await expect(bars.locator('.rows')).toHaveCSS('row-gap', '16px');
  const name = bars.locator('.name').first();
  await expect(name).toHaveCSS('font-family', /^Allo/);
  await expect(name).toHaveCSS('font-size', '13px');
  await expect(name).toHaveCSS('line-height', '18px');
  await expect(name).toHaveCSS(
    'font-weight',
    await bars.evaluate((el) => getComputedStyle(el).fontWeight)
  );
  const values = bars.locator('.values').first();
  await expect(values).toHaveCSS('font-family', /^Allo/);
  await expect(values).toHaveCSS('font-size', '11px');
  await expect(values).toHaveCSS('line-height', '14px');
  await expect(values).toHaveCSS('column-gap', '16px');
  await expect(values).toHaveCSS('color', (await token(page, 'var(--text-muted)')).color);
  const figure = values.locator('b').first();
  await expect(figure).toHaveCSS(
    'font-weight',
    (await token(page, 'var(--weight-semibold)')).weight
  );
  await expect(figure).toHaveCSS('color', (await token(page, 'var(--text-default)')).color);
  await expect(bars.locator('.tick').first()).toHaveCSS('font-size', '11px');
  await expect(bars.locator('.legend li').first()).toHaveCSS('font-size', '12px');
});

test('latency bars keep their colour bands', everyMode, async ({ warmPage: page }) => {
  await gotoDocs(page, '/components/metrics/latency-bars');
  const bars = specimen(page, 'Slow, long tail and fast').locator('.latency');
  const bands = [];
  for (const step of [1, 2, 3, 4]) bands.push((await token(page, `var(--latency-${step})`)).color);
  expect(new Set(bands).size).toBe(4);
  const read = await bars.evaluate((el) => {
    const track = el.querySelector('.track')!;
    const box = track.getBoundingClientRect();
    const parts = [...track.querySelectorAll('.band')].map((band) => {
      const { left, right } = band.getBoundingClientRect();
      return { left, right, fill: getComputedStyle(band).backgroundColor };
    });
    return {
      fills: parts.map(({ fill }) => fill),
      swatches: [...el.querySelectorAll('.swatch')].map(
        (swatch) => getComputedStyle(swatch).backgroundColor
      ),
      joins: parts.slice(1).map((part, at) => part.left - parts[at].right),
      starts: parts[0].left - box.left,
      inside: parts.every((part) => part.right <= box.right + 0.5),
      wide: el.scrollWidth - el.clientWidth
    };
  });
  expect(read.fills).toEqual(bands);
  expect(read.swatches).toEqual(bands);
  for (const fill of read.fills) {
    const [r, g, b] = fill.match(/[\d.]+/g)!.map(Number);
    expect(Math.max(r, g, b) - Math.min(r, g, b)).toBeGreaterThan(60);
  }
  for (const join of read.joins) {
    expect(join).toBeGreaterThanOrEqual(0);
    expect(join).toBeLessThanOrEqual(1.5);
  }
  expect(Math.abs(read.starts)).toBeLessThanOrEqual(0.5);
  expect(read.inside).toBe(true);
  expect(read.wide).toBeLessThanOrEqual(0);
});

test("a severity meter has main's bars and type", everyMode, async ({ warmPage: page }) => {
  await gotoDocs(page, '/components/metrics/severity-meter');
  const meter = (name: string) => specimen(page, name).locator('.severity').first();
  const critical = meter('critical');
  const sizes = await critical.evaluate((el) =>
    [...el.querySelectorAll('.bar')].map((bar) => {
      const { width, height } = bar.getBoundingClientRect();
      return [Math.round(width * 10) / 10, Math.round(height * 10) / 10];
    })
  );
  expect(sizes).toEqual([
    [3, 4],
    [3, 6],
    [3, 8],
    [3, 10]
  ]);
  await expect(critical.locator('.bars')).toHaveCSS('height', '10px');
  await expect(critical.locator('.bars')).toHaveCSS('column-gap', '2px');
  await expect(critical).toHaveCSS('column-gap', '8px');
  const label = critical.locator('.label');
  await expect(label).toHaveCSS('font-family', /^Allo/);
  await expect(label).toHaveCSS('font-size', '13px');
  await expect(label).toHaveCSS('font-weight', (await token(page, 'var(--weight-medium)')).weight);
  await expect(label).toHaveCSS('color', (await token(page, 'var(--status-error)')).color);
  expect((await label.boundingBox())!.height).toBeLessThan(12);
  expect((await critical.boundingBox())!.height).toBeCloseTo(10, 0);
  const regular = await page.evaluate(() => getComputedStyle(document.body).fontWeight);
  await expect(meter('high').locator('.label')).toHaveCSS('font-weight', regular);
  const muted = (await token(page, 'var(--text-muted)')).color;
  await expect(meter('medium').locator('.label')).toHaveCSS('color', muted);
  await expect(meter('low').locator('.label')).toHaveCSS('color', muted);
  const lit = (target: Locator) =>
    target.evaluate((el) =>
      [...el.querySelectorAll('.bar--on')].map(
        (bar) => getComputedStyle(bar, '::after').backgroundColor
      )
    );
  const error = (await token(page, 'var(--status-error-solid)')).color;
  const warning = (await token(page, 'var(--status-warning-solid)')).color;
  const off = (await token(page, 'var(--border-strong)')).color;
  expect(await lit(critical)).toEqual([error, error, error, error]);
  expect(await lit(meter('medium'))).toEqual([warning, warning]);
  expect(await lit(meter('Quiet'))).toEqual([off, off, off]);
  await expect(critical.locator('.bar').first()).toHaveCSS('background-color', off);
});

test("a ring has main's size, stroke, track and type", everyMode, async ({ warmPage: page }) => {
  await gotoDocs(page, '/components/metrics/ring');
  const ring = specimen(page, 'Neutral').locator('.gauge').first();
  const dial = (await ring.locator('div.dial').boundingBox())!;
  expect([dial.width, dial.height]).toEqual([48, 48]);
  const groove = ring.locator('circle.groove');
  await expect(groove).toHaveCSS('stroke-width', '4px');
  await expect(groove).toHaveCSS('stroke', (await token(page, 'var(--bg-active)')).color);
  const arc = ring.locator('circle.arc');
  await expect(arc).toHaveCSS('stroke-width', '4px');
  await expect(arc).toHaveCSS('stroke-linecap', 'round');
  await expect(arc).toHaveCSS('stroke', (await token(page, 'var(--neutral-8)')).color);
  await expect(ring).toHaveCSS('column-gap', '12px');
  const center = ring.locator('.center');
  await expect(center).toHaveCSS('font-family', /^Allo/);
  await expect(center).toHaveCSS('font-size', '13px');
  await expect(center).toHaveCSS(
    'font-weight',
    (await token(page, 'var(--weight-semibold)')).weight
  );
  await expect(center).toHaveCSS('letter-spacing', '-0.13px');
  await expect(center.locator('.unit')).toHaveCSS('font-size', '8.06px');
  await expect(center.locator('.unit')).toHaveCSS(
    'color',
    (await token(page, 'var(--text-muted)')).color
  );
  const label = ring.locator('.label');
  await expect(label).toHaveCSS('font-size', '14px');
  await expect(label).toHaveCSS('font-weight', (await token(page, 'var(--weight-medium)')).weight);
  expect((await label.boundingBox())!.height).toBeLessThan(12);
  const full = specimen(page, 'Accent').locator('.gauge').first();
  await expect(full.locator('.caption')).toHaveCSS('row-gap', '6px');
  await expect(full.locator('.detail')).toHaveCSS('font-size', '13px');
  await expect(full.locator('.detail')).toHaveCSS(
    'color',
    (await token(page, 'var(--text-muted)')).color
  );
  const sizes = await specimen(page, 'Sizes').evaluate((el) =>
    [...el.querySelectorAll('.gauge')].map((gauge) => [
      gauge.querySelector('div.dial')!.getBoundingClientRect().width,
      getComputedStyle(gauge.querySelector('.groove')!).strokeWidth,
      gauge.querySelector('.center')
        ? getComputedStyle(gauge.querySelector('.center')!).fontSize
        : ''
    ])
  );
  expect(sizes).toEqual([
    [24, '3px', ''],
    [32, '3px', ''],
    [48, '4px', '13px'],
    [64, '6px', '17px'],
    [80, '7px', '22px']
  ]);
});
