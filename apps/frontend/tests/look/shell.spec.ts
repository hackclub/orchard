import { expect, type Page } from '@playwright/test';
import { fitHeight, prepare, quiet, shoot, signIn, visit, WIDTHS } from './app';
import { SCHEMES, type Storage } from './preferences';
import { test } from './server';

type Screen = {
	path?: string;
	widths?: number[];
	storage?: Storage;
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

const SCREENS: Record<string, Screen> = {
	'sidebar collapsed': { widths: [1440], storage: PLAIN_RAIL },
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
			await expect(page.getByText('Nothing matches')).toBeVisible();
		}
	},
	'new app': { path: '/ysws/new' },
	'audit log': { path: '/admin/audit-logs' },
	'missing page': { path: '/nope/nope/nope' }
};

test.describe('shell', () => {
	for (const scheme of SCHEMES) {
		for (const [name, screen] of Object.entries(SCREENS)) {
			for (const width of screen.widths ?? WIDTHS) {
				test(`${name} at ${width} in ${scheme}`, async ({ page }) => {
					await signIn();
					await prepare(page, scheme, width);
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
