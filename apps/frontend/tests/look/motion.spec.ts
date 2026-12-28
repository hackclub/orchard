import { expect, type Page } from '@playwright/test';
import { deploymentPath, prepare, signIn, visit } from './app';
import { test } from './server';

const user = (id: string, firstName: string) => ({ id, firstName, email: `${id}@example.test` });
const WORKSPACE = {
	id: 'w1',
	name: 'Retail',
	slug: 'retail',
	createdAt: '2026-01-05T10:00:00Z',
	projects: [],
	members: [],
	organization: { id: 'o1', name: 'Demo', slug: 'ysws' }
};

type Seen = { at: number; opacity: number; scale: number; height: number };

const watch = (page: Page, selector: string) =>
	page.evaluate((selector) => {
		const seen: unknown[] = [];
		Object.assign(window, { seen });
		const start = performance.now();
		const look = () => {
			const el = document.querySelector<HTMLElement>(selector);
			if (el) {
				const style = getComputedStyle(el);
				seen.push({
					at: performance.now() - start,
					opacity: Number(style.opacity),
					scale: style.scale === 'none' ? 1 : Number(style.scale),
					height: el.getBoundingClientRect().height
				});
			}
			requestAnimationFrame(look);
		};
		look();
	}, selector);

const seen = (page: Page) =>
	page.evaluate(() => (window as unknown as { seen: Seen[] }).seen) as Promise<Seen[]>;

const SLOW = 5;
const STEP = 1000 / 60 / SLOW;

const measureEachStep = (page: Page, selector: string) =>
	page.evaluate(
		({ selector, step }) => {
			const heights: number[] = [];
			const held = new Set<Animation>();
			Object.assign(window, { heights });
			const animate = Element.prototype.animate;
			Element.prototype.animate = function (...args) {
				const motion = animate.apply(this, args);
				if (this.closest(selector) && Number(motion.effect!.getComputedTiming().endTime) > 0) {
					motion.pause();
					held.add(motion);
				}
				return motion;
			};
			const measure = () => {
				const el = document.querySelector(selector);
				if (el) heights.push(el.getBoundingClientRect().height);
			};
			const look = () => {
				measure();
				for (const motion of held) {
					held.delete(motion);
					const end = Number(motion.effect!.getComputedTiming().endTime);
					for (let at = 0; at < end; at += step) {
						motion.currentTime = at;
						measure();
					}
					motion.finish();
				}
				requestAnimationFrame(look);
			};
			look();
		},
		{ selector, step: STEP }
	);

const takeHeights = (page: Page) =>
	page.evaluate(async () => {
		await new Promise(requestAnimationFrame);
		const { heights } = window as unknown as { heights: number[] };
		const taken = heights.slice();
		heights.splice(0, heights.length - 1);
		return taken;
	});

test.beforeEach(async ({ page }) => {
	await signIn();
	await prepare(page, 'light', 1440);
	await page.emulateMedia({ reducedMotion: 'no-preference' });
	const devtools = await page.context().newCDPSession(page);
	await devtools.send('Animation.enable');
	await devtools.send('Animation.setPlaybackRate', { playbackRate: 1 / SLOW });
});

test('a workspace dialog shrinks back towards its button as soon as it closes', async ({
	page
}) => {
	await page.route('**/apiv1/workspaces/slug/retail', (route) =>
		route.fulfill({ json: WORKSPACE })
	);
	await page.route('**/apiv1/workspaces/roles', (route) => route.fulfill({ json: [] }));
	await page.route('**/apiv1/organizations/o1/members', (route) => route.fulfill({ json: [] }));
	await page.route('**/apiv1/organizations/o1/members/me', (route) =>
		route.fulfill({ json: { id: 'x', userId: 'me', role: 'owner', user: user('me', 'Al') } })
	);
	await visit(page, '/ysws/workspaces/retail');
	await page.getByRole('button', { name: 'Add', exact: true }).click();
	const dialog = page.locator('.ws-dialog');
	await expect(dialog).toHaveCSS('scale', 'none');
	await expect(dialog).toHaveCSS('opacity', '1');
	await expect
		.poll(() => dialog.evaluate((el) => el.getAnimations({ subtree: false }).length))
		.toBe(0);
	await dialog.getByRole('button', { name: 'Cancel' }).evaluate((el: HTMLElement) => {
		setTimeout(() => el.click(), 50);
	});
	await watch(page, '.ws-dialog');
	await expect(dialog).toHaveCount(0);
	const frames = await seen(page);
	const moving = frames.filter(({ scale }) => scale < 0.999);
	expect(moving.length).toBeGreaterThan(3);
	const half = moving.find(({ scale }) => scale < 0.95)!;
	expect(half.opacity).toBeGreaterThan(0.2);
	expect(half.at - moving[0].at).toBeLessThan(150 * SLOW);
});

