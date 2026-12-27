import { expect, type Page, type Route } from '@playwright/test';
import { prepare, signIn, visit } from './app';
import { test } from './server';

const OVERVIEW = '**/apiv1/overview/orgs/ysws';
const JOBS = '**/apiv1/organizations/*/jobs';
const FAILED = "Couldn't load everything in this organization.";

const opener = (page: Page) => page.getByRole('button', { name: 'Open navigation' });
const drawer = (page: Page) => page.locator('.deck-host--drawer-open');
const palette = (page: Page) => page.getByRole('dialog', { name: 'Command palette' });
const field = (page: Page) => palette(page).getByRole('combobox');
const fail = (route: Route) => route.fulfill({ status: 500, json: { message: 'down' } });

test.beforeEach(async ({ page }) => {
	await signIn();
	await prepare(page, 'light', 390);
});

async function openDrawer(page: Page) {
	await visit(page, '/ysws');
	await opener(page).focus();
	await page.keyboard.press('Enter');
	await expect(drawer(page).getByRole('button').first()).toBeFocused();
}

async function openCold(page: Page) {
	await visit(page, '/user/settings');
	await page.keyboard.press('Control+k');
	await expect(field(page)).toBeFocused();
}

test('Escape in search leaves the drawer behind it open', async ({ page }) => {
	await openDrawer(page);
	await drawer(page).getByRole('button', { name: 'Search' }).press('Enter');
	await expect(field(page)).toBeFocused();
	await page.keyboard.type('flav');
	await expect(palette(page).getByRole('option').first()).toBeVisible();

	await page.keyboard.press('Escape');
	await expect(field(page)).toHaveValue('');
	await expect(palette(page)).toBeVisible();
	await expect(drawer(page)).toBeVisible();

	await page.keyboard.press('Escape');
	await expect(palette(page)).toBeHidden();
	await expect(drawer(page)).toBeVisible();
	await expect(drawer(page).getByRole('button', { name: 'Search' })).toBeFocused();

	await page.keyboard.press('Escape');
	await expect(drawer(page)).toHaveCount(0);
	await expect(opener(page)).toBeFocused();
});

for (const [name, item, at] of [
	['organization', 'Organization settings', 'first'],
	['account', 'Sign out', 'last']
] as const) {
	test(`Escape in the ${name} menu closes only that menu`, async ({ page }) => {
		await openDrawer(page);
		const trigger = drawer(page).locator('button[aria-haspopup]')[at]();
		await trigger.press('Enter');
		const row = page.getByRole('menuitem', { name: item });
		await expect(row).toBeVisible();

		await page.keyboard.press('Escape');
		await expect(row).toBeHidden();
		await expect(drawer(page)).toBeVisible();
		await expect(trigger).toBeFocused();

		await page.keyboard.press('Escape');
		await expect(drawer(page)).toHaveCount(0);
		await expect(opener(page)).toBeFocused();
	});
}

test('search says it is loading until apps arrive', async ({ page }) => {
	let answer = () => {};
	const held = new Promise<void>((done) => (answer = done));
	await page.route(OVERVIEW, async (route) => {
		await held;
		await route.continue();
	});
	await openCold(page);
	await page.keyboard.type('flavortown');
	await expect(palette(page).getByRole('status').filter({ hasText: 'Loading' })).toBeVisible();
	await expect(palette(page).getByText('No matches')).toHaveCount(0);

	answer();
	await expect(palette(page).getByRole('option', { name: 'flavortown' }).first()).toBeVisible();
	await expect(palette(page).getByText('Loading')).toHaveCount(0);
});

test('search says apps failed to load, and tries again', async ({ page }) => {
	await page.route(OVERVIEW, fail);
	await openCold(page);
	await page.keyboard.type('flavortown');
	await expect(palette(page).getByText(FAILED)).toBeVisible();
	await expect(palette(page).getByText('No matches')).toHaveCount(0);

	await field(page).fill('new app');
	await expect(palette(page).getByRole('option', { name: 'New app' })).toBeVisible();
	await field(page).fill('flavortown');

	await page.unroute(OVERVIEW, fail);
	await page.keyboard.press('Tab');
	await expect(palette(page).getByRole('button', { name: 'Try again' })).toBeFocused();
	await page.keyboard.press('Enter');
	await expect(field(page)).toBeFocused();
	await expect(palette(page).getByRole('option', { name: 'flavortown' }).first()).toBeVisible();
	await expect(palette(page).getByText(FAILED)).toHaveCount(0);
});

test('apps stay usable when only jobs fail to load', async ({ page }) => {
	await page.route(JOBS, fail);
	await openCold(page);
	await page.keyboard.type('flavortown');
	await expect(palette(page).getByText(FAILED)).toBeVisible();
	await expect(palette(page).getByRole('option', { name: 'flavortown' }).first()).toBeVisible();
	await field(page).fill('no-such-thing');
	await expect(palette(page).getByText(FAILED)).toBeVisible();
	await expect(palette(page).getByText('No matches')).toHaveCount(0);
});
