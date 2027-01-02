import { expect, type Locator, type Page } from '@playwright/test';
import {
	databasePath,
	deploymentPath,
	PORT,
	prepare,
	quiet,
	signIn,
	signOut,
	visit,
	WIDTHS
} from './app';
import { test } from './server';

const INVITE = {
	id: 'i1',
	email: null,
	role: 'member',
	next: 'accept',
	expiresAt: '2027-01-01T00:00:00Z',
	organization: { id: 'o1', name: 'Northwind', slug: 'northwind', avatarUrl: null }
};

const SETUP = {
	skipped: ['github'],
	installer: true,
	items: [],
	emailConfigured: true,
	locked: {},
	certificate: { state: 'perHost' }
};

const answer = (page: Page, path: string, json: object) =>
	page.route(`**/apiv1${path}`, (route) => route.fulfill({ json }));

const eased = (page: Page, text: string) =>
	page.locator('.reveal > *, .reveal > .stack > *', { hasText: text }).last();

const HOUR = 3_600_000;
const UPTIMES = [
	{ text: '12h 45m', age: 12.75 * HOUR },
	{ text: '10d 23h', age: 263 * HOUR },
	{ text: 'just now', age: 0 }
];

async function agePods(page: Page, age: number, crashed?: boolean) {
	await page.route(/\/apiv1\/deployments\/[^/]+(\/pods-live)?$/, async (route) => {
		const { pathname } = new URL(route.request().url());
		const response = await route.fetch({ url: `http://localhost:${PORT}${pathname}` });
		const body = await response.json();
		if (!body.pods) return route.fulfill({ response });
		const now = await page.evaluate(() => Date.now());
		const listed = crashed === undefined ? body.pods : body.pods.slice(0, 1);
		const pods = listed.map((pod: { containers?: object[] }) => ({
			...pod,
			...(crashed !== undefined && {
				status: 'ready',
				containers: pod.containers?.map((container) => ({
					...container,
					lastTermination: crashed
						? { reason: 'OOMKilled', exitCode: 137, finishedAt: new Date(now).toISOString() }
						: undefined
				}))
			}),
			startTime: new Date(now - age).toISOString(),
			cpuUsage: 1500,
			memoryUsage: 1023 * 1024 * 1024
		}));
		await route.fulfill({ response, json: { ...body, pods } });
	});
}

const readStats = (card: Locator) =>
	card.locator('.stats').evaluate((stats) => {
		const edge = stats.getBoundingClientRect().right;
		const cells = [...stats.children].map((cell) => {
			const line = cell.querySelector('.value-line')!;
			const range = document.createRange();
			range.selectNodeContents(line);
			const texts = [...range.getClientRects()];
			const probe = document.createElement('span');
			probe.style.display = 'inline-block';
			line.querySelector('.value')!.append(probe);
			const baseline = probe.getBoundingClientRect().bottom;
			probe.remove();
			return {
				text: [...line.children].map((part) => part.textContent!.trim()).join(' '),
				top: cell.getBoundingClientRect().top,
				left: cell.getBoundingClientRect().left,
				right: Math.max(...texts.map((rect) => rect.right)),
				height: line.getBoundingClientRect().height,
				lineHeight: parseFloat(getComputedStyle(line.querySelector('.value')!).lineHeight),
				baseline,
				clipped: [cell, ...cell.querySelectorAll('*')].some(
					(el) => el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display !== 'inline'
				)
			};
		});
		return { edge, cells };
	});

const POD_SIZES = [
	{ width: 360, height: 900 },
	{ width: 375, height: 900 },
	{ width: 390, height: 900 },
	{ width: 1100, height: 900 },
	{ width: 1440, height: 900 },
	{ width: 1280, height: 760 },
	{ width: 1440, height: 780 }
];

async function invite(page: Page, changes: object) {
	await answer(page, '/invitations/northwind', { ...INVITE, ...changes });
	await visit(page, '/invite/northwind');
}

