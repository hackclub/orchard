import { expect, type Page, type Route } from '@playwright/test';
import { PORT, fitHeight, hideVersion, prepare, repaint, signIn, visit } from './app';
import { SCHEMES } from './preferences';
import { test } from './server';

const WIDTHS = [1440, 390];
const LAPTOP = 1280;
const ON_LAPTOPS = ['usage members', 'admin nodes'];
const LIMITS = { threshold: 0.02, maxDiffPixels: 80 };
const MANY = 40;
const LONG_ORG = 'The International Consortium for Extraordinarily Long Organization Names';

const org = (tab: string) => `/ysws/settings?tab=${tab}`;
const user = (tab: string) => `/user/settings?tab=${tab}`;
const usage = (tab: string) => `/ysws/usage?tab=${tab}`;

const press = (page: Page, name: string | RegExp) =>
	page.getByRole('button', { name, exact: true }).filter({ visible: true }).first().click();
const dialog = (page: Page, text: string) =>
	expect(page.getByRole('dialog').filter({ visible: true }).getByText(text).first()).toBeVisible();

async function mockBody(route: Route) {
	const { pathname, search } = new URL(route.request().url());
	const response = await fetch(`http://localhost:${PORT}${pathname}${search}`);
	if (!response.ok) throw new Error(`${pathname} answered ${response.status}`);
	return response.json();
}

const RULES = [
	{ id: 'r1', events: ['deploy.succeeded', 'deploy.failed'], mode: 'deliver', enabled: true },
	{ id: 'r2', events: ['deploy.failed'], mode: 'mute', enabled: false }
].map((rule) => ({
	...rule,
	channelId: 'c1',
	scopeType: 'org',
	scopeId: null,
	inherited: false,
	channel: { id: 'c1', name: '#ysws-alerts', type: 'slack', enabled: true }
}));

async function notifications(page: Page) {
	await page.route('**/apiv1/instance/features', async (route) =>
		route.fulfill({ json: { ...(await mockBody(route)), earlyAccessOpen: true } })
	);
	await page.route('**/notification-rules*', (route) => route.fulfill({ json: RULES }));
}

const projectRules = (page: Page) =>
	page.route('**/sso/providers/*/project-rules', (route) => route.fulfill({ json: [] }));

type Member = {
	id: string;
	user: { id: string; firstName: string; lastName: string; email: string };
};
const manyMembers = (members: Member[]) =>
	Array.from({ length: MANY }, (_, i) => {
		const member = structuredClone(members[i % members.length]);
		member.id = `member-${i}`;
		member.user.id = `user-${i}`;
		member.user.firstName = 'Bartholomew Maximilian';
		member.user.lastName = `Featherstonehaugh-Cholmondeley of Vermont ${i + 1}`;
		member.user.email = `bartholomew.featherstonehaugh.cholmondeley.${i + 1}@engineering.long-company-name.example.test`;
		return member;
	});

async function longMembers(page: Page) {
	const rename = <T extends { slug: string; name: string }>(row: T) =>
		row.slug === 'ysws' ? { ...row, name: LONG_ORG } : row;
	await page.route('**/apiv1/organizations/user', async (route) =>
		route.fulfill({ json: (await mockBody(route)).map(rename) })
	);
	await page.route('**/apiv1/organizations/slug/ysws', async (route) => {
		const body = await mockBody(route);
		await route.fulfill({ json: { ...rename(body), members: manyMembers(body.members) } });
	});
	await page.route(/\/apiv1\/organizations\/[^/]+\/members(\?.*)?$/, async (route) => {
		const body = await mockBody(route);
		await route.fulfill({
			json: Array.isArray(body)
				? manyMembers(body)
				: { ...body, items: manyMembers(body.items), total: MANY }
		});
	});
}

async function clusterPath(page: Page) {
	await visit(page, '/admin/clusters');
	const href = await page.locator('main a[href^="/admin/clusters/"]').first().getAttribute('href');
	if (!href) throw new Error('the clusters page links to no cluster');
	return href;
}

type Screen = {
	path: string | ((page: Page) => Promise<string>);
	ready: string | RegExp;
	data?: (page: Page) => Promise<unknown>;
	open?: (page: Page) => Promise<void>;
};

