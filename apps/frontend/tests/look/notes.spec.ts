import { expect } from '@playwright/test';
import { deploymentPath, matches, prepare, quiet, signIn, visit, WIDTHS } from './app';
import { SCHEMES } from './preferences';
import { test } from './server';

const NOTE = 'Deployed from main by CI.\nRollbacks go through the Activity tab.';

for (const width of WIDTHS) {
	for (const scheme of SCHEMES) {
		test(`deployment notes are written and saved at ${width} in ${scheme}`, async ({ page }) => {
			await signIn();
			await prepare(page, scheme, width);
			const sent: { notes: string; previous: string | null }[] = [];
			await page.route('**/apiv1/deployments/*/notes', async (route) => {
				sent.push(route.request().postDataJSON());
				await route.fulfill({ json: { notes: NOTE } });
			});
			await visit(page, `${await deploymentPath('web')}?tab=settings&s=notes`);
			await expect(page.getByRole('heading', { name: 'Notes', exact: true })).toBeVisible();
			await expect(page.getByText('No notes yet')).toBeVisible();

			await page.getByRole('button', { name: 'Add', exact: true }).click();
			const area = page.getByRole('textbox', { name: 'Notes' });
			await expect(area).toBeFocused();
			const save = page.getByRole('button', { name: 'Save', exact: true });
			await expect(save).toBeDisabled();
			await area.fill(NOTE);
			await quiet(page);
			await matches(page, `notes editing ${width} ${scheme}`);

			await save.click();
			await expect(area).toHaveCount(0);
			await expect(page.getByText('Rollbacks go through the Activity tab.')).toBeVisible();
			await expect(page.getByRole('button', { name: 'Edit', exact: true })).toBeFocused();
			expect(sent).toEqual([{ notes: NOTE, previous: null }]);
		});
	}
}

test('Escape leaves the notes as they were', async ({ page }) => {
	await signIn();
	await prepare(page, 'light', 1440);
	await visit(page, `${await deploymentPath('web')}?tab=settings&s=notes`);
	await page.getByRole('button', { name: 'Add', exact: true }).click();
	const area = page.getByRole('textbox', { name: 'Notes' });
	await area.fill('A draft nobody saved');
	await area.press('Escape');
	await expect(area).toHaveCount(0);
	await expect(page.getByText('No notes yet')).toBeVisible();
	await expect(page.getByText('A draft nobody saved')).toHaveCount(0);
	await expect(page.getByRole('button', { name: 'Add', exact: true })).toBeFocused();
});

test('Escape during a slow save keeps what was saved', async ({ page }) => {
	await signIn();
	await prepare(page, 'light', 1440);
	let release = () => {};
	const held = new Promise<void>((done) => (release = done));
	await page.route('**/apiv1/deployments/*/notes', async (route) => {
		await held;
		await route.fulfill({ json: { notes: NOTE } });
	});
	await visit(page, `${await deploymentPath('web')}?tab=settings&s=notes`);
	await page.getByRole('button', { name: 'Add', exact: true }).click();
	const area = page.getByRole('textbox', { name: 'Notes' });
	await area.fill(NOTE);
	const asked = page.waitForRequest('**/apiv1/deployments/*/notes');
	await area.press('Control+Enter');
	await asked;
	await area.press('Escape');
	await expect(area).toHaveValue(NOTE);
	release();
	await expect(area).toHaveCount(0);
	await expect(page.getByText('Rollbacks go through the Activity tab.')).toBeVisible();
	const edit = page.getByRole('button', { name: 'Edit', exact: true });
	await expect(edit).toBeFocused();
	await edit.click();
	await expect(area).toHaveValue(NOTE);
	await expect(area).toBeFocused();
});

const LONG = [
	'Deployed from main by CI. Rollbacks go through the Activity tab, never by pushing an old tag.',
	'',
	'Secrets live in the project, not here. The image is built from deploy/Dockerfile.production and needs BUILD_TARGET=web.',
	'',
	'Runbook: https://wiki.example.test/platform/runbooks/hackclub-site/web/rollbacks-and-incident-response-for-the-production-environment',
	'',
	'- Scale to 4 replicas before a launch and back to 2 the day after',
	'- The health check hits /healthz and allows 30 seconds on a cold start',
	'- Ask in #platform before touching the Cloudflare lock'
].join('\n');
const NEWER = 'Deployed from main by CI.\nRollbacks now go through the release checklist.';

