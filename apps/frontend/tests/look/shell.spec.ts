import { createHash } from 'node:crypto';
import { expect, type Page } from '@playwright/test';
import { fitHeight, PORT, prepare, quiet, shoot, signIn, visit, WIDTHS } from './app';
import { PREFERENCES, SCHEMES, type Storage } from './preferences';
import { test } from './server';

type Screen = {
	path?: string;
	widths?: number[];
	storage?: Storage;
	answers?: Record<string, unknown>;
	unfinished?: boolean;
	open?: (page: Page) => Promise<void>;
};

const RAIL: Storage = { 'sidebar-collapsed': '1' };
const PLAIN_RAIL: Storage = { ...RAIL, 'project-gradient-enabled': 'false' };
const nav = (page: Page) => page.getByRole('navigation', { name: 'Main' });
const organization = (page: Page) => nav(page).getByRole('button').first();
const account = (page: Page) => nav(page).getByRole('button', { name: '@' });

async function openPalette(page: Page) {
	await page.keyboard.press('Control+k');
	await expect(page.getByRole('combobox').first()).toBeFocused();
}

async function openAccount(page: Page) {
	await account(page).click();
	await expect(page.getByRole('menuitem', { name: 'Sign out' })).toBeVisible();
}

const mockId = (seed: string) => {
	const hash = createHash('sha1').update(`orchard-mock:${seed}`).digest('hex');
	return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-8${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
};
const FLAVORTOWN = mockId('project:ysws:flavortown');
const WORKSPACE = {
	id: 'look',
	name: 'Northwind',
	slug: 'northwind',
	description: 'Everything we ship',
	projects: [{ id: FLAVORTOWN, name: 'flavortown', slug: 'flavortown' }],
	members: []
};

const SWAPPED: Record<string, Screen> = {
	'missing page': { path: '/nope/nope/nope' },
	'home without organization': { path: '/', answers: { '/organizations/user': [] } },
	welcome: {
		path: '/setup',
		unfinished: true,
		answers: { '/setup/state': { steps: [], complete: true } }
	},
	onboarding: {
		path: '/invite/northwind',
		open: async (page) => {
			await page.getByRole('button', { name: 'Accept' }).click();
			await expect(page.getByText('Confirm your profile')).toBeVisible();
			await expect(page.getByText('Invitation accepted')).toBeHidden({ timeout: 20_000 });
		}
	},
	'new resource': {
		path: '/ysws/workspaces/northwind/projects/flavortown',
		answers: { '/workspaces/slug/northwind': WORKSPACE },
		open: async (page) => {
			await page
				.getByRole('button', { name: /^(New|Create resource)$/ })
				.first()
				.click();
			await expect(page.getByText('Create new resource')).toBeVisible();
		}
	},
	'database starting': { path: `/ysws/databases/${mockId(`db:${FLAVORTOWN}:votes`)}` }
};

const SCREENS: Record<string, Screen> = {
	'sidebar collapsed': {
		widths: [1440],
		storage: PLAIN_RAIL,
		open: async (page) => {
			const nav = page.locator('.deck-host nav').first();
			await expect(nav).toBeVisible();
			const cut = await nav.evaluate((bar) => {
				const { left, right } = bar.getBoundingClientRect();
				return [...bar.querySelectorAll('a, button')]
					.filter((el) => el.checkVisibility({ visibilityProperty: true, opacityProperty: true }))
					.map((el) => [el, el.getBoundingClientRect()] as const)
					.filter(([, box]) => box.left < left - 0.5 || box.right > right + 0.5)
					.map(([el]) => el.getAttribute('aria-label') ?? el.textContent?.trim());
			});
			expect(cut).toEqual([]);
		}
	},
	'sidebar collapsed account menu': { widths: [1440], storage: RAIL, open: openAccount },
	'organization menu': {
		widths: [1440],
		open: async (page) => {
			await organization(page).click();
			await expect(page.getByRole('menuitem', { name: 'Organization settings' })).toBeVisible();
		}
	},
	'account menu': { widths: [1440], open: openAccount },
	'command line': {
		widths: [1440],
		open: async (page) => {
			await openAccount(page);
			await page.getByRole('menuitem', { name: 'Command line' }).click();
			await expect(page.getByRole('dialog').first()).toBeVisible();
		}
	},
	'mobile nav': {
		widths: [390],
		open: async (page) => {
			await page.getByRole('button', { name: 'Open navigation' }).click();
			await page.mouse.move(389, 600);
			await expect(account(page)).toBeVisible();
		}
	},
	palette: { open: openPalette },
	'palette results': {
		open: async (page) => {
			await openPalette(page);
			await page.keyboard.type('web');
		}
	},
	'palette without results': {
		open: async (page) => {
			await openPalette(page);
			await page.keyboard.type('zzzz');
		}
	},
	'dashboard search': {
		open: async (page) => {
			await page
				.locator('main')
				.getByPlaceholder('Search apps')
				.filter({ visible: true })
				.fill('zzzz');
			await expect(page.getByText('No matching apps')).toBeVisible();
		}
	},
	'new app': { path: '/ysws/new' },
	'audit log': { path: '/admin/audit-logs' },
	...SWAPPED,
	...Object.fromEntries(
		Object.entries(SWAPPED).map(([name, screen]) => [
			`${name} in high contrast`,
			{ ...screen, widths: [1440], storage: PREFERENCES['high contrast'] }
		])
	)
};

async function answer(page: Page, screen: Screen) {
	const answers = { ...screen.answers };
	if (screen.unfinished) {
		const me = await (await fetch(`http://localhost:${PORT}/apiv1/auth/me`)).json();
		answers['/auth/me'] = { ...me, setupCompleted: false };
	}
	for (const [path, json] of Object.entries(answers)) {
		await page.route(`**/apiv1${path}`, (route) => route.fulfill({ json }));
	}
}

test.describe('shell', () => {
	for (const scheme of SCHEMES) {
		for (const [name, screen] of Object.entries(SCREENS)) {
			for (const width of screen.widths ?? WIDTHS) {
				test(`${name} at ${width} in ${scheme}`, async ({ page }) => {
					await signIn();
					await prepare(page, scheme, width);
					await answer(page, screen);
					await visit(page, screen.path ?? '/ysws', screen.storage);
					if (!screen.open) await fitHeight(page);
					await screen.open?.(page);
					await quiet(page);
					await shoot(page, `shell ${name} ${width} ${scheme}`);
				});
			}
		}
	}
});
