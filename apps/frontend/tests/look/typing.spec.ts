import { expect, type Page } from '@playwright/test';
import { uid } from '../../mock/ids';
import { deploymentPath, prepare, signIn, visit } from './app';
import { PREFERENCES } from './preferences';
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

function scalesSent(page: Page) {
	const scales: unknown[] = [];
	page.on('request', (request) => {
		if (request.url().endsWith('/scale')) scales.push(request.postDataJSON());
	});
	return scales;
}

test('typing a replica count scales the app once', async ({ page }) => {
	const scales = scalesSent(page);
	await visit(page, await deploymentPath('web'));
	const count = page.getByRole('spinbutton', { name: 'Replicas', exact: true });
	await count.fill('7');
	await count.press('Enter');
	await count.blur();
	await expect.poll(() => scales).toEqual([{ replicas: 7 }]);
	await page.waitForTimeout(1000);
	expect(scales).toHaveLength(1);
});

test('emptying the replica count keeps the app as it is', async ({ page }) => {
	const scales = scalesSent(page);
	await visit(page, await deploymentPath('web'));
	const count = page.getByRole('spinbutton', { name: 'Replicas', exact: true });
	const before = await count.inputValue();
	await count.fill('');
	await count.blur();
	await expect(count).toHaveValue(before);
	await page.waitForTimeout(1000);
	expect(scales).toEqual([]);
});

test('a refresh while someone types a replica count keeps the number', async ({ page }) => {
	const scales = scalesSent(page);
	const path = await deploymentPath('web');
	const api = `**/apiv1/deployments/${path.split('/').at(-1)}`;
	const loaded = page.waitForResponse(api);
	await visit(page, path);
	const body = await (await loaded).json();
	const count = page.getByRole('spinbutton', { name: 'Replicas', exact: true });
	const typed = Promise.withResolvers<void>();
	await page.route(api, async (route) => {
		await typed.promise;
		await route.fulfill({ json: { ...body, replicas: 3, displayName: 'Refreshed' } });
	});
	const refresh = page.waitForRequest(api);
	await page.getByRole('button').filter({ hasText: 'Restart' }).click();
	await refresh;
	await count.fill('7');
	typed.resolve();
	await expect(page.getByText('Refreshed').first()).toBeVisible();
	await expect(count).toHaveValue('7');
	await count.blur();
	await expect.poll(() => scales).toEqual([{ replicas: 7 }]);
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

type Type = {
	family: string;
	size: string;
	weight: string;
	line: string;
	round: string;
	colour?: string;
};

const ALLO =
	'Allo, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

const type = (size: number, weight: number, line: number, round: number): Type => ({
	family: ALLO,
	size: `${size}px`,
	weight: String(weight),
	line: `${line}px`,
	round: `"ROND" ${round}`
});

const MAIN_TYPE: Record<string, Type> = {
	'body text': type(16, 450, 24, 50),
	'dashboard heading': type(32, 650, 38, 70),
	'deployment heading': type(24, 600, 30, 70),
	'section heading': type(15, 650, 20, 70),
	'primary button': type(14, 550, 14, 85),
	'secondary button': type(14, 550, 14, 85),
	'current tab label': type(14, 550, 21, 100),
	'other tab label': type(14, 550, 21, 85),
	'sidebar section label': { ...type(12, 650, 18, 50), colour: 'rgb(129, 128, 127)' }
};

const NOT_YET_MAIN: Record<string, Partial<Type>> = {
	'dashboard heading': { size: '17px', line: '22px' },
	'deployment heading': { weight: '650' },
	'current tab label': { weight: '650', line: '20px' },
	'other tab label': { line: '20px' },
	'sidebar section label': { line: '16px', colour: 'oklab(0.395731 0.0122662 0.00215049)' }
};

const readType = (page: Page, selector: ReturnType<Page['locator']>) =>
	selector.first().evaluate((element): Type => {
		const style = getComputedStyle(element);
		return {
			family: style.fontFamily,
			size: style.fontSize,
			weight: style.fontWeight,
			line: style.lineHeight,
			round: style.fontVariationSettings
		};
	});

test('text is set in the type main sets it in', async ({ page }) => {
	const read: Record<string, Type> = {};
	await visit(page, '/ysws');
	read['body text'] = await readType(page, page.locator('body'));
	read['dashboard heading'] = await readType(page, page.locator('h1'));
	read['primary button'] = await readType(page, page.getByRole('button', { name: 'New' }));
	await visit(page, '/admin');
	const section = page.getByText('Platform', { exact: true });
	read['sidebar section label'] = {
		...(await readType(page, section)),
		colour: await section.first().evaluate((element) => getComputedStyle(element).color)
	};
	await visit(page, await deploymentPath('web'));
	read['deployment heading'] = await readType(page, page.locator('h1'));
	read['secondary button'] = await readType(page, page.getByRole('button', { name: 'Restart' }));
	read['current tab label'] = await readType(page, page.getByRole('tab', { name: 'Overview' }));
	read['other tab label'] = await readType(page, page.getByRole('tab', { name: 'Variables' }));
	await visit(page, '/user/settings');
	read['section heading'] = await readType(page, page.locator('h2'));
	for (const [name, main] of Object.entries(MAIN_TYPE)) {
		for (const [part, value] of Object.entries(main)) {
			const gap = NOT_YET_MAIN[name]?.[part as keyof Type];
			const now = read[name][part as keyof Type];
			expect.soft([value, ...(gap ? [gap] : [])], `${name}: ${part} is ${now}`).toContain(now);
		}
	}
});

const MAIN_FAMILY: Record<string, string> = {
	default: 'Allo',
	jakarta: 'Plus Jakarta Sans',
	system: 'ui-sans-serif',
	serif: 'Source Serif 4',
	mono: 'JetBrains Mono',
	hyperlegible: 'Atkinson Hyperlegible Next',
	dyslexic: 'OpenDyslexic'
};

const MAIN_BODY_WEIGHT: Record<string, string> = { jakarta: '450' };

for (const [font, family] of Object.entries(MAIN_FAMILY)) {
	test(`the ${font} font choice sets text in ${family}`, async ({ page }) => {
		await visit(page, '/user/settings?tab=appearance', PREFERENCES[`font ${font}`]);
		const body = await page.evaluate(async () => {
			const style = getComputedStyle(document.body);
			const first = style.fontFamily.split(',')[0].trim().replaceAll('"', '');
			await document.fonts.load(`${style.fontWeight} 16px "${first}"`, 'Orchard');
			return {
				first,
				weight: style.fontWeight,
				loaded: [...document.fonts].some(
					(face) => face.family.replaceAll('"', '') === first && face.status === 'loaded'
				)
			};
		});
		expect(body.first).toBe(family);
		expect(body.weight).toBe(MAIN_BODY_WEIGHT[font] ?? '450');
		expect(body.loaded).toBe(font !== 'system');
	});
}
