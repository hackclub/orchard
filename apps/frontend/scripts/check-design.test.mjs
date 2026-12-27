import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('check-design.mjs', import.meta.url));
const created = [];
after(() => created.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

function sample(files) {
	const dir = mkdtempSync(join(tmpdir(), 'check-design-'));
	created.push(dir);
	const baseline = join(dir, 'baseline.json');
	writeFileSync(baseline, '{}');
	for (const [name, source] of Object.entries(files)) writeFileSync(join(dir, name), source);
	return {
		baseline,
		write: (name, source) => writeFileSync(join(dir, name), source),
		check: (...args) => {
			const run = spawnSync(process.execPath, [SCRIPT, dir, '--baseline', baseline, ...args], {
				encoding: 'utf8'
			});
			return { status: run.status, output: run.stdout + run.stderr };
		}
	};
}

const CLEAN = `<script>
	import { Button, Card } from '@orchardlabs/ui';
</script>

<Card title="Domains"><Button class="save">Save</Button></Card>

<style>
	:global(.save) {
		--save-gap: 0.5rem;
		margin-top: var(--save-gap);
		color: var(--text-muted);
		border-radius: var(--section-r);
	}
</style>
`;

test('a file built only from the library passes', () => {
	const { status, output } = sample({ 'Clean.svelte': CLEAN }).check();
	assert.equal(status, 0, output);
});

for (const [kind, source, key] of [
	['a hex color', '<p style="color: #d53044">Hi</p>', 'hexColors'],
	['a legacy class', '<p class="mt-2 btn">Hi</p>', 'legacyClasses'],
	['a legacy token', '<p style="color: var(--surface-muted)">Hi</p>', 'legacyTokens'],
	[
		'a status text color as a fill',
		'<p style="background: var(--status-error)">Hi</p>',
		'statusTextFills'
	],
	['a raw form element', '<input type="text" />', 'rawControls'],
	['a token the library does not have', '<p style="color: var(--made-up)">Hi</p>', 'unknownTokens'],
	['an unknown token in a utility', '<p class="w-(--made-up)">Hi</p>', 'unknownTokens']
]) {
	test(`${kind} fails`, () => {
		const { status, output } = sample({ 'Clean.svelte': CLEAN, 'Dirty.svelte': source }).check();
		assert.equal(status, 1, output);
		const failures = output.split('\n').filter((line) => line.startsWith('✗'));
		assert.equal(failures.length, 1, output);
		assert.match(failures[0], new RegExp(`^✗ ${key}:`));
		assert.match(output, /Dirty\.svelte: 1, allowed 0/);
		assert.doesNotMatch(output, /Clean\.svelte/);
	});
}

test('stylesheets are checked too', () => {
	const { status, output } = sample({ 'a.css': '.a { color: var(--made-up, #fff); }' }).check();
	assert.equal(status, 1, output);
	assert.match(output, /✗ hexColors/);
	assert.match(output, /unknownTokens[\s\S]*--made-up/);
});

test('debt paid in one file cannot be spent in another', () => {
	const hex = '<p style="color: #d53044">Hi</p>';
	const project = sample({ 'Old.svelte': hex });
	assert.equal(project.check('--update').status, 0);
	assert.deepEqual(Object.values(JSON.parse(readFileSync(project.baseline, 'utf8'))), [
		{ hexColors: 1 }
	]);
	assert.equal(project.check().status, 0);
	project.write('Old.svelte', '<p>Hi</p>');
	project.write('New.svelte', hex);
	const { status, output } = project.check();
	assert.equal(status, 1);
	assert.match(output, /New\.svelte: 1, allowed 0/);
});
