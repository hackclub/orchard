import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { pictured, pixelsCompared } from './app';

const PAGE = '<!doctype html><h1>Orchard</h1>';
const UNRECORDED = 'pixels-unrecorded.png';

test.describe('pixel comparison', () => {
	test('is on without the file and off only when the file says so', () => {
		const folder = mkdtempSync(join(tmpdir(), 'look-pixels-'));
		const written = (name: string, content: string) => {
			const file = join(folder, name);
			writeFileSync(file, content);
			return file;
		};
		expect(pixelsCompared(join(folder, 'missing.json'))).toBe(true);
		expect(pixelsCompared(written('off.json', '{ "compare": false }'))).toBe(false);
		expect(pixelsCompared(written('on.json', '{ "compare": true }'))).toBe(true);
		expect(pixelsCompared(written('empty.json', '{}'))).toBe(true);
	});

	test('fails on a picture that differs from the recorded one when on', async ({ page }, info) => {
		await page.setContent(PAGE);
		if (info.config.updateSnapshots === 'all') {
			await pictured(page, UNRECORDED, { compare: false });
			return;
		}
		await expect(pictured(page, UNRECORDED, { compare: true })).rejects.toThrow(/snapshot/i);
	});

	test('still takes the picture when off, and fails when it cannot', async ({ page }) => {
		await page.setContent(PAGE);
		await pictured(page, UNRECORDED, { compare: false });
		await page.close();
		await expect(pictured(page, UNRECORDED, { compare: false })).rejects.toThrow(/closed/i);
	});
});
