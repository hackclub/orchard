import { expect, type Page } from '@playwright/test';
import { uid } from '../../mock/ids';
import { deploymentPath, prepare, signIn, visit } from './app';
import { test } from './server';

const DATABASE = `/ysws/databases/${uid(`db:${uid('project:ysws:flavortown')}:postgres`)}`;
const PICTURE = {
	name: 'icon.png',
	mimeType: 'image/png',
	buffer: Buffer.from('picture')
};

test.beforeEach(async ({ page }) => {
	await signIn();
	await prepare(page, 'light', 1440);
});

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

test('typing a health check port lets someone save it', async ({ page }) => {
	await visit(page, `${await deploymentPath('web')}?tab=settings&s=health`);
	const port = page.getByRole('spinbutton', { name: 'Port', exact: true });
	const save = button(page, 'Save');
	await expect(save).toBeDisabled();
	await port.fill('8099');
	await port.press('Enter');
	await expect(save).toBeEnabled();
	const sent = page.waitForRequest((request) => request.method() === 'PUT');
	await save.click();
	expect((await sent).postDataJSON()).toMatchObject({ healthCheckPort: 8099 });
});

test('typing an instance count lets someone scale to it', async ({ page }) => {
	await visit(page, `${DATABASE}?tab=settings&s=resources`);
	const count = page.getByRole('spinbutton', { name: 'Instances', exact: true });
	const before = Number(await count.inputValue());
	await count.fill('50');
	await count.blur();
	await expect(count).toHaveValue('5');
	await expect(button(page, 'Scale to 5')).toBeEnabled();
	await count.fill(String(before));
	await count.blur();
	await expect(page.getByText(/^Scale to/)).toBeHidden();
	await count.fill('4');
	await count.press('Enter');
	const sent = page.waitForRequest((request) => request.method() === 'PATCH');
	await button(page, 'Scale to 4').click();
	expect((await sent).postDataJSON()).toEqual({ replicas: 4 });
});

test('typing a replica count scales the app once', async ({ page }) => {
	const scales: unknown[] = [];
	page.on('request', (request) => {
		if (request.url().endsWith('/scale')) scales.push(request.postDataJSON());
	});
	await visit(page, await deploymentPath('web'));
	const count = page.getByRole('spinbutton', { name: 'Replicas', exact: true });
	await count.fill('7');
	await count.press('Enter');
	await count.blur();
	await expect.poll(() => scales).toEqual([{ replicas: 7 }]);
	await page.waitForTimeout(1000);
	expect(scales).toHaveLength(1);
});

for (const [field, path] of [
	['icon', 'icon'],
	['bg', 'background-image']
]) {
	test(`a project ${path} upload that fails says so`, async ({ page }) => {
		const crashes: Error[] = [];
		page.on('pageerror', (error) => crashes.push(error));
		await page.route(`**/apiv1/projects/*/${path}`, (route) => route.abort());
		await visit(page, '/ysws/projects/flavortown');
		await button(page, 'Customize').first().click();
		const dialog = page.getByRole('dialog');
		await dialog.locator(`input[type=file][id$="-${field}"]`).setInputFiles(PICTURE);
		await expect(page.getByText('Upload failed').first()).toBeVisible();
		await expect(dialog.locator('[aria-busy=true]')).toHaveCount(0);
		expect(crashes).toEqual([]);
	});
}

test('a template with a broken pattern says so and still renders', async ({ page }) => {
	await page.route(/\/apiv1\/templates\/[^/]+$/, (route) =>
		route.fulfill({
			json: {
				id: 'broken',
				name: 'broken',
				displayName: 'Broken',
				version: '1.0.0',
				tags: [],
				resources: [],
				parameters: [
					{
						name: 'appName',
						displayName: 'App name',
						type: 'string',
						default: 'abc',
						validation: { pattern: '(?i)abc' }
					}
				]
			}
		})
	);
	await visit(page, '/ysws/projects/flavortown/templates/deploy/broken');
	const name = page.getByRole('textbox', { name: 'App name' });
	await name.fill('My app');
	await name.blur();
	await expect(name).toHaveValue('My app');
	await expect(page.getByText("The template's rule for this value is broken")).toBeVisible();
});
