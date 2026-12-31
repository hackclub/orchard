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
		margin-top: var(--item-r);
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
	['a raw radius', '<p style="border-radius: 9px">Hi</p>', 'rawRadii'],
	['a raw gap', '<p style="gap: 10px">Hi</p>', 'rawSpacing'],
	['a raw duration', '<p style="transition: opacity 200ms ease">Hi</p>', 'rawDurations'],
	['a raw font size', '<p style="font-size: 13px">Hi</p>', 'rawType'],
	['a raw weight', '<p style="font-weight: 600">Hi</p>', 'rawType'],
	['a Tailwind font size', '<p class="text-sm">Hi</p>', 'rawType'],
	[
		'a raw size beside a font token',
		'<p style="font: var(--weight-medium) 13px/1.4 var(--font-mono)">Hi</p>',
		'rawType'
	],
	[
		'a raw weight beside a size token',
		'<p style="font: 600 var(--text-body) var(--font-mono)">Hi</p>',
		'rawType'
	],
	[
		'a raw size added to a token',
		'<p style="font-size: calc(var(--space-1) + 9px)">Hi</p>',
		'rawType'
	],
	['a stock size variable', '<p style="font-size: var(--text-sm)">Hi</p>', 'rawType'],
	['a token the library does not have', '<p style="color: var(--made-up)">Hi</p>', 'unknownTokens'],
	['an unknown token in a utility', '<p class="w-(--made-up)">Hi</p>', 'unknownTokens'],
	[
		'an unknown token in a utility with a type',
		'<p class="text-(color:--made-up)">Hi</p>',
		'unknownTokens'
	],
	[
		'an unknown token the same file sets',
		'<p style="--made-up: red; color: var(--made-up)">Hi</p>',
		'unknownTokens'
	],
	[
		'an unknown token the same file quotes',
		`<p title="'--made-up'" style="color: var(--made-up)">Hi</p>`,
		'unknownTokens'
	],
	[
		'an unknown token between two slash-star strings',
		`<p accept="image/*" style="color: var(--made-up)" title="*/">Hi</p>`,
		'unknownTokens'
	],
	[
		'an unknown token between two slash-star strings in a script',
		`<script>const a = ['image/*', 'var(--made-up)', '*/'];</script>`,
		'unknownTokens'
	],
	['a legacy class directive', '<p class:card={open}>Hi</p>', 'legacyClasses'],
	['a legacy class in single quotes', `<p class='btn'>Hi</p>`, 'legacyClasses'],
	['a legacy class in a list', `<p class={['btn', extra]}>Hi</p>`, 'legacyClasses'],
	['a legacy class in an object', '<p class={{ card: open }}>Hi</p>', 'legacyClasses'],
	['a legacy class in a condition', `<p class={open ? 'btn' : ''}>Hi</p>`, 'legacyClasses'],
	[
		'a legacy class in a condition inside quotes',
		`<p class="mt-2 {open ? 'btn' : ''}">Hi</p>`,
		'legacyClasses'
	]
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

test('a comment or a compared value is not a finding', () => {
	const { status, output } = sample({
		'a.css': '/* var(--made-up) */ .a { color: var(--text-muted); }',
		'A.svelte': `<!-- var(--made-up) --><p class={kind === 'badge' ? 'mt-2' : ''}>Hi</p>`
	}).check();
	assert.equal(status, 0, output);
});

test('updating one folder keeps the debt recorded for the others', () => {
	const project = sample({ 'Old.svelte': '<p style="color: #d53044">Hi</p>' });
	const other = { 'apps/frontend/src/Other.svelte': { hexColors: 2 } };
	writeFileSync(project.baseline, JSON.stringify({ ...other, 'x/Kept.svelte': { hexColors: 1 } }));
	assert.equal(project.check('--update').status, 0);
	const saved = JSON.parse(readFileSync(project.baseline, 'utf8'));
	assert.equal(Object.keys(saved).length, 3);
	assert.deepEqual(saved['apps/frontend/src/Other.svelte'], { hexColors: 2 });
	assert.doesNotMatch(project.check().output, /tightened/);
});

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
