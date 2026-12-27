import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { defineConfig, devices } from '@playwright/test';
import { ORIGIN, PORT } from './app';
import { COMPARES } from './compare';

const channel = process.env.PW_CHROMIUM_CHANNEL;
const executablePath = process.env.PW_CHROMIUM_PATH;
const baseline = process.env.LOOK_BASELINE ?? fileURLToPath(new URL('baseline', import.meta.url));
const workers = Number(process.env.LOOK_WORKERS ?? Math.min(availableParallelism(), 10));

export default defineConfig({
	testDir: '.',
	testMatch: '*.spec.ts',
	outputDir: '../../test-results/look',
	snapshotPathTemplate: `${baseline}/{arg}{ext}`,
	timeout: 90_000,
	fullyParallel: true,
	workers,
	globalSetup: './setup.ts',
	updateSnapshots: 'none',
	ignoreSnapshots: !COMPARES,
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
	}
});
