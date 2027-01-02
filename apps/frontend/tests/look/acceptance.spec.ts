import { createHash } from 'node:crypto';
import { expect, type Page } from '@playwright/test';
import { RETICLE } from '../../../ui-docs/tests/pages';
import {
	fails,
	openAudit,
	scan,
	still,
	THEMES,
	told,
	type Finding
} from '../../../../packages/ui/audit/contrast';
import {
	PORT,
	databasePath,
	deploymentPath,
	fitHeight,
	prepare,
	quiet,
	signIn,
	signOut,
	visit
} from './app';
import { mainsOwn } from './main-text';
import { SCHEMES, type Scheme, type Storage } from './preferences';
import { test } from './server';

test.use({ grafts: true });

const WIDTHS = [1440, 390];
const HEIGHTS: Record<number, number> = { 1440: 900, 390: 844 };
const STEP = 4;
const STOPS = 80;
const SOLID = 1;

const mockId = (seed: string) => {
	const hash = createHash('sha1').update(`orchard-mock:${seed}`).digest('hex');
	return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-8${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
};

const SCREENS: Record<string, () => string | Promise<string>> = {
	dashboard: () => '/ysws',
	project: () => '/ysws/projects/flavortown',
	deployment: () => deploymentPath('web'),
	database: () => databasePath('postgres'),
	job: () => `/ysws/jobs/${mockId('job:mercury:digest')}`,
	settings: () => '/ysws/settings',
	'sign-in': () => '/'
};

const LAPTOP = { width: 1280, height: 800 };

async function show(
	page: Page,
	name: string,
	scheme: Scheme,
	width: number,
	storage: Storage = {}
) {
	await (name === 'sign-in' ? signOut() : signIn());
	await prepare(page, scheme, width);
	await page.setViewportSize({ width, height: HEIGHTS[width] ?? LAPTOP.height });
	await visit(page, await SCREENS[name](), storage);
	await expect(page.locator('h1, h2').first()).toBeVisible();
}

const wide = (page: Page) =>
	page.evaluate(() => {
		const room = document.documentElement.clientWidth;
		const name = (el: Element) => `${el.tagName.toLowerCase()}.${[...el.classList].join('.')}`;
		const shells = [
			document.documentElement,
			...document.querySelectorAll('.app-shell, .app-col, .app-main')
		]
			.filter((el) => el.scrollWidth > el.clientWidth)
			.map((el) => `${name(el)} is ${el.scrollWidth} wide in ${el.clientWidth}`);
		const span = (el: Element) => {
			const words = [...el.childNodes].filter(
				(node) => node.nodeType === Node.TEXT_NODE && node.textContent!.trim()
			);
			if (!words.length) return el.getBoundingClientRect();
			const range = document.createRange();
			range.setStartBefore(words[0]);
			range.setEndAfter(words.at(-1)!);
			return range.getBoundingClientRect();
		};
		const cutBy = (el: Element) => {
			const { left, right } = span(el);
			for (let up: Element | null = el; up && up !== document.body; up = up.parentElement) {
				if (up.matches('.app-shell, .app-col, .app-main')) break;
				const { overflowX, textOverflow } = getComputedStyle(up);
				if (overflowX === 'visible') continue;
				if (/auto|scroll/.test(overflowX) || textOverflow === 'ellipsis') return null;
				const box = up.getBoundingClientRect();
				if (right > box.right + 1 || left < box.left - 1) return name(up);
			}
			return right > room + 1 || left < -1 ? 'the window' : null;
		};
		const cut = [...document.body.querySelectorAll('*')]
			.filter((el) => el.checkVisibility({ visibilityProperty: true, opacityProperty: true }))
			.filter((el) => !el.closest('svg, [aria-hidden=true], [inert], .sr, .sr-only'))
			.filter((el) => {
				const { width, height } = el.getBoundingClientRect();
				return width > 1 || height > 1;
			})
			.filter(
				(el) =>
					el.matches('a, button, input, select, textarea, img, [data-surface]') ||
					[...el.childNodes].some(
						(node) => node.nodeType === Node.TEXT_NODE && node.textContent!.trim()
					)
			)
			.map((el) => ({ el, by: cutBy(el) }))
			.filter(({ by }) => by)
			.map(({ el, by }) => `${name(el)} "${el.textContent!.trim().slice(0, 30)}" is cut by ${by}`);
		return [...shells, ...cut];
	});

const cropped = (page: Page) =>
	page.evaluate(() => {
		const MEANT_TO_SCROLL = '[role=log], [role=listbox], [role=menu], .frame--scroll';
		const name = (el: Element) => `${el.tagName.toLowerCase()}.${[...el.classList].join('.')}`;
		const cards = [...document.querySelectorAll('.app-main [data-surface=card]')]
			.filter((el) => el.checkVisibility({ visibilityProperty: true, opacityProperty: true }))
			.filter((el) => !el.closest('[inert], [aria-hidden=true]'));
		const cropper = (card: Element) => {
			const { top, bottom } = card.getBoundingClientRect();
			for (let up = card.parentElement; up; up = up.parentElement) {
				if (up.matches('.app-main') || up.matches(MEANT_TO_SCROLL)) return null;
				if (getComputedStyle(up).overflowY === 'visible') continue;
				const box = up.getBoundingClientRect();
				if (bottom > box.bottom + 1 || top < box.top - 1) return name(up);
			}
			return null;
		};
		return {
			cards: cards.length,
			cut: cards
				.map((card) => ({ card, by: cropper(card) }))
				.filter(({ by }) => by)
				.map(
					({ card, by }) =>
						`${name(card)} "${card.textContent!.trim().slice(0, 30)}" is cut by ${by}`
				)
		};
	});

const edges = (page: Page) =>
	page.evaluate(() => {
		const { right: room } = document.body.getBoundingClientRect();
		const shown = (el: Element) => {
			const { left, right } = el.getBoundingClientRect();
			return el.checkVisibility() && right > 0 && left < room && right > left;
		};
		const found: Record<string, number> = {};
		const bar = document.querySelector('nav[aria-label=Main]');
		if (bar && shown(bar)) {
			const { left, right, top } = bar.getBoundingClientRect();
			Object.assign(found, { 'sidebar left': left, 'sidebar right': right, 'sidebar top': top });
		}
		const top = document.querySelector('header.topbar');
		if (top && shown(top)) {
			const { left, right, top: from, height } = top.getBoundingClientRect();
			Object.assign(found, {
				'top bar left': left,
				'top bar right, from the edge': room - right,
				'top bar top': from,
				'top bar height': height
			});
		}
		const content = [
			...document.querySelectorAll(
				'main [data-surface=card], main .frame > *, main .page > .head > *, main .page > .body > *'
			)
		]
			.filter(shown)
			.map((el) => el.getBoundingClientRect());
		if (content.length) {
			found['content left'] = Math.min(...content.map(({ left }) => left));
			const right = Math.max(...content.map((box) => box.right));
			const gap = room - right;
			found['content right'] = gap % 4 < 0.05 ? 0 : right - found['content left'];
		}
		return found;
	});

test.describe('fits the window and the grid', () => {
	for (const width of WIDTHS)
		for (const scheme of SCHEMES)
			for (const name of Object.keys(SCREENS))
				test(`${name} at ${width} in ${scheme}`, async ({ page }) => {
					await show(page, name, scheme, width);
					expect(await wide(page)).toEqual([]);
					const found = await edges(page);
					if (name !== 'sign-in') expect(Object.keys(found).length).toBeGreaterThan(4);
					const off = Object.entries(found).filter(
						([, at]) => Math.abs(at / STEP - Math.round(at / STEP)) * STEP > 0.05
					);
					expect(off).toEqual([]);
				});
});

const ANNOUNCEMENTS = '**/apiv1/announcements/announcements';

test.describe('shows every card whole', () => {
	const sizes = [...WIDTHS.map((width) => ({ width, height: HEIGHTS[width] })), LAPTOP];

	for (const size of sizes) {
		const whole = async (page: Page, name: string) => {
			await page.setViewportSize(size);
			await quiet(page);
			const { cards, cut } = await cropped(page);
			if (name !== 'sign-in') expect(cards).toBeGreaterThan(1);
			expect(cut).toEqual([]);
		};

		for (const name of Object.keys(SCREENS))
			test(`${name} at ${size.width}x${size.height}`, async ({ page }) => {
				await show(page, name, 'light', size.width);
				if (name === 'deployment') await expect(page.getByText('From alfd')).toBeVisible();
				await whole(page, name);
			});

		test(`deployment without announcements at ${size.width}x${size.height}`, async ({ page }) => {
			await page.route(ANNOUNCEMENTS, (route) => route.fulfill({ json: [] }));
			await show(page, 'deployment', 'light', size.width);
			await expect(page.getByText('From alfd')).toHaveCount(0);
			await whole(page, 'deployment');
		});
	}

	for (const count of [5, 30])
		test(`the pods list scrolls inside its card with ${count} pods`, async ({ page }) => {
			await page.route(/\/apiv1\/deployments\/[^/]+(\/pods-live)?(\?|$)/, async (route) => {
				const { pathname, search } = new URL(route.request().url());
				const response = await route.fetch({ url: `http://localhost:${PORT}${pathname}${search}` });
				const json = await response.json();
				if (!json.pods?.length) return route.fulfill({ response });
				const pods = Array.from({ length: count }, (_, i) => ({
					...json.pods[0],
					name: `${json.pods[0].name.slice(0, -5)}${String(10000 + i)}`
				}));
				await route.fulfill({ response, json: { ...json, pods } });
			});
			await show(page, 'deployment', 'light', 1440);
			const pods = page.getByRole('region', { name: 'Pods', exact: true });
			await expect(pods.getByRole('listitem')).toHaveCount(count);
			expect((await cropped(page)).cut).toEqual([]);
			const board = (await page.locator('.overview-board').boundingBox())!;
			expect(board.height).toBeLessThan(HEIGHTS[1440]);
			await pods.getByRole('listitem').last().scrollIntoViewIfNeeded();
			await expect(pods.getByRole('listitem').last()).toBeInViewport({ ratio: 1 });
		});
});

test.describe('tables fit a phone', () => {
	for (const width of [390, 360])
		for (const [name, path, label] of [
			['settings', '/ysws/settings', 'Members'],
			['job runs', `/ysws/jobs/${mockId('job:flavortown:prune')}?tab=runs`, 'Runs'],
			['member usage', '/ysws/usage?tab=members', 'Members'],
			['users', '/admin/users', 'Users'],
			['organizations', '/admin/organizations', 'Organizations'],
			['clusters', '/admin/clusters', 'Clusters'],
			['nodes', '/admin/nodes', 'Nodes'],
			['usage', '/admin/usage', 'Usage by organization'],
			['backfill', '/admin/backfill', 'Unsized resources']
		])
			test(`${name} at ${width}`, async ({ page }) => {
				await signIn();
				await prepare(page, 'light', width);
				await page.setViewportSize({ width, height: HEIGHTS[390] });
				await visit(page, path);
				const table = page.getByRole('table', { name: label, exact: true });
				await expect(table).toBeVisible();
				const { wide, room } = await table.evaluate((el) => ({
					wide: el.parentElement!.scrollWidth,
					room: el.parentElement!.clientWidth
				}));
				expect(wide).toBeLessThanOrEqual(room);
				if (name === 'job runs')
					await expect(table.getByText(/Schedule|Manual/).first()).toBeVisible();
			});
});

test.describe('every fact shows once, whatever the width', () => {
	const ONCE: [string, string, string, Record<string, RegExp>, RegExp][] = [
		[
			'nodes',
			'/admin/nodes',
			'Nodes',
			{ cluster: /Helsinki|Frankfurt|San Jose|Amsterdam/g },
			/\d+ pods?\b/g
		],
		[
			'clusters',
			'/admin/clusters',
			'Clusters',
			{ version: /v1\.\d+\.\d+/g, 'last seen': /just now|\bago\b/g },
			/\d+ (orgs?|nodes?)\b/g
		],
		[
			'member usage',
			'/ysws/usage?tab=members',
			'Members',
			{ role: /\b(Owner|Admin|Member)\b/g, memory: /[KMG]i of /g },
			/·/g
		]
	];
	for (const width of [390, 1000, 1100, 1280, 1440])
		for (const [name, path, label, facts, folded] of ONCE)
			test(`${name} at ${width}`, async ({ page }) => {
				await signIn();
				await prepare(page, 'light', width);
				await page.setViewportSize({ width, height: HEIGHTS[width] ?? LAPTOP.height });
				await visit(page, path);
				const table = page.getByRole('table', { name: label, exact: true });
				await expect(table).toBeVisible();
				const { wide, room, rem } = await table.evaluate((el) => ({
					wide: el.parentElement!.scrollWidth,
					room: el.parentElement!.clientWidth,
					rem:
						el.parentElement!.clientWidth /
						parseFloat(getComputedStyle(document.body.parentElement!).fontSize)
				}));
				expect(wide).toBeLessThanOrEqual(room);
				if (width === (name === 'member usage' ? 1100 : 1280)) {
					expect(rem).toBeGreaterThanOrEqual(40);
					expect(rem).toBeLessThan(52);
				}
				const rows = await table
					.locator('tbody tr')
					.evaluateAll((all) => all.map((row) => (row as HTMLElement).innerText));
				expect(rows.length).toBeGreaterThan(1);
				for (const row of rows) {
					for (const [fact, pattern] of Object.entries(facts))
						expect(row.match(pattern) ?? [], `${fact} in "${row}"`).toHaveLength(1);
					if (rem >= 40) expect(row.match(folded) ?? [], `repeated in "${row}"`).toEqual([]);
				}
			});
});

type Look = {
	ring: string;
	move: string;
	rise: string;
	shadow: string;
	wash: string;
	plate: string;
};
type Need = 'lift' | 'still' | 'highlight' | 'ring';
type Stop = { id: string; name: string; need: Need };

async function watchFocus(page: Page) {
	await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important; }' });
	await page.evaluate(() => {
		const around = (el: Element) => {
			const near: Element[] = [el, ...el.querySelectorAll('*')];
			for (let up = el.parentElement, far = 0; up && far < 3; up = up.parentElement, far++) {
				if (up.matches('main, nav, body, dialog, [role=dialog]')) break;
				near.push(up);
				if (up.matches('[data-surface=card]')) break;
			}
			return near;
		};
		const moved = (el: Element, part: string) => {
			const { transform, translate, scale } = getComputedStyle(el, part || undefined);
			const still = transform === 'none' || new DOMMatrix(transform).isIdentity;
			return [still ? '' : transform, translate, scale]
				.filter((value) => value && value !== 'none' && value !== '1')
				.join(' ');
		};
		const read = (el: Element) => {
			const looks = around(el).flatMap((one) =>
				['', '::before', '::after']
					.map((part) => getComputedStyle(one, part || undefined))
					.filter((style, i) => !i || style.content !== 'none')
			);
			const all = (value: (style: CSSStyleDeclaration) => string) => looks.map(value).join('|');
			const plates = [
				...(el.closest('[data-group]')?.querySelectorAll('[data-group-plate]') ?? [])
			];
			return {
				ring: looks
					.map(({ outlineStyle, outlineWidth, outlineColor }) =>
						outlineStyle === 'none' ? '' : `${outlineWidth} ${outlineColor}`
					)
					.join('|'),
				move: around(el)
					.filter((one) => one === el || !one.closest('[role=progressbar], [class*=progress]'))
					.flatMap((one) => ['', '::before', '::after'].map((part) => moved(one, part)))
					.filter(Boolean)
					.join('|'),
				rise: around(el)
					.filter((one) => one === el || !one.closest('[role=progressbar], [role=img]'))
					.map((one) => moved(one, ''))
					.filter(Boolean)
					.join('|'),
				shadow: around(el)
					.flatMap((one) =>
						['', '::before', '::after'].map((part) => {
							const { boxShadow, opacity } = getComputedStyle(one, part || undefined);
							const halo = !part && one.closest('[data-on-media]');
							return halo || boxShadow === 'none' || opacity === '0'
								? ''
								: `${boxShadow} ${opacity}`;
						})
					)
					.join('|'),
				wash: all((style) => `${style.backgroundColor} ${style.opacity}`),
				plate: plates
					.map((plate) => {
						const { x, y, width } = plate.getBoundingClientRect();
						return [x, y, width, getComputedStyle(plate).opacity].map(Math.round as never).join();
					})
					.join('|')
			};
		};
		const FIELDS =
			'input:not([type=checkbox], [type=radio]), textarea, select, [role=slider], [role=log], [tabindex]:not(a, button)';
		const ITEMS =
			'[aria-haspopup], [role=combobox], [role=tab], [role=radio], [role=menuitem], [role=option]';
		const GROUPS =
			'nav, header.topbar, table, [role=tablist], [role=radiogroup], [role=toolbar], [role=menu], [role=listbox], .lv-actions, .lv-ticks, .stepper';
		const CHOSEN = '[aria-selected=true], [aria-checked=true], [aria-current]';
		const need = (el: Element) => {
			if (el.matches(FIELDS)) return 'ring';
			if (el.matches(ITEMS) || el.closest(GROUPS)) return el.matches(CHOSEN) ? 'ring' : 'highlight';
			const lifted = '[data-lift=card], [data-lift=tile]';
			const covers = el.matches('.hit') && el.parentElement!.matches(lifted);
			return covers || el.matches(lifted) ? 'lift' : 'still';
		};
		let count = 0;
		Object.assign(window, {
			focusedStop: () => {
				const el = document.activeElement as HTMLElement | null;
				if (!el || el === document.body) return null;
				el.dataset.stop ??= String(count++);
				const label = el.ariaLabel || el.innerText || el.className;
				return {
					id: el.dataset.stop,
					name: `${el.tagName.toLowerCase()} "${label.replace(/\s+/g, ' ').slice(0, 40)}"`,
					need: need(el)
				};
			},
			lookOf: (id: string) => {
				const el = document.querySelector(`[data-stop="${id}"]`);
				return el && read(el);
			}
		});
	});
}

