import { expect, type Locator, type Page } from '@playwright/test';
import { everyMode, expectNoOverflow, gotoDocs, test } from '../e2e/helpers';

const SHEET = '/components/activity/island-sheet';
const GLYPHS = ['lucide-trash-2', 'lucide-trash2', 'lucide-x', 'lucide-circle-x'];

const settled = (page: Page) =>
  expect
    .poll(() =>
      page.evaluate(
        () =>
          document
            .getAnimations()
            .filter(
              ({ playState, effect }) =>
                playState === 'running' && effect?.getTiming().iterations !== Infinity
            ).length
      )
    )
    .toBe(0);

function readCards(cards: Locator) {
  return cards.evaluateAll((all, glyphs) => {
    const box = (el: Element) => el.getBoundingClientRect();
    return all.map((card) => {
      const shell = box(card.closest('[role="dialog"]')!);
      const inner = box(card);
      const parts = [...card.children].map(box);
      const [head, , foot] = card.children;
      const name = box(head.children[0]);
      const badge = card.querySelector('.sb')!;
      const label = badge.textContent!.trim();
      const stats = [...card.querySelectorAll('[data-metrics] > *')];
      const grid = getComputedStyle(card.querySelector('[data-metrics]')!);
      const base = (el: Element) => {
        const mark = document.createElement('span');
        mark.style.cssText = 'display:inline-block;width:0;height:0';
        el.append(mark);
        const { bottom } = box(mark);
        mark.remove();
        return bottom;
      };
      return {
        dots: card.querySelectorAll('.sb').length,
        said: card.textContent!.split(label).length - 1,
        toName: box(badge).left - name.right,
        middle: Math.abs((box(badge).top + box(badge).bottom) / 2 - (name.top + name.bottom) / 2),
        padding: [
          parts[0].top - shell.top,
          shell.bottom - parts.at(-1)!.bottom,
          inner.left - shell.left,
          shell.right - inner.right
        ],
        ends: [
          box(foot.children[0]).left - inner.left,
          inner.right - box(foot.lastElementChild!).right
        ],
        sections: parts.slice(1).map((part, i) => part.top - parts[i].bottom),
        columns: grid.gridTemplateColumns.split(' ').map(parseFloat),
        gap: parseFloat(grid.columnGap),
        tabular: stats.every(
          (stat) =>
            getComputedStyle(stat.querySelector('.value')!).fontVariantNumeric === 'tabular-nums'
        ),
        baselines: stats.flatMap((stat) =>
          [...stat.querySelectorAll('.value > :last-child, .value:not(:has(*)), .unit')].map(base)
        ),
        labels: stats.map((stat) => box(stat.querySelector('.label')!).top),
        overflow: stats.filter((stat) => stat.scrollWidth > stat.clientWidth).length,
        bare: glyphs.filter((glyph) =>
          [...card.querySelectorAll(`.${glyph}`)].some((el) => !el.closest('[role="menu"]'))
        )
      };
    });
  }, GLYPHS);
}

function check(cards: Awaited<ReturnType<typeof readCards>>) {
  expect(cards.length).toBeGreaterThan(0);
  for (const card of cards) {
    expect(card.dots).toBe(1);
    expect(card.said).toBe(1);
    expect(card.toName).toBeCloseTo(8, 0);
    expect(card.middle).toBeLessThanOrEqual(1);
    const [top, bottom, left, right] = card.padding;
    for (const side of [top, right]) expect(side).toBeCloseTo(left, 0);
    expect(bottom).toBeGreaterThanOrEqual(left - 0.5);
    for (const end of card.ends) expect(end).toBeCloseTo(0, 0);
    for (const gap of card.sections) expect(gap).toBeCloseTo(card.sections[0], 0);
    for (const size of [...card.columns, card.gap]) expect(size % 4).toBe(0);
    expect(new Set(card.columns).size).toBe(1);
    expect(card.tabular).toBe(true);
    expect(Math.max(...card.baselines) - Math.min(...card.baselines)).toBeLessThanOrEqual(0.5);
    expect(Math.max(...card.labels) - Math.min(...card.labels)).toBeLessThanOrEqual(0.5);
    expect(card.overflow).toBe(0);
    expect(card.bare).toEqual([]);
  }
}

