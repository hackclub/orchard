import { spawn, spawnSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync
} from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { delimiter, join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..', '..');
const BASE = Number(process.env.TESSEL_PORT);
const SHOTS = process.env.TESSEL_SHOTS;
if (!Number.isInteger(BASE) || !SHOTS) {
  console.error('look: TESSEL_PORT and TESSEL_SHOTS must be set');
  process.exit(1);
}
const FRONTEND = `http://localhost:${BASE}`;
const DOCS = `http://localhost:${BASE + 1}`;
const VIEWPORTS = [
  { width: 375, height: 812 },
  { width: 1280, height: 800 },
  { width: 1440, height: 900 }
];
const SCHEMES = ['light', 'dark'];
const PARALLEL = 6;

const { chromium } = createRequire(join(ROOT, 'apps', 'ui-docs', 'package.json'))(
  '@playwright/test'
);

const children = [];
function start(cwd, args, env = {}) {
  const child = spawn('pnpm', ['exec', 'vite', 'dev', ...args], {
    cwd,
    env: { ...process.env, ...env },
    detached: true,
    stdio: 'ignore'
  });
  children.push(child);
}
function stopAll() {
  for (const child of children) {
    try {
      process.kill(-child.pid);
    } catch {
      continue;
    }
  }
}
const GRAFTS = mkdtempSync(join(tmpdir(), 'look-grafts-'));
process.on('exit', () => {
  stopAll();
  rmSync(GRAFTS, { recursive: true, force: true });
});
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => process.exit(1));

async function waitFor(url) {
  const deadline = Date.now() + 180_000;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.status < 500) return;
    } catch {
      await new Promise((r) => setTimeout(r, 500));
      continue;
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`look: ${url} did not come up`);
}

function pages(dir, base = '') {
  const out = [];
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory() || /[[\]]/.test(entry.name)) continue;
    const next = join(dir, entry.name);
    const route = `${base}/${entry.name}`;
    if (existsSync(join(next, '+page.svelte'))) out.push(route);
    out.push(...pages(next, route));
  }
  return out;
}

function docsRoutes() {
  const routes = join(ROOT, 'apps', 'ui-docs', 'src', 'routes');
  const found = new Set(['/']);
  for (const route of pages(routes)) found.add(route);
  return [...found].sort();
}

function frontendScreens() {
  const dir = join(import.meta.dirname, 'screens');
  return readdirSync(dir)
    .filter((file) => file.endsWith('.json'))
    .sort()
    .flatMap((file) =>
      JSON.parse(readFileSync(join(dir, file), 'utf8')).screens.map((screen) => ({
        signedIn: true,
        ...screen,
        area: file.replace(/\.json$/, '')
      }))
    );
}

function buildGrafts(screens) {
  for (const id of new Set(screens.flatMap((screen) => screen.graft ?? []))) {
    const cwd = join(ROOT, 'grafts', id);
    const { status } = spawnSync('pnpm', ['run', 'build'], {
      cwd,
      stdio: ['ignore', 'ignore', 'inherit']
    });
    if (status !== 0) throw new Error(`look: the ${id} graft did not build`);
    cpSync(join(cwd, 'dist'), join(GRAFTS, id), { recursive: true });
  }
}

async function serveGraft(page, graft, responses) {
  const answers = { '/apiv1/grafts': [{ id: graft }], ...responses };
  await page.route('**/apiv1/**', (route) => {
    const json = answers[new URL(route.request().url()).pathname];
    return json ? route.fulfill({ json }) : route.fallback();
  });
}

function installedChromium() {
  const named = process.env.LOOK_CHROMIUM || process.env.PW_CHROMIUM_PATH;
  if (named) return named;
  if (existsSync(chromium.executablePath())) return undefined;
  return (process.env.PATH ?? '')
    .split(delimiter)
    .flatMap((dir) => ['chromium', 'chromium-browser', 'google-chrome'].map((n) => join(dir, n)))
    .find((file) => existsSync(file));
}

const slug = (value) => value.replace(/^\//, '').replace(/[^\w]+/g, '-') || 'home';

async function shoot(browser, { url, name, graft, responses, viewport, scheme }) {
  const context = await browser.newContext({
    viewport,
    colorScheme: scheme,
    reducedMotion: 'reduce'
  });
  const page = await context.newPage();
  if (graft) await serveGraft(page, graft, responses);
  await page.goto(url, { waitUntil: 'load', timeout: 120000 });
  await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(800);
  await page.screenshot({
    path: join(SHOTS, `${name}-${viewport.width}x${viewport.height}-${scheme}.png`),
    fullPage: true
  });
  await context.close();
}

async function shootAll(browser, pages) {
  const queue = pages.flatMap((page) =>
    VIEWPORTS.flatMap((viewport) => SCHEMES.map((scheme) => ({ ...page, viewport, scheme })))
  );
  const total = queue.length;
  const worker = async () => {
    for (let shot = queue.shift(); shot; shot = queue.shift()) await shoot(browser, shot);
  };
  await Promise.all(Array.from({ length: PARALLEL }, worker));
  return total;
}

mkdirSync(SHOTS, { recursive: true });
const screens = frontendScreens();
buildGrafts(screens);
start(join(ROOT, 'apps', 'frontend'), ['--port', String(BASE), '--strictPort'], {
  ORCHARD_MOCK: '1',
  ORCHARD_GRAFTS_DIR: GRAFTS
});
start(join(ROOT, 'apps', 'ui-docs'), ['--port', String(BASE + 1), '--strictPort']);
await Promise.all([waitFor(`${FRONTEND}/`), waitFor(`${DOCS}/`)]);

const browser = await chromium.launch({
  args: ['--no-sandbox'],
  executablePath: installedChromium()
});
let saved = await shootAll(
  browser,
  docsRoutes().map((route) => ({ url: `${DOCS}${route}`, name: `ui-docs-${slug(route)}` }))
);

for (const signedIn of [true, false]) {
  if (!signedIn) await fetch(`${FRONTEND}/apiv1/auth/logout`, { method: 'POST' });
  saved += await shootAll(
    browser,
    screens
      .filter((screen) => screen.signedIn === signedIn)
      .map((screen) => ({
        ...screen,
        url: `${FRONTEND}${screen.path}`,
        name: `${screen.area}-${screen.name}`
      }))
  );
}

await browser.close();
console.log(`look: saved ${saved} screenshots to ${SHOTS}`);
process.exit(0);
