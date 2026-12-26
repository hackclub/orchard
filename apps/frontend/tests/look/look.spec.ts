import { expect, test, type Page, type TestInfo } from '@playwright/test';
import {
	deploymentPath,
	fitHeight,
	hideVersion,
	prepare,
	readLook,
	signIn,
	signOut,
	visit,
	type Look
} from './app';
import { drift, readRecorded, recordLooks } from './looks';
import { PREFERENCES, PREFERENCE_SCREENS, SCHEMES } from './preferences';

const WIDTHS = [1440, 390];
const SCREENS: Record<string, string> = {
	dashboard: '/ysws',
	project: '/ysws/projects/flavortown',
	deployment: '',
	settings: '/ysws/settings',
	account: '/user/settings',
	'admin home': '/admin',
	'admin users': '/admin/users',
	'admin clusters': '/admin/clusters'
};
const SAME_BROWSER = { threshold: 0.02, maxDiffPixels: 80 };
const OTHER_BROWSER = { threshold: 0.2, maxDiffPixelRatio: 0.01 };

const folder = (info: TestInfo) => info.config.metadata.baseline as string;
const slug = (name: string) => name.replaceAll(' ', '-');

async function matches(page: Page, info: TestInfo, name: string) {
	await fitHeight(page);
	await hideVersion(page);
	const recorded = readRecorded(folder(info)).chromium;
	const version = page.context().browser()!.version();
	await expect(page).toHaveScreenshot(`${slug(name)}.png`, {
		animations: 'disabled',
		...(recorded === '' || recorded === version ? SAME_BROWSER : OTHER_BROWSER)
	});
}

test.describe('theme variables', () => {
	for (const scheme of SCHEMES) {
		test(`every preference in ${scheme}`, async ({ page }, info) => {
			test.setTimeout(400_000);
			await signIn();
			await prepare(page, scheme, 1440);
			const looks: Record<string, Look> = {};
			for (const [name, storage] of Object.entries(PREFERENCES)) {
				await visit(page, '/user/settings', storage);
				looks[name] = await readLook(page);
			}
			if (info.config.updateSnapshots === 'all') {
				recordLooks(folder(info), page.context().browser()!.version(), scheme, looks);
				return;
			}
			expect(drift(readRecorded(folder(info)), scheme, looks)).toEqual([]);
		});
	}
});

test.describe('screens', () => {
	for (const width of WIDTHS) {
		for (const scheme of SCHEMES) {
			for (const [name, path] of Object.entries(SCREENS)) {
				test(`${name} at ${width} in ${scheme}`, async ({ page }, info) => {
					await signIn();
					await prepare(page, scheme, width);
					await visit(page, path || (await deploymentPath('web')));
					await matches(page, info, `${name} ${width} ${scheme}`);
				});
			}

			test(`sign in at ${width} in ${scheme}`, async ({ page }, info) => {
				await signOut();
				await prepare(page, scheme, width);
				await visit(page, '/');
				await matches(page, info, `sign in ${width} ${scheme}`);
				await signIn();
			});
		}
	}

	for (const scheme of SCHEMES) {
		for (const preference of PREFERENCE_SCREENS) {
			test(`dashboard with ${preference} in ${scheme}`, async ({ page }, info) => {
				await signIn();
				await prepare(page, scheme, 1440);
				await visit(page, '/ysws', PREFERENCES[preference]);
				await matches(page, info, `dashboard with ${preference} ${scheme}`);
			});
		}
	}
});
