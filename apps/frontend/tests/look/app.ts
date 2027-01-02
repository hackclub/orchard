import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page, type Request, type Route } from '@playwright/test';
import type { Scheme, Storage } from './preferences';

export let PORT =
	Number(process.env.LOOK_PORT ?? 3100) + Number(process.env.TEST_PARALLEL_INDEX ?? 0);
export const usePort = (port: number) => {
	PORT = port;
};
export const ORIGIN = 'http://look.localhost';
export const WIDTHS = [1440, 390];
const LIMITS = { threshold: 0.02, maxDiffPixels: 80 };
const PIXELS = fileURLToPath(new URL('pixels.json', import.meta.url));
const REPORT = 'parity-report.md';
const REPORTS = ['parity', '../../../../packages/ui/research'].map((folder) =>
	fileURLToPath(new URL(folder, import.meta.url))
);
const NOW = new Date(Date.UTC(2026, 11, 1, 12));
const TALLEST = 6000;
const STILL = 500;
const LONGEST = 8000;
const BLANK = '/look-blank';
const CALLS = ['fetch', 'xhr'];
const PARTS = ['script', 'stylesheet', 'font', 'image'];
const waiting = new WeakMap<Page, Set<Request>>();
const SHOT = 30_000;
const MOTION = 2000;
const UPDATE = { version: '1.0.0', url: null, publishedAt: null, markdown: '# 1.0.0\n' };

async function api(path: string, method = 'GET') {
	const response = await fetch(`http://localhost:${PORT}/apiv1${path}`, {
		method,
		...(method === 'POST' ? { headers: { 'content-type': 'application/json' }, body: '{}' } : {})
	});
	if (!response.ok) throw new Error(`${method} ${path} answered ${response.status}`);
	return response;
}

export const signIn = () => api('/auth/password', 'POST');
export const signOut = () => api('/auth/logout', 'POST');

async function pathOf(kind: 'deployments' | 'databases', name: string) {
	const body = await (await api(`/${kind}`)).json();
	const all: { id: string; name: string }[] = Array.isArray(body) ? body : body.items;
	const found = all.find((one) => one.name === name);
	if (!found) throw new Error(`the mock data has nothing called ${name} in ${kind}`);
	return `/ysws/${kind}/${found.id}`;
}

export const deploymentPath = (name: string) => pathOf('deployments', name);
export const databasePath = (name: string) => pathOf('databases', name);

export async function podPath(name: string) {
	const id = (await deploymentPath(name)).split('/').at(-1);
	const { pods } = await (await api(`/deployments/${id}/pods-live`)).json();
	return `/ysws/pods/${pods[0].name}?namespace=flavortown`;
}

export async function whileTimePasses(page: Page, act: () => Promise<void>) {
	await page.clock.setSystemTime(NOW);
	await act();
	await page.clock.setFixedTime(NOW);
}

const SHEETS = /\/_app\/immutable\/.*\.css$/;
const sheets = new Map<string, string>();

async function everyFont(route: Route) {
	const { pathname } = new URL(route.request().url());
	const sheet =
		sheets.get(pathname) ?? (await (await fetch(`http://localhost:${PORT}${pathname}`)).text());
	sheets.set(pathname, sheet);
	const body = sheet.replaceAll(/font-display:\s*optional/g, 'font-display:swap');
	await route.fulfill({ contentType: 'text/css', body });
}

export const asShipped = (page: Page) => page.unroute(SHEETS, everyFont);

export async function prepare(page: Page, scheme: Scheme, width: number) {
	await page.setViewportSize({ width, height: 900 });
	await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
	await page.clock.setFixedTime(NOW);
	await page.addInitScript(() => {
		Math.random = () => 0.5;
	});
	await page.route(
		(url) => url.origin !== ORIGIN,
		(route) => route.abort()
	);
	await page.route(`**${BLANK}`, (route) =>
		route.fulfill({ contentType: 'text/html', body: '<!doctype html>' })
	);
	await page.unroute(SHEETS, everyFont);
	await page.route(SHEETS, everyFont);
	await page.route('**/apiv1/updates/latest', (route) => route.fulfill({ json: UPDATE }));
	if (waiting.has(page)) return;
	const unanswered = new Set<Request>();
	waiting.set(page, unanswered);
	page.on('framenavigated', (frame) => {
		if (frame === page.mainFrame()) unanswered.clear();
	});
	page.on('request', (request) => {
		if ([...CALLS, ...PARTS].includes(request.resourceType())) unanswered.add(request);
	});
	page.on('response', (response) => {
		const request = response.request();
		if (CALLS.includes(request.resourceType())) unanswered.delete(request);
	});
	page.on('requestfinished', (request) => unanswered.delete(request));
	page.on('requestfailed', (request) => unanswered.delete(request));
}

async function answered(page: Page, kinds = [...CALLS, ...PARTS]) {
	const deadline = Date.now() + LONGEST;
	const missing = () =>
		[...(waiting.get(page) ?? [])].some((request) => kinds.includes(request.resourceType()));
	await quiet(page);
	while (missing() && Date.now() < deadline) await quiet(page);
}

async function motionEnds(page: Page) {
	await page.evaluate(
		(longest) =>
			Promise.race([
				new Promise((done) => setTimeout(done, longest)),
				Promise.allSettled(
					document
						.getAnimations()
						.filter((motion) => Number.isFinite(motion.effect?.getComputedTiming().endTime))
						.filter((motion) => motion.playState === 'running')
						.map((motion) => motion.finished)
				)
			]).then(() => {}),
		MOTION
	);
}

