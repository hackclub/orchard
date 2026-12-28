import { defineConfig, devices } from '@playwright/test';

const port = Number(process.env.HARNESS_PORT ?? 3000);
const ptyPort = Number(process.env.FAKE_PTY_PORT ?? 7681);
const mockPort = Number(process.env.MOCK_PORT ?? 3010);
const chromiumChannel = process.env.PW_CHROMIUM_CHANNEL;

const chromium = {
	...devices['Desktop Chrome'],
	...(chromiumChannel ? { channel: chromiumChannel } : {})
};

export default defineConfig({
	testDir: './tests',
	testMatch: /.*\.spec\.ts/,
	timeout: 60_000,
	expect: { timeout: 10_000 },
	fullyParallel: false,
	workers: 1,
	retries: process.env.CI ? 1 : 0,
	reporter: process.env.CI ? [['github'], ['list']] : 'list',
	use: {
		baseURL: `http://localhost:${port}`,
		trace: 'retain-on-failure'
	},
	projects: [
		{
			name: 'chromium',
			testDir: './tests/terminal',
			use: chromium
		},
		{ name: 'webkit', testDir: './tests/terminal', use: { ...devices['Desktop Safari'] } },
		{
			name: 'firefox',
			testDir: './tests/terminal',
			use: { ...devices['Desktop Firefox'] }
		},
		{
			name: 'app',
			testDir: './tests/app',
			use: { ...chromium, baseURL: `http://localhost:${mockPort}` }
		}
	],
	webServer: [
		{
			command: `FAKE_PTY_PORT=${ptyPort} FAKE_PTY_DELAY_MS=120 node tests/terminal/fake-pty.mjs`,
			port: ptyPort,
			reuseExistingServer: !process.env.CI,
			timeout: 30_000
		},
		{
			command: `pnpm dev --port ${port} --strictPort`,
			url: `http://localhost:${port}/dev/terminal-harness`,
			reuseExistingServer: !process.env.CI,
			timeout: 180_000
		},
		{
			command: `pnpm dev:mock --port ${mockPort} --strictPort`,
			url: `http://localhost:${mockPort}/apiv1/instance/features`,
			reuseExistingServer: !process.env.CI,
			timeout: 180_000
		}
	]
});
