import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { pauseOverdue, pictured, pixelsCompared } from './app';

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

	test('is not still paused once the parity report is written', () => {
		const folder = mkdtempSync(join(tmpdir(), 'look-pause-'));
		const [before, after] = ['before', 'after'].map((name) => join(folder, name));
		mkdirSync(join(after, 'parity'), { recursive: true });
		mkdirSync(before);
		writeFileSync(join(after, 'parity', 'parity-report.md'), '# Parity\n');
		const off = join(folder, 'off.json');
		const on = join(folder, 'on.json');
		writeFileSync(off, '{ "compare": false, "until": "t85e15" }');
		writeFileSync(on, '{ "compare": true }');
		expect(pauseOverdue(off, [before])).toBe(false);
		expect(pauseOverdue(off, [before, after])).toBe(true);
		expect(pauseOverdue(on, [after])).toBe(false);
		expect(pauseOverdue(join(folder, 'missing.json'), [after])).toBe(false);
		expect(pauseOverdue(), 'compare pictures again: the parity report is written').toBe(false);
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
