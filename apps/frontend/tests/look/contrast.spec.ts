import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, type Page } from '@playwright/test';
import {
	crowd,
	fails,
	FLOATS,
	openAudit,
	openEach,
	OVERLAYS,
	paint,
	pale,
	scan,
	scanEach,
	still,
	THEMES,
	told,
	type Finding
} from '../../../../packages/ui/audit/contrast';
import { deploymentPath, fitHeight, PORT, prepare, quiet, signIn, visit } from './app';
import { mainsOwn } from './main-text';
import { PREFERENCES } from './preferences';
import { test } from './server';

const REPORT = process.env.CONTRAST_REPORT;
const WIDTH = 1440;
const STATES = ['rest', 'hover', 'pressed', 'focused'] as const;
const SCREENS: Record<string, string> = {
	dashboard: '/ysws',
	project: '/ysws/projects/flavortown',
	deployment: '',
	'new app': '/ysws/projects/flavortown/deployments/new',
	settings: '/ysws/settings',
	instance: '/admin/instance',
	account: '/user/settings',
	'admin home': '/admin',
	'admin users': '/admin/users',
	'admin clusters': '/admin/clusters',
	setup: '/setup'
};

function check(name: string, found: Finding[], stuck: string[] = []) {
	if (REPORT) {
		mkdirSync(REPORT, { recursive: true });
		writeFileSync(join(REPORT, `orchard-${name.replaceAll(' ', '-')}.json`), JSON.stringify(found));
	}
	const lines = [
		...stuck,
		...found.filter((finding) => fails(finding) && !mainsOwn(finding)).map(told)
	];
	expect(lines, lines.join('\n')).toEqual([]);
}

const OVERVIEW = {
	installer: true,
	skipped: [],
	locked: { publicIp: true, cname: true, appDomain: true, email: true, limits: true },
	mcp: { deployed: false, enabled: false, url: null, locked: true },
	emailConfigured: true,
	certificate: { state: 'external', host: null, message: null },
	items: [
		{ id: 'github', title: 'GitHub', value: '', state: 'configured', detail: null, href: '/' }
	]
};
const ANSWERS = {
	'setup/overview': OVERVIEW,
	'admin/instance-config/storage': { configured: false, lockedFields: [] },
	'setup/state': {
		complete: false,
		steps: ['passkey', 'organization'].map((id) => ({ id, done: true, skipped: false }))
	}
};

async function askForStorage(page: Page) {
	const me = await (await fetch(`http://localhost:${PORT}/apiv1/auth/me`)).json();
	const answers = { ...ANSWERS, 'auth/me': { ...me, setupCompleted: false } };
	for (const [path, json] of Object.entries(answers))
		await page.route(`**/apiv1/${path}`, (route) => route.fulfill({ json }));
}

async function show(page: Page, path: string, dark: boolean, high = false) {
	await signIn();
	await prepare(page, dark ? 'dark' : 'light', WIDTH);
	if (path === SCREENS.setup) await askForStorage(page);
	await visit(
		page,
		path || (await deploymentPath('web')),
		high ? PREFERENCES['high contrast'] : {}
	);
	await still(page);
}

test.describe('contrast', () => {
	test.describe.configure({ timeout: 240_000 });

	for (const [name, path] of Object.entries(SCREENS)) {
		for (const dark of [false, true]) {
			const title = `${name} in ${dark ? 'dark' : 'light'}`;
			const component = `orchard ${name}`;
			const themes = THEMES.filter((theme) => theme.dark === dark);

			test(title, async ({ page }) => {
				const cdp = await openAudit(page);
				const found: Finding[] = [];
				for (const theme of themes) {
					await show(page, path, dark, theme.high);
					await fitHeight(page);
					await still(page);
					const seen = await scanEach(page, cdp, {
						component,
						scope: 'body',
						themes: [theme],
						states: [...STATES]
					});
					expect(seen.length).toBeGreaterThan(10);
					found.push(...seen);
				}
				check(title, found);
			});

			test(`${title}, opened`, async ({ page }) => {
				const cdp = await openAudit(page);
				const found: Finding[] = [];
				const stuck: string[] = [];
				for (const theme of themes) {
					const again = () => show(page, path, dark, theme.high);
					await again();
					const opened = await openEach(page, cdp, {
						component,
						dark,
						themes: [theme],
						within: 'body',
						again
					});
					found.push(...opened.found);
					stuck.push(...opened.stuck);
				}
				check(`${title} opened`, found, stuck);
			});
		}
	}

	for (const high of [false, true]) {
		const theme = THEMES.find((theme) => theme.dark && theme.high === high)!;
		test(`the provider menu in setup is readable, ${theme.name}`, async ({ page }) => {
			const cdp = await openAudit(page);
			await show(page, SCREENS.setup, true);
			const provider = page.locator('.step [aria-haspopup=listbox]').first();
			await provider.scrollIntoViewIfNeeded();
			await paint(page, theme);
			await provider.focus();
			await provider.press('Enter');
			await expect(page.locator(FLOATS).first()).toBeVisible();
			await quiet(page);
			await still(page);
			if (!high) await crowd(page, true);
			const found = await scan(page, cdp, {
				component: 'setup',
				scope: OVERLAYS,
				theme,
				state: 'open'
			});
			const rows = found.filter(({ kind }) => kind === 'text');
			expect(rows.length).toBeGreaterThan(2);
			expect(rows.filter(({ ground }) => !pale(ground)).map(told)).toEqual([]);
			expect(found.filter(fails).map(told)).toEqual([]);
		});
	}
});