const twice = (page: Page) =>
	page.evaluate(
		() =>
			new Promise((next) => {
				for (const motion of document.getAnimations())
					if (Number.isFinite(motion.effect?.getComputedTiming().endTime)) motion.finish();
				requestAnimationFrame(() => requestAnimationFrame(next));
			})
	);
const stop = (page: Page) => page.evaluate('focusedStop()') as Promise<Stop | null>;
const lookOf = (page: Page, id: string) =>
	page.evaluate(`lookOf(${JSON.stringify(id)})`) as Promise<Look | null>;

async function tabThrough(page: Page) {
	const seen = new Set<string>();
	const stops: { stop: Stop; on: Look; off: Look }[] = [];
	let last: { stop: Stop; on: Look } | null = null;
	for (let i = 0; i < STOPS; i++) {
		await page.keyboard.press('Tab');
		await twice(page);
		const now = await stop(page);
		if (last) {
			const off = await lookOf(page, last.stop.id);
			if (off) stops.push({ ...last, off });
		}
		if (!now || seen.has(now.id)) break;
		seen.add(now.id);
		last = { stop: now, on: (await lookOf(page, now.id))! };
	}
	return stops;
}

test.describe('focus', () => {
	for (const width of WIDTHS)
		for (const scheme of SCHEMES)
			for (const name of Object.keys(SCREENS))
				test(`${name} at ${width} in ${scheme} shows a ring and a lift`, async ({ page }) => {
					await show(page, name, scheme, width, { 'animation-level': 'full' });
					await page.emulateMedia({ reducedMotion: 'no-preference' });
					await watchFocus(page);
					const stops = await tabThrough(page);
					expect(stops.length).toBeGreaterThan(name === 'sign-in' ? 1 : 5);
					const wrong = stops.flatMap(({ stop: { name: what, need }, on, off }) => {
						const changed = (keys: (keyof Look)[]) => keys.some((key) => on[key] !== off[key]);
						if (!/[2-9]px/.test(on.ring) || !changed(['ring'])) return [`${what} has no ring`];
						if (need === 'lift' && !changed(['rise', 'shadow'])) return [`${what} doesn't lift`];
						if (need === 'still' && changed(['rise'])) return [`${what} moves`];
						if (need === 'highlight' && !changed(['rise', 'shadow', 'wash', 'plate']))
							return [`${what} isn't highlighted`];
						return [];
					});
					expect(wrong).toEqual([]);
				});
});

