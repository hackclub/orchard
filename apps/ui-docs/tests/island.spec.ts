import { expect, test, type Page } from '@playwright/test';
import { gotoDocs } from '../e2e/helpers';

const PAGE = '/components/activity/live-island';
const LIVE = '.island:not(.island--inline)';
const ALLOWED = ['transform', 'opacity', 'filter', 'scale', 'translate'];

type Seen = {
  mixed: string[];
  spilled: string[];
  shift: number;
  frames: number;
  born: number;
  moved: string[];
};

async function watch(page: Page) {
  await page.evaluate((root) => {
    const seen: Seen = { mixed: [], spilled: [], shift: 0, frames: 0, born: 0, moved: [] };
    const moved = new Set<string>();
    let on = true;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as (PerformanceEntry & { value: number })[])
        seen.shift += entry.value;
    }).observe({ type: 'layout-shift' });
    const alpha = (el: Element) => Number(getComputedStyle(el).opacity);
    const look = () => {
      if (!on) return;
      seen.frames++;
      const island = document.querySelector(root)!;
      for (const cell of island.querySelectorAll('.cell')) {
        const shown = [...cell.children].filter((el) => alpha(el) > 0.02);
        if (shown.length > 1) seen.mixed.push(shown.map((el) => el.textContent).join(' over '));
      }
      const [face, sheet] = [island.querySelector('.face'), island.querySelector('.sheet')];
      if (face && sheet && alpha(face) > 0.02 && alpha(sheet) > 0.02)
        seen.mixed.push('closed over open');
      for (const run of island.querySelectorAll('.run')) {
        const track = run.closest('.well')!;
        const well = track.getBoundingClientRect();
        if (getComputedStyle(track).overflowX !== 'hidden')
          seen.spilled.push('track does not clip');
        const flow = run.querySelector('.flow')!.getBoundingClientRect();
        const spans = [...run.querySelectorAll('.cap')].map((cap) => ({
          left: cap.querySelector('.ink')!.getBoundingClientRect().left,
          right: cap.getBoundingClientRect().right
        }));
        spans.forEach(({ left, right }, i) => {
          const gap = left - (i ? spans[i - 1].right : well.left);
          if (Math.abs(gap - (i ? 2 : 0)) > 0.5) seen.spilled.push(`gap ${i}: ${gap.toFixed(2)}`);
          if (right > flow.right + 2.05) seen.spilled.push(`end ${i}: ${right - flow.right}`);
        });
      }
      if (island.querySelectorAll('.segment').length > 1) seen.born++;
      for (const animation of island.getAnimations({ subtree: true })) {
        const target = (animation.effect as KeyframeEffect).target!;
        if (target.matches('.arc')) continue;
        for (const frame of (animation.effect as KeyframeEffect).getKeyframes())
          for (const name of Object.keys(frame))
            if (!['offset', 'computedOffset', 'easing', 'composite'].includes(name))
              moved.add(name);
      }
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
    Object.assign(window, {
      islandSeen: () => {
        on = false;
        return { ...seen, moved: [...moved] };
      }
    });
  }, LIVE);
}

const seenBy = (page: Page): Promise<Seen> => page.evaluate(() => (window as any).islandSeen());

for (const outcome of ['deploy', 'failure'])
  test(`the open island never shows two states at once in a ${outcome}`, async ({ page }) => {
    await gotoDocs(page, PAGE);
    await page.getByRole('button', { name: `Play a ${outcome}`, exact: true }).click();
    await watch(page);
    const island = page.locator(LIVE);
    await expect(island).toContainText('Queued');
    await island.locator('.hit--main').click();
    await expect(island).toContainText(outcome === 'deploy' ? 'Deployed' : 'Failed');
    const rest = () =>
      island.locator('.run').evaluate((run) => {
        const well = run.closest('.well')!.getBoundingClientRect();
        const caps = [...run.querySelectorAll('.cap')].map((cap) => cap.getBoundingClientRect());
        return { end: well.right - caps.at(-1)!.right, top: caps[0].top - well.top };
      });
    await expect.poll(async () => (await rest()).end).toBeCloseTo(0, 0);
    expect((await rest()).top).toBeCloseTo(0, 0);
    await page.waitForTimeout(500);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
    const seen = await seenBy(page);
    expect(seen.frames).toBeGreaterThan(20);
    expect(seen.born).toBeGreaterThan(0);
    expect([...new Set(seen.mixed)]).toEqual([]);
    expect([...new Set(seen.spilled)]).toEqual([]);
    expect(seen.shift).toBe(0);
    expect(seen.moved.filter((name) => !ALLOWED.includes(name) && !/color/i.test(name))).toEqual(
      []
    );
  });

test('the island only fades with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await gotoDocs(page, PAGE);
  await page.getByRole('button', { name: 'Play a failure', exact: true }).click();
  await watch(page);
  const island = page.locator(LIVE);
  await island.locator('.hit--main').click();
  await expect(island).toContainText('Failed');
  await page.waitForTimeout(300);
  const seen = await seenBy(page);
  expect([...new Set(seen.mixed)]).toEqual([]);
  expect(seen.moved.filter((name) => name !== 'opacity' && !/color/i.test(name))).toEqual([]);
});

