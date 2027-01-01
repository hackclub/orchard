import { expect, type Page, type Route, type TestInfo } from '@playwright/test';
import {
	asShipped,
	deploymentPath,
	matches,
	prepare,
	quiet,
	readLook,
	signIn,
	signOut,
	visit,
	WIDTHS,
	type Look
} from './app';
import { drift, readRecorded, recordLooks } from './looks';
import { PREFERENCES, PREFERENCE_SCREENS, SCHEMES } from './preferences';
import { test } from './server';

const SCREENS: Record<string, string> = {
	dashboard: '/ysws',
	project: '/ysws/projects/flavortown',
	deployment: '',
	settings: '/ysws/settings',
	account: '/user/settings',
	'admin home': '/admin',
	'admin users': '/admin/users',
	'admin clusters': '/admin/clusters'
};

const OVERVIEW = '**/apiv1/overview/orgs/ysws';
const EMPTY = {
	organization: { id: '1543f857-7d13-440a-851e-cca398ead727', slug: 'ysws', name: 'YSWS' },
	currentMember: { role: 'owner', synthetic: false },
	projects: [],
	deployments: [],
	databases: []
};

const STATES: Record<string, (route: Route) => Promise<void>> = {
	empty: (route) => route.fulfill({ json: EMPTY }),
	loading: () => new Promise(() => {}),
	error: (route) => route.fulfill({ status: 500, json: { error: 'The database is away' } })
};

const SETTLED: Record<string, (page: Page) => Promise<void>> = {
	error: (page) => expect(page.getByText("Couldn't load your apps")).toBeVisible()
};

async function dashboardIn(page: Page, state: string, answer = STATES[state]) {
	await page.route(OVERVIEW, answer);
	await visit(page, '/ysws');
	await SETTLED[state]?.(page);
}

const folder = (info: TestInfo) => info.config.metadata.baseline as string;

const late = (page: Page, kind: string) =>
	page.route('**/*', async (route) => {
		if (route.request().resourceType() === kind)
			await new Promise((arrive) => setTimeout(arrive, 1500));
		await route.fallback();
	});

