import { fileURLToPath } from 'node:url';
import { defineConfig, devices } from '@playwright/test';
import { ORIGIN, PORT } from './app';

const channel = process.env.PW_CHROMIUM_CHANNEL;
const executablePath = process.env.PW_CHROMIUM_PATH;
const baseline = process.env.LOOK_BASELINE ?? fileURLToPath(new URL('baseline', import.meta.url));
const freeze = new URL('freeze.mjs', import.meta.url).href;

export default defineConfig({
	testDir: '.',
	testMatch: '*.spec.ts',
	outputDir: '../../test-results/look',
	snapshotPathTemplate: `${baseline}/{arg}{ext}`,
	timeout: 90_000,
	fullyParallel: false,
	workers: 1,
	retries: 0,
	reporter: 'list',
	metadata: { baseline },
	use: {
		...devices['Desktop Chrome'],
		...(channel ? { channel } : {}),
		baseURL: ORIGIN,
		locale: 'en-US',
		timezoneId: 'UTC',
		serviceWorkers: 'block',
		launchOptions: {
			...(executablePath ? { executablePath } : {}),
			args: [
				`--host-resolver-rules=MAP look.localhost:80 127.0.0.1:${PORT}`,
				'--font-render-hinting=none',
				'--disable-lcd-text',
				'--disable-gpu',
				'--disable-partial-raster'
			]
		}
	},
	webServer: {
		command: `pnpm exec vite build && NODE_OPTIONS='--import ${freeze}' pnpm exec vite preview --port ${PORT} --strictPort`,
		cwd: fileURLToPath(new URL('../..', import.meta.url)),
		env: { ORCHARD_MOCK: '1' },
		url: `http://localhost:${PORT}/login`,
		reuseExistingServer: false,
		timeout: 300_000
	}
});
