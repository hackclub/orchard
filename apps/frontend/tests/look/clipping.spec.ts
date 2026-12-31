import { expect } from '@playwright/test';
import { clipped } from '../../../ui-docs/tests/clipping';
import { databasePath, deploymentPath, prepare, quiet, signIn, visit, WIDTHS } from './app';
import { SCHEMES } from './preferences';
import { test } from './server';

const HEIGHTS: Record<number, number> = { 1440: 900, 390: 844 };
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
