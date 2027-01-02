import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, type CDPSession, type Page } from '@playwright/test';
import {
  crowd,
  eachSlice,
  fails,
  fit,
  freeze,
  gather,
  FLOATS,
  openAudit,
  openEach,
  OVERLAYS,
  paint,
  pale,
  rest,
  scan,
  scanEach,
  spread,
  still,
  told,
  unreached,
  THEMES,
  type Finding,
  type State
} from '../../../packages/ui/audit/contrast';
import { gotoDocs, setScheme, test } from '../e2e/helpers';

const WIDTH = 1280;
const HEIGHT = 900;
const REPORT = process.env.CONTRAST_REPORT;
const OWN_GROUND = '/components/activity/live-island';
const LONG: Record<string, number> = {
  '/components': 480_000,
  '/components/metrics/metric-panel': 360_000
};
const STATES: State[] = ['rest', 'hover', 'pressed', 'focused'];

const routes = fileURLToPath(new URL('../src/routes', import.meta.url));
const pages = readdirSync(routes, { recursive: true, encoding: 'utf8' })
  .filter((file) => file.endsWith('+page.svelte'))
  .map((file) => `/${file.replace(/\/?\+page\.svelte$/, '')}`)
  .filter((path) => !path.includes('['))
  .sort();

const SHEET = '[data-audit-sheet]';
const VIEWS = ['Loading', 'Empty', 'Error'];
const WORDLESS = [
  'content/skeleton',
  'jobs/pipeline-art',
  'jobs/run-history-strip',
  'jobs/step-dots',
  'overlays/tooltip',
  'settings/color-picker',
  'settings/swatch-picker',
  'shell/git-host-mark',
  'shell/remote-img'
].map((name) => `/components/${name}`);

const bodyOf = (path: string) => (path.startsWith('/screens/') ? '[data-screen]' : 'main');
const titled = (path: string) => (path === '/' ? 'introduction' : path.slice(1));

function check(name: string, found: Finding[], stuck: string[] = []) {
  if (REPORT) {
    mkdirSync(REPORT, { recursive: true });
    writeFileSync(join(REPORT, `${name.replace(/[/ ]/g, '-')}.json`), JSON.stringify(found));
  }
  const lines = [...stuck, ...found.filter(fails).map(told)];
  expect(lines, lines.join('\n')).toEqual([]);
}

async function show(page: Page, path: string, dark: boolean) {
  await setScheme(page, dark ? 'dark' : 'light');
  await gotoDocs(page, path);
  await still(page);
}

const flip = (page: Page, scheme: string) =>
  page.evaluate((scheme) => {
    for (const el of document.querySelectorAll<HTMLElement>('main :is(.sheet, figure)'))
      if (!el.parentElement?.closest('[data-scheme]')) el.dataset.scheme = scheme;
  }, scheme);

const tokensOf = (page: Page, selector: string) =>
  page.locator(selector).evaluate((el) => {
    const names = new Set<string>();
    const read = (rules: CSSRuleList) => {
      for (const rule of rules) {
        if (rule instanceof CSSStyleRule && /^(:root|html)/.test(rule.selectorText))
          for (const name of rule.style) if (name.startsWith('--')) names.add(name);
        if ('cssRules' in rule) read((rule as CSSGroupingRule).cssRules);
      }
    };
    for (const sheet of document.styleSheets) read(sheet.cssRules);
    const style = getComputedStyle(el);
    return Object.fromEntries(
      [...names].sort().map((name) => [name, style.getPropertyValue(name)])
    );
  });

const overlays = (
  page: Page,
  cdp: CDPSession,
  path: string,
  dark: boolean,
  ready = async () => {}
) =>
  openEach(page, cdp, {
    component: titled(path),
    dark,
    within: bodyOf(path),
    every: path.startsWith('/components/overlays/'),
    previewed: '.sheet, figure, [data-scheme]',
    ready,
    again: () => show(page, path, dark)
  });

