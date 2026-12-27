import { expect, type Page, type Route } from '@playwright/test';
import { PORT, prepare, signIn, visit } from './app';
import { test } from './server';

type Access = { id: string; projectMemberId: string; name: string; slug: string; role: string };
type Member = { user: { firstName: string }; projects?: Access[] };

const PROJECTS: Access[] = ['Mercury', 'Flavortown', 'Terra', 'Sprig'].map((name) => ({
	id: `project-${name}`,
	projectMemberId: `access-${name}`,
	name,
	slug: name.toLowerCase(),
	role: 'member'
}));

async function mockBody(route: Route) {
	const { pathname } = new URL(route.request().url());
	return (await fetch(`http://localhost:${PORT}${pathname}`)).json();
}

async function openAccess(page: Page, refresh: (route: Route, body: Member[]) => Promise<void>) {
	let left = PROJECTS;
	let refreshing = false;
	await page.route('**/apiv1/organizations/slug/ysws', async (route) => {
		const body = await mockBody(route);
		const members = body.members.map((member: Member) => ({ ...member, projects: undefined }));
		await route.fulfill({ json: { ...body, members } });
	});
	await page.route(/\/apiv1\/organizations\/[^/]+\/members$/, async (route) => {
		const members: Member[] = (await mockBody(route)).map((member: Member) =>
			member.user.firstName === 'Dana' ? { ...member, projects: left } : member
		);
		if (refreshing) await refresh(route, members);
		else await route.fulfill({ json: members });
	});
	await page.route('**/apiv1/projects/*/members/access-*', async (route) => {
		const id = new URL(route.request().url()).pathname.split('/').at(-1);
		left = left.filter(({ projectMemberId }) => projectMemberId !== id);
		refreshing = true;
		await route.fulfill({ json: {} });
	});
	await signIn();
	await prepare(page, 'light', 1440);
	await visit(page, '/ysws/settings?tab=members');
	const opener = page.getByRole('button', { name: '4 projects' });
	await opener.focus();
	await page.keyboard.press('Enter');
	const menu = page.getByRole('menu', { name: /Dana/ });
	await expect(menu.getByRole('menuitem', { name: /^Mercury/ })).toBeFocused();
	await menu.evaluate((el) => {
		const texts: string[] = [];
		Object.assign(window, { menuTexts: texts });
		new MutationObserver(() => texts.push(el.textContent ?? '')).observe(el, {
			subtree: true,
			childList: true,
			characterData: true
		});
	});
	return menu;
}

const everShown = (page: Page) =>
	page.evaluate(() => (window as unknown as { menuTexts: string[] }).menuTexts);

async function expectOthersKept(page: Page) {
	const texts = await everShown(page);
	expect(texts.length).toBeGreaterThan(0);
	for (const text of texts) {
		expect(text).toContain('Flavortown');
		expect(text).toContain('Sprig');
		expect(text).not.toContain('No projects');
	}
}

test('revoking keeps the other projects while members reload', async ({ page }) => {
	let answer = () => {};
	const held = new Promise<void>((done) => (answer = done));
	const menu = await openAccess(page, async (route, body) => {
		await held;
		await route.fulfill({ json: body });
	});
	const reloading = page.waitForRequest(/\/organizations\/[^/]+\/members$/);
	await page.keyboard.press('ArrowDown');
	await page.keyboard.press('Enter');
	await reloading;
	await expect(menu.getByRole('menuitem', { name: 'Revoke Flavortown' })).toBeFocused();
	await expect(menu.getByRole('menuitem', { name: /^Revoke / })).toHaveCount(3);
	await expect(page.getByRole('button', { name: '3 projects' })).toBeVisible();
	const reloaded = page.waitForResponse(/\/organizations\/[^/]+\/members$/);
	answer();
	await reloaded;
	await expect(menu.getByRole('menuitem', { name: /^Revoke / })).toHaveCount(3);
	await expect(menu.getByRole('menuitem', { name: 'Revoke Flavortown' })).toBeFocused();
	await expectOthersKept(page);
});

test('revoking keeps the other projects when members fail to reload', async ({ page }) => {
	const menu = await openAccess(page, (route) => route.fulfill({ status: 500, json: {} }));
	const failed = page.waitForResponse(/\/organizations\/[^/]+\/members$/);
	await page.keyboard.press('ArrowDown');
	await page.keyboard.press('Enter');
	await failed;
	await expect(menu.getByRole('menuitem', { name: 'Revoke Flavortown' })).toBeFocused();
	await expect(menu.getByRole('menuitem', { name: /^Revoke / })).toHaveCount(3);
	await expectOthersKept(page);
	await page.keyboard.press('Escape');
	await expect(page.getByRole('button', { name: '3 projects' })).toBeFocused();
});
