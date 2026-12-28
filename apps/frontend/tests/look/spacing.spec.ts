import { expect, type Locator, type Page } from '@playwright/test';
import { PORT, prepare, quiet, signIn, signOut, visit, WIDTHS } from './app';
import { test } from './server';

const INVITE = {
	id: 'i1',
	email: null,
	role: 'member',
	next: 'accept',
	expiresAt: '2027-01-01T00:00:00Z',
	organization: { id: 'o1', name: 'Northwind', slug: 'northwind', avatarUrl: null }
};

const SETUP = {
	skipped: ['github'],
	installer: true,
	items: [],
	emailConfigured: true,
	locked: {},
	certificate: { state: 'perHost' }
};

const answer = (page: Page, path: string, json: object) =>
	page.route(`**/apiv1${path}`, (route) => route.fulfill({ json }));

const eased = (page: Page, text: string) =>
	page.locator('.reveal > *, .reveal > .stack > *', { hasText: text }).last();

async function invite(page: Page, changes: object) {
	await answer(page, '/invitations/northwind', { ...INVITE, ...changes });
	await visit(page, '/invite/northwind');
}

async function expectGap(above: Locator, below: Locator, gap: number) {
	await expect(above).toBeVisible();
	await expect(below).toBeVisible();
	await expect
		.poll(async () => {
			const [top, bottom] = [(await above.boundingBox())!, (await below.boundingBox())!];
			return Math.round(bottom.y - top.y - top.height);
		})
		.toBe(gap);
}

for (const width of WIDTHS) {
	test.describe(`at ${width}`, () => {
		test('an invitation keeps its button apart from the message above it', async ({ page }) => {
			await signOut();
			await prepare(page, 'light', width);
			await invite(page, { next: 'sso' });
			const above = (name: string) =>
				page.getByRole('button', { name }).locator('xpath=preceding-sibling::*[1]');
			await expectGap(
				above('Go to sign in'),
				page.getByRole('button', { name: 'Go to sign in' }),
				16
			);
			await invite(page, { next: 'sign_in' });
			await expectGap(
				above('Sign in to accept'),
				page.getByRole('button', { name: 'Sign in to accept' }),
				16
			);
			await signIn();
			await invite(page, { email: 'someone@example.test' });
			const leave = 'Sign out and use a different account';
			await expectGap(above(leave), page.getByRole('button', { name: leave }), 16);
		});

		test('the storage step keeps its endpoint and region apart', async ({ page }) => {
			await signIn();
			await prepare(page, 'light', width);
			await answer(page, '/setup/state', { steps: [], complete: false });
			await answer(page, '/setup/overview', SETUP);
			await answer(page, '/admin/instance-config/storage', { configured: false, lockedFields: [] });
			const me = await (await fetch(`http://localhost:${PORT}/apiv1/auth/me`)).json();
			await answer(page, '/auth/me', { ...me, setupCompleted: false });
			await visit(page, '/setup');
			await page.getByRole('button', { name: 'Provider' }).click();
			await page.getByRole('option', { name: 'MinIO or another S3 service' }).click();
			const field = (label: string) => eased(page, label);
			await expectGap(field('Endpoint'), field('Region'), 12);
			const stage = page.locator('.setup-stage > *');
			await expect(stage).toBeVisible();
			await quiet(page);
			const logo = await page.locator('.setup-lockup').first().boundingBox();
			const card = await stage.boundingBox();
			expect(logo!.y).toBeGreaterThanOrEqual(0);
			expect(card!.y).toBeGreaterThan(logo!.y + logo!.height + 8);
		});

		test('Dockerfile settings keep the toggle apart from the fields', async ({ page }) => {
			await signIn();
			await prepare(page, 'light', width);
			await visit(page, '/ysws/projects/hackclub-site/deployments/new?source=github');
			await page.getByRole('button', { name: 'Build and output settings' }).click();
			const below = eased(page, 'Build from the repository');
			await expectGap(below.locator('xpath=preceding-sibling::*[1]'), below, 16);
		});

		test('template editor controls in one row share a height and a line', async ({ page }) => {
			await signIn();
			await prepare(page, 'light', width);
			await visit(page, '/ysws/projects/hackclub-site/templates/new');
			const section = (name: string) =>
				page.locator('.nt-section', { has: page.getByText(name, { exact: true }) });
			const add = { name: 'Add', exact: true };
			await section('Parameters').getByRole('button', add).click();
			await section('Resources').getByRole('button', add).click();
			const card = page.locator('.nt-res-card');
			await card.getByRole('button', add).first().click();
			await quiet(page);
			for (const row of [
				page.locator('.nt-param-card .nt-grid-2').first(),
				card.locator('.nt-res-header'),
				card.locator('.nt-port-row')
			]) {
				const controls = row.locator('input, button[aria-haspopup]');
				expect(await controls.count()).toBeGreaterThan(1);
				const heights = await controls.evaluateAll((all) =>
					all.map((el) => el.getBoundingClientRect().height)
				);
				expect(new Set(heights)).toEqual(new Set([32]));
			}
			await card.locator('.nt-res-type button').first().click();
			await page.getByRole('option', { name: 'Domain' }).click();
			await quiet(page);
			for (const name of ['Required', 'TLS enabled']) {
				const row = page.locator('.nt-grid-2, .nt-grid-3', { hasText: name }).last();
				const label = row.locator('.nt-field-check');
				const boxes = await row
					.locator('input')
					.evaluateAll((all) => all.map((el) => el.getBoundingClientRect()));
				expect(boxes.length).toBeGreaterThan(1);
				if (width > 640) {
					const middle = boxes.map((box) => box.y + box.height / 2);
					expect(Math.max(...middle) - Math.min(...middle)).toBeLessThanOrEqual(1);
				} else {
					expect((await label.boundingBox())!.height).toBeLessThan(24);
					await expectGap(label.locator('xpath=preceding-sibling::*[1]'), label, 12);
				}
			}
		});
	});
}
