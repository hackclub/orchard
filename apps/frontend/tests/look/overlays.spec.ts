import { expect, type Page } from '@playwright/test';
import { prepare, quiet, signIn, visit } from './app';
import { test } from './server';

const background = (page: Page) => page.locator('html');

test.beforeEach(async ({ page }) => {
	await signIn();
	await prepare(page, 'light', 1440);
});

for (const [kind, name] of [
	['dialog', /^Edit /],
	['confirm dialog', /^Turn off /]
] as const) {
	test(`the page keeps moving behind an app ${kind}`, async ({ page }) => {
		await visit(page, '/admin/users');
		await page.getByRole('button', { name }).last().click();
		await quiet(page);
		await expect(page.locator('dialog[open]')).toBeVisible();
		await expect(background(page)).not.toHaveAttribute('data-overlay');
	});
}

test('the page keeps moving behind an app sheet', async ({ page }) => {
	await visit(page, '/admin/nodes');
	await page.locator('tbody tr').first().click();
	await quiet(page);
	await expect(page.locator('dialog[open]')).toBeVisible();
	await expect(background(page)).not.toHaveAttribute('data-overlay');
});

test('the page holds still behind an app menu', async ({ page }) => {
	await visit(page, '/admin/users');
	await page.getByRole('button', { name: 'YSWS Enterprise' }).click();
	await expect(background(page)).toHaveAttribute('data-overlay');
});
