import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  chromium,
  expect,
  test as base,
  type Browser,
  type BrowserContext
} from '@playwright/test';
import { shards } from '../pages';
import type { Finding } from './checks';
import {
  installHands,
  launchers,
  PAGE,
  presses,
  rows,
  SCREEN,
  tooltips,
  type Reach,
  type Where
} from './hands';
import { SCHEMES, unknown, WIDTHS, type Scheme, type Seen } from './known';
import { installSelection, layerMotion, longMotion, selection, setMotion } from './moves';
import { buildStress, serveStress } from './stress/build';
import { PARTS } from './stress/parts';
import { check, guarded, resize, show, stage, visit, type Stage } from './visit';

const REPORT = process.env.GUARDS_REPORT;
const LAYER_WIDTHS: readonly number[] = [320, 1440];
const DARK_WIDTHS: readonly number[] = [1440, 1024, 375, 320];
const STATE_WIDTHS: readonly number[] = [1440, 768, 320];
const STATES = ['Loading', 'Empty', 'Error'];
const LANES = 5;
const SHARDS = 16;

const ROUTES = resolve(import.meta.dirname, '../../src/routes');
const PAGES = readdirSync(ROUTES, { withFileTypes: true, recursive: true })
  .filter(({ name }) => name === '+page.svelte')
  .map(({ parentPath }) => parentPath.slice(ROUTES.length) || '/')
  .filter((path) => !path.includes('['))
  .sort();

const test = base.extend<object, { quick: Browser; docs: BrowserContext }>({
  quick: [
    async ({ launchOptions, channel }, use) => {
      const browser = await chromium.launch({
        ...launchOptions,
        channel,
        args: [...(launchOptions.args ?? []), '--disable-gpu', '--disable-software-rasterizer']
      });
      await use(browser);
      await browser.close();
    },
    { scope: 'worker' }
  ],
  docs: [
    async ({ quick }, use) => {
      const context = await guarded(quick);
      await context.addInitScript(installHands);
      await context.addInitScript(installSelection);
      await use(context);
      await context.close();
    },
    { scope: 'worker' }
  ]
});

const isScreen = (path: string) => path.startsWith('/screens/');

function settleFindings(name: string, seen: Seen[], reached: Reach[]) {
  if (REPORT) {
    mkdirSync(REPORT, { recursive: true });
    writeFileSync(resolve(REPORT, `${name}.json`), JSON.stringify({ seen, reached }));
  } else
    expect
      .soft(unknown(seen), 'new visual bugs: page, width, selector and what was measured')
      .toEqual([]);
  expect(
    reached
      .filter(({ had, missed }) => missed.length > had / 2)
      .map(
        ({ path, what, had, missed }) =>
          `${path} | ${what} | ${missed.length} of ${had} | ${missed.join(', ')}`
      ),
    'most of these could not be reached, so they were not tested'
  ).toEqual([]);
}

const SHARED = {
  docs: {
    parts:
      '.docs-page > .aside, .docs-page > .frame > .custom-head .actions, table.props, table.keys, .bar.touch-hit',
    on: '/components/content/card'
  },
  screens: { parts: '[data-screen] aside.side', on: '/screens/your-apps' }
};

const without = (scope: string, parts: string) => `${scope}:not(:is(${parts}), :is(${parts}) *)`;

const scopes = (path: string) => {
  const { docs, screens } = SHARED;
  if (path === screens.on) return [SCREEN, `${PAGE}:not(${SCREEN})`];
  if (isScreen(path)) return [without(SCREEN, screens.parts)];
  if (!path.startsWith('/components') || path === docs.on) return [PAGE];
  return [without(PAGE, docs.parts)];
};

const reopener = (page: Stage, path: string, motion: 'full' | 'off') => async () => {
  await visit(page, path, 'light');
  await setMotion(page, motion);
};