test('the island is a capsule closed and a card open', async ({ page }) => {
  await gotoDocs(page, PAGE);
  await page.getByRole('button', { name: 'Play one under way', exact: true }).click();
  const island = page.locator(LIVE);
  const corner = () =>
    island
      .locator('.canvas > .corner')
      .first()
      .evaluate((el) => el.getBoundingClientRect().width / 2);
  await expect.poll(corner).toBeCloseTo(18, 0);
  await island.locator('.hit--main').click();
  const card = await island.locator('.ruler').evaluate((el) => (el as HTMLElement).offsetWidth / 2);
  await expect.poll(corner).toBeCloseTo(card, 0);
  const scale = await island
    .locator('.ruler')
    .evaluate((el) => parseFloat(getComputedStyle(el).getPropertyValue('--corner-scale')));
  expect(Math.abs(card - 12 * scale)).toBeLessThanOrEqual(0.5);
});

test('a long phase is cut short before it pushes the name out', async ({ page }) => {
  await gotoDocs(page, PAGE);
  const sheet = page.locator('.island--inline .sheet').last();
  await sheet.locator('.sheet-word').evaluate((word) => {
    word.textContent = 'Waiting for the west region builder to have room for this';
  });
  const seen = await sheet.evaluate((sheet) => {
    const at = (name: string) => sheet.querySelector(name)!.getBoundingClientRect();
    const word = sheet.querySelector('.sheet-word')!;
    return {
      name: at('.sheet-names').width,
      gap: at('.sheet-word').left - at('.sheet-names').right,
      drop: at('.sheet-word').top - at('.sheet-names').bottom,
      room: sheet.getBoundingClientRect().right - at('.sheet-state').right,
      cut: word.scrollWidth > word.clientWidth
    };
  });
  expect(seen.name).toBeGreaterThan(60);
  expect(Math.max(seen.gap, seen.drop)).toBeGreaterThanOrEqual(0);
  expect(seen.room).toBeGreaterThanOrEqual(0);
  expect(seen.cut).toBe(true);
});

const state = (page: Page, label: string) =>
  page.locator('figure[data-specimen]').filter({
    has: page.locator('figcaption', { hasText: new RegExp(`^${label}$`, 'i') })
  });

const CLEAR = 'rgba(0, 0, 0, 0)';

test('the closed island has its size, spacing and type', async ({ page }) => {
  await gotoDocs(page, PAGE);
  const read = (label: string) =>
    state(page, label)
      .locator('.island')
      .evaluate((root) => {
        const box = (name: string) => root.querySelector(name)!.getBoundingClientRect();
        const css = (name: string) => getComputedStyle(root.querySelector(name)!);
        const hit = box('.hit--main');
        const lead = box('.face-row .face-mark');
        const end = box('.face-meter > :not([inert])');
        const name = box('.face-app');
        const phase = root.querySelector('.face-phase')?.getBoundingClientRect();
        return {
          height: hit.height,
          width: hit.width,
          leadIn: lead.left - hit.left,
          leadWide: lead.width,
          nameGap: name.left - lead.right,
          phaseGap: phase ? phase.left - name.right : null,
          endOut: hit.right - end.right,
          endWide: end.width,
          nameSize: css('.face-app').fontSize,
          nameWeight: css('.face-app').fontWeight,
          phaseSize: phase ? css('.face-phase').fontSize : null,
          phaseWeight: phase ? css('.face-phase').fontWeight : null,
          glyph: root.querySelector('.glyph') ? css('.glyph').backgroundColor : null,
          shadow: css('.canvas').filter,
          fill: css('.canvas > .piece').backgroundColor
        };
      });
  const round = (value: number | null) => value !== null && Math.round(value * 2) / 2;

  const working = await read('Working');
  expect(working.height).toBe(36);
  expect(working.width).toBe(208);
  expect(round(working.leadIn)).toBe(6);
  expect(round(working.leadWide)).toBe(24);
  expect(round(working.nameGap)).toBe(10);
  expect(round(working.phaseGap)).toBe(6);
  expect(round(working.endOut)).toBe(12);
  expect(round(working.endWide)).toBe(16);
  expect(working.nameSize).toBe('13px');
  expect(working.nameWeight).toBe('550');
  expect(working.phaseSize).toBe('13px');
  expect(working.phaseWeight).toBe('450');
  expect(working.glyph).toBeNull();
  expect(working.shadow).toMatch(
    /^drop-shadow\(.+ 0px 0px 0\.6px\) drop-shadow\(.+ 0px 8px 18px\)$/
  );
  expect(working.fill).not.toBe(CLEAR);

  for (const label of ['Done', 'Failed']) {
    const over = await read(label);
    expect(over.height, label).toBe(36);
    expect(round(over.leadIn), label).toBe(6);
    expect(round(over.leadWide), label).toBe(24);
    expect(round(over.nameGap), label).toBe(10);
    expect(round(over.endOut), label).toBe(6);
    expect(round(over.endWide), label).toBe(24);
    expect(over.glyph, label).not.toBeNull();
    expect(over.glyph, label).not.toBe(CLEAR);
    expect(over.nameSize, label).toBe('13px');
    expect(over.nameWeight, label).toBe(label === 'Failed' ? '650' : '550');
  }
});