test('the first and last group rule ease in and out', async ({ page }) => {
	await page.route('**/apiv1/admin/sso/providers/*/rules', (route) =>
		route.fulfill({ json: { groupClaim: 'groups', rules: [] } })
	);
	await visit(page, '/admin/sso');
	const list = '.reveal:has(> ul[aria-label="Group rules"])';
	await watch(page, list);
	await page.getByRole('button', { name: 'Add rule' }).first().click();
	const row = page.locator('ul[aria-label="Group rules"] > li');
	await expect(row).toHaveCount(1);
	const full = () => page.locator(list).evaluate((el) => el.getAnimations().length);
	await expect.poll(full).toBe(0);
	const arriving = await seen(page);
	const settled = arriving.at(-1)!;
	expect(settled.opacity).toBe(1);
	expect(arriving.filter(({ height }) => height < settled.height * 0.9).length).toBeGreaterThan(1);

	await page.evaluate(() => (window as unknown as { seen: Seen[] }).seen.splice(0));
	await row.locator('button').last().click();
	await expect(page.locator(list)).toHaveCount(0);
	const leaving = await seen(page);
	expect(leaving.filter(({ height }) => height < settled.height * 0.9).length).toBeGreaterThan(1);
});

test('removing the first template parameter eases that row out and keeps the second', async ({
	page
}) => {
	await visit(page, '/ysws/projects/hackclub-site/templates/new');
	const section = page.locator('.nt-section', {
		has: page.getByText('Parameters', { exact: true })
	});
	const cards = section.locator('.nt-param-card');
	const add = section.getByRole('button', { name: 'Add', exact: true });
	for (const [i, name] of ['first-name', 'second-name'].entries()) {
		await add.click();
		await cards.nth(i).getByPlaceholder('param-name').fill(name);
		await cards.nth(i).getByPlaceholder('Help text for this parameter').fill(`${name} help`);
	}
	await expect
		.poll(() =>
			section.evaluate((el) => {
				const last = [...el.querySelectorAll('.nt-param-card')].at(-1)!;
				return el.getBoundingClientRect().bottom - last.getBoundingClientRect().bottom;
			})
		)
		.toBeGreaterThan(0);
	await expect(section.locator('[data-resizing]')).toHaveCount(0);
	await cards.first().evaluate((el) => (el.id = 'leaves'));
	await cards.last().evaluate((el) => (el.id = 'stays'));
	const height = await section.evaluate((el) => el.getBoundingClientRect().height);
	await watch(page, '#leaves');
	await cards.first().locator('.nt-remove-btn').click();
	await expect(page.locator('#leaves')).toHaveCount(0);
	const leaving = await seen(page);
	expect(leaving.filter(({ opacity }) => opacity > 0.05 && opacity < 0.95).length).toBeGreaterThan(
		1
	);
	expect(leaving.at(-1)!.scale).toBeLessThan(1);
	await expect(cards).toHaveCount(1);
	await expect(cards.first()).toHaveAttribute('id', 'stays');
	await expect(cards.getByPlaceholder('param-name')).toHaveValue('second-name');
	await expect(cards.getByPlaceholder('Help text for this parameter')).toHaveValue(
		'second-name help'
	);
	await expect(section.locator('[data-resizing]')).toHaveCount(0);
	expect(await section.evaluate((el) => el.getBoundingClientRect().height)).toBeLessThan(height);
	await page.getByRole('button', { name: 'YAML editor' }).click();
	const yaml = await page.locator('.nt-yaml-editor').inputValue();
	expect(yaml).toContain('- name: second-name');
	expect(yaml).not.toContain('first-name');
	expect(yaml).not.toMatch(/\bid:/);
});

