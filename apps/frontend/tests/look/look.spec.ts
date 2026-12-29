import { expect, type Route, type TestInfo } from '@playwright/test';
import {
	deploymentPath,
	matches,
	prepare,
	readLook,
	signIn,
	signOut,
	visit,
	WIDTHS,
	type Look
} from './app';
import { drift, readRecorded, recordLooks } from './looks';
import { PREFERENCES, PREFERENCE_SCREENS, SCHEMES } from './preferences';
import { test } from './server';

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

const OVERVIEW = '**/apiv1/overview/orgs/ysws';
const EMPTY = {
	organization: { id: '1543f857-7d13-440a-851e-cca398ead727', slug: 'ysws', name: 'YSWS' },
	currentMember: { role: 'owner', synthetic: false },
	projects: [],
	deployments: [],
	databases: []
};

const STATES: Record<string, (route: Route) => Promise<void>> = {
	empty: (route) => route.fulfill({ json: EMPTY }),
	loading: () => new Promise(() => {}),
	error: (route) => route.fulfill({ status: 500, json: { error: 'The database is away' } })
};

const folder = (info: TestInfo) => info.config.metadata.baseline as string;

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
			expect(drift(readRecorded(folder(info), scheme), looks)).toEqual([]);
		});
	}
});

test.describe('screens', () => {
	for (const width of WIDTHS) {
		for (const scheme of SCHEMES) {
			for (const [name, path] of Object.entries(SCREENS)) {
				test(`${name} at ${width} in ${scheme}`, async ({ page }) => {
					await signIn();
					await prepare(page, scheme, width);
					await visit(page, path || (await deploymentPath('web')));
					await matches(page, `${name} ${width} ${scheme}`);
				});
			}

			for (const [state, answer] of Object.entries(STATES))
				test(`dashboard ${state} at ${width} in ${scheme}`, async ({ page }) => {
					await signIn();
					await prepare(page, scheme, width);
					await page.route(OVERVIEW, answer);
					await visit(page, '/ysws');
					await matches(page, `dashboard ${state} ${width} ${scheme}`);
				});

			test(`repository picker at ${width} in ${scheme}`, async ({ page }) => {
				await signIn();
				await prepare(page, scheme, width);
				await visit(page, '/ysws/projects/flavortown/deployments/new?source=github');
				await matches(page, `repository picker ${width} ${scheme}`, async () => {
					await page.getByRole('button', { name: 'Choose a repository' }).click();
					await expect(page.getByPlaceholder('Search, or paste owner/repo')).toBeFocused();
				});
			});

			test(`sign in at ${width} in ${scheme}`, async ({ page }) => {
				await signOut();
				await prepare(page, scheme, width);
				await visit(page, '/');
				await matches(page, `sign in ${width} ${scheme}`);
				await signIn();
			});
		}
	}

	for (const scheme of SCHEMES)
		test(`admin clusters at 1280 in ${scheme}`, async ({ page }) => {
			await signIn();
			await prepare(page, scheme, 1280);
			await page.setViewportSize({ width: 1280, height: 800 });
			await visit(page, SCREENS['admin clusters']);
			await matches(page, `admin clusters 1280 ${scheme}`);
		});

	for (const scheme of SCHEMES) {
		for (const preference of PREFERENCE_SCREENS) {
			test(`dashboard with ${preference} in ${scheme}`, async ({ page }) => {
				await signIn();
				await prepare(page, scheme, 1440);
				await visit(page, '/ysws', PREFERENCES[preference]);
				await matches(page, `dashboard with ${preference} ${scheme}`);
			});
		}
	}
});
