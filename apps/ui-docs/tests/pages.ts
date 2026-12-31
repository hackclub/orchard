import { readdirSync, readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { resolve } from 'node:path';
import type { Page } from '@playwright/test';

const app = resolve(import.meta.dirname, '..');

function under(dir: string, base = ''): string[] {
  return readdirSync(resolve(app, 'src/routes', dir), { withFileTypes: true, recursive: true })
    .filter((entry) => entry.name === '+page.svelte')
    .map((entry) => entry.parentPath.slice(resolve(app, 'src/routes').length))
    .filter((path) => path.startsWith(base) && !path.includes('['))
    .sort();
}

export const COMPONENTS = under('components').filter((path) => path !== '/components');
export const SCREENS = under('screens');
export const FOUNDATIONS = [
  '/',
  '/rules',
  '/tokens',
  '/foundations/typography',
  '/corners',
  '/motion',
  '/materials',
  '/patterns'
];
export const PAGES = [...FOUNDATIONS, '/components', ...COMPONENTS, ...SCREENS];

export const shards = (paths: string[], count: number) =>
  Array.from({ length: count }, (_, at) => paths.filter((_, i) => i % count === at));

const source = stripTypeScriptTypes(
  readFileSync(resolve(app, '../../packages/ui/src/reticle/measure.ts'), 'utf8')
);
const names = [...source.matchAll(/^export (?:const|function) (\w+)/gm)].map(([, name]) => name);
export const RETICLE = `window.reticle = (() => {${source.replace(/^export /gm, '')}
return { ${names.join(', ')} }; })();`;

export async function open(page: Page, path: string) {
  await page.goto(path);
  await page.locator('html[data-ready]:not(.font-wait)').waitFor({ state: 'attached' });
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
}
