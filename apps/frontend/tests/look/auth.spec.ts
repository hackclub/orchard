import { expect, type Page } from '@playwright/test';
import type { OrgLoginContext } from '../../src/lib/components/login/types';
import { PORT, fitHeight, hideVersion, prepare, signIn, signOut, visit } from './app';
import { PREFERENCES, SCHEMES, type Storage } from './preferences';
import { test } from './server';

type Screen = {
	path: string;
	signedIn?: boolean;
	answers?: Record<string, unknown>;
	open?: (page: Page) => Promise<void>;
	storage?: Storage;
};

const WIDTHS = [1440, 390];
const LIMITS = { threshold: 0.02, maxDiffPixels: 80 };
const REDIRECT = encodeURIComponent('http://127.0.0.1:8765/callback');
const SERVER = encodeURIComponent('http://look.localhost');
const MCP = `/mcp/authorize?mcp_state=look&mcp_server=${SERVER}&client_name=Claude&redirect_uri=${REDIRECT}&scope=exec`;

const ORG_LOGIN: OrgLoginContext = {
	organizationId: 'org-northwind',
	name: 'Northwind',
	slug: 'northwind',
	enforced: true,
	branding: { tagline: 'Northwind engineering' },
	providers: [
		{
			id: 'northwind',
			slug: 'northwind',
			name: 'Microsoft',
			preset: 'microsoft',
			protocol: 'oidc',
			label: 'Continue with Microsoft',
			startUrl: '/apiv1/sso/start/northwind'
		}
	]
};

function serialized(value: unknown) {
	const flat: unknown[] = [];
	const add = (item: unknown): number => {
		const at = flat.push(null) - 1;
		if (Array.isArray(item)) flat[at] = item.map(add);
		else if (item && typeof item === 'object')
			flat[at] = Object.fromEntries(Object.entries(item).map(([key, part]) => [key, add(part)]));
		else flat[at] = item;
		return at;
	};
	add(value);
	return flat;
}

async function openOrgLogin(page: Page, search = '') {
	const leaf = { type: 'data', data: serialized({ context: ORG_LOGIN }), uses: {} };
	await page.route('**/northwind/login/__data.json*', (route) =>
		route.fulfill({ json: { type: 'data', nodes: [null, null, leaf] } })
	);
	await page.evaluate((href) => {
		const link = document.createElement('a');
		link.href = href;
		document.body.append(link);
		link.click();
		link.remove();
	}, `/northwind/login${search}`);
	await expect(page.getByText('Northwind requires single sign-on')).toBeVisible();
	if (search) await expect(page.getByText("didn't finish signing you in")).toBeVisible();
}

async function enterEmail(page: Page) {
	await page.getByRole('textbox').first().fill('sam@northwind.example');
	await page.keyboard.press('Enter');
	await expect(page.getByText('Choose how to sign in')).toBeVisible();
}

const signUp: Screen = { path: '/invite/northwind', signedIn: false };
const protect: Screen = {
	path: '/auth/protect?ingressId=store&mode=password&returnTo=https%3A%2F%2Fstore.northwind.example',
	open: async (page) => {
		await page.getByPlaceholder('Password').fill('wrong');
		await page.getByRole('button', { name: 'Continue' }).click();
		await expect(page.getByText('Wrong password.')).toBeVisible();
	}
};

const SCREENS: Record<string, Screen> = {
	'org login': { path: '/', signedIn: false, open: (page) => openOrgLogin(page) },
	'org login error': {
		path: '/',
		signedIn: false,
		open: (page) => openOrgLogin(page, '?error=sso_failed')
	},
	'login methods': { path: '/', signedIn: false, open: enterEmail },
	'login wrong code': {
		path: '/',
		signedIn: false,
		open: async (page) => {
			await enterEmail(page);
			await page.getByText('Email me a code').click();
			await expect(page.locator('#signin-code')).toBeFocused();
			await page.keyboard.type('000000');
			await expect(page.getByText('That code is wrong or expired.')).toBeVisible();
		}
	},
	'setup first step': {
		path: '/setup',
		answers: {
			'/setup/state': {
				steps: [
					{ id: 'passkey', done: false, skipped: false, required: true },
					{ id: 'organization', done: false, skipped: false, required: false }
				],
				complete: false
			}
		}
	},
	'setup claim': {
		path: '/setup/claim?token=look',
		signedIn: false,
		answers: { '/setup/status': { claimable: true } }
	},
	'setup github': { path: '/setup/github' },
	'invite sign up': signUp,
	'invite accept': { path: '/invite/northwind' },
	'invite missing': { path: '/invite/missing', signedIn: false },
	'invite in high contrast': { ...signUp, storage: PREFERENCES['high contrast'] },
	'cli approve': { path: '/cli/auth?port=8765&state=look' },
	'cli done': { path: '/cli/done' },
	'cli failed': { path: '/cli/done?error=state_mismatch' },
	'mcp approve': { path: MCP },
	'oauth failed': { path: '/oauth/callback?error=Denied', signedIn: false },
	'oauth closed': { path: '/oauth/callback?error=signups_disabled', signedIn: false },
	'protect wrong password': protect,
	'protect in high contrast': { ...protect, storage: PREFERENCES['high contrast'] },
	'protect missing': { path: '/auth/protect?ingressId=missing&returnTo=look' },
	'status page': { path: '/status/northwind', signedIn: false },
	'status page missing': { path: '/status/missing', signedIn: false }
};

async function answer(page: Page, answers: Record<string, unknown>) {
	for (const [path, json] of Object.entries(answers)) {
		await page.route(`**/apiv1${path}`, (route) => route.fulfill({ json }));
	}
}

async function unfinished(page: Page) {
	const me = await (await fetch(`http://localhost:${PORT}/apiv1/auth/me`)).json();
	await page.route('**/apiv1/auth/me', (route) =>
		route.fulfill({ json: { ...me, setupCompleted: false } })
	);
}

test.describe('auth screens', () => {
	for (const width of WIDTHS) {
		for (const scheme of SCHEMES) {
			for (const [name, screen] of Object.entries(SCREENS)) {
				test(`${name} at ${width} in ${scheme}`, async ({ page }) => {
					await (screen.signedIn === false ? signOut() : signIn());
					await prepare(page, scheme, width);
					await answer(page, screen.answers ?? {});
					if (screen.path === '/setup') await unfinished(page);
					await visit(page, screen.path, screen.storage);
					await screen.open?.(page);
					await fitHeight(page);
					await hideVersion(page);
					const file = `auth ${name} ${width} ${scheme}`.replaceAll(' ', '-');
					await expect(page).toHaveScreenshot(`${file}.png`, { animations: 'disabled', ...LIMITS });
				});
			}
		}
	}
});