test.describe('slow connections', () => {
	test('sign in draws its art again when the font arrives late', async ({ page }) => {
		await signOut();
		await prepare(page, 'light', 390);
		await late(page, 'font');
		await visit(page, '/');
		const art = page.locator('canvas.vine');
		const drawn = () => art.evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL());
		const arrived = await drawn();
		await page.evaluate(
			() =>
				new Promise<void>((done) => {
					document.documentElement.classList.add('redraw');
					requestAnimationFrame(() => requestAnimationFrame(() => done()));
				})
		);
		expect(arrived === (await drawn())).toBe(true);
		await signIn();
	});

	test('a dashboard error is pictured after its slow retry', async ({ page }) => {
		await signIn();
		await prepare(page, 'light', 390);
		let asked = 0;
		await dashboardIn(page, 'error', async (route) => {
			if (++asked > 1) await new Promise((arrive) => setTimeout(arrive, 1500));
			await STATES.error(route);
		});
		expect(asked).toBeGreaterThanOrEqual(2);
		await matches(page, 'dashboard error 390 light');
	});

	test('a dashboard error stays while the app asks again', async ({ page }) => {
		await signIn();
		await prepare(page, 'light', 390);
		let asked = 0;
		let release = () => {};
		const held = new Promise<void>((done) => (release = done));
		let arrive = () => {};
		const askedAgain = new Promise<void>((done) => (arrive = done));
		await dashboardIn(page, 'error', async (route) => {
			if (++asked <= 2) return STATES.error(route);
			arrive();
			await held;
			await route.fallback();
		});
		await askedAgain;
		await quiet(page);
		await expect(page.getByText("Couldn't load your apps")).toBeVisible();
		await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
		release();
		await expect(page.getByText('flavortown').filter({ visible: true }).first()).toBeVisible();
		await expect(page.getByText("Couldn't load your apps")).toHaveCount(0);
	});

	test('Try again brings back the same apps after a failed refresh', async ({ page }) => {
		await signIn();
		await prepare(page, 'light', 390);
		await page.route(/\/apiv1\/.*(events|stream)/, (route) => route.abort());
		let failing = false;
		await page.route(OVERVIEW, (route) => (failing ? STATES.error(route) : route.fallback()));
		await visit(page, '/ysws');
		const app = page.getByText('flavortown').filter({ visible: true }).first();
		await expect(app).toBeVisible();
		failing = true;
		await expect(page.getByText("Couldn't load your apps")).toBeVisible({ timeout: 30_000 });
		failing = false;
		await page.getByRole('button', { name: 'Try again' }).click();
		await expect(app).toBeVisible();
		await expect(page.getByText("Couldn't load your apps")).toHaveCount(0);
	});

	const hold = async (page: Page, file: RegExp) => {
		let release = () => {};
		const held = new Promise<void>((done) => (release = done));
		await page.route(file, async (route) => {
			await held;
			await route.fallback();
		});
		return release;
	};
	const drawnIn = (page: Page, family: string) =>
		page.evaluate((name) => {
			const probe = document.body.appendChild(document.createElement('span'));
			probe.textContent = 'Willimantic';
			const width = (stack: string) => {
				probe.style.cssText = `position: absolute; font: 450 100px ${stack}`;
				return probe.getBoundingClientRect().width;
			};
			const drawn = width('var(--font-sans)') === width(`'${name}'`);
			const missing = width(`'${name}', monospace`) === width('monospace');
			probe.remove();
			return drawn && !missing;
		}, family);

	for (const width of WIDTHS)
		test(`a slow Allo hides nothing and moves nothing at ${width}`, async ({ page }) => {
			await signIn();
			await prepare(page, 'light', width);
			await asShipped(page);
			await page.addInitScript(() => {
				const shifts: number[] = [];
				Object.assign(window, { shifts });
				new PerformanceObserver((list) => {
					for (const entry of list.getEntries())
						shifts.push((entry as PerformanceEntry & { value: number }).value);
				}).observe({ type: 'layout-shift', buffered: true });
			});
			const release = await hold(page, /Allo-.*\.woff2$/);
			await page.goto('/ysws', { waitUntil: 'domcontentloaded' });
			await expect(page.getByText('flavortown').filter({ visible: true }).first()).toBeVisible();
			expect(await page.evaluate(() => getComputedStyle(document.body).opacity)).toBe('1');
			await page.waitForTimeout(500);
			release();
			await page.waitForLoadState('load');
			await page.waitForTimeout(500);
			expect(await page.evaluate(() => (window as unknown as { shifts: number[] }).shifts)).toEqual(
				[]
			);
		});

	const SAMPLES = {
		accented: { text: 'éüł', style: 'font: 450 20px var(--font-sans)' },
		oblique: { text: 'Willimantic', style: 'font: italic 450 20px var(--font-sans)' },
		code: { text: 'Willimantic', style: 'font: 400 20px var(--font-mono)' }
	};
	const fontsDrawn = async (page: Page) => {
		const link = await page.context().newCDPSession(page);
		await link.send('DOM.enable');
		await link.send('CSS.enable');
		const { root } = await link.send('DOM.getDocument');
		const drawn: Record<string, string[]> = {};
		for (const name of Object.keys(SAMPLES)) {
			const { nodeId } = await link.send('DOM.querySelector', {
				nodeId: root.nodeId,
				selector: `[data-sample='${name}']`
			});
			const { fonts } = await link.send('CSS.getPlatformFontsForNode', { nodeId });
			drawn[name] = fonts.map(({ familyName, isCustomFont }) =>
				isCustomFont ? familyName : 'fallback'
			);
		}
		await link.detach();
		return drawn;
	};

	test('a slow Allo takes over on the page that waited for it', async ({ page }) => {
		await signIn();
		await prepare(page, 'light', 1440);
		await asShipped(page);
		const release = await hold(page, /(Allo|JetBrainsMono)-.*\.woff2$/);
		await page.goto('/ysws', { waitUntil: 'domcontentloaded' });
		await expect(page.getByText('flavortown').filter({ visible: true }).first()).toBeVisible();
		await page.evaluate((samples) => {
			for (const [name, { text, style }] of Object.entries(samples)) {
				const sample = document.body.appendChild(document.createElement('span'));
				sample.dataset.sample = name;
				sample.textContent = text;
				sample.style.cssText = `position: absolute; ${style}`;
			}
		}, SAMPLES);
		await page.waitForTimeout(500);
		expect(await drawnIn(page, 'Allo')).toBe(false);
		expect(await fontsDrawn(page)).toEqual({
			accented: ['fallback'],
			oblique: ['fallback'],
			code: ['fallback']
		});
		release();
		const arrived = { accented: ['Allo Variable'], oblique: ['Allo'], code: ['JetBrains Mono'] };
		await expect.poll(() => drawnIn(page, 'Allo')).toBe(true);
		await expect.poll(() => fontsDrawn(page)).toEqual(arrived);
		await page.getByRole('link', { name: 'Jobs' }).click();
		await expect(page).toHaveURL(/\/jobs/);
		expect(await drawnIn(page, 'Allo')).toBe(true);
		expect(await fontsDrawn(page)).toEqual(arrived);
	});

	test('another page fetches no Allo file that no page asked for', async ({ page }) => {
		await signIn();
		await prepare(page, 'light', 1440);
		await asShipped(page);
		const fetched = new Set<string>();
		page.on('request', (request) => {
			const file = request.url().match(/Allo-\w+/)?.[0];
			if (file) fetched.add(file);
		});
		await visit(page, '/ysws');
		await page.getByRole('link', { name: 'Jobs' }).click();
		await expect(page).toHaveURL(/\/jobs/);
		await page.waitForTimeout(500);
		expect([...fetched]).toEqual(['Allo-Core']);
	});

	test('a slow accessibility font still arrives', async ({ page }) => {
		await signIn();
		await prepare(page, 'light', 1440);
		await asShipped(page);
		await visit(page, '/look-blank', PREFERENCES['font dyslexic']);
		const release = await hold(page, /OpenDyslexic.*\.woff2$/);
		await page.goto('/user/settings?tab=appearance', { waitUntil: 'domcontentloaded' });
		await page.waitForTimeout(1500);
		expect(await drawnIn(page, 'OpenDyslexic')).toBe(false);
		release();
		await expect.poll(() => drawnIn(page, 'OpenDyslexic')).toBe(true);
		const tracking = await page.evaluate(() => {
			const box = document.body.appendChild(document.createElement('p'));
			box.dataset.density = 'compact';
			box.style.cssText = 'font-size: 100px; letter-spacing: var(--track-title-2)';
			return getComputedStyle(box).letterSpacing;
		});
		expect(tracking).toBe('-1px');
	});

	test('a font picked while another is slow is used at once', async ({ page }) => {
		await signIn();
		await prepare(page, 'light', 1440);
		await asShipped(page);
		await visit(page, '/look-blank', PREFERENCES['font dyslexic']);
		const slow = await hold(page, /OpenDyslexic.*\.woff2$/);
		const allo = await hold(page, /Allo-.*\.woff2$/);
		await page.goto('/user/settings?tab=appearance', { waitUntil: 'domcontentloaded' });
		const pick = async (name: RegExp) => {
			await page.getByLabel('Typeface').click();
			await page.getByRole('option', { name }).click();
		};
		await pick(/^Hyperlegible/);
		await expect.poll(() => drawnIn(page, 'Atkinson Hyperlegible Next')).toBe(true);
		await page.waitForTimeout(500);
		allo();
		await page.waitForTimeout(500);
		await pick(/^Allo/);
		await expect.poll(() => drawnIn(page, 'Allo')).toBe(true);
		slow();
	});

	for (const kind of ['script', 'image']) {
		test(`a visit waits for a late ${kind}`, async ({ page }) => {
			await signOut();
			await prepare(page, 'light', 390);
			await late(page, kind);
			await visit(page, '/');
			expect(await page.getByRole('button', { name: 'Continue', exact: true }).count()).toBe(1);
			const missing = await page.evaluate(
				() => [...document.images].filter((image) => !image.complete || !image.naturalWidth).length
			);
			expect(missing).toBe(0);
			await signIn();
		});
	}
});

