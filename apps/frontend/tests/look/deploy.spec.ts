import { expect, type Locator, type Page, type Route } from '@playwright/test';
import { prepare, signIn, visit } from './app';
import { test } from './server';

const connection = (id: string, name: string, canList: boolean) => ({
	id,
	provider: canList ? 'gitlab' : 'generic',
	name,
	baseUrl: `https://${id}.example.test`,
	host: `${id}.example.test`,
	username: null,
	canList,
	webhookPath: `/hooks/${id}`,
	oauth: false,
	dependents: 0,
	createdAt: '2026-01-05T10:00:00Z',
	updatedAt: '2026-01-05T10:00:00Z'
});
const repo = (host: string, fullName: string) => ({
	id: `${host}-${fullName}`,
	fullName,
	url: `https://${host}.example.test/${fullName}`,
	defaultBranch: 'main',
	private: false
});

const LAB = connection('lab', 'GitLab', true);
const FORGE = connection('forge', 'Team forge', true);
const PLAIN = connection('plain', 'Plain host', false);
const REPOS: Record<string, object[]> = {
	lab: [repo('lab', 'team/storefront'), repo('lab', 'team/kitchen')],
	forge: [repo('forge', 'crew/rota')]
};

const DETECTED = {
	dockerfiles: ['build/Found.Dockerfile'],
	framework: null,
	apps: [],
	buildType: 'dockerfile',
	dockerfilePath: 'build/Found.Dockerfile',
	rootDirectory: '',
	stages: []
};

type Answer = (route: Route, url: URL) => Promise<unknown>;

async function openForm(page: Page, connections: object[], wait: Answer = async () => {}) {
	const asked: string[] = [];
	await page.route('**/apiv1/users/me/git-connections**', async (route) => {
		asked.push('connections');
		await route.fulfill({ json: connections });
	});
	await page.route('**/apiv1/users/me/git-connections/*/*', async (route) => {
		const url = new URL(route.request().url());
		const [id, kind] = url.pathname.split('/').slice(-2);
		await wait(route, url);
		if (kind === 'repositories') return route.fulfill({ json: REPOS[id] ?? [] });
		if (kind === 'branches') {
			const name = url.searchParams.get('repo')!.split('/')[1];
			return route.fulfill({
				json: ['main', `${name}-next`].map((name) => ({ name, sha: null }))
			});
		}
		return route.fulfill({ json: DETECTED });
	});
	await visit(page, '/ysws/projects/hackclub-site/deployments/new?source=github');
	return asked;
}

const pick = (page: Page, name: string) => page.getByRole('radio', { name, exact: true }).click();
const field = (page: Page, label: string) =>
	page.locator('.field', { has: page.getByText(label, { exact: true }) }).first();
const owner = (page: Page) => page.locator('.path > .owner button').first();

const held = (locator: Locator) => locator.elementHandle().then((handle) => handle!);

async function record(page: Page) {
	await page.evaluate(() => {
		const moved = new Set<string>();
		const widths: number[] = [];
		let frame = 0;
		const read = () => {
			const path = document.querySelector('.path')!;
			const card = path.closest('.ui-swap') ?? path.parentElement!;
			for (const { effect } of card.getAnimations({ subtree: true })) {
				if (!(effect instanceof KeyframeEffect) || !effect.target) continue;
				if (effect.getTiming().iterations === Infinity) continue;
				const frames = effect.getKeyframes();
				for (const name of ['transform', 'translate', 'scale', 'rotate'])
					if (new Set(frames.map((one) => one[name] ?? 'none')).size > 1)
						moved.add(`${effect.target.className} ${name}`);
			}
			widths.push(path.querySelector('.owner button')!.getBoundingClientRect().width);
			frame = requestAnimationFrame(read);
		};
		read();
		Object.assign(window, {
			lookSeen: () => {
				cancelAnimationFrame(frame);
				return { moved: [...moved], widths };
			}
		});
	});
	return () =>
		page.evaluate(() =>
			(window as unknown as { lookSeen: () => { moved: string[]; widths: number[] } }).lookSeen()
		);
}

test.beforeEach(async ({ page }) => {
	await signIn();
	await prepare(page, 'light', 1440);
	await page.emulateMedia({ reducedMotion: 'no-preference' });
});

test('switching between GitHub and Git changes the fields in place', async ({ page }) => {
	await openForm(page, [LAB]);
	const parts = [field(page, 'Repository'), field(page, 'Branch'), owner(page)];
	const before = await Promise.all(parts.map(held));
	for (const [source, name] of [
		['Git', 'GitLab'],
		['GitHub', null],
		['Git', 'GitLab']
	] as const) {
		await page.waitForTimeout(700);
		const seen = await record(page);
		await pick(page, source);
		if (name) await expect(owner(page)).toContainText(name);
		else await expect(owner(page)).not.toContainText('GitLab');
		await page.waitForTimeout(900);
		const { moved, widths } = await seen();
		expect(moved).toEqual([]);
		const [from, to] = [widths[0], widths.at(-1)!];
		expect(Math.min(...widths)).toBeGreaterThanOrEqual(Math.min(from, to) - 0.5);
		expect(Math.max(...widths)).toBeLessThanOrEqual(Math.max(from, to) + 0.5);
	}
	for (const [i, part] of parts.entries())
		expect(await part.evaluate((el, old) => el === old, before[i])).toBe(true);
});