export async function quiet(page: Page) {
	await page.evaluate(
		({ still, longest }) =>
			new Promise<void>((done) => {
				let timer = setTimeout(finish, still);
				const last = setTimeout(finish, longest);
				const again = () => {
					clearTimeout(timer);
					timer = setTimeout(finish, still);
				};
				const changes = new MutationObserver(again);
				const loads = new PerformanceObserver(again);
				function finish() {
					clearTimeout(timer);
					clearTimeout(last);
					changes.disconnect();
					loads.disconnect();
					done();
				}
				changes.observe(document, {
					subtree: true,
					childList: true,
					attributes: true,
					characterData: true
				});
				loads.observe({ entryTypes: ['resource'] });
			}),
		{ still: STILL, longest: LONGEST }
	);
	await motionEnds(page);
	await page.evaluate(() => document.fonts.ready);
}

export async function visit(page: Page, path: string, storage: Storage = {}) {
	await page.goto(BLANK, { waitUntil: 'commit' });
	await page.evaluate((entries) => {
		localStorage.clear();
		for (const [key, value] of Object.entries(entries)) localStorage.setItem(key, value);
	}, storage);
	await page.goto(path, { waitUntil: 'load' });
	await answered(page);
}

export async function fitHeight(page: Page) {
	const height = await page.evaluate(() => {
		const scrolled = [...document.querySelectorAll('*')]
			.filter((el) => el.checkVisibility({ visibilityProperty: true }))
			.filter((el) => /auto|scroll/.test(getComputedStyle(el).overflowY))
			.map((el) => el.scrollHeight - el.clientHeight);
		return innerHeight + Math.max(0, ...scrolled);
	});
	const width = page.viewportSize()!.width;
	await page.setViewportSize({ width, height: Math.min(height, TALLEST) });
	await page.mouse.move(0, 0);
	await answered(page, PARTS);
}

export async function repaint(page: Page) {
	await page.evaluate(() => {
		const main = document.querySelector('main');
		if (!main) return;
		main.style.display = 'none';
		void main.offsetHeight;
		main.style.display = '';
	});
}

export async function hideVersion(page: Page) {
	await page.evaluate(() => {
		const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
		while (walker.nextNode()) {
			const text = walker.currentNode as Text;
			if (/^\s*\d+\.\d+\.\d+(\+\S+)?\s*$/.test(text.data)) text.data = '0.0.0';
		}
	});
}

async function layerDialogs(page: Page) {
	await page.evaluate(() => {
		for (const dialog of document.querySelectorAll<HTMLElement>('dialog[open]'))
			dialog.style.willChange = 'transform';
	});
}

export function pixelsCompared(file = PIXELS) {
	if (!existsSync(file)) return true;
	return JSON.parse(readFileSync(file, 'utf8')).compare !== false;
}

export function pauseOverdue(file = PIXELS, folders = REPORTS) {
	if (pixelsCompared(file)) return false;
	return folders.some(
		(folder) =>
			existsSync(folder) &&
			readdirSync(folder, { recursive: true }).some((one) => basename(String(one)) === REPORT)
	);
}

type Picture = { compare?: boolean; soft?: boolean; timeout?: number };

export async function pictured(page: Page, file: string, options: Picture = {}) {
	const recording = test.info().config.updateSnapshots === 'all';
	const { compare = recording || pixelsCompared(), soft = false, timeout } = options;
	const still = { animations: 'disabled', ...(timeout ? { timeout } : {}) } as const;
	if (!compare) {
		const png = await page.screenshot({ ...still, caret: 'hide', scale: 'css' });
		expect(png.byteLength).toBeGreaterThan(0);
		return;
	}
	await (soft ? expect.soft(page) : expect(page)).toHaveScreenshot(file, { ...still, ...LIMITS });
}

export async function shoot(page: Page, name: string) {
	await hideVersion(page);
	await layerDialogs(page);
	await pictured(page, `${name.replaceAll(' ', '-')}.png`, { soft: true, timeout: SHOT });
}

export async function matches(page: Page, name: string, open?: () => Promise<void>) {
	await fitHeight(page);
	if (open) {
		await open();
		await quiet(page);
	}
	await shoot(page, name);
}

export type Look = Record<string, string>;

export async function readLook(page: Page): Promise<Look> {
	const read = () =>
		page.evaluate(() => {
			const root = document.documentElement;
			const styles = getComputedStyle(root);
			const body = getComputedStyle(document.body);
			const names = [...root.computedStyleMap()].map(([name]) => name);
			return {
				...Object.fromEntries(
					names
						.filter((name) => name.startsWith('--'))
						.sort()
						.map((name) => [name, styles.getPropertyValue(name).trim()])
				),
				'html classes': [...root.classList].sort().join(' '),
				'html font size': styles.fontSize,
				'body font family': body.fontFamily,
				'body font size': body.fontSize,
				'body line height': body.lineHeight,
				'body letter spacing': body.letterSpacing,
				'body color': body.color,
				'body background': body.backgroundColor
			};
		});
	let last = await read();
	await expect
		.poll(
			async () => {
				const next = await read();
				const settled = JSON.stringify(next) === JSON.stringify(last);
				last = next;
				return settled;
			},
			{ intervals: [150], timeout: 10_000 }
		)
		.toBe(true);
	return last;
}
