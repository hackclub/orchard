import { expect, type Page, type Route } from '@playwright/test';
import {
	databasePath,
	deploymentPath,
	PORT,
	matches,
	podPath,
	prepare,
	signIn,
	visit,
	WIDTHS
} from './app';
import { SCHEMES } from './preferences';
import { test } from './server';

const DETAILS = /\/apiv1\/pods\/[^/]+\?/;
const LOGS = /\/apiv1\/pods\/[^/]+\/logs\?/;

const never = () => new Promise<void>(() => {});
const away = (route: Route) =>
	route.fulfill({ status: 503, json: { message: 'The cluster is not answering.' } });

const filter = (page: Page) => page.getByPlaceholder('Filter logs');
const search = (page: Page) => filter(page).fill('no such line');

type State = {
	answer?: [RegExp, (route: Route) => Promise<void>];
	ready: string | RegExp;
	open?: (page: Page) => Promise<void>;
};

const STATES: Record<string, State> = {
	pod: { ready: 'Live' },
	'pod loading': { answer: [DETAILS, never], ready: 'Loading pod details' },
	'pod failed': { answer: [DETAILS, away], ready: "Couldn't load pod details" },
	'logs filtered': { ready: 'Live', open: search },
	'logs failed': { answer: [LOGS, away], ready: "Couldn't load logs" }
};

for (const width of WIDTHS)
	for (const scheme of SCHEMES)
		for (const [name, { answer, ready, open }] of Object.entries(STATES))
			test(`${name} at ${width} in ${scheme}`, async ({ page }) => {
				await signIn();
				await prepare(page, scheme, width);
				if (answer) await page.route(...answer);
				await visit(page, await podPath('web'));
				await expect(page.getByText(ready, { exact: true }).first()).toBeAttached();
				await matches(page, `${name} ${width} ${scheme}`, open && (() => open(page)));
			});

