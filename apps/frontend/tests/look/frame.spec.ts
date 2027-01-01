import { expect } from '@playwright/test';
import { databasePath, deploymentPath, prepare, quiet, signIn, visit } from './app';
import { test } from './server';

const PANEL = 14;
const CARD = 12;

const clipped = () =>
	[...document.querySelectorAll('body *')]
		.filter((el) => getComputedStyle(el).maskImage.includes('svg'))
		.flatMap((el) => {
			const box = el.getBoundingClientRect();
			return [...el.querySelectorAll('*')]
				.filter((child) => {
					const at = child.getBoundingClientRect();
					if (!at.width || child.closest('svg') !== null) return false;
					return (
						at.left < box.left - 1 ||
						at.top < box.top - 1 ||
						at.right > box.right + 1 ||
						at.bottom > box.bottom + 1
					);
				})
				.map((child) => `${child.localName}.${child.className} is cut by ${el.className}`);
		});

test('every screen keeps one sidebar, one edge and one card corner', async ({ page }) => {
	test.setTimeout(120_000);
	await signIn();
	await prepare(page, 'light', 1280);
	const paths = [
		'/ysws',
		'/ysws/projects/flavortown',
		await deploymentPath('web'),
		await databasePath('postgres'),
		'/ysws/jobs',
		'/ysws/usage',
		'/ysws/settings',
		'/user/settings',
		'/admin'
	];
	const cut: string[] = [];
	const seen: Record<string, { card: number | null } & Record<string, unknown>> = {};
	for (const path of paths) {
		await visit(page, path);
		await quiet(page);
		for (const one of await page.evaluate(clipped)) cut.push(`${path}: ${one}`);
		seen[path] = await page.evaluate(() => {
			const bar = document.querySelector('nav[aria-label="Main"]')!;
			const org = bar.querySelector('button')!;
			const px = (el: Element) => parseFloat(getComputedStyle(el).borderTopLeftRadius);
			const scale = parseFloat(getComputedStyle(bar).getPropertyValue('--corner-scale'));
			const round = (value: number) => Math.round(value * 10) / 10;
			const box = bar.getBoundingClientRect();
			const inner = org.getBoundingClientRect();
			const header = document.querySelector('main .rh');
			return {
				bar: round(px(bar) / scale),
				at: [box.left, box.top, box.width].map(round),
				org: [inner.left - box.left, inner.top - box.top, box.right - inner.right].map(round),
				orgCorner: round(px(org) / scale),
				card: header ? round(px(header) / scale) : null
			};
		});
	}
	expect(cut).toEqual([]);
	const [first] = Object.values(seen) as unknown as {
		bar: number;
		org: number[];
		orgCorner: number;
	}[];
	expect(first.bar).toBe(PANEL);
	expect(new Set(first.org).size).toBe(1);
	expect(Math.abs(first.orgCorner - (PANEL - first.org[0]))).toBeLessThanOrEqual(2);
	for (const [path, { card, ...frame }] of Object.entries(seen)) {
		const { card: _, ...same } = seen[paths[0]];
		expect(frame, path).toEqual(same);
		expect([CARD, null], path).toContain(card);
	}
});

test('a folded deployment header keeps its address out of the tab order', async ({ page }) => {
	await signIn();
	await prepare(page, 'light', 1440);
	const path = await deploymentPath('web');
	const address = page.locator('.dh-body a[href]').first();
	await visit(page, path);
	await address.focus();
	await expect(address).toBeFocused();
	await visit(page, `${path}?tab=settings`);
	await expect(page.locator('.dh-body')).toHaveJSProperty('inert', true);
	await address.evaluate((link: HTMLElement) => link.focus());
	await expect(address).not.toBeFocused();
});