const SCREENS: Record<string, Screen> = {
	'org database': { path: org('database'), ready: 'Apply minor updates automatically' },
	'org backups': { path: org('backups'), ready: 'orchard-backups' },
	'org status': { path: org('status'), ready: 'No status pages yet' },
	'org sso': { path: org('sso'), ready: 'Require single sign-on', data: projectRules },
	'org scim': { path: org('scim'), ready: 'Sync members from your identity provider' },
	'org notifications': { path: org('notifications'), ready: '#ysws-alerts', data: notifications },
	'org members long': {
		path: org('members'),
		ready: LONG_ORG,
		data: longMembers,
		open: async (page) => {
			const row = page.locator('main tbody tr').filter({ hasText: 'Featherstonehaugh' });
			await expect(row).toHaveCount(MANY);
		}
	},
	'org member access': {
		path: org('members'),
		ready: 'Pending invitations',
		open: async (page) => {
			await page.getByRole('button', { name: '1 project' }).first().click();
			await expect(page.getByRole('menuitem', { name: /^Revoke / })).toBeVisible();
		}
	},
	'org invite': {
		path: org('members'),
		ready: 'Pending invitations',
		open: async (page) => {
			await press(page, 'Invite');
			await expect(page.getByRole('button', { name: 'Send invite' })).toBeVisible();
		}
	},
	'org edit': {
		path: org('members'),
		ready: 'Pending invitations',
		open: async (page) => {
			await press(page, 'Edit');
			await dialog(page, 'Edit organization');
		}
	},
	'org add destination': {
		path: org('notifications'),
		ready: '#ysws-alerts',
		data: notifications,
		open: async (page) => {
			await press(page, 'Add destination');
			await dialog(page, 'Add destination');
		}
	},
	'usage organization': { path: usage('overview'), ready: 'By project' },
	'usage members': {
		path: usage('members'),
		ready: 'Members without their own allowance get this'
	},
	'usage right-sizing': { path: usage('provisioning'), ready: 'Workloads' },
	'usage default allowance': {
		path: usage('members'),
		ready: 'Members without their own allowance get this',
		open: async (page) => {
			await press(page, 'Edit');
			await dialog(page, 'Default allowance');
		}
	},
	'user tokens': { path: user('tokens'), ready: 'deploy bot' },
	'user mcp': { path: user('mcp'), ready: 'This instance has no MCP endpoint yet.' },
	'user security': { path: user('security'), ready: 'Chrome on macOS' },
	'user notifications': {
		path: user('notifications'),
		ready: 'App and database health',
		data: notifications
	},
	'user appearance': { path: user('appearance'), ready: 'Points on the wheel' },
	'user accessibility': { path: user('accessibility'), ready: 'Reduce transparency' },
	'admin instance': { path: '/admin/instance', ready: 'Backup bucket' },
	'admin limits': { path: '/admin/limits', ready: 'Public ports per organization' },
	'admin nodes': { path: '/admin/nodes', ready: 'barn' },
	'admin node': {
		path: '/admin/nodes',
		ready: 'barn',
		open: async (page) => {
			await page.locator('main tbody tr').first().click();
			await dialog(page, 'barn');
		}
	},
	'admin networking': { path: '/admin/networking', ready: 'Resolves to 203.0.113.10' },
	'admin organizations': { path: '/admin/organizations', ready: 'Northwind Labs' },
	'admin organization menu': {
		path: '/admin/organizations',
		ready: 'Northwind Labs',
		open: async (page) => {
			await press(page, 'More for YSWS');
			await expect(page.getByRole('menuitem', { name: 'Resource quotas' })).toBeVisible();
		}
	},
	'admin sso': { path: '/admin/sso', ready: 'Acme Okta' },
	'admin usage': { path: '/admin/usage', ready: 'Total memory requested' },
	'admin backfill': { path: '/admin/backfill', ready: 'Unsized resources' },
	'admin build cache': { path: '/admin/build-cache', ready: 'Environments cached' },
	'admin grafts': { path: '/admin/grafts', ready: 'Status Board' },
	'admin cluster': { path: clusterPath, ready: '124 environments' }
};

for (const width of [...WIDTHS, LAPTOP]) {
	for (const scheme of SCHEMES) {
		for (const [name, { path, ready, data, open }] of Object.entries(SCREENS)) {
			if (width === LAPTOP && !ON_LAPTOPS.includes(name)) continue;
			test(`${name} at ${width} in ${scheme}`, async ({ page }) => {
				await signIn();
				await prepare(page, scheme, width);
				await data?.(page);
				await visit(page, typeof path === 'string' ? path : await path(page));
				const main = page.locator('main');
				await expect(main.getByText(ready).filter({ visible: true }).first()).toBeVisible();
				await fitHeight(page);
				await page.setViewportSize({ width, height: width === LAPTOP ? 800 : 900 });
				await fitHeight(page);
				await repaint(page);
				await open?.(page);
				await hideVersion(page);
				await expect(page).toHaveScreenshot(
					`settings-${name.replaceAll(' ', '-')}-${width}-${scheme}.png`,
					{ animations: 'disabled', ...LIMITS }
				);
			});
		}
	}
}
