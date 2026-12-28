import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, type CDPSession, type Page } from '@playwright/test';
import {
  crowd,
  fails,
  fit,
  gather,
  openAudit,
  paint,
  scan,
  spread,
  still,
  THEMES,
  type Finding,
  type State
} from '../../../packages/ui/audit/contrast';
import { gotoDocs, setScheme, test } from '../e2e/helpers';

const WIDTH = 1280;
const HEIGHT = 900;
const REPORT = process.env.CONTRAST_REPORT;
const OVERLAYS = ':popover-open, dialog[open]';
const OWN_GROUND = '/components/activity/live-island';
const STATES: State[] = ['rest', 'hover', 'pressed', 'focused'];
const OPENERS = '[aria-haspopup], [role=combobox]';

const routes = fileURLToPath(new URL('../src/routes', import.meta.url));
const pages = readdirSync(routes, { recursive: true, encoding: 'utf8' })
  .filter((file) => file.endsWith('+page.svelte'))
  .map((file) => `/${file.replace(/\/?\+page\.svelte$/, '')}`)
  .filter((path) => !path.includes('['))
  .sort();

const titled = (path: string) => (path === '/' ? 'introduction' : path.slice(1));

const told = ({ ratio, need, kind, theme, state, what, color, ground, at }: Finding) =>
  `${ratio}:1 of ${need}:1, ${kind}, ${theme}, ${state}: ${what} ${color} on ${ground} at ${at}`;

function check(name: string, found: Finding[], stuck: string[] = []) {
  if (REPORT) {
    mkdirSync(REPORT, { recursive: true });
    writeFileSync(join(REPORT, `${name.replace(/[/ ]/g, '-')}.json`), JSON.stringify(found));
    for (const line of stuck) console.log(`stuck: ${name}: ${line}`);
    return;
  }
  const lines = [...stuck, ...found.filter(fails).map(told)];
  expect(lines, lines.join('\n')).toEqual([]);
}

async function show(page: Page, path: string, dark: boolean) {
  await setScheme(page, dark ? 'dark' : 'light');
  await gotoDocs(page, path);
  await still(page);
}

async function tagOpeners(page: Page) {
  return page.evaluate((openers) => {
    const kinds = new Set<string>();
    const everything = location.pathname.includes('/components/overlays/') ? ', button' : '';
    const found = [...document.querySelectorAll<HTMLElement>(`main :is(${openers}${everything})`)];
    return found
      .filter((el) => {
        const kind = [
          el.classList[0],
          el.getAttribute('aria-haspopup'),
          el.getAttribute('role'),
          el.closest('figure') ? el.textContent?.trim() : ''
        ].join(' ');
        const shown = el.checkVisibility() && el.getBoundingClientRect().width > 1;
        const previewed = el.closest('.sheet, figure, [data-scheme]');
        if (
          !shown ||
          !previewed ||
          el.closest('[inert]') ||
          el.matches(':disabled, [aria-disabled=true]')
        )
          return false;
        if (kinds.has(kind)) return false;
        kinds.add(kind);
        return true;
      })
      .map((el, i) => {
        el.dataset.auditOpener = String(i);
        return {
          name: (el.getAttribute('aria-label') ?? el.innerText).trim().slice(0, 30),
          due: el.matches(openers)
        };
      });
  }, OPENERS);
}

async function overlays(page: Page, cdp: CDPSession, path: string, dark: boolean) {
  const found: Finding[] = [];
  const stuck: string[] = [];
  const open = page.locator(OVERLAYS);
  let openers = await tagOpeners(page);
  for (let i = 0; i < openers.length; i++) {
    const { name, due } = openers[i];
    const opener = page.locator(`[data-audit-opener="${i}"]`);
    await opener.focus();
    await opener.press('Enter');
    const shown = await open
      .first()
      .waitFor({ timeout: due ? 2000 : 400 })
      .then(
        () => true,
        () => false
      );
    if (!shown) {
      if (due) stuck.push(`"${name}" opened nothing`);
      continue;
    }
    await page.waitForTimeout(200);
    await page.keyboard.press('ArrowDown');
    await still(page);
    for (const theme of THEMES.filter((theme) => theme.dark === dark)) {
      await paint(page, theme);
      if (!theme.high) await crowd(page, true);
      found.push(
        ...(await scan(page, cdp, {
          component: titled(path),
          scope: OVERLAYS,
          theme,
          state: theme.high ? `open, ${name}` : `open over busy content, ${name}`
        }))
      );
      await crowd(page, false);
    }
    for (let press = 0; press < 4 && (await open.count()); press++) {
      await page.keyboard.press('Escape');
      await page.waitForTimeout(60);
    }
    if (!(await open.count())) continue;
    stuck.push(`"${name}" did not close with Escape`);
    await show(page, path, dark);
    openers = await tagOpeners(page);
  }
  return { found, stuck };
}

test.describe('contrast', () => {
  for (const path of pages) {
    for (const dark of [false, true]) {
      const name = `${titled(path)} in ${dark ? 'dark' : 'light'}`;
      const themes = THEMES.filter((theme) => theme.dark === dark);
      const component = titled(path);

      test(name, async ({ page }) => {
        const found: Finding[] = [];
        await page.emulateMedia({ reducedMotion: 'reduce' });
        const cdp = await openAudit(page);
        await show(page, path, dark);
        if (!path.startsWith('/screens/')) await fit(page, WIDTH);
        for (const theme of themes) {
          await paint(page, theme);
          for (const state of STATES)
            found.push(...(await scan(page, cdp, { component, scope: 'main', theme, state })));
        }
        if (path.startsWith('/components/') && path !== OWN_GROUND) {
          await paint(page, themes[0]);
          if (await spread(page, 'main .sheet--stage')) {
            const scope = '[data-audit-sheet]';
            found.push(...(await scan(page, cdp, { component, scope, theme: themes[0] })));
            await gather(page);
          }
        }
        check(name, found);
      });

      if (/^\/(components|screens)\//.test(path)) {
        test(`${name}, opened`, async ({ page }) => {
          await page.emulateMedia({ reducedMotion: 'reduce' });
          await page.setViewportSize({ width: WIDTH, height: HEIGHT });
          const cdp = await openAudit(page);
          await show(page, path, dark);
          const { found, stuck } = await overlays(page, cdp, path, dark);
          check(`${name} opened`, found, stuck);
        });
      }
    }
  }
});