async function expectGap(above: Locator, below: Locator, gap: number) {
	await expect(above).toBeVisible();
	await expect(below).toBeVisible();
	await expect
		.poll(async () => {
			const [top, bottom] = [(await above.boundingBox())!, (await below.boundingBox())!];
			return Math.round(bottom.y - top.y - top.height);
		})
		.toBe(gap);
}

for (const width of [1440, 390])
	test(`list rows fit their longest status at ${width}`, async ({ page }) => {
		await signIn();
		await prepare(page, 'light', width);
		await page.route('**/apiv1/overview/orgs/ysws', async (route) => {
			const response = await route.fetch({
				url: `http://localhost:${PORT}/apiv1/overview/orgs/ysws`
			});
			const body = await response.json();
			const databases = body.databases.map((database: object, i: number) =>
				i === 0 ? { ...database, status: 'provisioning', phase: 'provisioning' } : database
			);
			const deployments = body.deployments.map((deployment: object, i: number) =>
				i === 0 ? { ...deployment, status: 'unhealthy', buildStatus: null } : deployment
			);
			await route.fulfill({ response, json: { ...body, databases, deployments } });
		});
		await visit(page, '/ysws');
		await page.getByRole('radio', { name: 'List' }).click();
		const closed = page.locator('.project [aria-expanded="false"]');
		while (await closed.count()) await closed.first().click();
		await quiet(page);
		const states = page.locator('a.line .state');
		await expect(states.filter({ hasText: 'Provisioning' }).first()).toBeVisible();
		await expect(states.filter({ hasText: 'Unhealthy' }).first()).toBeVisible();
		const read = await states.evaluateAll((all) =>
			all.map((el) => ({
				text: el.textContent,
				cut: el.scrollWidth > el.clientWidth,
				left: Math.round(
					el.getBoundingClientRect().left - el.closest('a')!.getBoundingClientRect().left
				),
				width: Math.round(el.getBoundingClientRect().width)
			}))
		);
		expect(read.filter((state) => state.cut)).toEqual([]);
		if (width >= 1440) {
			expect(new Set(read.map((state) => state.width)).size).toBe(1);
		}
	});

for (const opens of ['CrashLoopBackOff', null] as const)
	test(`the app page keeps its order through restarts when it opens ${opens ? 'in a crash loop' : 'healthy'}`, async ({
		page
	}) => {
		test.setTimeout(240_000);
		await signIn();
		await prepare(page, 'light', 1440);
		let reason: string | null = opens;
		const route = /\/apiv1\/deployments\/[^/]+(\/pods-live)?$/;
		await page.route(route, async (found) => {
			const { pathname } = new URL(found.request().url());
			const response = await found.fetch({ url: `http://localhost:${PORT}${pathname}` });
			const body = await response.json();
			if (!body.pods) return found.fulfill({ response });
			const pods = body.pods.map((pod: { containers?: object[] }) => ({
				...pod,
				containers: pod.containers?.map((container) => ({ ...container, reason }))
			}));
			await found.fulfill({ response, json: { ...body, pods } });
		});
		await visit(page, await deploymentPath('api'));
		await quiet(page);
		const cells = page.locator('.overview-board > .frame > .grid > .cell');
		await expect(cells).toHaveCount(4);
		const order = () =>
			cells.evaluateAll((all) =>
				all.map((el) => {
					const { top, left } = el.getBoundingClientRect();
					return {
						kind: el.querySelector('.console-panel')
							? 'console'
							: el.querySelector('.pods')
								? 'pods'
								: 'card',
						top: Math.round(top),
						left: Math.round(left),
						kept: (el as HTMLElement).dataset.kept ?? null
					};
				})
			);
		const first = await order();
		expect(first.map((cell) => cell.kind)).toEqual(
			opens ? ['console', 'pods', 'card', 'card'] : ['card', 'card', 'console', 'pods']
		);
		const byPlace = [...first].sort((a, b) => a.top - b.top || a.left - b.left);
		expect(byPlace.map((cell) => cell.kind)).toEqual(first.map((cell) => cell.kind));
		await cells.evaluateAll((all) =>
			all.forEach((el, i) => ((el as HTMLElement).dataset.kept = String(i)))
		);
		const marked = await order();
		for (const next of opens ? [null, 'CrashLoopBackOff'] : ['CrashLoopBackOff', null]) {
			reason = next;
			const again = page.waitForResponse((response) => route.test(response.url()));
			await again;
			await quiet(page);
			expect(await order()).toEqual(marked);
		}
	});