test.describe('reduced motion', () => {
	for (const width of WIDTHS)
		for (const name of Object.keys(SCREENS))
			test(`${name} at ${width} moves nothing on focus, hover or press`, async ({ page }) => {
				await show(page, name, 'light', width);
				await watchFocus(page);
				const stops = await tabThrough(page);
				const moved = stops
					.filter(({ on, off }) => on.move !== off.move)
					.map(({ stop, on, off }) => `${stop.name} moves on focus: ${off.move} to ${on.move}`);
				const targets = await page.evaluate(() => {
					const kinds = new Set<string>();
					return [...document.querySelectorAll<HTMLElement>('[data-lift], [data-press]')]
						.filter((el) => el.checkVisibility({ visibilityProperty: true }))
						.filter((el) => {
							const { top, bottom, left, right } = el.getBoundingClientRect();
							return top >= 0 && left >= 0 && bottom <= innerHeight && right <= innerWidth;
						})
						.filter((el) => {
							const kind = `${el.dataset.lift} ${el.dataset.press} ${el.className}`;
							return !kinds.has(kind) && kinds.add(kind);
						})
						.map((el, i) => (el.dataset.stop ??= `hover-${i}`));
				});
				for (const id of targets) {
					await page.mouse.move(0, 0);
					const off = await lookOf(page, id);
					const box = await page.locator(`[data-stop="${id}"]`).boundingBox();
					if (!off || !box) continue;
					await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
					await twice(page);
					const on = await lookOf(page, id);
					if (on?.move !== off.move) moved.push(`${id} moves on hover: ${off.move} to ${on?.move}`);
					await page.mouse.down();
					await twice(page);
					const down = await lookOf(page, id);
					await page.mouse.move(0, 0);
					await page.mouse.up();
					if (down?.move !== off.move)
						moved.push(`${id} moves on press: ${off.move} to ${down?.move}`);
				}
				expect(moved).toEqual([]);
			});
});

