import { expect, type Page } from '@playwright/test';
import { deploymentPath, prepare, signIn, visit } from './app';
import { test } from './server';

const MINUTE = 60_000;
const START = Date.UTC(2026, 11, 1, 12);
const MEMORY = 'Memory has climbed about 230 MiB an hour and reaches its limit around 17:00.';
const THROTTLED = 'Throttled 29% of the time; the CPU limit is the bottleneck.';

test.beforeEach(async ({ page }) => {
	await signIn();
	await prepare(page, 'light', 1440);
	await page.addInitScript(() => {
		const heard: string[] = [];
		const sources: EventSource[] = [];
		Object.assign(window, { heard, sources });
		window.EventSource = class extends window.EventSource {
			constructor(url: string | URL, options?: EventSourceInit) {
				super(url, options);
				sources.push(this);
			}
		};
		new MutationObserver((changes) => {
			for (const node of changes.flatMap((change) => [...change.addedNodes]))
				if (node instanceof HTMLElement && node.matches('.board > .said p'))
					heard.push(node.textContent ?? '');
		}).observe(document, { subtree: true, childList: true });
	});
});

const heard = (page: Page) => page.evaluate(() => (window as any).heard as string[]);

async function openMetrics(page: Page) {
	const path = await deploymentPath('game-server');
	let passed = 0;
	await page.route('**/findings?*', (route) => {
		const now = START + passed;
		const throttledAt = START - 80 * MINUTE + (passed % MINUTE);
		return route.fulfill({
			json: {
				changes: [],
				findings: [
					{
						symptomId: `throttling:${throttledAt}`,
						causeId: null,
						sentence: THROTTLED,
						evidence: [],
						at: throttledAt,
						kind: 'throttling'
					},
					{
						symptomId: 'memory-forecast:game-server',
						causeId: null,
						sentence: MEMORY,
						evidence: [],
						at: now - 360 * MINUTE,
						kind: 'memory-forecast'
					}
				]
			}
		});
	});
	await visit(page, `${path}?tab=observe`);
	await expect.poll(() => heard(page)).toEqual([THROTTLED, MEMORY]);
	return async () => {
		passed += 25_000;
		await page.clock.setFixedTime(START + passed);
		const answer = page.waitForResponse('**/findings?*');
		await page.evaluate((id) => {
			const data = JSON.stringify({ type: 'pod.changed', id, ts: Date.now() });
			for (const source of (window as any).sources as EventSource[])
				source.onmessage?.(new MessageEvent('message', { data }));
		}, path.split('/').at(-1));
		await answer;
		await page.waitForTimeout(500);
	};
}

test('a standing metrics warning is read once', async ({ page }) => {
	const podChanged = await openMetrics(page);
	await podChanged();
	await podChanged();
	expect(await heard(page)).toEqual([THROTTLED, MEMORY]);
});

test('dismissed metrics warnings stay away', async ({ page }) => {
	const podChanged = await openMetrics(page);
	const alerts = page.getByRole('region', { name: 'Problems' });
	await alerts.locator('.counts').focus();
	await alerts.getByRole('button', { name: `Dismiss ${MEMORY}` }).click();
	await podChanged();
	await expect(alerts).toContainText(THROTTLED);
	await expect(alerts).not.toContainText(MEMORY);
	await alerts.getByRole('button', { name: `Dismiss ${THROTTLED}` }).click();
	await expect(alerts).toHaveCount(0);
	await podChanged();
	await expect(alerts).toHaveCount(0);
});
