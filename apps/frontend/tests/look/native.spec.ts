import { expect } from '@playwright/test';
import { deploymentPath, prepare, signIn, visit } from './app';
import { nativeControls } from './native';
import { test } from './server';

const project = '/ysws/projects/hackclub-site';
const settings = ['general', 'members', 'security', 'sso', 'clusters', 'registries', 'audit'];
const account = ['profile', 'appearance', 'notifications', 'tokens', 'sandbox'];
const admin = ['', '/instance', '/clusters', '/users', '/limits', '/networking', '/audit-logs'];

const SCREENS: Record<string, string[]> = {
	apps: ['/', '/ysws', '/ysws/usage', '/ysws/jobs', '/ysws/jobs/new', '/ysws/databases'],
	project: [project, `${project}/templates/new`, `${project}/compose-stacks/new`],
	create: ['/ysws/new', `${project}/deployments/new?source=github`, '/ysws/projects/new'],
	settings: settings.map((tab) => `/ysws/settings?tab=${tab}`),
	account: account.map((tab) => `/user/settings?tab=${tab}`),
	admin: admin.map((path) => `/admin${path}`),
	outside: ['/login', '/setup', '/invite/northwind', '/status/northwind', '/mcp/authorize']
};

for (const [name, paths] of Object.entries(SCREENS))
	test(`no ${name} screen shows a control the browser draws`, async ({ page }) => {
		await prepare(page, 'light', 1440);
		await signIn();
		for (const path of paths) {
			await visit(page, path);
			expect(await nativeControls(page), path).toEqual([]);
		}
	});

test('no app tab shows a control the browser draws', async ({ page }) => {
	await prepare(page, 'light', 1440);
	await signIn();
	const app = await deploymentPath('web');
	for (const tab of ['', 'observe', 'files', 'settings', 'environment']) {
		await visit(page, tab ? `${app}?tab=${tab}` : app);
		expect(await nativeControls(page), tab || 'overview').toEqual([]);
	}
});