for (const width of WIDTHS) {
	for (const scheme of SCHEMES) {
		test(`a long note and a newer one meet at ${width} in ${scheme}`, async ({ page }) => {
			await signIn();
			await prepare(page, scheme, width);
			let saves = 0;
			await page.route('**/apiv1/deployments/*/notes', async (route) => {
				saves += 1;
				if (saves === 1) return route.fulfill({ json: { notes: LONG } });
				await route.fulfill({
					status: 409,
					json: { statusCode: 409, message: 'Notes changed since you opened them', notes: NEWER }
				});
			});
			await visit(page, `${await deploymentPath('web')}?tab=settings&s=notes`);
			await page.getByRole('button', { name: 'Add', exact: true }).click();
			const area = page.getByRole('textbox', { name: 'Notes' });
			await area.fill(LONG);
			const save = page.getByRole('button', { name: 'Save', exact: true });
			await save.click();
			await expect(page.getByText('Ask in #platform')).toBeVisible();
			await quiet(page);
			await matches(page, `notes saved ${width} ${scheme}`);
			const wide = await page.evaluate(
				() => document.documentElement.scrollWidth > document.documentElement.clientWidth
			);
			expect(wide).toBe(false);

			await page.getByRole('button', { name: 'Edit', exact: true }).click();
			await area.fill(`${LONG}\nPaging goes to whoever is on call.`);
			await save.click();
			await expect(page.getByText('Notes changed since you opened them')).toBeVisible();
			await expect(page.getByText('Rollbacks now go through the release checklist.')).toBeVisible();
			await expect(save).toBeDisabled();
			await expect(area).toBeFocused();
			await quiet(page);
			await matches(page, `notes conflict ${width} ${scheme}`);

			await page.getByRole('button', { name: 'Load latest' }).click();
			await expect(area).toHaveValue(NEWER);
			await expect(page.getByText('Notes changed since you opened them')).toHaveCount(0);
			await expect(area).toBeFocused();
		});
	}
}

test('Keep mine keeps the draft and the keyboard', async ({ page }) => {
	await signIn();
	await prepare(page, 'light', 1440);
	await page.route('**/apiv1/deployments/*/notes', (route) =>
		route.fulfill({
			status: 409,
			json: { statusCode: 409, message: 'Notes changed since you opened them', notes: NEWER }
		})
	);
	await visit(page, `${await deploymentPath('web')}?tab=settings&s=notes`);
	await page.getByRole('button', { name: 'Add', exact: true }).click();
	const area = page.getByRole('textbox', { name: 'Notes' });
	await area.fill(NOTE);
	const save = page.getByRole('button', { name: 'Save', exact: true });
	await save.click();
	await expect(page.getByText('Notes changed since you opened them')).toBeVisible();
	await expect(area).toBeFocused();
	await page.getByRole('button', { name: 'Keep mine' }).click();
	await expect(page.getByText('Notes changed since you opened them')).toHaveCount(0);
	await expect(area).toBeFocused();
	await expect(area).toHaveValue(NOTE);
	await expect(save).toBeEnabled();
});

test('a save that fails gives the keyboard back', async ({ page }) => {
	await signIn();
	await prepare(page, 'light', 1440);
	await page.route('**/apiv1/deployments/*/notes', (route) =>
		route.fulfill({ status: 500, json: { statusCode: 500, message: 'Notes are unavailable' } })
	);
	await visit(page, `${await deploymentPath('web')}?tab=settings&s=notes`);
	await page.getByRole('button', { name: 'Add', exact: true }).click();
	const area = page.getByRole('textbox', { name: 'Notes' });
	await area.fill(NOTE);
	const save = page.getByRole('button', { name: 'Save', exact: true });
	await save.click();
	await expect(page.getByText('Notes are unavailable')).toBeVisible();
	await expect(save).toBeEnabled();
	await expect(save).toBeFocused();
	await expect(area).toHaveValue(NOTE);
});
