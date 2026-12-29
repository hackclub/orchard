import { createHash } from 'node:crypto';
import { expect, type Page } from '@playwright/test';
import { fitHeight, hideVersion, prepare, signIn, visit } from './app';
import { SCHEMES } from './preferences';
import { test } from './server';

const WIDTHS = [1440, 390];
const LIMITS = { threshold: 0.02, maxDiffPixels: 80 };

const mockId = (seed: string) => {
	const hash = createHash('sha1').update(`orchard-mock:${seed}`).digest('hex');
	return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-8${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
};
const database = (name: string, query = '') =>
	`/ysws/databases/${mockId(`db:${mockId('project:ysws:flavortown')}:${name}`)}${query}`;
const job = (key: string, rest = '') => `/ysws/jobs/${mockId(`job:${key}`)}${rest}`;
const run = (key: string, number: number) =>
	job(key, `/runs/${mockId(`run:${mockId(`job:${key}`)}:${number}`)}`);

const press = (page: Page, name: string | RegExp) =>
	page.getByRole('button', { name }).first().click();
const pick = (page: Page, name: string) => page.getByRole('menuitem', { name }).click();
const dialog = (page: Page) => expect(page.getByRole('dialog')).toBeVisible();

type Screen = {
	path: string;
	ready: string | RegExp;
	short?: boolean;
	open?: (page: Page) => Promise<void>;
};

const SCREENS: Record<string, Screen> = {
	'database overview': { path: database('postgres'), ready: 'Transactions', short: true },
	'database starting': { path: database('votes'), ready: 'votes' },
	'database connect': {
		path: database('postgres', '?tab=settings'),
		ready: 'General',
		open: async (page) => {
			await press(page, 'Connect');
			await dialog(page);
		}
	},
	'database menu': {
		path: database('postgres', '?tab=settings'),
		ready: 'General',
		open: async (page) => {
			await press(page, 'More actions');
			await expect(page.getByRole('menuitem', { name: 'Stop' })).toBeVisible();
		}
	},
	'database stop': {
		path: database('postgres', '?tab=settings'),
		ready: 'General',
		open: async (page) => {
			await press(page, 'More actions');
			await pick(page, 'Stop');
			await dialog(page);
		}
	},
	'database delete': {
		path: database('postgres', '?tab=settings'),
		ready: 'General',
		open: async (page) => {
			await press(page, 'More actions');
			await pick(page, 'Delete');
			await dialog(page);
		}
	},
	'database backups': {
		path: database('postgres', '?tab=backups'),
		ready: 'Restore points'
	},
	'database metrics': {
		path: database('postgres', '?tab=observe'),
		ready: 'Cache hit'
	},
	'database queries': {
		path: database('postgres', '?tab=observe'),
		ready: 'Cache hit',
		open: async (page) => {
			await page
				.getByRole('tab', { name: 'Queries' })
				.or(page.getByRole('button', { name: 'Queries' }))
				.first()
				.click();
			await expect(page.getByText('Most frequent')).toBeVisible();
			await expect(page.getByText('Calls', { exact: true }).first()).toBeVisible();
		}
	},
	'database settings': {
		path: database('postgres', '?tab=settings'),
		ready: 'General'
	},
	'database users': {
		path: database('postgres', '?tab=settings&s=users'),
		ready: /^Add user/
	},
	'database add user': {
		path: database('postgres', '?tab=settings&s=users'),
		ready: /^Add user/,
		open: async (page) => {
			await press(page, /^Add user/);
			await dialog(page);
		}
	},
	'database parameters': {
		path: database('postgres', '?tab=settings&s=parameters'),
		ready: 'max_connections'
	},
	jobs: { path: '/ysws/jobs', ready: 'nightly-sync' },
	'jobs empty': { path: '/hq/jobs', ready: /no jobs/i },
	'job delete': {
		path: '/ysws/jobs',
		ready: 'nightly-sync',
		open: async (page) => {
			await press(page, 'Actions for nightly-sync');
			await pick(page, 'Delete');
			await dialog(page);
		}
	},
	job: { path: job('mercury:digest'), ready: 'digest' },
	'job runs': { path: job('mercury:digest', '?tab=runs'), ready: 'digest' },
	'job settings': { path: job('terra:nightly-sync', '?tab=settings'), ready: 'nightly-sync' },
	'job missing': { path: '/ysws/jobs/nope', ready: 'Job not found' },
	'job run failed': { path: run('terra:nightly-sync', 43), ready: /failed/i },
	'job run live': { path: run('flavortown:prune', 45), ready: /running/i },
	'new job script': {
		path: '/ysws/jobs/new',
		ready: /^Script/,
		open: async (page) => {
			await press(page, /^Script/);
			await press(page, 'Advanced');
			await press(page, 'Add variable');
			await page.getByPlaceholder('KEY').focus();
		}
	}
};

const pinLogs = (page: Page) =>
	page.evaluate(() => {
		for (const log of document.querySelectorAll('main *')) {
			if (log.scrollTop > 0 && log.scrollHeight > log.clientHeight)
				log.scrollTop = log.scrollHeight;
		}
	});

for (const width of WIDTHS) {
	for (const scheme of SCHEMES) {
		for (const [name, { path, ready, short, open }] of Object.entries(SCREENS)) {
			test(`${name} at ${width} in ${scheme}`, async ({ page }) => {
				await signIn();
				await prepare(page, scheme, width);
				await visit(page, path);
				await expect(page.getByText(ready).filter({ visible: true }).first()).toBeVisible();
				if (!short) await fitHeight(page);
				await open?.(page);
				await hideVersion(page);
				await pinLogs(page);
				await expect(page).toHaveScreenshot(
					`data-${name.replaceAll(' ', '-')}-${width}-${scheme}.png`,
					{ animations: 'disabled', ...LIMITS }
				);
			});
		}
	}
}

test('the Started time shows its timestamp and still opens the run', async ({ page }) => {
	await signIn();
	await prepare(page, 'light', 1440);
	await visit(page, job('mercury:digest', '?tab=runs'));
	const started = page.getByRole('row').nth(1).getByRole('cell').nth(3).locator('[data-tip]');
	const { x, y, width, height } = (await started.boundingBox())!;
	await page.mouse.move(x + width / 2, y + height / 2, { steps: 3 });
	await expect(page.getByRole('tooltip')).toHaveText(/^\d{4}-\d\d-\d\dT\d\d:\d\d/);
	await page.mouse.click(x + width / 2, y + height / 2);
	await expect(page).toHaveURL(/\/runs\//);
	await expect(page.getByRole('tooltip')).toBeHidden();
});