test('an instance card reads as one tidy block', everyMode, async ({ page }) => {
  await gotoDocs(page, SHEET);
  await settled(page);
  const cards = await readCards(page.locator('main [data-resource-card]'));
  check(cards);
  for (const { padding, sections } of cards) {
    expect(padding[0]).toBeCloseTo(16, 0);
    for (const gap of sections) expect(gap).toBeCloseTo(12, 0);
  }
  await expectNoOverflow(page);
});

test('a pod in the app screen follows the same card', everyMode, async ({ page }) => {
  await gotoDocs(page, '/screens/app');
  await page.getByRole('list', { name: 'Pods' }).getByRole('button').first().click();
  await expect(page.locator('main [data-resource-card]')).toBeVisible();
  await settled(page);
  check(await readCards(page.locator('main [data-resource-card]')));
});

test('delete waits in the actions menu', async ({ page }) => {
  await gotoDocs(page, '/screens/app');
  await page.getByRole('list', { name: 'Pods' }).getByRole('button').first().click();
  const card = page.locator('main [data-resource-card]');
  await expect(page.getByRole('menuitem', { name: 'Delete pod' })).toBeHidden();
  await card.getByRole('button', { name: /^Actions for/ }).click();
  await expect(page.getByRole('menuitem', { name: 'Copy pod name' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menuitem', { name: 'Delete pod' })).toBeHidden();
  await expect(card).toBeVisible();
  await card.getByRole('button', { name: /^Actions for/ }).click();
  await page.getByRole('menuitem', { name: 'Delete pod' }).click();
  await expect(card).toHaveCount(0);
});

for (const path of ['/components/jobs/job-card'])
  test(
    `job cards put one status badge over the time, inside the inset, on ${path}`,
    everyMode,
    async ({ page }) => {
      await gotoDocs(page, path);
      await settled(page);
      const cards = await page.getByRole('article').evaluateAll((all) =>
        all.map((card) => {
          const box = (el: Element) => el.getBoundingClientRect();
          const at = box(card);
          const time = card.querySelector('.last > .status ~ *');
          const badges = [...card.querySelectorAll('.sb')].map(box);
          const shown = [...card.children].map(box);
          return {
            badges: badges.length,
            overTime: time ? badges.map((badge) => box(time).top - badge.bottom) : [],
            left: Math.min(...shown.map(({ left }) => left)) - at.left,
            right: at.right - Math.max(...shown.map(({ right }) => right)),
            spill: shown.some(({ right, bottom }) => right > at.right || bottom > at.bottom),
            bare: card.querySelectorAll('.lucide-trash-2, .lucide-trash2, .lucide-x').length
          };
        })
      );
      expect(cards.length).toBeGreaterThan(0);
      for (const card of cards) {
        expect(card.badges).toBeLessThanOrEqual(1);
        for (const gap of card.overTime) expect(gap).toBeCloseTo(4, 0);
        expect(card.left).toBeCloseTo(16, 0);
        expect(card.right).toBeCloseTo(16, 0);
        expect(card.spill).toBe(false);
        expect(card.bare).toBe(0);
      }
    }
  );

test('job rows say their status by the name on /screens/jobs', everyMode, async ({ page }) => {
  await gotoDocs(page, '/screens/jobs');
  await settled(page);
  const rows = await page.locator('main [data-lift=row]').evaluateAll((all) =>
    all.map((row) => {
      const box = (el: Element) => el.getBoundingClientRect();
      const at = box(row);
      const name = box(row.querySelector('.title')!);
      const badges = [...row.querySelectorAll('.sb')].map(box);
      const shown = [...row.querySelectorAll('.content, .end')].map(box);
      return {
        badges: badges.length,
        toName: badges.map((badge) => badge.left - name.right),
        left: Math.min(...shown.map(({ left }) => left)) - at.left,
        right: at.right - Math.max(...shown.map(({ right }) => right)),
        spill: shown.some(
          ({ right, bottom }) => right > at.right + 0.5 || bottom > at.bottom + 0.5
        ),
        bare: row.querySelectorAll('.lucide-trash-2, .lucide-trash2, .lucide-x').length
      };
    })
  );
  expect(rows.length).toBeGreaterThan(0);
  for (const row of rows) {
    expect(row.badges).toBeLessThanOrEqual(1);
    for (const gap of row.toName) expect(gap).toBeCloseTo(8, 0);
    expect(row.left).toBeCloseTo(12, 0);
    expect(row.right).toBeCloseTo(12, 0);
    expect(row.spill).toBe(false);
    expect(row.bare).toBe(0);
  }
});

test('usage figures keep their numbers on one line', everyMode, async ({ page }) => {
  await gotoDocs(page, '/screens/usage');
  await settled(page);
  const tiles = await page.locator('main [data-surface=card]:has(> .stats)').evaluateAll((all) =>
    all.map((tile) => {
      const at = tile.getBoundingClientRect();
      const inner = tile.querySelector('.stats')!.getBoundingClientRect();
      const value = tile.querySelector('.value')!;
      const label = tile.querySelector('.label')!.getBoundingClientRect();
      return {
        row: Math.round(at.top),
        label: label.top - at.top,
        lines: value.getClientRects().length,
        tall: value.getBoundingClientRect().height - parseFloat(getComputedStyle(value).lineHeight),
        pads: [inner.top - at.top, inner.left - at.left, at.right - inner.right],
        foot: at.bottom - inner.bottom
      };
    })
  );
  expect(tiles.length).toBeGreaterThan(1);
  for (const tile of tiles) {
    for (const pad of tile.pads) expect(pad).toBeCloseTo(16, 0);
    expect(tile.foot).toBeGreaterThanOrEqual(15.5);
    expect(tile.lines).toBe(1);
    expect(tile.tall).toBeLessThanOrEqual(0.5);
    const beside = tiles.filter(({ row }) => row === tile.row);
    for (const other of beside) expect(Math.abs(other.label - tile.label)).toBeLessThanOrEqual(0.5);
  }
});

test('a changing number moves nothing around it', async ({ page }) => {
  await gotoDocs(page, '/components/activity/island-sheet');
  await settled(page);
  const moved = await page
    .locator('main [data-resource-card]')
    .first()
    .evaluate(async (card) => {
      const read = () =>
        [...card.querySelectorAll('.metric, .label, button')].map((el) => {
          const { left, top, width, height } = el.getBoundingClientRect();
          return [left, top, width, height].join();
        });
      const before = read();
      card.querySelector('.value')!.textContent = '999';
      await new Promise(requestAnimationFrame);
      return read().filter((at, i) => at !== before[i]);
    });
  expect(moved).toEqual([]);
});

const dark = () => test.info().project.use.colorScheme === 'dark';
const heavy = () => (dark() ? '630' : '650');
const mid = () => (dark() ? '530' : '550');

const styles = (page: Page, selector: string, props: string[], pseudo?: string) =>
  page.locator(`main ${selector}`).evaluateAll(
    (all, [props, pseudo]) =>
      all
        .filter((el) => el.getBoundingClientRect().width > 0)
        .map((el) => {
          const style = getComputedStyle(el, (pseudo as string | undefined) ?? null);
          const { width, height } = el.getBoundingClientRect();
          return {
            ...Object.fromEntries(
              (props as string[]).map((prop) => [prop, style.getPropertyValue(prop)])
            ),
            width,
            height
          } as Record<string, string> & { width: number; height: number };
        }),
    [props, pseudo] as const
  );

const painted = (page: Page, value: string) =>
  page.evaluate((value) => {
    const probe = document.createElement('span');
    probe.style.background = value;
    document.querySelector('main')!.append(probe);
    const { backgroundColor } = getComputedStyle(probe);
    probe.remove();
    return backgroundColor;
  }, value);

const RAISED = /0px 0px 0px 1px, rgba\(0, 0, 0, 0\.(04|3)\) 0px 1px 2px 0px$/;

test.describe("main's look", () => {
  test('a card is raised with one edge in every variant', everyMode, async ({ page }) => {
    await gotoDocs(page, '/components/content/card');
    await settled(page);
    const props = ['box-shadow', 'border-top-width', 'outline-style', 'background-color'];
    const sections = await styles(page, '.sections .section', props);
    const panels = await styles(page, '.sections .panel', [...props, 'padding']);
    expect(sections.length).toBeGreaterThan(8);
    expect(panels.length).toBeGreaterThanOrEqual(4);
    for (const card of [...sections, ...panels]) {
      expect(card['box-shadow']).toMatch(RAISED);
      expect(card['border-top-width']).toBe('0px');
      expect(card['outline-style']).toBe('none');
    }
    const [danger] = await styles(page, '.section--danger', props);
    expect(danger['box-shadow']).toBe(sections[0]['box-shadow']);
    expect(danger['background-color']).not.toBe(sections[0]['background-color']);
    const pads = new Set(panels.map(({ padding }) => padding));
    for (const pad of ['0px', '12px', '16px', '24px']) expect(pads).toContain(pad);
  });

  test(
    'a card header, body and footer keep their padding and type',
    everyMode,
    async ({ page }) => {
      await gotoDocs(page, '/components/content/card');
      await settled(page);
      const [head] = await styles(page, '.section--md > .head', ['padding']);
      const [small] = await styles(page, '.section--sm > .head', ['padding']);
      expect(head.padding).toBe('16px 16px 0px');
      expect(small.padding).toBe('12px 12px 0px');
      const [heading] = await styles(page, '.section--md .heading', ['row-gap']);
      expect(heading['row-gap']).toBe('8px');
      const type = ['font-size', 'font-weight', 'line-height', 'letter-spacing'];
      const [title] = await styles(page, '.section--md .title', type);
      expect(title).toMatchObject({
        'font-size': '15px',
        'font-weight': heavy(),
        'line-height': '20px',
        'letter-spacing': 'normal'
      });
      expect(title.height).toBeCloseTo(10.9, 0);
      const [desc] = await styles(page, '.section--md .desc', type);
      expect(desc).toMatchObject({ 'font-size': '13px', 'line-height': '18px' });
      const [minor] = await styles(page, '.section--sm .title', type);
      expect(minor).toMatchObject({ 'font-size': '13px', 'font-weight': heavy() });
      const [actions] = await styles(page, '.section--md .actions', ['margin-top', 'margin-right']);
      expect(parseFloat(actions['margin-top'])).toBeCloseTo(-8.5, 0);
      expect(actions['margin-right']).toBe(actions['margin-top']);
      expect(actions.height).toBe(28);
      const [mark] = await styles(page, '.section--md .actions > .ui-badge', ['padding']);
      expect(mark.height).toBe(28);
      expect(mark.padding).toBe('0px 12px');
      const [body] = await styles(page, '.section--md > .head + .body:not(.body--flush)', [
        'padding'
      ]);
      expect(body.padding).toBe('12px 16px 16px');
      const [flush] = await styles(page, '.body--flush', ['padding']);
      expect(flush.padding).toBe('12px 0px 0px');
      const [foot] = await styles(page, '.section > .foot', ['padding', 'border-top-width']);
      expect(foot.padding).toBe('12px 20px');
      expect(foot['border-top-width']).toBe('1px');
      const [first] = await styles(page, '.sections .section:has(> .foot)', []);
      expect(first.height).toBeCloseTo(181.9, 0);
    }
  );

  test('a card floats under the pointer without growing', async ({ page }) => {
    await gotoDocs(page, '/components/content/card');
    await settled(page);
    const card = page.locator('main a.panel--interactive').first();
    const [lifted] = await styles(page, 'a.panel--interactive', ['box-shadow'], '::after');
    expect(lifted['box-shadow']).toMatch(
      /0px 4px 12px 0px, rgba\(0, 0, 0, 0\.08\) 0px 12px 32px 0px$/
    );
    const before = await card.boundingBox();
    await card.hover();
    await settled(page);
    expect(await card.evaluate((el) => getComputedStyle(el, '::after').opacity)).toBe('1');
    expect(await card.boundingBox()).toEqual(before);
  });

  test(
    'a long card title keeps its room beside two buttons at 360px',
    everyMode,
    async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 800 });
      await gotoDocs(page, '/components/content/card');
      await settled(page);
      const card = page.getByTestId('card-two-actions');
      const seen = await card.evaluate((wrap) => {
        const box = (selector: string) => wrap.querySelector(selector)!.getBoundingClientRect();
        const [section, title] = ['.section', '.title'].map(box);
        const text = wrap.querySelector('.title')!.firstChild as Text;
        const words = [...text.data.matchAll(/\S+/g)].map((word) => {
          const range = document.createRange();
          range.setStart(text, word.index);
          range.setEnd(text, word.index + word[0].length);
          return range.getClientRects().length;
        });
        const buttons = [...wrap.querySelectorAll('.actions button')].map((el) =>
          el.getBoundingClientRect()
        );
        return {
          words: words.length,
          broken: words.filter((rects) => rects > 1).length,
          room: title.width,
          lines: Math.round(
            title.height /
              parseFloat(getComputedStyle(wrap.querySelector('.desc, .body p')!).lineHeight)
          ),
          inside:
            title.left >= section.left + 16 &&
            buttons.every(({ left, right }) => left >= section.left && right <= section.right),
          rows: new Set(buttons.map(({ top }) => Math.round(top))).size,
          count: buttons.length
        };
      });
      expect(seen.count).toBe(2);
      expect(seen.words).toBe(6);
      expect(seen.broken).toBe(0);
      expect(seen.room).toBeGreaterThan(72);
      expect(seen.lines).toBeLessThanOrEqual(4);
      expect(seen.inside).toBe(true);
      expect(seen.rows).toBe(1);
      await expectNoOverflow(page);
    }
  );

  test('an alert keeps its layout, icon and type, with no ring', everyMode, async ({ page }) => {
    await gotoDocs(page, '/components/content/alert');
    await settled(page);
    const notices = await styles(page, '.sections .notice', [
      'padding',
      'box-shadow',
      'column-gap'
    ]);
    expect(notices.length).toBeGreaterThan(6);
    for (const notice of notices) {
      expect(notice.padding).toBe('14px');
      expect(notice['box-shadow']).toBe('none');
      expect(notice['column-gap']).toBe('10px');
    }
    const [content] = await styles(page, '.notice .content', [
      'row-gap',
      'font-size',
      'line-height'
    ]);
    expect(content).toMatchObject({ 'row-gap': '8px', 'font-size': '14px', 'line-height': '20px' });
    const [title] = await styles(page, '.notice .title', ['font-weight']);
    expect(title['font-weight']).toBe(heavy());
    expect(title.height).toBeCloseTo(10.2, 0);
    const [icon] = await styles(page, '.notice .icon', ['margin-top']);
    expect(icon.width).toBe(16);
    expect(icon.height).toBe(16);
    expect(parseFloat(icon['margin-top'])).toBeCloseTo(-2.9, 0);
    const [close] = await styles(page, '.notice .dismiss', ['margin']);
    expect(close).toMatchObject({ width: 28, height: 28, margin: '-8px' });
    const info = await styles(page, '.notice--info', ['background-color']);
    expect(info[0]['background-color']).toBe(await painted(page, 'var(--blue-2)'));
  });

  test('badges and status marks keep their size and type', everyMode, async ({ page }) => {
    const type = ['padding', 'font-size', 'font-weight', 'column-gap', 'background-color'];
    await gotoDocs(page, '/components/content/badge');
    await settled(page);
    const [badge] = await styles(page, '.ui-badge--md.ui-badge--success', type);
    expect(badge).toMatchObject({
      height: 20,
      padding: '0px 6px',
      'font-size': '12px',
      'font-weight': mid()
    });
    expect(badge['background-color']).toBe(await painted(page, 'var(--green-3)'));
    const [error] = await styles(page, '.ui-badge--md.ui-badge--error', type);
    expect(error['background-color']).toBe(await painted(page, 'var(--red-3)'));
    const [small] = await styles(page, '.ui-badge--sm', type);
    expect(small).toMatchObject({ height: 16, padding: '0px 4px' });

    await gotoDocs(page, '/components/content/status-badge');
    await settled(page);
    for (const variant of ['subtle', 'solid']) {
      const [status] = await styles(page, `.sb--${variant}`, type);
      expect(status).toMatchObject({
        height: 22,
        padding: '0px 8px',
        'font-size': '12px',
        'font-weight': mid(),
        'column-gap': '6px'
      });
    }
    const [plain] = await styles(page, '.sb--plain', type);
    expect(plain).toMatchObject({ height: 12, 'font-size': '12px', 'font-weight': mid() });
    const [solid] = await styles(page, '.sb--solid.sb--success', type);
    expect(solid['background-color']).toBe(await painted(page, 'var(--green-solid)'));
    const [dot] = await styles(page, '.sb .dot', []);
    expect(dot).toMatchObject({ width: 8, height: 8 });
    const held = await styles(page, ':is(.sb--subtle, .sb--solid) .dot--live .gauge', []);
    expect(held.length).toBeGreaterThan(0);
    for (const ring of held) expect(ring).toMatchObject({ width: 16, height: 16 });
    const free = await styles(page, '.sb--plain .dot--live .gauge', []);
    expect(free.length).toBeGreaterThan(0);
    for (const ring of free) expect(ring).toMatchObject({ width: 18, height: 18 });

    await gotoDocs(page, '/components/content/status-dot');
    await settled(page);
    const rings = await page.locator('main .dot--live').evaluateAll((all) =>
      all.map((dot) => ({
        core: dot.querySelector('.core')!.getBoundingClientRect().width,
        box: dot.getBoundingClientRect().width,
        ring: dot.querySelector('.gauge')?.getBoundingClientRect().width,
        track: dot.querySelectorAll('.spin-layer > .track').length
      }))
    );
    expect(rings.length).toBeGreaterThan(0);
    for (const { core, box, ring, track } of rings) {
      expect(core).toBe(box);
      if (ring) expect(ring / box).toBeCloseTo(2.25, 1);
      expect(track).toBe(1);
    }
  });

  test('a metric figure and its lines keep their type', everyMode, async ({ page }) => {
    await gotoDocs(page, '/components/metrics/metric');
    await settled(page);
    const type = ['font-size', 'font-weight', 'line-height', 'letter-spacing', 'row-gap'];
    const [metric] = await styles(page, '.metric', type);
    expect(metric['row-gap']).toBe('4px');
    const [value] = await styles(page, '.metric--md .value', type);
    expect(value).toMatchObject({
      'font-size': '20px',
      'font-weight': heavy(),
      'line-height': '26px',
      'letter-spacing': '-0.28px'
    });
    const [minor] = await styles(page, '.metric--sm .value', type);
    expect(minor).toMatchObject({ 'font-size': '17px', 'letter-spacing': '-0.238px' });
    const [label] = await styles(page, '.metric > .label', type);
    expect(label).toMatchObject({ 'font-size': '13px', 'line-height': '18px' });
    const [detail] = await styles(page, '.metric .detail', type);
    expect(detail).toMatchObject({ 'font-size': '12px', 'line-height': '16px' });
  });

  test('progress keeps its thickness and its grey track', everyMode, async ({ page }) => {
    await gotoDocs(page, '/components/metrics/progress');
    await settled(page);
    const tall = async (size: string) =>
      (await styles(page, `.progress--${size} .track`, []))[0].height;
    expect(await tall('sm')).toBe(2);
    expect(await tall('md')).toBe(4);
    expect(await tall('lg')).toBe(6);
    const [bar] = await styles(page, '.progress:has(.head)', ['row-gap']);
    expect(bar['row-gap']).toBe('8px');
    const wells = await styles(page, '.progress .well', ['background-color', 'box-shadow']);
    const grey = await painted(page, 'color-mix(in oklab, var(--bg-active) 90%, var(--bg-hover))');
    for (const well of wells) {
      expect(well['background-color']).toBe(grey);
      expect(well['box-shadow']).toBe('none');
    }
    const [fill] = await styles(page, '.progress .fill', ['background-color']);
    expect(fill['background-color']).not.toBe(grey);
    const plain = await painted(page, 'var(--neutral-8)');
    expect(plain).not.toBe(await painted(page, 'var(--blue-fill)'));
    const fills = await styles(page, '.progress .track--neutral .fill', ['background-color']);
    expect(fills.length).toBeGreaterThan(0);
    for (const neutral of fills) expect(neutral['background-color']).toBe(plain);
    const [success] = await styles(page, '.progress [style*="progress-success"] .fill', [
      'background-color'
    ]);
    expect(success['background-color']).toBe(await painted(page, 'var(--green-fill)'));

    await gotoDocs(page, '/components/metrics/ring');
    await settled(page);
    const arcs = await styles(page, '.dial--neutral .arc', ['stroke']);
    expect(arcs.length).toBeGreaterThan(0);
    for (const arc of arcs) expect(arc.stroke).toBe(plain);
  });

  test(
    'a status label stays put when its dot starts or stops pulsing',
    everyMode,
    async ({ page }) => {
      for (const path of ['/components/lists/item-card', '/components/lists/item-group']) {
        await gotoDocs(page, path);
        await settled(page);
        const moved = await page.locator('main .status:has(> .dot)').evaluateAll((all) =>
          all
            .filter((status) => status.getBoundingClientRect().width > 0)
            .map((status) => {
              const dot = status.querySelector(':scope > .dot')!;
              const label = dot.nextElementSibling!;
              const core = dot.querySelector('.core')!;
              const at = () => ({
                label: label.getBoundingClientRect().left,
                core: core.getBoundingClientRect().left,
                gap: label.getBoundingClientRect().left - core.getBoundingClientRect().right
              });
              const before = at();
              dot.classList.toggle('dot--live');
              const after = at();
              dot.classList.toggle('dot--live');
              return {
                label: after.label - before.label,
                core: after.core - before.core,
                gap: before.gap
              };
            })
        );
        expect(moved.length, path).toBeGreaterThan(0);
        for (const { label, core, gap } of moved) {
          expect(label, path).toBe(0);
          expect(core, path).toBe(0);
          expect(gap, path).toBeGreaterThanOrEqual(8);
        }
      }
    }
  );

  test('avatars, dividers and spinners keep their sizes and lines', everyMode, async ({ page }) => {
    await gotoDocs(page, '/components/content/divider');
    await settled(page);
    const [line] = await styles(page, 'hr.divider', ['background-color']);
    expect(line.height).toBe(1);
    expect(line['background-color']).toBe(await painted(page, 'var(--rule-strong)'));
    const [word] = await styles(page, '.divider--label', [
      'font-size',
      'line-height',
      'column-gap'
    ]);
    expect(word).toMatchObject({
      'font-size': '12px',
      'line-height': '16px',
      'column-gap': '12px'
    });

    await gotoDocs(page, '/components/content/avatar');
    await settled(page);
    const avatars = await styles(page, '.ui-avatar', ['outline-style', 'box-shadow']);
    expect(avatars.length).toBeGreaterThan(4);
    for (const avatar of avatars) {
      expect(avatar.width).toBe(avatar.height);
      expect(avatar['outline-style']).toBe('none');
    }
    expect(avatars.map(({ width }) => width)).toContain(32);

    await gotoDocs(page, '/components/content/spinner');
    const spinners = await styles(page, 'svg.spinner', ['inline-size', 'animation-duration']);
    expect(spinners.map((spinner) => spinner['inline-size'])).toEqual(
      expect.arrayContaining(['12px', '16px', '24px', '32px'])
    );
    for (const spinner of spinners) expect(spinner['animation-duration']).toBe('0.7s');
    const strokes = await page
      .locator('main svg.spinner')
      .first()
      .evaluate((svg) => [...svg.children].map((part) => part.getAttribute('stroke-width')));
    expect(strokes).toEqual(['1.5', '1.5']);
  });
});
