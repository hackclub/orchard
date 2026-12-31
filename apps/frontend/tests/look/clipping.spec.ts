import { expect } from '@playwright/test';
import { clipped } from '../../../ui-docs/tests/clipping';
import { databasePath, deploymentPath, prepare, quiet, signIn, visit, WIDTHS } from './app';
import { SCHEMES } from './preferences';
import { test } from './server';

const HEIGHTS: Record<number, number> = { 1440: 900, 390: 844 };
const FORECAST = 'Memory over time';
const SCREENS = {
	'deployment metrics': () => deploymentPath('game-server'),
	'database metrics': () => databasePath('postgres')
};

for (const [name, pathOf] of Object.entries(SCREENS))
	for (const width of WIDTHS)
		test(`nothing drawn on ${name} is cut by its box at ${width}`, async ({ page }) => {
			await signIn();
			await prepare(page, 'light', width);
			await page.setViewportSize({ width, height: HEIGHTS[width] });
			await visit(page, `${await pathOf()}?tab=observe`);
			const charts = page.locator('[data-plot]:visible');
			await expect(charts.first()).toBeVisible();
			const found = new Set<string>();
			for (const colorScheme of SCHEMES) {
				await page.emulateMedia({ colorScheme });
				await quiet(page);
				for (const one of await clipped(page, [])) found.add(`${colorScheme}: ${one}`);
			}
			for (const chart of await charts.all()) {
				await chart.scrollIntoViewIfNeeded();
				const { width: wide } = (await chart.boundingBox())!;
				for (const x of [1, wide * 0.6, wide - 1]) {
					await chart.hover({ position: { x, y: 40 }, force: true });
					for (const one of await clipped(page, [], '[data-plot]:hover')) found.add(one);
					const tips = await chart.locator('.tip').evaluateAll((all) =>
						all
							.map((tip) => tip.getBoundingClientRect())
							.filter((box) => box.left < 0 || box.right > innerWidth)
							.map((box) => `a tooltip runs from ${box.left} to ${box.right}`)
					);
					for (const one of tips) found.add(one);
				}
			}
			expect([...found]).toEqual([]);
		});

for (const [name, pathOf] of Object.entries(SCREENS))
	test(`charts on ${name} share one time line`, async ({ page }) => {
		await signIn();
		await prepare(page, 'light', 1440);
		await page.setViewportSize({ width: 1440, height: 900 });
		await visit(page, `${await pathOf()}?tab=observe`);
		for (const bars of await page.getByRole('radio', { name: 'Bars' }).all())
			if (await bars.isVisible()) {
				await bars.click();
				break;
			}
		await quiet(page);
		const charts = page.locator(`.chart[data-plot]:not([aria-label="${FORECAST}"]):visible`);
		await expect(charts.first()).toBeVisible();
		await charts.first().evaluate((el) => el.scrollIntoView({ block: 'center' }));
		const { x: left, y: top, width } = (await charts.first().boundingBox())!;
		await page.mouse.move(left + width * 0.4, top + 40);
		await page.mouse.down();
		await page.mouse.move(left + width * 0.55, top + 40, { steps: 4 });
		await page.mouse.up();
		await quiet(page);
		await charts.first().hover({ position: { x: width * 0.1, y: 40 }, force: true });
		await expect(charts.locator('line.cross').first()).toBeAttached();
		const found = await charts.evaluateAll((all) =>
			all.flatMap((chart) => {
				const line = chart.querySelector('line.cross');
				if (!line) return [];
				const { left } = chart.getBoundingClientRect();
				return [
					{
						plot: chart.querySelector('.hit')!.getBoundingClientRect().width,
						at: line.getBoundingClientRect().left - left
					}
				];
			})
		);
		found.sort((a, b) => a.plot - b.plot);
		const [narrow, wide] = [found[0], found[found.length - 1]];
		expect(wide.plot).toBeGreaterThan(narrow.plot + 50);
		const share = (wide.at - narrow.at) / (wide.plot - narrow.plot);
		const inset = (narrow.at - share * narrow.plot) / (1 - share * 2);
		expect(inset).toBeGreaterThan(11.5);
		expect(inset).toBeLessThan(16.5);
		for (const { plot, at } of found)
			expect(Math.abs(inset + share * (plot - inset * 2) - at)).toBeLessThan(0.5);
	});