test.describe('corners', () => {
	for (const width of WIDTHS)
		for (const name of Object.keys(SCREENS))
			test(`${name} at ${width} keeps its content off the curves`, async ({ page }) => {
				await show(page, name, 'light', width);
				await fitHeight(page);
				await page.evaluate(RETICLE);
				const issues = (await page.evaluate('reticle.cornerIssues(document.body)')) as {
					at: string;
					detail: string;
				}[];
				expect(issues.map(({ at, detail }) => `${at}: ${detail}`)).toEqual([]);
			});
});

test('a card lifts under the pointer', async ({ page }) => {
	await show(page, 'dashboard', 'light', 1440, { 'animation-level': 'full' });
	await page.emulateMedia({ reducedMotion: 'no-preference' });
	await watchFocus(page);
	const card = page.locator('main [data-lift=card], main [data-lift=tile]').first();
	const read = () =>
		card.evaluate((el) => {
			const { transform, boxShadow } = getComputedStyle(el);
			const after = getComputedStyle(el, '::after');
			const { left, right, top, bottom } = el.getBoundingClientRect();
			return {
				transform,
				shadow: `${boxShadow} ${after.boxShadow} ${after.opacity}`,
				middle: [(left + right) / 2, (top + bottom) / 2]
			};
		});
	await page.mouse.move(0, 0);
	const off = await read();
	await card.hover();
	await twice(page);
	const on = await read();
	expect(on.transform).not.toBe(off.transform);
	expect(on.shadow).not.toBe(off.shadow);
	for (const at of [0, 1]) expect(Math.abs(on.middle[at] - off.middle[at])).toBeLessThan(1);
});