test('the buttons under the namespace preview move without a jump', async ({ page }) => {
	await page.route('**/apiv1/workspaces/slug/retail', (route) =>
		route.fulfill({ json: WORKSPACE })
	);
	await visit(page, '/ysws/workspaces/retail/projects/new');
	const form = page.locator('.np-fields');
	const settled = () =>
		expect.poll(() => form.evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(0);
	const moves = async () => {
		const heights = await takeHeights(page);
		return heights
			.slice(1)
			.map((height, i) => Math.abs(height - heights[i]))
			.filter((step) => step > 0);
	};
	const smooth = (steps: number[]) => {
		expect(steps.reduce((sum, step) => sum + step, 0)).toBeGreaterThan(90);
		expect(steps[0]).toBeLessThan(16);
		expect(steps.at(-1)).toBeLessThan(16);
	};
	await measureEachStep(page, '.np-fields');
	await page.locator('#name').fill('S');
	await expect(page.getByText('Namespace preview')).toBeVisible();
	await settled();
	smooth(await moves());

	await page.locator('#slug').fill('');
	await expect(page.getByText('Namespace preview')).toHaveCount(0);
	await settled();
	smooth(await moves());
});

test('the new project form is out of reach while it saves and back after a failure', async ({
	page
}) => {
	await page.route('**/apiv1/workspaces/slug/retail', (route) =>
		route.fulfill({ json: WORKSPACE })
	);
	await page.route('**/apiv1/projects', (route) =>
		route.request().method() === 'POST'
			? route.fulfill({ status: 500, json: { message: 'The slug is taken' } })
			: route.fallback()
	);
	await visit(page, '/ysws/workspaces/retail/projects/new');
	await page.locator('#name').fill('Storefront');
	const create = page.getByRole('button', { name: 'Create project' });
	await create.click();
	await expect(page.locator('.np-fields')).toHaveAttribute('inert', '');
	for (let i = 0; i < 12; i++) {
		await page.keyboard.press('Tab');
		expect(await page.evaluate(() => !!document.activeElement?.closest('.np-fields'))).toBe(false);
	}
	const { panel, card } = await page.locator('.np-progress').evaluate((el) => {
		const radius = (of: Element) => parseFloat(getComputedStyle(of).borderTopLeftRadius);
		let card = el.parentElement!;
		while (!radius(card)) card = card.parentElement!;
		return { panel: radius(el), card: radius(card) };
	});
	expect(panel).toBeLessThanOrEqual(card);
	await expect(page.getByText('The slug is taken')).toBeVisible();
	await expect(page.locator('.np-fields')).not.toHaveAttribute('inert');
	await page.locator('#name').fill('Storefront two');
	await expect(create).toBeEnabled();
	await create.click({ trial: true });
	await create.focus();
	await expect(create).toBeFocused();
});

test('the selected lines bar opens and closes on springs', async ({ page }) => {
	await visit(page, `${await deploymentPath('web')}?tab=logs`);
	const line = page.locator('.lv-line .lv-text').nth(2);
	await expect(line).toBeVisible();
	await page.evaluate(() => {
		const lengths = new Set<number>();
		Object.assign(window, { lengths });
		const look = () => {
			for (const motion of document.querySelector('.lv-selbar')?.getAnimations() ?? [])
				lengths.add(Number(motion.effect!.getTiming().duration));
			requestAnimationFrame(look);
		};
		look();
	});
	const bar = page.getByRole('toolbar', { name: 'Selected lines' });
	await line.dblclick();
	await expect(bar).toBeVisible();
	await expect.poll(() => bar.evaluate((el) => el.getAnimations().length)).toBe(0);
	await page.evaluate(() => getSelection()!.removeAllRanges());
	await expect(bar).toHaveCount(0);
	const lengths = await page.evaluate(() => [
		...(window as unknown as { lengths: Set<number> }).lengths
	]);
	const springs = lengths.filter((length) => length > 1);
	expect(springs.length).toBe(2);
	expect(springs).not.toContain(400);
});