test.describe('contrast', () => {
  test.beforeEach(({ page }) => page.emulateMedia({ reducedMotion: 'reduce' }));

  test('the audit catches what cannot be read', async ({ page }) => {
    const cdp = await openAudit(page);
    await page.setContent(`<html><body style="margin:20px;background:#fff;font:16px sans-serif">
      <p style="color:#000">plain</p>
      <p style="color:#fff">vanished</p>
      <p style="color:#777">nearly</p>
      <p style="color:#777"><span data-audit-sample>sample</span> <span>beside</span></p>
      <p style="color:#767676">enough</p>
      <div style="position:relative;color:#777">
        <span style="margin-left:60px">clear</span>
        <span style="position:absolute;left:0">under</span>
        <span><i data-edge-fade="left" style="position:absolute;inset:0 auto 0 0;width:50px;background:#fff"></i></span>
      </div>
      <div style="position:relative;color:#777;text-align:right">
        <span><i data-edge-fade="right" style="position:absolute;top:0;right:0;width:90px;height:18px;background:#fff"></i></span>
        <div>veiled</div>
        <div>below</div>
      </div>
      <p style="background:#222;color:#333">buried</p>
      <p style="color:#777;overflow-x:clip;text-box:trim-both cap alphabetic">trimmed</p>
      <button disabled style="color:#fff;background:#fff;border:0">gone</button>
      <svg width="20" height="20" stroke="#fff"><path d="M2 2 18 18" /></svg>
      <input type="checkbox" style="appearance:none;width:20px;height:20px;border:1px solid #ddd">
    </body></html>`);
    await still(page);
    const found = await scan(page, cdp, { component: 'self', scope: 'body', theme: THEMES[0] });
    const caught = found.filter(fails).map(({ kind, what }) => `${kind} ${what.split(' ')[0]}`);
    expect(caught.sort()).toEqual([
      'edge edge',
      'icon icon',
      'text "below"',
      'text "beside"',
      'text "buried"',
      'text "clear"',
      'text "gone"',
      'text "nearly"',
      'text "trimmed"',
      'text "vanished"'
    ]);
    expect(found.filter(({ what }) => what.startsWith('"sample"'))).toEqual([]);
    expect(found.find(({ what }) => what.startsWith('"vanished"'))?.ratio).toBe(1);
    expect(found.find(({ what }) => what.startsWith('"plain"'))?.ratio).toBe(21);
  });

  test('a field may be soft, but not vanish, and never in high contrast or when invalid', async ({
    page
  }) => {
    const cdp = await openAudit(page);
    const box = 'display:block;margin:20px;width:200px;height:32px;box-sizing:border-box';
    const field = (label: string, color: string, more = '') =>
      `<input class="ui-textbox" data-audit-ground="${label}" ${more} style="${box};border:0;background:${color}">`;
    await page.setContent(`<html><body style="margin:20px;background:#fff">
      ${field('vanished', '#e6e6e6')}
      ${field('soft', '#d4d4d4')}
      ${field('strong', '#8a8a8a')}
      ${field('invalid', '#d4d4d4', 'aria-invalid="true"')}
      ${field('marked', '#d4d4d4', 'data-audit-edge')}
      <input type="checkbox" data-audit-ground="box" style="appearance:none;width:20px;height:20px;border:1px solid #a0a0a0">
    </body></html>`);
    await still(page);
    const short = async (theme: (typeof THEMES)[number]) =>
      (await scan(page, cdp, { component: 'self', scope: 'body', theme }))
        .filter(fails)
        .map(({ kind, state, need }) => `${state.replace('rest, ', '')}: ${kind} ${need}`)
        .sort();
    expect(await short(THEMES[0])).toEqual([
      'box: edge 3',
      'invalid: edge 3',
      'marked: edge 3',
      'vanished: field 1.3'
    ]);
    expect(await short(THEMES[2])).toEqual([
      'box: edge 3',
      'invalid: edge 3',
      'marked: edge 3',
      'soft: edge 3',
      'vanished: edge 3'
    ]);
  });

  test('a field cut by the end of a scrolling area is measured where its edge shows', async ({
    page
  }) => {
    const cdp = await openAudit(page);
    const field = (label: string, line: string) =>
      `<div style="overflow:hidden;height:8px;margin:20px"><input class="ui-textbox" data-audit-ground="${label}" style="display:block;width:200px;height:32px;box-sizing:border-box;border:1px solid ${line};border-radius:16px;background:#fff"></div>`;
    await page.setContent(
      `<html><body style="margin:20px;background:#fff">${field('seen', '#8a8a8a')}${field('vanished', '#eee')}</body></html>`
    );
    await still(page);
    const found = await scan(page, cdp, { component: 'self', scope: 'body', theme: THEMES[0] });
    expect(found.map(({ state, kind }) => `${state} ${kind}`).sort()).toEqual([
      'rest, seen field',
      'rest, vanished field'
    ]);
    expect(found.filter(fails).map(({ state }) => state)).toEqual(['rest, vanished']);
  });

  test('an opener is closed only once focus is back and what that shows is shut', async ({
    page
  }) => {
    const cdp = await openAudit(page);
    await page.setViewportSize({ width: WIDTH, height: HEIGHT });
    await page.setContent(`<html><body style="margin:20px;background:#fff;color:#000;font:16px sans-serif">
      <main><button id="account" aria-haspopup="menu" aria-expanded="false">Account</button></main>
      <div id="menu" popover="manual" role="menu" style="inset:60px auto auto 20px;margin:0"><button role="menuitem">Sign out</button></div>
      <div id="tip" popover="manual" role="tooltip" style="inset:20px auto auto 160px;margin:0">@alfd</div>
      <script>
        const shut = () => account.getAttribute('aria-expanded') === 'false';
        account.onclick = () => {
          tip.hidePopover();
          menu.showPopover();
          account.setAttribute('aria-expanded', 'true');
          menu.firstElementChild.focus();
        };
        menu.onkeydown = (event) => {
          if (event.key !== 'Escape') return;
          event.stopPropagation();
          menu.hidePopover();
          account.setAttribute('aria-expanded', 'false');
          setTimeout(() => account.focus(), 400);
        };
        account.onfocus = () => requestAnimationFrame(() => shut() && tip.showPopover());
        account.onblur = () => tip.hidePopover();
        addEventListener('keydown', (event) => event.key === 'Escape' && tip.hidePopover());
      </script>
    </body></html>`);
    await still(page);
    const { found, stuck, tried } = await openEach(page, cdp, {
      component: 'self',
      dark: false,
      within: 'main',
      themes: [THEMES[0]],
      again: async () => {}
    });
    expect(tried).toBe(1);
    expect(stuck).toEqual([]);
    expect(found.map(({ what }) => what.split(' ')[0])).toContain('"Sign');
    await expect(page.locator('#account')).toBeFocused();
    expect(await rest(page)).toBe(true);
    await expect(page.locator(OVERLAYS)).toHaveCount(0);
  });

  const looks = THEMES.flatMap((theme) => [false, true].map((solid) => ({ ...theme, solid })));
  for (const { name, dark, high, solid } of looks) {
    const look = solid ? `${name}, reduced transparency` : name;
    test(`an area of the other theme wears all of its tokens, ${look}`, async ({ page }) => {
      const theme = { name, dark, high };
      await gotoDocs(page, '/components/overlays/menu');
      await page.evaluate(
        (solid) => document.documentElement.classList.toggle('reduce-transparency', solid),
        solid
      );
      await paint(page, theme);
      const whole = await tokensOf(page, 'html');
      await paint(page, { ...theme, dark: !dark });
      await page.evaluate(
        (scheme) => {
          const area = document.createElement('div');
          area.id = 'area';
          area.dataset.scheme = scheme;
          document.body.append(area);
        },
        dark ? 'dark' : 'light'
      );
      expect(Object.keys(whole).length).toBeGreaterThan(200);
      expect(await tokensOf(page, '#area')).toEqual(whole);
    });
  }

  test('search follows the theme of its area when it changes after loading', async ({ page }) => {
    const cdp = await openAudit(page);
    const [, dark] = THEMES;
    await page.setViewportSize({ width: WIDTH, height: HEIGHT });
    await show(page, '/components/shell/spotlight-search', true);
    const layer = page.locator('body > .layer').first();
    const search = page.locator('main .sheet input, body > .layer[data-floating] input').first();
    for (const scheme of ['light', 'dark', 'light'] as const) {
      await flip(page, scheme);
      await expect(layer).toHaveAttribute('data-scheme', scheme);
      await search.click();
      await search.fill('a');
      await expect(layer).toHaveAttribute('data-floating', /.*/);
      await still(page);
      const found = await scan(page, cdp, {
        component: 'search',
        scope: '[data-floating]',
        theme: dark,
        state: 'open'
      });
      expect(found.length).toBeGreaterThan(4);
      expect(found.filter(fails).map(told)).toEqual([]);
      await page.keyboard.press('Escape');
      await page.keyboard.press('Escape');
      await expect(layer).not.toHaveAttribute('data-floating', /.*/);
    }
  });

  for (const dark of [false, true]) {
    const [around, area] = dark ? ['dark', 'light'] : ['light', 'dark'];
    test(`a tip opened in a ${area} area of a ${around} page is that area's ink`, async ({
      page
    }) => {
      const cdp = await openAudit(page);
      await show(page, '/components/activity/avatar-stack', dark);
      const areas = page.locator('main :is(.sheet--stage, figure)').filter({
        has: page.locator('[data-tip]')
      });
      await areas.first().evaluate((el, area) => (el.dataset.scheme = area), area);
      const bubble = page.locator('.tip[role=tooltip]:popover-open');
      await areas.first().locator('[data-tip]').first().hover();
      await expect(bubble).toHaveAttribute('data-scheme', area);
      await still(page);
      const found = await scan(page, cdp, {
        component: 'tip',
        scope: '.tip:popover-open',
        theme: THEMES[Number(dark)],
        state: 'open'
      });
      expect(found.length).toBeGreaterThan(0);
      expect(found.every(({ ground }) => pale(ground) !== dark)).toBe(true);
      expect(found.filter(fails).map(told)).toEqual([]);
      await areas.nth(1).locator('[data-tip]').first().hover();
      await expect(bubble).toBeVisible();
      await expect(bubble).not.toHaveAttribute('data-scheme', /.*/);
    });
  }

  for (const high of [false, true]) {
    test(`a select opened in the light setup of a dark app is readable${high ? ', high contrast' : ''}`, async ({
      page
    }) => {
      const theme = THEMES.find((theme) => theme.dark && theme.high === high)!;
      const cdp = await openAudit(page);
      await show(page, '/screens/setup', true);
      const provider = page.locator('[data-screen] .step [aria-haspopup=listbox]');
      await expect(async () => {
        if (!(await provider.isVisible()))
          await page.locator('[data-screen] .step button:visible').first().click({ timeout: 500 });
        await expect(provider).toBeVisible({ timeout: 700 });
      }).toPass({ timeout: 20_000 });
      await freeze(page);
      await fit(page, WIDTH, '[data-screen]');
      await still(page);
      expect(await unreached(page, '[data-screen]')).toEqual([]);
      const step = await scanEach(page, cdp, {
        component: 'setup',
        scope: '[data-screen]',
        themes: [theme],
        states: STATES
      });
      expect(step.length).toBeGreaterThan(20);
      expect(step.filter(fails).map(told)).toEqual([]);
      await page.setViewportSize({ width: WIDTH, height: HEIGHT });
      await still(page);
      await paint(page, theme);
      await provider.focus();
      await provider.press('Enter');
      await expect(page.locator(FLOATS).first()).toBeVisible();
      await still(page);
      const opened = { component: 'setup', scope: OVERLAYS, theme, state: 'open' };
      const found = await scan(page, cdp, opened);
      if (!high) {
        await crowd(page, true);
        found.push(...(await scan(page, cdp, opened)));
      }
      expect(found.filter(({ what }) => what.includes('Hetzner')).length).toBeGreaterThan(0);
      const rows = found.filter(({ kind }) => kind === 'text');
      expect(rows.length).toBeGreaterThanOrEqual(5);
      expect(rows.filter(({ ground }) => !pale(ground)).map(told)).toEqual([]);
      expect(found.filter(fails).map(told)).toEqual([]);
    });
  }

  test('every kind of button is readable on every material', async ({ page }) => {
    test.setTimeout(360_000);
    const cdp = await openAudit(page);
    const found: Finding[] = [];
    await page.setViewportSize({ width: WIDTH, height: HEIGHT });
    await show(page, '/components/forms/button', false);
    await freeze(page);
    for (const theme of THEMES) {
      await paint(page, theme);
      expect(await spread(page, 'main div:has(> figure .button--danger)')).toBe(true);
      await fit(page, WIDTH, SHEET);
      await still(page);
      expect(await unreached(page, SHEET)).toEqual([]);
      const component = 'components/forms/button, on materials';
      const seen: Finding[] = [];
      await eachSlice(page, async () => {
        seen.push(
          ...(await scanEach(page, cdp, {
            component,
            scope: SHEET,
            themes: [theme],
            states: STATES
          }))
        );
      });
      expect(seen.length).toBeGreaterThan(100);
      found.push(...seen);
      await gather(page);
    }
    check('components/forms/button, on materials', found);
  });

  for (const path of pages) {
    const component = titled(path);

    test(component, async ({ page }) => {
      test.setTimeout(LONG[path] ?? 180_000);
      const cdp = await openAudit(page);
      const found: Finding[] = [];
      const missed: string[] = [];
      const cover = async (scope: string, run: () => Promise<Finding[]>) => {
        await fit(page, WIDTH, scope);
        await still(page);
        missed.push(...(await unreached(page, scope)).map((part) => `${component}: ${part}`));
        const before = found.length;
        await eachSlice(page, async () => {
          found.push(...(await run()));
        });
        const empty = scope === SHEET && WORDLESS.includes(path);
        if ((found.length === before) !== empty)
          missed.push(`${component}: ${empty ? 'words' : 'nothing'} measured in ${scope}`);
      };
      await show(page, path, false);
      await freeze(page);
      const body = bodyOf(path);
      await cover(body, () =>
        scanEach(page, cdp, { component, scope: body, themes: THEMES, states: STATES })
      );
      if (path.startsWith('/screens/'))
        for (const view of VIEWS) {
          await page.getByRole('radio', { name: view, exact: true }).click();
          await cover(body, () =>
            scanEach(page, cdp, {
              component: `${component}, ${view.toLowerCase()}`,
              scope: body,
              themes: THEMES,
              states: ['rest']
            })
          );
        }
      if (path.startsWith('/components/') && path !== OWN_GROUND)
        for (const theme of THEMES.filter(({ high }) => !high)) {
          await paint(page, theme);
          if (!(await spread(page, 'main .sheet--stage'))) break;
          await cover(SHEET, () => scan(page, cdp, { component, scope: SHEET, theme }));
          await gather(page);
        }
      check(component, found, missed);
    });

    if (!/^\/(components|screens)\//.test(path)) continue;
    test(`${component}, opened`, async ({ page }) => {
      test.slow();
      await page.setViewportSize({ width: WIDTH, height: HEIGHT });
      const cdp = await openAudit(page);
      const found: Finding[] = [];
      const stuck: string[] = [];
      for (const dark of [false, true]) {
        await show(page, path, dark);
        const opened = await overlays(page, cdp, path, dark);
        found.push(...opened.found);
        stuck.push(...opened.stuck);
        if (!opened.tried) break;
      }
      check(`${component} opened`, found, stuck);
    });
    if (/^\/components\/(overlays|pickers)\//.test(path))
      for (const dark of [false, true])
        test(`${component} in ${dark ? 'dark' : 'light'}, opened in an area of the other theme`, async ({
          page
        }) => {
          await page.setViewportSize({ width: WIDTH, height: HEIGHT });
          const cdp = await openAudit(page);
          await show(page, path, !dark);
          const { found, stuck } = await overlays(page, cdp, path, !dark, () =>
            flip(page, dark ? 'dark' : 'light')
          );
          check(`${component} in ${dark ? 'dark' : 'light'} opened in other`, found, stuck);
        });
  }
});
