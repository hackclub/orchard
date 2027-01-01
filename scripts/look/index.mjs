import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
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
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
  { width: 1440, height: 900 }
];
const SCHEMES = ['light', 'dark'];
const PARALLEL = 6;
const ONLY = process.argv.slice(2);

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
process.on('exit', stopAll);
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

async function openEarlyAccess(page) {
  await page.route('**/apiv1/instance/features', async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      json: { ...(await response.json()), earlyAccessOpen: true }
    });
  });
}

async function shoot(
  browser,
  {
    url,
    name,
    earlyAccess,
    responses,
    ready,
    storage = {},
    click,
    press,
    scrollTo,
    viewport,
    scheme
  }
) {
  const context = await browser.newContext({
    viewport,
    colorScheme: scheme,
    reducedMotion: 'reduce'
  });
  await context.addInitScript((entries) => {
    for (const [key, value] of Object.entries(entries)) localStorage.setItem(key, value);
  }, storage);
  const page = await context.newPage();
  if (earlyAccess) await openEarlyAccess(page);
  for (const [path, json] of Object.entries(responses ?? {})) {
    await page.route(`${new URL(url).origin}${path}`, (route) => route.fulfill({ json }));
  }
  await page.goto(url, { waitUntil: 'load', timeout: 120000 });
  await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {});
  if (ready) await page.getByText(ready).waitFor();
  await page.waitForTimeout(800);
  if (click) await page.getByRole('button', { name: click, exact: true }).click();
  if (press) await page.keyboard.press(press);
  if (click || press) await page.waitForTimeout(800);
  if (scrollTo) {
    await page
      .getByText(scrollTo)
      .first()
      .evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(200);
  }
  await page.screenshot({
    path: join(SHOTS, `${name}-${viewport.width}x${viewport.height}-${scheme}.png`),
    fullPage: true
  });
  await context.close();
}

async function shootAll(browser, pages) {
  const queue = pages.flatMap((page) =>
    VIEWPORTS.filter(({ width }) => !page.widths || page.widths.includes(width)).flatMap(
      (viewport) => SCHEMES.map((scheme) => ({ ...page, viewport, scheme }))
    )
  );
  const total = queue.length;
  const worker = async () => {
    for (let shot = queue.shift(); shot; shot = queue.shift()) await shoot(browser, shot);
  };
  await Promise.all(Array.from({ length: PARALLEL }, worker));
  return total;
}

mkdirSync(SHOTS, { recursive: true });
const app = join(ROOT, 'apps', 'frontend');
execFileSync(process.execPath, ['mock/build-grafts.ts'], { cwd: app, stdio: 'inherit' });
start(app, ['--port', String(BASE), '--strictPort'], {
  ORCHARD_MOCK: '1',
  ORCHARD_GRAFTS_DIR: 'node_modules/.orchard-grafts'
});
if (!ONLY.length)
  start(join(ROOT, 'apps', 'ui-docs'), ['--port', String(BASE + 1), '--strictPort']);
await Promise.all([waitFor(`${FRONTEND}/`), ...(ONLY.length ? [] : [waitFor(`${DOCS}/`)])]);

const browser = await chromium.launch({
  args: ['--no-sandbox'],
  executablePath: installedChromium()
});
let saved = 0;
const screens = frontendScreens().filter(
  (screen) => !ONLY.length || ONLY.includes(`${screen.area}-${screen.name}`)
);
const missing = ONLY.filter((name) => !screens.some((s) => `${s.area}-${s.name}` === name));
if (missing.length) {
  console.error(`look: no screen called ${missing.join(', ')}`);
  process.exit(1);
}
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

if (!ONLY.length) {
  saved += await shootAll(
    browser,
    docsRoutes().map((route) => ({ url: `${DOCS}${route}`, name: `ui-docs-${slug(route)}` }))
  );
}

await browser.close();
console.log(`look: saved ${saved} screenshots to ${SHOTS}`);
process.exit(0);