type Surface = {
	find: string;
	screen: string;
	widths: number[];
	open?: (page: Page) => Promise<void>;
};

const SURFACES: Record<string, Surface> = {
	sidebar: { find: 'nav[aria-label=Main]', screen: 'dashboard', widths: [1440] },
	'top bar': {
		find: 'header.topbar',
		screen: 'dashboard',
		widths: [390],
		open: async (page) => {
			await page.locator('.app-main').evaluate((main) => {
				main.style.paddingBottom = '100vh';
				main.scrollTo(0, 120);
			});
			await expect(page.locator('header.topbar')).toHaveClass(/topbar--raised/);
		}
	},
	'the navigation drawer': {
		find: 'nav[aria-label=Main]',
		screen: 'dashboard',
		widths: [390],
		open: (page) => page.getByRole('button', { name: 'Open navigation', exact: true }).click()
	},
	menu: {
		find: '.ui-menu:popover-open',
		screen: 'deployment',
		widths: WIDTHS,
		open: (page) =>
			page
				.locator('main')
				.getByRole('button', { name: 'More actions', exact: true })
				.first()
				.click()
	},
	dialog: {
		find: 'dialog[open]',
		screen: 'settings',
		widths: WIDTHS,
		open: (page) => page.getByRole('button', { name: 'Edit', exact: true }).click()
	},
	'command palette': {
		find: 'dialog[open]',
		screen: 'dashboard',
		widths: WIDTHS,
		open: (page) => page.keyboard.press('Control+k')
	}
};