for (const width of [390, 360])
	test(`database activity names its measures in full at ${width}`, async ({ page }) => {
		await signIn();
		await prepare(page, 'light', width);
		await visit(page, await databasePath('postgres'));
		const labels = page
			.getByRole('table', { name: 'Other activity in the last hour' })
			.locator('.label');
		await expect(labels).toHaveText(['Cache hit', 'CPU', 'Memory']);
		await quiet(page);
		const cut = await labels.evaluateAll((all) =>
			all
				.flatMap((el) => [el, el.parentElement!])
				.filter((el) => el.scrollWidth > el.clientWidth)
				.map((el) => el.textContent)
		);
		expect(cut).toEqual([]);
	});

test('a revisited app that started crashing puts its console first', async ({ page }) => {
	test.setTimeout(240_000);
	await signIn();
	await prepare(page, 'light', 1440);
	let reason: string | null = null;
	let open = 0;
	await page.route(/\/apiv1\/deployments\/[^/]+$/, async (found) => {
		const { pathname } = new URL(found.request().url());
		const crashing = reason;
		open += 1;
		const response = await found.fetch({ url: `http://localhost:${PORT}${pathname}` });
		const body = await response.json();
		if (!body.pods || !crashing) {
			await found.fulfill({ response });
			open -= 1;
			return;
		}
		const pods = body.pods.map((pod: { containers?: object[] }) => ({
			...pod,
			containers: pod.containers?.map((container) => ({ ...container, reason: crashing }))
		}));
		await new Promise((done) => setTimeout(done, 2000));
		await found.fulfill({ response, json: { ...body, pods } });
		open -= 1;
	});
	const path = await deploymentPath('api');
	await visit(page, path);
	await quiet(page);
	const cells = page.locator('.overview-board > .frame > .grid > .cell');
	const kinds = () =>
		cells.evaluateAll((all) =>
			all.map((el) =>
				el.querySelector('.console-panel') ? 'console' : el.querySelector('.pods') ? 'pods' : 'card'
			)
		);
	await expect(cells).toHaveCount(4);
	expect(await kinds()).toEqual(['card', 'card', 'console', 'pods']);
	await page.locator('a[href="/ysws"]').first().click();
	await expect(cells).toHaveCount(0);
	await quiet(page);
	await expect.poll(() => open).toBe(0);
	await page.clock.setFixedTime((await page.evaluate(() => Date.now())) + 60_000);
	reason = 'CrashLoopBackOff';
	const refetched = page.waitForResponse((response) =>
		/\/apiv1\/deployments\/[^/]+$/.test(response.url())
	);
	await page.goBack();
	await expect(cells).toHaveCount(4);
	await refetched;
	await expect.poll(kinds).toEqual(['console', 'pods', 'card', 'card']);
	await quiet(page);
	expect(await kinds()).toEqual(['console', 'pods', 'card', 'card']);
});

