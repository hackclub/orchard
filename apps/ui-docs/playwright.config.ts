import { defineConfig, devices } from '@playwright/test';

const port = Number(process.env.UI_DOCS_PORT ?? 5180);
const channel = process.env.PW_CHROMIUM_CHANNEL;
const executablePath = process.env.PW_CHROMIUM_PATH;

const viewports = {
  narrow: { width: 375, height: 812 },
  wide: { width: 1440, height: 900 }
};

const modes = (['narrow', 'wide'] as const).flatMap((size) =>
  (['light', 'dark'] as const).map((scheme) => ({
    name: `${size}-${scheme}`,
    use: {
      ...devices['Desktop Chrome'],
      viewport: viewports[size],
      colorScheme: scheme,
      ...(channel ? { channel } : {}),
      ...(executablePath ? { launchOptions: { executablePath } } : {})
    }
  }))
);

export default defineConfig({
  testDir: '.',
  testMatch: /(e2e|tests)\/.*\.spec\.ts/,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: `http://localhost:${port}`,
    trace: 'retain-on-failure'
  },
  projects: modes,
  webServer: {
    command: `pnpm exec vite dev --port ${port} --strictPort`,
    url: `http://localhost:${port}/`,
    reuseExistingServer: true,
    timeout: 120_000
  }
});
