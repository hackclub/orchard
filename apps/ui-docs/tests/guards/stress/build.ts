import { readFile } from 'node:fs/promises';
import { extname, resolve } from 'node:path';
import { svelte, vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';
import type { BrowserContext } from '@playwright/test';
import { build } from 'vite';

const TYPES: Record<string, string> = {
  '.css': 'text/css',
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.woff2': 'font/woff2'
};

export async function buildStress(outDir: string) {
  await build({
    configFile: false,
    root: import.meta.dirname,
    base: '/stress/',
    logLevel: 'error',
    plugins: [tailwindcss(), svelte({ configFile: false, preprocess: vitePreprocess() })],
    build: { outDir, emptyOutDir: true, minify: false, target: 'esnext' }
  });
}

export const serveStress = (context: BrowserContext, dir: string) =>
  context.route('**/stress/**', async (route) => {
    const { pathname } = new URL(route.request().url());
    const file = extname(pathname) ? pathname.replace('/stress/', '') : 'index.html';
    await route.fulfill({
      body: await readFile(resolve(dir, file)),
      contentType: TYPES[extname(file)] ?? 'application/octet-stream'
    });
  });
