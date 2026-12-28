import { expect, type Locator, type Page } from '@playwright/test';
import { deploymentPath, prepare, signIn, visit } from './app';
import { test } from './server';

type Watched = { height: number; morphs: number; views: number };

const watch = (panel: Locator) =>
	panel.evaluate((el: HTMLElement) => {
		const seen: unknown[] = [];
		Object.assign(window, { seen });
		const look = () => {
			seen.push({
				height: el.offsetHeight,
				morphs: el.getAnimations().length,
				views: document
					.getAnimations()
					.filter(({ effect }) =>
						(effect as KeyframeEffect).pseudoElement?.startsWith('::view-transition')
					).length
			});
			requestAnimationFrame(look);
		};
		look();
	});

const seen = (page: Page) =>
	page.evaluate(() => (window as unknown as { seen: Watched[] }).seen) as Promise<Watched[]>;

const settles = (panel: Locator, height: number) =>
	expect
		.poll(() =>
			panel.evaluate((el: HTMLElement) => [el.offsetHeight, el.getAnimations().length])
		)
		.toEqual([height, 0]);

async function openConsole(page: Page, tab: 'log' | 'terminal') {
	const resizes: { cols: number; rows: number }[] = [];
	page.on('websocket', (socket) =>
		socket.on('framesent', ({ payload }) => {
			if (typeof payload !== 'string' || !payload.includes('"resize"')) return;
			resizes.push(JSON.parse(payload));
		})
	);
	await visit(page, await deploymentPath('web'));
	const panel = page.getByRole('region', { name: 'Console' });
	if (tab === 'terminal') {
		await panel.getByRole('button', { name: 'Shell' }).click();
		const pods = page.getByRole('menuitem');
		if (!(await panel.locator('.pod-terminal').count())) await pods.first().click();
		await expect(panel.locator('.pod-terminal')).toContainText('mock shell');
		await page.waitForTimeout(400);
	}
	resizes.length = 0;
	return { panel, resizes };
}

test.beforeEach(async ({ page }) => {
	await signIn();
	await prepare(page, 'dark', 1440);
	await page.emulateMedia({ reducedMotion: 'no-preference' });
});

for (const tab of ['log', 'terminal'] as const) {
	test(`the console grows and shrinks in one movement with a ${tab} open`, async ({ page }) => {
		const { panel, resizes } = await openConsole(page, tab);
		const home = await panel.evaluate((el: HTMLElement) => el.offsetHeight);
		await watch(panel);

		await panel.getByRole('button', { name: 'Expand console' }).click();
		await settles(panel, 900);
		if (tab === 'terminal') await expect.poll(() => resizes.length).toBe(1);

		await page.keyboard.press('Escape');
		await settles(panel, home);
		if (tab === 'terminal') {
			await expect.poll(() => resizes.length).toBe(2);
			expect(resizes[1].rows).toBeLessThan(resizes[0].rows);
		}

		const frames = await seen(page);
		expect(Math.max(...frames.map(({ morphs }) => morphs))).toBe(1);
		expect(Math.max(...frames.map(({ views }) => views))).toBe(0);
		expect(new Set(frames.map(({ height }) => height))).toEqual(new Set([home, 900]));
	});

	test(`a fast open and close leaves the ${tab} at its size`, async ({ page }) => {
		const { panel, resizes } = await openConsole(page, tab);
		const home = await panel.evaluate((el: HTMLElement) => el.offsetHeight);
		await panel.getByRole('button', { name: 'Expand console' }).click();
		await expect.poll(() => panel.evaluate((el: HTMLElement) => el.offsetHeight)).toBe(900);
		await page.keyboard.press('Escape');
		await settles(panel, home);
		await page.waitForTimeout(400);
		expect(resizes).toEqual([]);

		await page.emulateMedia({ reducedMotion: 'reduce' });
		await panel.getByRole('button', { name: 'Expand console' }).click();
		await settles(panel, 900);
		if (tab === 'terminal') await expect.poll(() => resizes.length).toBe(1);
	});
}