for (const { width, height } of POD_SIZES) {
	for (const crashed of [true, false]) {
		test(`an open pod card shows everything at ${width} by ${height} ${crashed ? 'after a crash' : 'with no exit'}`, async ({
			page
		}, info) => {
			await signIn();
			await prepare(page, 'light', width);
			await page.setViewportSize({ width, height });
			await agePods(page, 12.75 * HOUR, crashed);
			await visit(page, await deploymentPath('api'));
			const pill = page.locator('.pods .islands button');
			await expect(pill).toHaveCount(1);
			await pill.scrollIntoViewIfNeeded();
			await quiet(page);
			const cards = () =>
				page
					.locator('.side > *')
					.evaluateAll((all) =>
						all.map((el) => el.getBoundingClientRect()).map(({ top, height }) => [top, height])
					);
			const before = await cards();
			await pill.click();
			const card = page.locator('.pods [role="dialog"]');
			await expect(card).toBeVisible();
			await quiet(page);
			expect(await cards()).toEqual(before);
			if (width === 1100)
				expect((await page.locator('.side > .pods').boundingBox())!.width).toBeCloseTo(310, 0);
			const names = crashed ? ['Logs', 'Before crash', 'Shell'] : ['Logs', 'Shell'];
			await expect(card.locator('.acts button')).toHaveText(names);
			await expect(card.locator('.exit')).toHaveCount(crashed ? 1 : 0);
			await card.screenshot({ path: info.outputPath('pod-card.png') });
			const { cut, gaps, outside } = await card.evaluate((sheet) => {
				const content = sheet.querySelector('.content')!;
				const box = sheet.getBoundingClientRect();
				const parts = [...sheet.querySelector('.acts')!.parentElement!.children].map((el) =>
					el.getBoundingClientRect()
				);
				return {
					cut: content.scrollHeight - content.clientHeight,
					gaps: parts.slice(1).map((part, i) => Math.round(part.top - parts[i].bottom)),
					outside: [...sheet.querySelectorAll('button')]
						.filter((button) => {
							const at = button.getBoundingClientRect();
							return (
								at.top < box.top ||
								at.bottom > box.bottom ||
								at.left < box.left ||
								at.right > box.right ||
								button.scrollWidth > button.clientWidth + 1
							);
						})
						.map((button) => button.textContent)
				};
			});
			expect(cut).toBeLessThanOrEqual(0);
			expect(outside).toEqual([]);
			expect(gaps).toEqual(Array(crashed ? 3 : 2).fill(12));
			if (width > 1024)
				await expect(card.locator('.acts button').last()).toBeInViewport({ ratio: 1 });
			const { edge, cells } = await readStats(card);
			expect(cells.map((cell) => cell.text).slice(0, 3)).toEqual([
				'12h 45m',
				'1.5 cores',
				'1023 MB'
			]);
			for (const [i, cell] of cells.entries()) {
				expect(cell.top).toBeCloseTo(cells[0].top, 0);
				expect(cell.right).toBeLessThanOrEqual(cells[i + 1]?.left ?? edge);
				expect(cell.clipped).toBe(false);
			}
		});
	}
}

