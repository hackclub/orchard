import { test, expect, type Page, type Route } from '@playwright/test';

function gate() {
	let open!: () => void;
	const opened = new Promise<void>((resolve) => (open = resolve));
	return { open, opened };
}

async function openNetworkTab(page: Page, linked: boolean) {
	const flag = gate();
	const status = gate();
	let checks = 0;

	await page.route('**/apiv1/instance/features', async (route: Route) => {
		const response = await route.fetch();
		const features = await response.json();
		await flag.opened;
		await route.fulfill({ json: { ...features, earlyAccessOpen: true } });
	});
	await page.route('**/apiv1/tailscale/status', async (route: Route) => {
		checks += 1;
		await status.opened;
		await route.fulfill({ json: { linked, tailnet: linked ? 'example.ts.net' : null } });
	});

	const deployments = await (await page.request.get('/apiv1/deployments')).json();
	const app = deployments.find((d: { name: string }) => d.name === 'web') ?? deployments[0];
	await page.goto(`/ysws/deployments/${app.id}?tab=network`);
	await expect(page.getByText('Add port')).toBeVisible();
	await expect(page.getByRole('switch', { name: 'Tailscale' })).toHaveCount(0);

	return { flag, status, checks: () => checks };
}

test('a linked account can turn Tailscale on when the flag loads after the page', async ({
	page
}) => {
	const { flag, status, checks } = await openNetworkTab(page, true);
	const toggle = page.getByRole('switch', { name: 'Tailscale' });
	const link = page.getByRole('link', { name: 'Link your account' });

	flag.open();
	await expect(toggle).toBeDisabled();
	await expect.poll(checks).toBe(1);
	await expect(link).toHaveCount(0);

	status.open();
	await expect(toggle).toBeEnabled();
	await expect(link).toHaveCount(0);
	expect(checks()).toBe(1);
});

test('an account with no tailnet is asked to link once the status is known', async ({ page }) => {
	const { flag, status, checks } = await openNetworkTab(page, false);
	const link = page.getByRole('link', { name: 'Link your account' });

	flag.open();
	await expect.poll(checks).toBe(1);
	await expect(link).toHaveCount(0);

	status.open();
	await expect(link).toBeVisible();
	await expect(page.getByRole('switch', { name: 'Tailscale' })).toBeDisabled();
});
