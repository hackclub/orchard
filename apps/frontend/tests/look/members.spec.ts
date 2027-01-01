import { expect, type Page, type Route } from '@playwright/test';
import { PORT, prepare, signIn, visit } from './app';
import { test } from './server';

type Access = { id: string; projectMemberId: string; name: string; slug: string; role: string };
type Member = { user: { firstName: string }; projects?: Access[] };

const access = (name: string): Access => ({
	id: `project-${name}`,
	projectMemberId: `access-${name}`,
	name,
	slug: name.toLowerCase(),
	role: 'member'
});
const PROJECTS = ['Mercury', 'Flavortown', 'Terra', 'Sprig'].map(access);
const EIGHT = [...PROJECTS, ...['Stardance', 'Stasis', 'Beest', 'Summit'].map(access)];

async function mockBody(route: Route) {
	const { pathname } = new URL(route.request().url());
	return (await fetch(`http://localhost:${PORT}${pathname}`)).json();
}

async function openAccess(
	page: Page,
	refresh: (route: Route, body: Member[]) => Promise<void>,
	projects = PROJECTS
) {
	let left = projects;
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
	const opener = page.getByRole('button', { name: `${projects.length} projects` });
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

test('revoking keeps the search and what it found while members reload', async ({ page }) => {
	let answer = () => {};
	const held = new Promise<void>((done) => (answer = done));
	const menu = await openAccess(
		page,
		async (route, body) => {
			await held;
			await route.fulfill({ json: body });
		},
		EIGHT
	);
	const search = menu.getByRole('textbox', { name: 'Search projects' });
	const revoke = menu.getByRole('menuitem', { name: /^Revoke / });
	const expectSearchKept = async () => {
		await expect(search).toHaveValue('sta');
		await expect(revoke).toHaveCount(1);
	};
	await search.fill('sta');
	await expect(revoke).toHaveCount(2);
	const reloading = page.waitForRequest(/\/organizations\/[^/]+\/members$/);
	await menu.getByRole('menuitem', { name: 'Revoke Stardance' }).focus();
	await page.keyboard.press('Enter');
	await reloading;
	await expect(menu.getByRole('menuitem', { name: 'Revoke Stasis' })).toBeFocused();
	await expectSearchKept();
	await search.focus();
	const reloaded = page.waitForResponse(/\/organizations\/[^/]+\/members$/);
	answer();
	await (await reloaded).finished();
	await page.evaluate(() => new Promise((done) => setTimeout(done, 300)));
	await expectSearchKept();
	await expect(search).toBeFocused();
	await page.keyboard.press('Escape');
	await page.keyboard.press('Escape');
	await page.getByRole('button', { name: '7 projects' }).click();
	await expect(revoke).toHaveCount(7);
	await expect(search).toHaveCount(0);
});

for (const width of [768, 900, 1024, 1180])
	test(`member names and invitation emails show in full at ${width}`, async ({ page }) => {
		await signIn();
		await prepare(page, 'light', width);
		await visit(page, '/ysws/settings?tab=members');
		await expect(page.getByText('new-hire@example.test', { exact: true })).toBeVisible();
		const tables = page.locator('[role="table"], table');
		await expect(tables).toHaveCount(2);
		const labels = await tables.evaluateAll((all) =>
			all.flatMap((table) =>
				[...table.querySelectorAll('*')]
					.filter(
						(el) => getComputedStyle(el).textOverflow === 'ellipsis' && el.textContent?.trim()
					)
					.map((el) => ({ text: el.textContent!.trim(), cut: el.scrollWidth - el.clientWidth }))
			)
		);
		const texts = labels.map(({ text }) => text);
		for (const shown of ['Kai Nakamura', 'kai@example.test', 'new-hire@example.test'])
			expect(texts).toContain(shown);
		expect(labels.filter(({ cut }) => cut > 0)).toEqual([]);
		expect(
			await tables.locator('.td:last-child button').filter({ visible: true }).count()
		).toBeGreaterThan(2);
		const spilled = await tables.evaluateAll((all) =>
			all.flatMap((table) =>
				[...table.querySelectorAll<HTMLElement>('.td:last-child')]
					.filter((cell) => cell.checkVisibility())
					.flatMap((cell) => {
						const edge = cell.getBoundingClientRect().left;
						return [...cell.querySelectorAll('button')]
							.map((button) => ({ button, box: button.getBoundingClientRect() }))
							.filter(({ box }) => box.width > 0 && (box.left < edge || box.width < box.height))
							.map(({ button, box }) => `${button.ariaLabel} ${edge - box.left} ${box.width}`);
					})
			)
		);
		expect(spilled).toEqual([]);
	});
