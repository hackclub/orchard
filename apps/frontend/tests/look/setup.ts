import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { chromium, type FullConfig } from '@playwright/test';
import { buildGrafts } from '../../mock/build-grafts.ts';
import { readRecorded } from './looks';
import { SCHEMES } from './preferences';
import { APP, GRAFTS, MOCK } from './server';

const run = promisify(execFile);

async function sameBrowser(config: FullConfig) {
	const { launchOptions, channel } = config.projects[0].use;
	const browser = await chromium.launch({ ...launchOptions, channel });
	const version = browser.version();
	await browser.close();
	for (const scheme of SCHEMES) {
		const recorded = readRecorded(config.metadata.baseline, scheme)?.chromium;
		if (recorded === version) continue;
		throw new Error(
			recorded
				? `the baseline was recorded with Chromium ${recorded}, but this is Chromium ${version}. Point PW_CHROMIUM_PATH at ${recorded}, or record main again with look:baseline`
				: `no ${scheme} baseline is recorded. Record main with look:baseline`
		);
	}
}

export default async function setup(config: FullConfig) {
	if (config.updateSnapshots !== 'all') await sameBrowser(config);
	await Promise.all([
		run('pnpm', ['exec', 'vite', 'build'], { cwd: APP, env: MOCK, maxBuffer: Infinity }),
		buildGrafts(GRAFTS)
	]);
}
