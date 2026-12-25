import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';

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

const slug = (value) => value.replace(/^\//, '').replace(/[^\w]+/g, '-') || 'home';

async function shoot(browser, origin, path, name, count) {
  for (const viewport of VIEWPORTS) {
    for (const scheme of SCHEMES) {
      const context = await browser.newContext({
        viewport,
        colorScheme: scheme,
        reducedMotion: 'reduce'
      });
      const page = await context.newPage();
      await page.goto(`${origin}${path}`, { waitUntil: 'load', timeout: 120000 });
      await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {});
      await page.waitForTimeout(800);
      await page.screenshot({
        path: join(SHOTS, `${name}-${viewport.width}x${viewport.height}-${scheme}.png`),
        fullPage: true
      });
      await context.close();
      count.n++;
    }
  }
}

mkdirSync(SHOTS, { recursive: true });
start(join(ROOT, 'apps', 'frontend'), ['--port', String(BASE), '--strictPort'], {
  ORCHARD_MOCK: '1'
});
start(join(ROOT, 'apps', 'ui-docs'), ['--port', String(BASE + 1), '--strictPort']);
await Promise.all([waitFor(`${FRONTEND}/`), waitFor(`${DOCS}/`)]);

const launch = { args: ['--no-sandbox'] };
if (process.env.LOOK_CHROMIUM) launch.executablePath = process.env.LOOK_CHROMIUM;
const browser = await chromium.launch(launch);
const count = { n: 0 };

for (const route of docsRoutes()) {
  await shoot(browser, DOCS, route, `ui-docs-${slug(route)}`, count);
}

const screens = frontendScreens();
for (const signedIn of [true, false]) {
  if (!signedIn) await fetch(`${FRONTEND}/apiv1/auth/logout`, { method: 'POST' });
  for (const screen of screens.filter((s) => s.signedIn === signedIn)) {
    await shoot(browser, FRONTEND, screen.path, `${screen.area}-${screen.name}`, count);
  }
}

await browser.close();
console.log(`look: saved ${count.n} screenshots to ${SHOTS}`);
process.exit(0);
