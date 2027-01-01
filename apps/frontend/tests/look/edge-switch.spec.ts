import { expect, type Page } from '@playwright/test';
import { PORT, deploymentPath, matches, prepare, quiet, signIn, visit, WIDTHS } from './app';
import { SCHEMES } from './preferences';
import { test } from './server';

const HOST = 'something.hackclub.com';
const MOVE = {
	from: 'cloudflare',
	phase: 'ready',
	issue: null,
	canSkip: false,
	setupRecords: [],
	records: [{ type: 'CNAME', name: 'something', value: 'orchard.hackclub.com', proxied: false }],
	where: 'hackclub-dns',
	drainUntil: null,
	unlocked: true
};

type Domain = { host: string; provider: string; move: unknown };

async function edgeNow(url: string) {
	const { pathname } = new URL(url);
	const path = pathname.replace(/\/domains\/[^/]+$/, '');
	return (await fetch(`http://localhost:${PORT}${path}`)).json() as Promise<{ domains: Domain[] }>;
}

async function answerChanges(page: Page, change: (domains: Domain[]) => Domain[]) {
	await page.route('**/apiv1/deployments/*/edge/domains/*', async (route) => {
		const body = await edgeNow(route.request().url());
		await route.fulfill({ json: { ...body, domains: change(body.domains) } });
	});
}

async function midSwitch(page: Page) {
	await page.route('**/apiv1/deployments/*/edge', async (route) => {
		if (route.request().method() !== 'GET') return route.fallback();
		const { pathname } = new URL(route.request().url());
		const body = await (await fetch(`http://localhost:${PORT}${pathname}`)).json();
		const domains = body.domains.map((domain: { host: string }) =>
			domain.host === HOST ? { ...domain, provider: 'direct', move: MOVE } : domain
		);
		await route.fulfill({ json: { ...body, domains } });
	});
}

const network = async () => `${await deploymentPath('web')}?tab=network`;

for (const width of WIDTHS) {
	for (const scheme of SCHEMES) {
		test(`an edge switch shows its steps at ${width} in ${scheme}`, async ({ page }) => {
			await signIn();
			await prepare(page, scheme, width);
			await midSwitch(page);
			await visit(page, await network());
			await expect(page.getByText('Switching to direct')).toBeVisible();
			await page.getByRole('button', { name: 'Finish switch' }).click();
			const dialog = page.locator('dialog[open]');
			await expect(dialog.getByRole('heading', { name: 'Change your DNS' })).toBeVisible();
			await expect(dialog.getByText('orchard.hackclub.com')).toBeVisible();
			await expect(dialog.getByRole('list', { name: 'Switch steps' })).toContainText(
				'Wait for old DNS'
			);
			await expect(dialog.getByRole('button', { name: 'Cancel switch' })).toBeVisible();
			await quiet(page);
			await matches(page, `edge switch ${width} ${scheme}`);
		});
	}
}

test('picking another provider asks before it switches', async ({ page }) => {
	await signIn();
	await prepare(page, 'light', 1440);
	const sent: string[] = [];
	page.on('request', (request) => {
		if (request.method() !== 'GET' && /\/edge\/domains\//.test(request.url()))
			sent.push(request.url());
	});
	await visit(page, await network());
	const picker = page.getByLabel(`Provider for ${HOST}: Cloudflare`);
	await picker.click();
	await page.getByRole('menu').getByText('Direct', { exact: true }).click();
	const dialog = page.locator('dialog[open]');
	await expect(dialog.getByRole('heading', { name: 'Switch to direct' })).toBeVisible();
	await expect(dialog).toContainText('Cloudflare keeps serving visitors');
	await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
	await expect(page.locator('dialog[open]')).toHaveCount(0);
	await expect(picker).toBeFocused();
	expect(sent).toEqual([]);
});

test('a started switch keeps the keyboard in the dialog, then on its row', async ({ page }) => {
	await signIn();
	await prepare(page, 'light', 1440);
	const started = {
		...MOVE,
		phase: 'preparing',
		records: [],
		issue: "Waiting for Orchard's certificate."
	};
	await answerChanges(page, (domains) =>
		domains.map((domain) =>
			domain.host === HOST ? { ...domain, provider: 'direct', move: started } : domain
		)
	);
	await visit(page, await network());
	await page.getByLabel(`Provider for ${HOST}: Cloudflare`).click();
	await page.getByRole('menu').getByText('Direct', { exact: true }).click();
	const dialog = page.locator('dialog[open]');
	await dialog.getByRole('button', { name: 'Start switch' }).click();
	await expect(dialog.getByRole('heading', { name: 'Checking Orchard' })).toBeVisible();
	await expect(dialog.getByRole('button', { name: 'Close' })).toBeFocused();
	await page.keyboard.press('Enter');
	await expect(page.locator('dialog[open]')).toHaveCount(0);
	await expect(page.getByRole('button', { name: 'View switch' })).toBeFocused();
});

test('the dialog closes when its domain goes away', async ({ page }) => {
	await signIn();
	await prepare(page, 'light', 1440);
	await midSwitch(page);
	await answerChanges(page, (domains) => domains.filter((domain) => domain.host !== HOST));
	await visit(page, await network());
	await page.getByRole('button', { name: 'Finish switch' }).click();
	const dialog = page.locator('dialog[open]');
	await expect(dialog.getByRole('heading', { name: 'Change your DNS' })).toBeVisible();
	await page.evaluate(() => {
		const seen = { start: false };
		Object.assign(window, { seen });
		new MutationObserver(() => {
			const buttons = [...document.querySelectorAll('dialog button')];
			if (buttons.some((button) => button.textContent?.trim() === 'Start switch'))
				seen.start = true;
		}).observe(document.body, { subtree: true, childList: true, characterData: true });
	});
	await dialog.getByRole('button', { name: 'Cancel switch' }).click();
	await expect(page.locator('dialog[open]')).toHaveCount(0);
	await expect(page.getByRole('button', { name: 'Finish switch' })).toHaveCount(0);
	expect(
		await page.evaluate(() => (window as unknown as { seen: { start: boolean } }).seen.start)
	).toBe(false);
	const focused = await page.evaluate(
		() => document.activeElement?.closest('[data-edge-actions]') !== null
	);
	expect(focused).toBe(true);
});

test('a switch that fails to start keeps the keyboard in the dialog', async ({ page }) => {
	await signIn();
	await prepare(page, 'light', 1440);
	await page.route('**/apiv1/deployments/*/edge/domains/*', (route) =>
		route.fulfill({ status: 500, json: { statusCode: 500, message: 'The edge is unavailable' } })
	);
	await visit(page, await network());
	await page.getByLabel(`Provider for ${HOST}: Cloudflare`).click();
	await page.getByRole('menu').getByText('Direct', { exact: true }).click();
	const dialog = page.locator('dialog[open]');
	const start = dialog.getByRole('button', { name: 'Start switch' });
	const failed = page.waitForResponse(
		(response) => /\/edge\/domains\//.test(response.url()) && response.status() === 500
	);
	await start.click();
	await failed;
	await expect(dialog).toHaveCount(1);
	await expect(start).toBeEnabled();
	await expect(start).toBeFocused();
});
