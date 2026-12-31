import { expect, type Page, type Route } from '@playwright/test';
import { databasePath, matches, podPath, prepare, signIn, visit, WIDTHS } from './app';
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
