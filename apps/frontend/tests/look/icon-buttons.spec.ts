import { expect } from '@playwright/test';
import { databasePath, deploymentPath, prepare, quiet, signIn, visit } from './app';
import { test } from './server';

const PLACES = {
	home: ['/ysws', '/ysws/projects/flavortown', '/ysws/jobs', '/ysws/usage'],
	settings: ['/ysws/settings', '/ysws/settings?tab=members', '/user/settings', '/admin'],
	deployment: async () => {
		const path = await deploymentPath('web');
		return [
			path,
			...['variables', 'deploys', 'observe', 'files', 'network', 'settings'].map(
				(tab) => `${path}?tab=${tab}`
			)
		];
	},
	database: async () => {
		const path = await databasePath('postgres');
		return [path, ...['backups', 'settings'].map((tab) => `${path}?tab=${tab}`)];
	}
};

const walk = (coarse: boolean) => {
	const all = document.querySelectorAll<HTMLElement>('button, a[href], [role="button"]');
	return [...all].flatMap((el) => {
		const { offsetWidth: width, offsetHeight: height } = el;
		const short = Math.min(width, height);
		if (!el.querySelector('svg') || !short || Math.max(width, height) > 60) return [];
		if (el.innerText.trim() || el.querySelector('img, .photo') || !el.checkVisibility()) return [];
		const { borderTopLeftRadius, cornerShape } = getComputedStyle(el) as CSSStyleDeclaration & {
			cornerShape?: string;
		};
		const corner = parseFloat(borderTopLeftRadius);
		const radius = borderTopLeftRadius.endsWith('%') ? (corner / 100) * short : corner;
		const scale = parseFloat(getComputedStyle(el).getPropertyValue('--corner-scale')) || 1;
		const grouped = !!el.closest('.ui-control-group');
		const library = el.classList.contains('button--icon') && !grouped;
		const capsule = el.classList.contains('button--capsule');
		const main = ['copy', 'tool'].includes(el.classList[0]);
		const square = { 28: 8, 32: 10, 40: 12 }[height];
		const round = !cornerShape || /^(round|superellipse\(1\))$/.test(cornerShape);
		const circle = round && radius >= short / 2 - 0.5;
		const squircle = !round && Math.abs(radius / scale - (square ?? 0)) <= 0.1;
		const row = el.classList.contains('fold') && el.closest('nav')?.querySelector('.item');
		const wrong = (
			row
				? [
						!coarse && Math.abs(width - height) > 1 && `${width} by ${height}`,
						borderTopLeftRadius !== getComputedStyle(row).borderTopLeftRadius && `radius ${radius}`
					]
				: [
						el.role !== 'radio' && Math.abs(width - height) > 1 && `${width} by ${height}`,
						library && !capsule && !squircle && `radius ${radius} ${cornerShape}`,
						library && capsule && !circle && `capsule radius ${radius} ${cornerShape}`,
						grouped && !circle && `grouped radius ${radius} ${cornerShape}`,
						!library &&
							!grouped &&
							!main &&
							!circle &&
							`no known shape, radius ${radius} ${cornerShape}`,
						main && circle && `a circle where main has a rounded square`
					]
		).filter(Boolean);
		if (coarse && el.classList.contains('fold')) {
			const reach = getComputedStyle(el, '::before');
			const box = Math.min(parseFloat(reach.width), parseFloat(reach.height));
			if (box < 44) wrong.push(`reach ${box}`);
		}
		return [{ name: `${el.classList[0]} "${el.ariaLabel}"`, wrong: wrong.join(', ') }];
	});
};

for (const pointer of ['mouse', 'touch'] as const)
	for (const [place, paths] of Object.entries(PLACES))
		test.describe(() => {
			test.use({ hasTouch: pointer === 'touch', isMobile: pointer === 'touch' });
			test(`icon buttons keep main's shapes with a ${pointer}, ${place}`, async ({ page }) => {
				await signIn();
				await prepare(page, 'light', 1280);
				const odd: string[] = [];
				let seen = 0;
				for (const path of typeof paths === 'function' ? await paths() : paths) {
					await visit(page, path);
					await quiet(page);
					const found = await page.evaluate(walk, pointer === 'touch');
					seen += found.length;
					for (const { name, wrong } of found) if (wrong) odd.push(`${path}: ${name} ${wrong}`);
				}
				expect(seen).toBeGreaterThan(3);
				expect(odd).toEqual([]);
			});
		});
