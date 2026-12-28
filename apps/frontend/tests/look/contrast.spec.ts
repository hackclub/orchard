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
	scan,
	still,
	THEMES,
	told,
	type Finding
} from '../../../../packages/ui/audit/contrast';
import { deploymentPath, fitHeight, prepare, quiet, signIn, visit } from './app';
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
	setup: '/dev/ui/setup'
};

function check(name: string, found: Finding[], stuck: string[] = []) {
	if (REPORT) {
		mkdirSync(REPORT, { recursive: true });
		writeFileSync(join(REPORT, `orchard-${name.replaceAll(' ', '-')}.json`), JSON.stringify(found));
		for (const line of stuck) console.log(`stuck: ${name}: ${line}`);
		return;
	}
	const lines = [...stuck, ...found.filter(fails).map(told)];
	expect(lines, lines.join('\n')).toEqual([]);
}

async function show(page: Page, path: string, dark: boolean) {
	await signIn();
	await prepare(page, dark ? 'dark' : 'light', WIDTH);
	await visit(page, path || (await deploymentPath('web')));
	await still(page);
}

test.describe('contrast', () => {
	for (const [name, path] of Object.entries(SCREENS)) {
		for (const dark of [false, true]) {
			const title = `${name} in ${dark ? 'dark' : 'light'}`;
			const component = `orchard ${name}`;
			const themes = THEMES.filter((theme) => theme.dark === dark);

			test(title, async ({ page }) => {
				const cdp = await openAudit(page);
				await show(page, path, dark);
				await fitHeight(page);
				await still(page);
				const found: Finding[] = [];
				for (const theme of themes) {
					await paint(page, theme);
					for (const state of STATES)
						found.push(...(await scan(page, cdp, { component, scope: 'body', theme, state })));
				}
				expect(found.length).toBeGreaterThan(20);
				check(title, found);
			});

			test(`${title}, opened`, async ({ page }) => {
				const cdp = await openAudit(page);
				const again = () => show(page, path, dark);
				await again();
				const { found, stuck } = await openEach(page, cdp, {
					component,
					dark,
					within: 'body',
					again
				});
				check(`${title} opened`, found, stuck);
			});
		}
	}

	for (const high of [false, true]) {
		const theme = THEMES.find((theme) => theme.dark && theme.high === high)!;
		test(`the provider menu in setup is readable, ${theme.name}`, async ({ page }) => {
			const cdp = await openAudit(page);
			await show(page, '/dev/ui/setup', true);
			const provider = page.getByRole('button', { name: /Provider/ }).first();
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
			expect(found.filter(({ kind }) => kind === 'text').length).toBeGreaterThan(2);
			expect(found.filter(fails).map(told)).toEqual([]);
		});
	}
});
