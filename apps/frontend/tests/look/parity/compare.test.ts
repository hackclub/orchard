import assert from 'node:assert/strict';
import { test } from 'node:test';
import { check, type Allowance, type Region } from './compare.ts';

type Shape = [name: string, parent: string | null, x: number, y: number, w: number, h: number];

const page = (...shapes: Shape[]): Region[] => {
	const seen = new Map<string | null, number>();
	return shapes.map(([name, parent, x, y, width, height]) => {
		const order = seen.get(parent) ?? 0;
		seen.set(parent, order + 1);
		return { name, role: name.split(' ')[0], box: { x, y, width, height }, parent, order };
	});
};

const MAIN = page(
	['main', null, 240, 0, 1200, 900],
	['box Apps', 'main', 264, 24, 560, 300],
	['box Web', 'box Apps', 280, 80, 528, 48],
	['box Databases', 'main', 848, 24, 560, 300],
	['box Activity', 'main', 264, 348, 1144, 200]
);

const moved = (name: string, dx: number, dy = 0) =>
	MAIN.map((region) =>
		region.name === name
			? { ...region, box: { ...region.box, x: region.box.x + dx, y: region.box.y + dy } }
			: region
	);

const grown = (name: string, by: number) =>
	MAIN.map((region) =>
		region.name === name
			? { ...region, box: { ...region.box, height: region.box.height + by } }
			: region
	);

const SWAPPED = page(
	['main', null, 240, 0, 1200, 900],
	['box Databases', 'main', 264, 24, 560, 300],
	['box Apps', 'main', 848, 24, 560, 300],
	['box Web', 'box Apps', 864, 80, 528, 48],
	['box Activity', 'main', 264, 348, 1144, 200]
);

const STACKED = page(
	['main', null, 240, 0, 784, 900],
	['box Apps', 'main', 264, 24, 736, 300],
	['box Web', 'box Apps', 280, 80, 704, 48],
	['box Activity', 'main', 264, 348, 736, 200],
	['box Databases', 'main', 264, 572, 736, 300]
);

const at = (branch: Region[], allow: Allowance[] = [], width = 1440, main = MAIN) =>
	check([{ screen: 'dashboard', width, scheme: 'light', main, branch }], allow);

const kinds = (branch: Region[], allow: Allowance[] = [], width = 1440, main = MAIN) =>
	at(branch, allow, width, main).map(({ region, kind }) => `${region}: ${kind}`);

const allowance = (because: Allowance['because'], within?: number, region = 'box Activity') => ({
	screen: 'dashboard',
	region,
	because,
	note: 'kept',
	within
});

test('the same page has no differences', () => {
	assert.deepEqual(at(MAIN), []);
});

test('a card moved 3px passes', () => {
	assert.deepEqual(at(moved('box Activity', 3)), []);
	assert.deepEqual(at(moved('box Activity', 0, -3)), []);
});

test('a card moved 5px fails, with the edges and the distance', () => {
	const [difference, ...rest] = at(moved('box Activity', 5));
	assert.deepEqual(rest, []);
	assert.deepEqual(difference, {
		screen: 'dashboard',
		width: 1440,
		scheme: 'light',
		region: 'box Activity',
		kind: 'box',
		what: 'left +5px, right +5px',
		by: 5
	});
});

test('a card that grows is blamed alone, not the cards after it', () => {
	const taller = grown('box Apps', 10).map((region) =>
		region.name === 'box Activity'
			? { ...region, box: { ...region.box, y: region.box.y + 10 } }
			: region
	);
	const pair = (regions: Region[]) => regions.filter(({ name }) => name !== 'box Databases');
	assert.deepEqual(kinds(pair(taller), [], 1440, pair(MAIN)), ['box Apps: box']);
});

test('two cards swapped fails', () => {
	const found = kinds(SWAPPED);
	assert.equal(found.filter((line) => line.endsWith(': order')).length, 1);
	assert.ok(found.some((line) => /^box (Apps|Databases): order$/.test(line)));
});

test('a card moved into another group fails', () => {
	const nested = MAIN.map((region) =>
		region.name === 'box Web' ? { ...region, parent: 'box Databases', order: 0 } : region
	);
	assert.deepEqual(kinds(nested), ['box Web: nesting']);
});

test('a region missing on this branch fails', () => {
	assert.deepEqual(kinds(MAIN.filter(({ name }) => name !== 'box Web')), ['box Web: missing']);
});