test.describe('theme variables', () => {
	for (const scheme of SCHEMES) {
		test(`every preference in ${scheme}`, async ({ page }, info) => {
			test.setTimeout(400_000);
			await signIn();
			await prepare(page, scheme, 1440);
			const looks: Record<string, Look> = {};
			for (const [name, storage] of Object.entries(PREFERENCES)) {
				await visit(page, '/user/settings', storage);
				looks[name] = await readLook(page);
			}
			if (info.config.updateSnapshots === 'all') {
				recordLooks(folder(info), page.context().browser()!.version(), scheme, looks);
				return;
			}
			expect(drift(readRecorded(folder(info), scheme), looks)).toEqual([]);
		});
	}
});

test.describe('screens', () => {
	for (const width of WIDTHS) {
		for (const scheme of SCHEMES) {
			for (const [name, path] of Object.entries(SCREENS)) {
				test(`${name} at ${width} in ${scheme}`, async ({ page }) => {
					await signIn();
					await prepare(page, scheme, width);
					await visit(page, path || (await deploymentPath('web')));
					await matches(page, `${name} ${width} ${scheme}`);
				});
			}

			for (const state of Object.keys(STATES))
				test(`dashboard ${state} at ${width} in ${scheme}`, async ({ page }) => {
					await signIn();
					await prepare(page, scheme, width);
					await dashboardIn(page, state);
					await matches(page, `dashboard ${state} ${width} ${scheme}`);
				});

			test(`repository picker at ${width} in ${scheme}`, async ({ page }) => {
				await signIn();
				await prepare(page, scheme, width);
				await visit(page, '/ysws/projects/flavortown/deployments/new?source=github');
				await matches(page, `repository picker ${width} ${scheme}`, async () => {
					await page.getByRole('button', { name: 'Choose a repository' }).click();
					await expect(page.getByPlaceholder('Search, or paste owner/repo')).toBeFocused();
				});
			});

			test(`sign in at ${width} in ${scheme}`, async ({ page }) => {
				await signOut();
				await prepare(page, scheme, width);
				await visit(page, '/');
				await matches(page, `sign in ${width} ${scheme}`);
				await signIn();
			});
		}
	}

	for (const scheme of SCHEMES)
		test(`admin clusters at 1280 in ${scheme}`, async ({ page }) => {
			await signIn();
			await prepare(page, scheme, 1280);
			await page.setViewportSize({ width: 1280, height: 800 });
			await visit(page, SCREENS['admin clusters']);
			await matches(page, `admin clusters 1280 ${scheme}`);
		});

	for (const scheme of SCHEMES) {
		for (const preference of PREFERENCE_SCREENS) {
			test(`dashboard with ${preference} in ${scheme}`, async ({ page }) => {
				await signIn();
				await prepare(page, scheme, 1440);
				await visit(page, '/ysws', PREFERENCES[preference]);
				await matches(page, `dashboard with ${preference} ${scheme}`);
			});
		}
	}
});
