import { expect, type Page } from '@playwright/test';
import { uid } from '../../mock/ids';
import { matches, prepare, quiet, shoot, signIn, visit, whileTimePasses, WIDTHS } from './app';
import { SCHEMES } from './preferences';
import { test } from './server';

type Act = (page: Page) => Promise<void>;
type Screen = { path: string; ready: string; settled?: Act; after?: Record<string, Act> };

const press =
	(name: string): Act =>
	(page) =>
		page.getByRole('button', { name, exact: true }).first().click();

const tour =
	(title: string): Act =>
	(page) =>
		whileTimePasses(page, async () => {
			const heading = page.getByText(title, { exact: true });
			await expect(async () => {
				if (!(await heading.isVisible())) await page.keyboard.press('ArrowRight');
				await expect(heading).toBeVisible({ timeout: 1000 });
			}).toPass({ timeout: 45_000 });
		});

const TOKEN = 'hX2_kq9-Zt4mW8rB1nVc7yLp0sDf3gJa5eUo6iQ_w-E';

const SCREENS: Record<string, Screen> = {
	'forum board': {
		path: '/grove',
		ready: 'Bring back the old sidebar',
		after: {
			'forum status menu': press('All statuses'),
			'forum composer': async (page) => {
				await page.keyboard.press('Escape');
				await press('New issue')(page);
			}
		}
	},
	'forum thread': {
		path: `/grove/${uid('forum:thread:0')}`,
		ready: 'Found it',
		after: { 'forum delete': press('Delete post') }
	},
	'announcements manage': {
		path: '/announcements',
		ready: 'Builds now reuse layers across branches.',
		after: { 'announcements take down': press('Take down') }
	},
	'announcements banner': {
		path: '/ysws/projects/flavortown',
		ready: 'Builds now reuse layers across branches.'
	},
	'greenhouse home': {
		path: '/sandboxes',
		ready: 'leaf-box',
		after: { 'greenhouse preferences': (page) => page.keyboard.press('Control+,') }
	},
	'greenhouse asleep': { path: '/sandboxes/sbx-docs', ready: 'docs-preview' },
	'greenhouse session': {
		path: '/sandboxes/sbx-leaf?session=11111111-1111-4111-8111-111111111111',
		ready: 'Nice. Now make the callback keep returnTo.'
	},
	'greenhouse admin': {
		path: '/admin/greenhouse',
		ready: 'olive@example.test',
		after: {
			'greenhouse limit': async (page) => {
				await page.locator('.gh-admin button:has(.lucide-pencil)').nth(2).click();
				await expect(page.getByRole('dialog', { name: 'Sandbox limit' })).toBeVisible();
				await expect(page.locator('html')).not.toHaveAttribute('data-overlay');
			}
		}
	},
	'greenhouse settings': { path: '/user/settings?tab=sandbox', ready: 'studio-desktop' },
	'greenhouse usage': { path: '/ysws/usage?tab=sandbox', ready: 'docs-preview' },
	'greenhouse share': {
		path: `/share/sandbox/${TOKEN}`,
		ready: 'Rate limit the preview token route'
	},
	'greenhouse share changes': {
		path: `/share/sandbox/${TOKEN}?tab=changes&file=apps/server/src/auth/auth.controller.ts`,
		ready: 'oauth-state.ts',
		settled: (page) => expect(page.locator('.squiggly-inline-unnecessary')).toHaveCount(4)
	},
	'greenhouse slack link': { path: `/integrations/slack/link/${TOKEN}`, ready: '@alfd' },
	'greenhouse tour': {
		path: '/tour/greenhouse',
		ready: 'Welcome to Greenhouse',
		after: { 'greenhouse tour chat': tour('Chats and the agent') }
	}
};

test.use({ grafts: true });

for (const width of WIDTHS) {
	for (const scheme of SCHEMES) {
		for (const [name, { path, ready, settled, after = {} }] of Object.entries(SCREENS)) {
			test(`${name} at ${width} in ${scheme}`, async ({ page }) => {
				await signIn();
				await prepare(page, scheme, width);
				await visit(page, path, { 'greenhouse-tour-seen': '1' });
				await expect(page.getByText(ready).filter({ visible: true }).first()).toBeVisible();
				await settled?.(page);
				await matches(page, `${name} ${width} ${scheme}`);
				for (const [step, act] of Object.entries(after)) {
					await act(page);
					await quiet(page);
					await shoot(page, `${step} ${width} ${scheme}`);
				}
			});
		}
	}
}

for (const width of WIDTHS)
	test(`a graft menu opens under what was clicked at ${width}`, async ({ page }) => {
		await signIn();
		await prepare(page, 'light', width);
		await visit(page, '/grove');
		const trigger = page.getByRole('button', { name: 'All statuses', exact: true });
		await trigger.click();
		const menu = page.getByRole('listbox');
		await expect(menu).toBeVisible();
		await quiet(page);
		const [from, to] = [await trigger.boundingBox(), await menu.boundingBox()];
		expect(Math.abs(to!.x - from!.x)).toBeLessThanOrEqual(1);
		expect(to!.y - from!.y - from!.height).toBeGreaterThanOrEqual(0);
		expect(to!.y - from!.y - from!.height).toBeLessThanOrEqual(12);
	});