test('a provider that cannot list repositories takes a URL', async ({ page }) => {
	await openForm(page, [PLAIN]);
	await pick(page, 'Git');
	const url = page.getByPlaceholder('https://plain.example.test/team/app');
	await expect(url).toBeVisible();
	await url.fill('https://plain.example.test/team/app');
	await expect(field(page, 'Branch')).toContainText('main');
	await pick(page, 'GitHub');
	await expect(url).toHaveCount(0);
	await expect(field(page, 'Repository')).toBeVisible();
});

test('someone with no linked provider is sent to link one', async ({ page }) => {
	await openForm(page, []);
	await pick(page, 'Git');
	await expect(page.getByText('No git providers linked')).toBeVisible();
	await expect(field(page, 'Repository')).toHaveCount(0);
	await pick(page, 'GitHub');
	await expect(field(page, 'Repository')).toBeVisible();
});

test('git providers are asked for only once someone reaches for the source', async ({ page }) => {
	const asked = await openForm(page, [LAB]);
	expect(asked).toEqual([]);
	await page.getByRole('radio', { name: 'Git', exact: true }).hover();
	await expect.poll(() => asked.length).toBe(1);
});

async function choose(page: Page, name: string) {
	await field(page, 'Repository').locator('.repo button').first().click();
	await page.getByRole('option', { name }).click();
}

test('the last repository chosen keeps its branches when an older answer comes late', async ({
	page
}) => {
	const late: (() => void)[] = [];
	const detected: string[] = [];
	await openForm(page, [LAB], async (_route, url) => {
		if (url.pathname.endsWith('/detect')) detected.push(url.searchParams.get('repo')!);
		if (url.pathname.endsWith('/branches') && url.searchParams.get('repo') === 'team/storefront')
			await new Promise<void>((done) => late.push(done));
	});
	await pick(page, 'Git');
	await choose(page, 'team/storefront');
	await expect.poll(() => late.length).toBe(1);
	await choose(page, 'team/kitchen');
	await expect.poll(() => detected).toEqual(['team/kitchen']);
	const answered = page.waitForResponse((response) => response.url().includes('storefront'));
	late[0]();
	await answered;
	await field(page, 'Branch').locator('button').first().click();
	await expect(page.getByRole('option', { name: 'kitchen-next' })).toBeVisible();
	await expect(page.getByRole('option', { name: 'storefront-next' })).toHaveCount(0);
	expect(detected).toEqual(['team/kitchen']);
});

test('the last provider chosen keeps its repositories when an older answer comes late', async ({
	page
}) => {
	const late: (() => void)[] = [];
	await openForm(page, [LAB, FORGE], async (_route, url) => {
		if (url.pathname.endsWith('/lab/repositories'))
			await new Promise<void>((done) => late.push(done));
	});
	await pick(page, 'Git');
	await expect.poll(() => late.length).toBeGreaterThan(0);
	await owner(page).click();
	await page.getByRole('menuitemcheckbox', { name: /Team forge/ }).click();
	await expect(owner(page)).toContainText('Team forge');
	const answered = page.waitForResponse((response) => response.url().includes('/lab/'));
	for (const done of late) done();
	await answered;
	await field(page, 'Repository').locator('.repo button').first().click();
	await expect(page.getByRole('option', { name: 'crew/rota' })).toBeVisible();
	await expect(page.getByRole('option', { name: 'team/kitchen' })).toHaveCount(0);
});

test('a repository cleared while it is being read fills nothing in', async ({ page }) => {
	const late: (() => void)[] = [];
	await openForm(page, [LAB], async (_route, url) => {
		if (url.pathname.endsWith('/detect')) await new Promise<void>((done) => late.push(done));
	});
	await pick(page, 'Git');
	await choose(page, 'team/kitchen');
	await expect.poll(() => late.length).toBe(1);
	await field(page, 'Repository')
		.getByRole('button', { name: /^Clear/ })
		.click();
	const answered = page.waitForResponse((response) => response.url().includes('/detect'));
	late[0]();
	await answered;
	await expect(field(page, 'Repository')).toContainText('Choose a repository');
	const found = page.getByText('build/Found.Dockerfile').first();
	await expect(found).toHaveCount(0);
	await choose(page, 'team/kitchen');
	await expect.poll(() => late.length).toBe(2);
	late[1]();
	await expect(found).toBeVisible();
});
