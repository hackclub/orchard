import { expect, type Page } from '@playwright/test';
import { prepare, signIn, visit } from './app';
import { test } from './server';

const user = (id: string, firstName: string) => ({ id, firstName, email: `${id}@example.test` });
const WORKSPACE = {
	id: 'w1',
	name: 'Retail',
	slug: 'retail',
	createdAt: '2026-01-05T10:00:00Z',
	projects: [],
	members: [],
	organization: { id: 'o1', name: 'Demo', slug: 'ysws' }
};

type Seen = { at: number; opacity: number; scale: number; height: number };

const watch = (page: Page, selector: string) =>
	page.evaluate((selector) => {
		const seen: unknown[] = [];
		Object.assign(window, { seen });
		const start = performance.now();
		const look = () => {
			const el = document.querySelector<HTMLElement>(selector);
			if (el) {
				const style = getComputedStyle(el);
				seen.push({
					at: performance.now() - start,
					opacity: Number(style.opacity),
					scale: style.scale === 'none' ? 1 : Number(style.scale),
					height: el.getBoundingClientRect().height
				});
			}
			requestAnimationFrame(look);
		};
		look();
	}, selector);

const seen = (page: Page) =>
	page.evaluate(() => (window as unknown as { seen: Seen[] }).seen) as Promise<Seen[]>;

test.beforeEach(async ({ page }) => {
	await signIn();
	await prepare(page, 'light', 1440);
	await page.emulateMedia({ reducedMotion: 'no-preference' });
});

test('a workspace dialog shrinks back towards its button as soon as it closes', async ({
	page
}) => {
	await page.route('**/apiv1/workspaces/slug/retail', (route) =>
		route.fulfill({ json: WORKSPACE })
	);
	await page.route('**/apiv1/workspaces/roles', (route) => route.fulfill({ json: [] }));
	await page.route('**/apiv1/organizations/o1/members', (route) => route.fulfill({ json: [] }));
	await page.route('**/apiv1/organizations/o1/members/me', (route) =>
		route.fulfill({ json: { id: 'x', userId: 'me', role: 'owner', user: user('me', 'Al') } })
	);
	await visit(page, '/ysws/workspaces/retail');
	await page.getByRole('button', { name: 'Add', exact: true }).click();
	const dialog = page.locator('.ws-dialog');
	await expect(dialog).toHaveCSS('scale', 'none');
	await expect(dialog).toHaveCSS('opacity', '1');
	await expect
		.poll(() => dialog.evaluate((el) => el.getAnimations({ subtree: false }).length))
		.toBe(0);
	await dialog.getByRole('button', { name: 'Cancel' }).evaluate((el: HTMLElement) => {
		setTimeout(() => el.click(), 50);
	});
	await watch(page, '.ws-dialog');
	await expect(dialog).toHaveCount(0);
	const frames = await seen(page);
	const moving = frames.filter(({ scale }) => scale < 0.999);
	expect(moving.length).toBeGreaterThan(3);
	const half = moving.find(({ scale }) => scale < 0.95)!;
	expect(half.opacity).toBeGreaterThan(0.2);
	expect(half.at - moving[0].at).toBeLessThan(150);
});

test('the first and last group rule ease in and out', async ({ page }) => {
	await page.route('**/apiv1/admin/sso/providers/*/rules', (route) =>
		route.fulfill({ json: { groupClaim: 'groups', rules: [] } })
	);
	await visit(page, '/admin/sso');
	const list = '.reveal:has(> ul[aria-label="Group rules"])';
	await watch(page, list);
	await page.getByRole('button', { name: 'Add rule' }).first().click();
	const row = page.locator('ul[aria-label="Group rules"] > li');
	await expect(row).toHaveCount(1);
	const full = () => page.locator(list).evaluate((el) => el.getAnimations().length);
	await expect.poll(full).toBe(0);
	const arriving = await seen(page);
	const settled = arriving.at(-1)!;
	expect(settled.opacity).toBe(1);
	expect(arriving.filter(({ height }) => height < settled.height * 0.9).length).toBeGreaterThan(1);

	await page.evaluate(() => (window as unknown as { seen: Seen[] }).seen.splice(0));
	await row.locator('button').last().click();
	await expect(page.locator(list)).toHaveCount(0);
	const leaving = await seen(page);
	expect(leaving.filter(({ height }) => height < settled.height * 0.9).length).toBeGreaterThan(1);
});