async function look(
  page: Stage,
  { path, name = path, scheme }: { path: string; name?: string; scheme: Scheme },
  seen: Seen[],
  reached?: Reach[]
) {
  const widths = name !== path ? STATE_WIDTHS : scheme === 'dark' ? DARK_WIDTHS : WIDTHS;
  const add = (found: Finding[]) =>
    seen.push(...found.map((one) => ({ ...one, path: name, mode: `${page.width} ${scheme}` })));
  for (const width of page.width === widths[0] ? widths : widths.toReversed()) {
    await resize(page, width);
    add(await check(page, { whole: path === '/', screen: isScreen(path) }));
  }
  if (!reached) return;
  await resize(page, WIDTHS[0]);
  await setMotion(page, 'full');
  add(await longMotion(page));
  await setMotion(page, 'off');
  for (const width of LAYER_WIDTHS) {
    await resize(page, width);
    for (const scope of scopes(path)) {
      const where = { path, scope, reopen: reopener(page, path, 'off') };
      add(await tooltips(page, where, reached));
      add(await launchers(page, where, reached));
    }
  }
}

async function handle(page: Stage, path: string, seen: Seen[], reached: Reach[]) {
  await resize(page, WIDTHS[0]);
  const add = (found: Finding[]) =>
    seen.push(...found.map((one) => ({ ...one, path, mode: `${WIDTHS[0]} light` })));
  const at = (scope: string, motion: 'full' | 'off'): Where => ({
    path,
    scope,
    reopen: reopener(page, path, motion)
  });
  for (const scope of scopes(path)) {
    add(await rows(page, at(scope, 'off'), reached));
    await setMotion(page, 'full');
    add(await layerMotion(page, at(scope, 'full'), reached));
    add(await selection(page, at(scope, 'full'), reached));
    await setMotion(page, 'off');
    if (isScreen(path)) await at(scope, 'off').reopen();
    add(await presses(page, at(scope, 'off'), reached));
  }
}

async function inspect(page: Stage, path: string, seen: Seen[], reached: Reach[]) {
  await resize(page, LAYER_WIDTHS[0]);
  for (const scheme of SCHEMES) {
    await visit(page, path, scheme);
    if (isScreen(path) && scheme === 'light') {
      for (const state of STATES) {
        await show(page, state);
        await look(page, { path, name: `${path} ${state.toLowerCase()}`, scheme }, seen);
      }
      await show(page, 'Filled');
    }
    await look(page, { path, scheme }, seen, scheme === 'light' ? reached : undefined);
  }
  await handle(page, path, seen, reached);
}

test('worst-case data does not break the guards in a new way', async ({ quick }, info) => {
  test.setTimeout(120_000);
  const dir = info.outputPath('stress');
  await buildStress(dir);
  const context = await guarded(quick);
  await context.addInitScript(installHands);
  await serveStress(context, dir);
  const seen: Seen[] = [];
  const reached: Reach[] = [];
  await Promise.all(
    shards([...PARTS], 3).map(async (lane) => {
      const page = await stage(context);
      for (const part of lane) {
        const path = `/stress/${part}`;
        await resize(page, LAYER_WIDTHS[0]);
        for (const scheme of SCHEMES) {
          await visit(page, path, scheme);
          await look(page, { path, scheme }, seen, scheme === 'light' ? reached : undefined);
        }
      }
    })
  );
  await context.close();
  settleFindings('stress', seen, reached);
});

for (const [i, paths] of shards(PAGES, SHARDS).entries())
  test(`nothing new breaks the guards, ${i + 1} of ${SHARDS}`, async ({ docs }) => {
    test.setTimeout(120_000);
    const queue = [...paths].sort((a, b) => Number(isScreen(b)) - Number(isScreen(a)));
    const seen: Seen[] = [];
    const reached: Reach[] = [];
    await Promise.all(
      Array.from({ length: LANES }, async () => {
        const page = await stage(docs);
        for (let path = queue.shift(); path; path = queue.shift())
          await inspect(page, path, seen, reached);
        await page.close();
      })
    );
    settleFindings(`pages-${i}`, seen, reached);
  });

test('parts shared by many pages are still on the page they are tried on', async ({ docs }) => {
  const page = await stage(docs);
  for (const { parts, on } of Object.values(SHARED)) {
    await visit(page, on, 'light');
    for (const part of parts.split(', '))
      await expect(page.locator(part).first(), part).toBeAttached();
  }
  await page.close();
});