test.describe('behaviour', () => {
	test.beforeEach(async ({ page }) => {
		await signIn();
		await prepare(page, 'light', 1440);
	});

	test('a refresh keeps the pod and its logs in place', async ({ page }) => {
		await visit(page, await podPath('web'));
		const title = page.getByRole('heading', { level: 1 });
		const log = page.getByRole('log');
		await expect(log).toBeVisible();
		await title.evaluate((el) => el.setAttribute('data-kept', ''));
		await log.evaluate((el) => el.setAttribute('data-kept', ''));

		let answer = () => {};
		await page.route(DETAILS, async (route) => {
			await new Promise<void>((done) => (answer = done));
			await away(route);
		});
		const refresh = page.getByRole('button', { name: 'Refresh', exact: true });
		await refresh.click();
		await expect(refresh).toHaveAttribute('aria-busy', 'true');
		await expect(page.locator('[data-kept]')).toHaveCount(2);
		await expect
			.poll(() => (answer(), page.getByText("Couldn't refresh pod details").count()))
			.toBe(1);
		await expect(page.locator('[data-kept]')).toHaveCount(2);
	});

	test('the log panel keeps its box from loading to loaded', async ({ page }) => {
		const box = () => page.locator('.pod-logs .lv').boundingBox();
		await page.route(DETAILS, never);
		await visit(page, await podPath('web'));
		const waiting = await box();
		await page.unroute(DETAILS, never);
		await visit(page, await podPath('web'));
		await expect(page.getByRole('log')).toBeVisible();
		expect(await box()).toEqual(waiting);
	});

	for (const width of WIDTHS)
		test(`the waiting lines start where the text will at ${width}`, async ({ page }) => {
			await prepare(page, 'dark', width);
			const left = (selector: string) =>
				page
					.locator(selector)
					.first()
					.evaluate((el) => {
						const range = document.createRange();
						range.selectNodeContents(el);
						const box = el.matches('[data-bone]') ? el : range;
						return Math.round(box.getBoundingClientRect().left);
					});
			await page.route(DETAILS, never);
			await visit(page, await podPath('web'));
			const waiting = await left('.pod-logs .lv-bones [data-bone]');
			await page.unroute(DETAILS, never);
			await visit(page, await podPath('web'));
			expect(await left('.pod-logs .lv-text')).toBe(waiting);
		});

	const SEARCH = /logs\/search\?/;
	const searched = (source: 'store' | 'live') => async (route: Route) => {
		const url = new URL(route.request().url());
		if (url.searchParams.has('cursor')) return route.fallback();
		const answer = await fetch(`http://localhost:${PORT}${url.pathname}${url.search}`);
		const { entries } = await answer.json();
		const some = entries.slice(0, Number(url.searchParams.get('limit')) / 10);
		const end = Date.parse(some.at(-1).timestamp) - 1;
		const cursor = Buffer.from(JSON.stringify({ end })).toString('base64url');
		await route.fulfill({
			json: { source, entries: some, cursor: source === 'store' ? cursor : null }
		});
	};
	const observed = async () => `${await deploymentPath('web')}?tab=observe&view=logs`;

	const EARLIER: Record<
		string,
		{ path: () => Promise<string>; url: RegExp; first?: (route: Route) => Promise<void> }
	> = {
		pod: { path: () => podPath('web'), url: LOGS },
		database: { path: () => databasePath('postgres'), url: LOGS },
		'stored deployment': { path: observed, url: SEARCH, first: searched('store') },
		'live deployment': { path: observed, url: SEARCH, first: searched('live') }
	};
	for (const [name, { path, url, first }] of Object.entries(EARLIER))
		test(`${name} logs do not claim the start when earlier ones fail`, async ({ page }) => {
			if (first) await page.route(url, first);
			await visit(page, await path());
			const log = page.getByRole('log');
			await expect(log).toBeVisible();
			await page.route(url, away);
			await log.evaluate((el) => el.scrollTo(0, 0));
			await expect(log.getByText("Couldn't load earlier logs")).toBeVisible();
			await expect(log.getByText('Start of available logs')).toHaveCount(0);

			const lines = await log.locator('.lv-line').count();
			await page.unroute(url, away);
			await log.getByRole('button', { name: 'Try again' }).click();
			await expect.poll(() => log.locator('.lv-line').count()).toBeGreaterThan(lines);
			await expect(log.getByText("Couldn't load earlier logs")).toHaveCount(0);
		});

	test('a pod that failed to load can be tried again', async ({ page }) => {
		await page.route(DETAILS, away);
		await visit(page, await podPath('web'));
		await expect(page.getByText('The cluster is not answering.')).toBeVisible();
		await page.unroute(DETAILS, away);
		await page.getByRole('button', { name: 'Try again' }).click();
		await expect(page.getByRole('log')).toBeVisible();
	});

	test('one failed answer does not hide a pod that loaded', async ({ page }) => {
		let asked = 0;
		await page.route(DETAILS, (route) => (asked++ ? away(route) : route.fallback()));
		await visit(page, await podPath('web'));
		expect(asked).toBe(2);
		await expect(page.getByRole('log')).toBeVisible();
		await expect(page.getByText(/Couldn't (load|refresh) pod details/)).toHaveCount(0);
	});

	test('clearing the log filters goes back to the filter field', async ({ page }) => {
		await visit(page, await podPath('web'));
		await search(page);
		await expect(page.getByText('No lines match “no such line”')).toBeVisible();
		await page.getByRole('button', { name: 'Clear filters' }).click();
		await expect(page.getByRole('log')).toBeVisible();
		await expect(filter(page)).toBeFocused();
		await expect(filter(page)).toHaveValue('');
	});

	test('failed database logs say so and can be tried again', async ({ page }) => {
		await page.route(LOGS, away);
		await visit(page, await databasePath('postgres'));
		const panel = page.getByRole('region', { name: 'Console' });
		await expect(panel.getByText("Couldn't load logs")).toBeVisible();
		await expect(panel.getByText('The cluster is not answering.')).toBeVisible();
		await expect(panel.getByText('No output yet')).toHaveCount(0);

		await page.unroute(LOGS, away);
		await panel.getByRole('button', { name: 'Try again' }).click();
		await expect(panel.getByRole('log')).toBeVisible();
		await expect(panel.getByText("Couldn't load logs")).toHaveCount(0);
	});

	test('database logs stay when a refresh fails, but not for another selection', async ({
		page
	}) => {
		await visit(page, await databasePath('postgres'));
		const panel = page.getByRole('region', { name: 'Console' });
		await expect(panel.getByRole('log')).toBeVisible();
		await page.route(LOGS, away);
		await page.waitForResponse((response) => LOGS.test(response.url()) && !response.ok());
		await expect(panel.getByRole('log')).toBeVisible();

		await panel.locator('[aria-haspopup="menu"]').first().click();
		await page.getByRole('menuitemcheckbox', { name: /Standby/ }).click();
		await expect(panel.getByText("Couldn't load logs")).toBeVisible();
		await expect(panel.getByRole('log')).toHaveCount(0);
	});
});