test('a region missing on main fails', () => {
	const fewer = MAIN.filter(({ name }) => name !== 'box Web');
	assert.deepEqual(kinds(MAIN, [], 1440, fewer), ['box Web: extra']);
});

test('a missing group is reported once, and what was in it is still compared', () => {
	const flat = MAIN.filter(({ name }) => name !== 'box Apps').map((region) =>
		region.name === 'box Web' ? { ...region, parent: 'main', order: 0 } : region
	);
	assert.deepEqual(kinds(flat), ['box Apps: missing']);
});

test('a fix allowance passes within its cap', () => {
	assert.deepEqual(at(moved('box Activity', 12), [allowance('fix', 12)]), []);
	assert.deepEqual(at(moved('box Activity', 16), [allowance('fix', 16)]), []);
});

test('a fix allowance fails beyond what it allows', () => {
	assert.deepEqual(kinds(moved('box Activity', 13), [allowance('fix', 12)]), [
		'box Activity: box',
		'box Activity: allowance'
	]);
});

test('a fix allowance can never allow more than 16px', () => {
	const [difference] = at(moved('box Activity', 17), [allowance('fix', 17)]);
	assert.equal(difference.kind, 'allowance');
	assert.match(difference.what, /capped at 16px/);
	assert.deepEqual(kinds(moved('box Activity', 17), [allowance('fix', 17)]), [
		'box Activity: allowance',
		'box Activity: box'
	]);
});

test('a fix cannot excuse a swap, a move into another group or a missing region', () => {
	const fixes = ['box Apps', 'box Databases', 'box Web'].map((region) =>
		allowance('fix', 16, region)
	);
	assert.ok(kinds(SWAPPED, fixes).some((line) => line.endsWith(': order')));
	const nested = MAIN.map((region) =>
		region.name === 'box Web' ? { ...region, parent: 'box Databases', order: 0 } : region
	);
	assert.ok(kinds(nested, fixes).includes('box Web: nesting'));
	const fewer = MAIN.filter(({ name }) => name !== 'box Web');
	assert.ok(kinds(fewer, fixes).includes('box Web: missing'));
});

test('a kept tweak excuses a box within its distance, never an order', () => {
	assert.deepEqual(at(moved('box Activity', 30), [allowance('keep-4', 30)]), []);
	assert.deepEqual(kinds(moved('box Activity', 31), [allowance('keep-4', 30)]), [
		'box Activity: box',
		'box Activity: allowance'
	]);
	const keeps = ['box Apps', 'box Databases'].map((region) => allowance('keep-4', 900, region));
	assert.ok(kinds(SWAPPED, keeps).some((line) => line.endsWith(': order')));
});

test('keep-9 excuses a different arrangement at 1024', () => {
	assert.deepEqual(at(STACKED, [allowance('keep-9', undefined, 'main')], 1024), []);
});

test('keep-9 excuses nothing at 1440', () => {
	const found = kinds(STACKED, [allowance('keep-9', undefined, 'main')], 1440);
	assert.ok(found.some((line) => line.endsWith(': order')));
	assert.ok(found.includes('main: box'));
	assert.ok(found.includes('main: allowance'));
});

test('an allowance nothing needs fails', () => {
	const [difference, ...rest] = at(MAIN, [allowance('fix', 8)]);
	assert.deepEqual(rest, []);
	assert.equal(difference.kind, 'allowance');
	assert.match(difference.what, /nothing needs this fix allowance/);
	assert.deepEqual(kinds(moved('box Activity', 3), [allowance('keep-1', 8)]), [
		'box Activity: allowance'
	]);
});

test('an allowance for another screen is not used', () => {
	const other = { ...allowance('fix', 12), screen: 'project' };
	assert.deepEqual(kinds(moved('box Activity', 12), [other]), [
		'box Activity: box',
		'box Activity: allowance'
	]);
});

test('an allowance needs a reason, a note and a distance', () => {
	const broken = [
		{ ...allowance('fix', 8), because: 'keep-12' as Allowance['because'] },
		{ ...allowance('fix', 8), note: ' ' },
		allowance('keep-3'),
		allowance('fix', 4)
	];
	assert.deepEqual(
		at(MAIN, broken).map(({ kind }) => kind),
		['allowance', 'allowance', 'allowance', 'allowance']
	);
});