for (const width of WIDTHS) {
	test.describe(`at ${width}`, () => {
		test('an invitation keeps its button apart from the message above it', async ({ page }) => {
			await signOut();
			await prepare(page, 'light', width);
			await invite(page, { next: 'sso' });
			const above = (name: string) =>
				page.getByRole('button', { name }).locator('xpath=preceding-sibling::*[1]');
			await expectGap(
				above('Go to sign in'),
				page.getByRole('button', { name: 'Go to sign in' }),
				16
			);
			await invite(page, { next: 'sign_in' });
			await expectGap(
				above('Sign in to accept'),
				page.getByRole('button', { name: 'Sign in to accept' }),
				16
			);
			await signIn();
			await invite(page, { email: 'someone@example.test' });
			const leave = 'Sign out and use a different account';
			await expectGap(above(leave), page.getByRole('button', { name: leave }), 16);
		});

		test('the storage step keeps its endpoint and region apart', async ({ page }) => {
			await signIn();
			await prepare(page, 'light', width);
			await answer(page, '/setup/state', { steps: [], complete: false });
			await answer(page, '/setup/overview', SETUP);
			await answer(page, '/admin/instance-config/storage', { configured: false, lockedFields: [] });
			const me = await (await fetch(`http://localhost:${PORT}/apiv1/auth/me`)).json();
			await answer(page, '/auth/me', { ...me, setupCompleted: false });
			await visit(page, '/setup');
			await page.getByRole('button', { name: 'Provider' }).click();
			await page.getByRole('option', { name: 'MinIO or another S3 service' }).click();
			const field = (label: string) => eased(page, label);
			await expectGap(field('Endpoint'), field('Region'), 12);
			const stage = page.locator('.setup-stage > *');
			await expect(stage).toBeVisible();
			await quiet(page);
			const logo = await page.locator('.setup-lockup').first().boundingBox();
			const card = await stage.boundingBox();
			expect(logo!.y).toBeGreaterThanOrEqual(0);
			expect(card!.y).toBeGreaterThan(logo!.y + logo!.height + 8);
		});

		test('log markers never touch the log text', async ({ page }) => {
			await signIn();
			await prepare(page, 'light', width);
			await visit(page, await deploymentPath('api'));
			await expect(page.locator('.lv-tick').first()).toBeVisible();
			const wrap = page.getByRole('button', { name: 'Wrap lines' }).first();
			for (const wrapped of [true, false]) {
				if (String(wrapped) !== (await wrap.getAttribute('aria-pressed'))) await wrap.click();
				const { lines, met } = await page
					.locator('.lv-frame')
					.first()
					.evaluate((frame) => {
						const marks = [...frame.querySelectorAll('.lv-tick')].map((el) =>
							el.getBoundingClientRect()
						);
						const edge = frame.querySelector('.lv-scroll')!.getBoundingClientRect().right;
						const lines = [...frame.querySelectorAll('.lv-text')].flatMap((el) => {
							const range = document.createRange();
							range.selectNodeContents(el);
							return [...range.getClientRects()];
						});
						const met = lines.filter((line) =>
							marks.some(
								(mark) => Math.min(line.right, edge) > mark.left - 4 && line.left < mark.right
							)
						);
						return { lines: lines.length, met: met.length };
					});
				expect(lines).toBeGreaterThan(10);
				expect(met).toBe(0);
			}
		});

		test('an open pod card has one gap between its sections', async ({ page }) => {
			await signIn();
			await prepare(page, 'light', width);
			await visit(page, await deploymentPath('api'));
			await page.locator('.pods .islands button').first().click();
			const card = page.locator('.pods [role="dialog"]');
			await expect(card).toBeVisible();
			await quiet(page);
			const gaps = await card.locator('.acts').evaluate((acts) => {
				const parts = [...acts.parentElement!.children].map((el) => el.getBoundingClientRect());
				return parts.slice(1).map((part, i) => Math.round(part.top - parts[i].bottom));
			});
			expect(new Set(gaps)).toEqual(new Set([12]));
		});

		for (const { text, age } of UPTIMES) {
			test(`pod stats share one row at ${text}`, async ({ page }) => {
				await signIn();
				await prepare(page, 'light', width);
				await agePods(page, age);
				await visit(page, await deploymentPath('api'));
				await page.locator('.pods .islands button').first().click();
				const card = page.locator('.pods [role="dialog"]');
				await expect(card).toBeVisible();
				await quiet(page);
				const cut = await card
					.locator('.content')
					.evaluate((content) => content.scrollHeight - content.clientHeight);
				expect(cut).toBeLessThanOrEqual(0);
				const { edge, cells } = await readStats(card);
				expect(cells.slice(0, 3).map((cell) => cell.text)).toEqual([text, '1.5 cores', '1023 MB']);
				expect(cells).toHaveLength(4);
				for (const [i, cell] of cells.entries()) {
					expect(cell.height).toBeLessThan(cell.lineHeight * 1.5);
					expect(cell.top).toBeCloseTo(cells[0].top, 0);
					expect(cell.baseline).toBeCloseTo(cells[0].baseline, 0);
					expect(cell.right).toBeLessThanOrEqual(cells[i + 1]?.left ?? edge);
					expect(cell.clipped).toBe(false);
				}
			});
		}

		test('Dockerfile settings keep the toggle apart from the fields', async ({ page }) => {
			await signIn();
			await prepare(page, 'light', width);
			await visit(page, '/ysws/projects/hackclub-site/deployments/new?source=github');
			await page.getByRole('button', { name: 'Build and output settings' }).click();
			const below = eased(page, 'Build from the repository');
			await expectGap(below.locator('xpath=preceding-sibling::*[1]'), below, 16);
		});

		test('template editor controls in one row share a height and a line', async ({ page }) => {
			await signIn();
			await prepare(page, 'light', width);
			await visit(page, '/ysws/projects/hackclub-site/templates/new');
			const section = (name: string) =>
				page.locator('.nt-section', { has: page.getByText(name, { exact: true }) });
			const add = { name: 'Add', exact: true };
			await section('Parameters').getByRole('button', add).click();
			await section('Resources').getByRole('button', add).click();
			const card = page.locator('.nt-res-card');
			await card.getByRole('button', add).first().click();
			await quiet(page);
			for (const row of [
				page.locator('.nt-param-card .nt-grid-2').first(),
				card.locator('.nt-res-header'),
				card.locator('.nt-port-row')
			]) {
				const controls = row.locator('input, button[aria-haspopup]');
				expect(await controls.count()).toBeGreaterThan(1);
				const heights = await controls.evaluateAll((all) =>
					all.map((el) => el.getBoundingClientRect().height)
				);
				expect(new Set(heights)).toEqual(new Set([32]));
			}
			await card.locator('.nt-res-type button').first().click();
			await page.getByRole('option', { name: 'Domain' }).click();
			await quiet(page);
			for (const name of ['Required', 'TLS enabled']) {
				const row = page.locator('.nt-grid-2, .nt-grid-3', { hasText: name }).last();
				const label = row.locator('.nt-field-check');
				const boxes = await row
					.locator('input')
					.evaluateAll((all) => all.map((el) => el.getBoundingClientRect()));
				expect(boxes.length).toBeGreaterThan(1);
				if (width > 640) {
					const middle = boxes.map((box) => box.y + box.height / 2);
					expect(Math.max(...middle) - Math.min(...middle)).toBeLessThanOrEqual(1);
				} else {
					expect((await label.boundingBox())!.height).toBeLessThan(24);
					await expectGap(label.locator('xpath=preceding-sibling::*[1]'), label, 12);
				}
			}
		});
	});
}