test('the open island has its width, spacing, type and phase bar', async ({ page }) => {
  await gotoDocs(page, PAGE);
  await page.getByRole('button', { name: 'Play one under way', exact: true }).click();
  const island = page.locator(LIVE);
  await island.locator('.hit--main').click();
  const sheet = island.locator('.sheet--live');
  await expect(sheet).toBeVisible();
  await expect.poll(() => sheet.evaluate((el) => getComputedStyle(el).opacity)).toBe('1');
  const seen = await sheet.evaluate((sheet) => {
    const el = (name: string) => sheet.querySelector<HTMLElement>(name)!;
    const css = (name: string) => getComputedStyle(el(name));
    const box = (name: string) => el(name).getBoundingClientRect();
    const own = getComputedStyle(sheet);
    return {
      width: (sheet as HTMLElement).offsetWidth,
      padding: [own.paddingTop, own.paddingRight, own.paddingBottom, own.paddingLeft],
      gap: own.rowGap,
      headGap: css('.sheet-head').columnGap,
      whoGap: css('.sheet-who').rowGap,
      app: [css('.sheet-app').fontSize, css('.sheet-app').fontWeight],
      project: [css('.sheet-project').fontSize, css('.sheet-project').fontWeight],
      state: [css('.sheet-state').fontSize, css('.sheet-state').columnGap],
      signFirst: box('.sheet-state .meter').right <= box('.sheet-word').left,
      oneRow: box('.sheet-state').top < box('.sheet-names').bottom,
      stateOut: sheet.getBoundingClientRect().right - box('.sheet-state').right,
      bar: el('.bar .track').offsetHeight,
      cap: el('.bar .cap').offsetHeight,
      inset: box('.bar .ink').left - box('.bar .well').left,
      act: [el('.act').offsetHeight, css('.act').fontSize, css('.act').fontWeight]
    };
  });
  expect(seen.width).toBe(352);
  expect(seen.padding).toEqual(['14px', '14px', '14px', '14px']);
  expect(seen.gap).toBe('14px');
  expect(seen.headGap).toBe('12px');
  expect(seen.whoGap).toBe('8px');
  expect(seen.app).toEqual(['14px', '550']);
  expect(seen.project).toEqual(['12px', '450']);
  expect(seen.state).toEqual(['13px', '6px']);
  expect(seen.signFirst).toBe(true);
  expect(seen.oneRow).toBe(true);
  expect(seen.stateOut).toBeCloseTo(14, 0);
  expect(seen.bar).toBe(6);
  expect(seen.cap).toBe(6);
  expect(seen.inset).toBeCloseTo(0, 0);
  expect(seen.act).toEqual([32, '13px', '550']);
});

test('the island pill and sheet have their spacing and depth', async ({ page }) => {
  await gotoDocs(page, '/components/activity/island-pill');
  const pill = await state(page, 'Ok')
    .locator('.pill')
    .evaluate((el) => {
      const css = getComputedStyle(el);
      return {
        height: (el as HTMLElement).offsetHeight,
        padding: [css.paddingLeft, css.paddingRight],
        gap: css.columnGap,
        fill: css.backgroundColor,
        shadow: css.boxShadow
      };
    });
  expect(pill.height).toBe(36);
  expect(pill.padding).toEqual(['12px', '14px']);
  expect(pill.gap).toBe('10px');
  expect(pill.fill).not.toBe(CLEAR);
  expect(pill.shadow).not.toBe('none');

  await gotoDocs(page, '/components/activity/island-sheet');
  const sheet = await state(page, 'Ok')
    .locator('.sheet')
    .evaluate((el) => {
      const probe = (value: string) => {
        const box = el.appendChild(document.createElement('i'));
        box.style.boxShadow = value;
        const seen = getComputedStyle(box).boxShadow;
        box.remove();
        return seen;
      };
      const content = getComputedStyle(el.querySelector('.content')!);
      const shell = getComputedStyle(el.querySelector('.shell')!);
      return {
        padding: [
          content.paddingTop,
          content.paddingRight,
          content.paddingBottom,
          content.paddingLeft
        ],
        shadow: shell.boxShadow,
        raised: probe('var(--elev-1)'),
        floating: probe('var(--shadow-floating)'),
        fill: shell.backgroundColor
      };
    });
  expect(sheet.padding).toEqual(['16px', '16px', '16px', '16px']);
  expect(sheet.shadow).toBe(sheet.raised);
  expect(sheet.shadow).not.toBe(sheet.floating);
  expect(sheet.fill).not.toBe(CLEAR);
});