const MAIN_SOLID = ['dialog', 'command palette'];
const MAIN_GLASS = ['menu'];

const material = (page: Page, find: string) =>
	page
		.locator(find)
		.last()
		.evaluate((el) => {
			const { backdropFilter, backgroundColor } = getComputedStyle(el);
			const pen = new OffscreenCanvas(1, 1).getContext('2d')!;
			pen.fillStyle = backgroundColor;
			pen.fillRect(0, 0, 1, 1);
			return {
				blur: Number(backdropFilter.match(/blur\(([\d.]+)px\)/)?.[1] ?? 0),
				alpha: pen.getImageData(0, 0, 1, 1).data[3] / 255
			};
		});

const SOLID_WHEN: Record<string, (page: Page) => Promise<void>> = {
	'reduced transparency': async (page) => {
		const cdp = await page.context().newCDPSession(page);
		await cdp.send('Emulation.setEmulatedMedia', {
			features: [
				{ name: 'prefers-reduced-transparency', value: 'reduce' },
				{ name: 'prefers-reduced-motion', value: 'reduce' }
			]
		});
	},
	'more contrast': (page) => page.emulateMedia({ contrast: 'more' })
};

test.describe('materials', () => {
	for (const [name, { find, screen, widths, open }] of Object.entries(SURFACES))
		for (const width of widths)
			for (const scheme of SCHEMES) {
				const reveal = async (page: Page, storage: Storage = {}) => {
					await show(page, screen, scheme, width, storage);
					if (open) await open(page);
					await expect(page.locator(find).last()).toBeVisible();
					await quiet(page);
				};

				test(`${name} at ${width} in ${scheme} blurs what is under it`, async ({ page }) => {
					await reveal(page);
					const { blur, alpha } = await material(page, find);
					if (MAIN_SOLID.includes(name)) {
						expect(blur).toBe(0);
						expect(alpha).toBe(SOLID);
					} else {
						expect(blur).toBeGreaterThanOrEqual(MAIN_GLASS.includes(name) ? 16 : 20);
						expect(alpha).toBeLessThan(SOLID);
					}
				});

				for (const [when, ask] of Object.entries(SOLID_WHEN))
					test(`${name} at ${width} in ${scheme} is solid with ${when}`, async ({ page }) => {
						await reveal(page);
						await ask(page);
						await quiet(page);
						expect(await material(page, find)).toEqual({ blur: 0, alpha: SOLID });
					});

				test(`${name} at ${width} in ${scheme} is solid when the settings ask`, async ({
					page
				}) => {
					await reveal(page, { 'reduce-transparency': 'true' });
					expect(await material(page, find)).toEqual({ blur: 0, alpha: SOLID });
				});
			}
});

test.describe('text is readable', () => {
	for (const width of WIDTHS)
		for (const scheme of SCHEMES)
			for (const name of Object.keys(SCREENS))
				test(`${name} at ${width} in ${scheme}`, async ({ page }) => {
					const cdp = await openAudit(page);
					await show(page, name, scheme, width);
					await fitHeight(page);
					await still(page);
					const found = await scan(page, cdp, {
						component: name,
						scope: 'body',
						theme: THEMES.find(({ dark, high }) => dark === (scheme === 'dark') && !high)!
					});
					const words = found.filter(({ kind }: Finding) => /text/.test(kind));
					expect(words.length).toBeGreaterThan(name === 'sign-in' ? 3 : 10);
					expect(words.filter((word) => fails(word) && !mainsOwn(word)).map(told)).toEqual([]);
				});
});