for (const touch of [false, true])
	test.describe(touch ? 'on touch' : 'with a mouse', () => {
		test.use({ hasTouch: touch, isMobile: touch });

		for (const [name, path] of [
			['an app', () => deploymentPath('api')],
			['a database', () => databasePath('postgres')]
		] as const)
			test(`the arrow beside the views of ${name} is whole and level`, async ({ page }) => {
				await signIn();
				await prepare(page, 'light', 390);
				await visit(page, `${await path()}?tab=observe`);
				const arrow = page.locator('.views .nudge--end');
				await expect(arrow).toBeAttached();
				const { inside, level } = await arrow.evaluate((el) => {
					const list = el.closest('[role="tablist"]')!;
					const [own, around, tab] = [el, list, list.querySelector('[role="tab"]')!].map((at) =>
						at.getBoundingClientRect()
					);
					return {
						inside: own.top >= around.top && own.bottom <= around.bottom,
						level: (own.top + own.bottom - tab.top - tab.bottom) / 2
					};
				});
				expect(inside).toBe(true);
				expect(Math.abs(level)).toBeLessThan(0.6);
			});
	});

test('the space around the phone top bar lets touches through', async ({ page }) => {
	await signIn();
	await prepare(page, 'light', 390);
	await visit(page, await deploymentPath('api'));
	const hits = await page.locator('.topbar-slot').evaluate((slot) => {
		const bar = slot.querySelector('.topbar')!;
		const outer = slot.getBoundingClientRect();
		const inner = bar.getBoundingClientRect();
		const middle = (inner.top + inner.bottom) / 2;
		const hit = (x: number, y: number) => {
			const el = document.elementFromPoint(x, y);
			return bar.contains(el) ? 'bar' : slot.contains(el) ? 'slot' : 'page';
		};
		return {
			around: [
				hit(outer.left + 1, outer.bottom + 2),
				hit(outer.right - 1, outer.bottom + 2),
				hit(outer.width / 2, outer.bottom + 2)
			],
			bar: hit(outer.width / 2, middle),
			spare: [
				Math.round(inner.left - outer.left),
				Math.round(outer.right - inner.right),
				Math.round(inner.top - outer.top),
				Math.round(outer.bottom - inner.bottom)
			]
		};
	});
	expect(hits).toEqual({ around: ['page', 'page', 'page'], bar: 'bar', spare: [0, 0, 0, 0] });
});
