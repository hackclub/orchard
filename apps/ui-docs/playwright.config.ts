import { defineConfig, devices } from '@playwright/test';
import { bothThemes, bothWidths, everyMode } from './e2e/helpers';

const port = Number(process.env.UI_DOCS_PORT ?? 5180);
const channel = process.env.PW_CHROMIUM_CHANNEL;
const executablePath = process.env.PW_CHROMIUM_PATH;

const apart = [
  'contrast-audit',
  'interrupt',
  'replay',
  'spotlight',
  'alignment',
  'cards',
  'contrast',
  'layout'
];
const named = process.argv
  .slice(2)
  .map((arg) => arg.match(/^(?:.*\/)?([\w-]+)\.spec(?:\.ts)?(?::\d+)*$/)?.[1]);
const skipped = apart
  .filter((name) => !named.includes(name))
  .map((name) => `tests/${name}.spec.ts`);

const viewports = {
  narrow: { width: 375, height: 812 },
  wide: { width: 1440, height: 900 }
};

const groups = {
  'wide-light': undefined,
  'wide-dark': new RegExp(`${everyMode.tag}|${bothThemes.tag}`),
  'narrow-light': new RegExp(`${everyMode.tag}|${bothWidths.tag}`),
  'narrow-dark': new RegExp(everyMode.tag)
};

const sweeps = /tests\/(alignment|cards|contrast|layout)\.spec\.ts/;

const modes = (['narrow', 'wide'] as const).flatMap((size) =>
  (['dark', 'light'] as const).map((scheme) => ({
    name: `${size}-${scheme}`,
    grep: groups[`${size}-${scheme}`],
    workers: size === 'wide' && scheme === 'light' ? '50%' : '25%',
    use: {
      ...devices['Desktop Chrome'],
      viewport: viewports[size],
      colorScheme: scheme,
      ...(channel ? { channel } : {}),
      launchOptions: {
        args: ['--font-render-hinting=none'],
        ...(executablePath ? { executablePath } : {})
      }
    }
  }))
);

export default defineConfig({
  testDir: '.',
  testMatch: /(e2e|tests)\/.*\.spec\.ts/,
  testIgnore: skipped,
  timeout: 60_000,
  expect: { timeout: 20_000 },
  fullyParallel: true,
  workers: '50%',
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: `http://localhost:${port}`,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure'
  },
  projects: modes.flatMap((mode) =>
    mode.name === 'wide-light'
      ? [
          { ...mode, testIgnore: [sweeps, ...skipped] },
          { ...mode, name: 'wide-light-sweeps', testMatch: sweeps, dependencies: ['wide-light'] }
        ]
      : [mode]
  ),
  webServer: {
    command: `vite build && vite preview --port ${port} --strictPort`,
    url: `http://localhost:${port}/`,
    reuseExistingServer: !!process.env.UI_DOCS_REUSE_SERVER,
    timeout: 120_000
  }
});
