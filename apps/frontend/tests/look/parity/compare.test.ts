import assert from 'node:assert/strict';
import { test } from 'node:test';
import { check, settle, type Allowance, type Region } from './compare.ts';

type Shape = [name: string, parent: string | null, x: number, y: number, w: number, h: number];

const page = (...shapes: Shape[]): Region[] => {
	const seen = new Map<number | null, number>();
	const names: string[] = [];
	return shapes.map(([name, holder, x, y, width, height]) => {
		const parent = holder === null ? null : names.lastIndexOf(holder);
		const order = seen.get(parent) ?? 0;
		seen.set(parent, order + 1);
		names.push(name);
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

const NESTED = page(
	['main', null, 240, 0, 1200, 900],
	['box Apps', 'main', 264, 24, 560, 300],
	['box Databases', 'main', 848, 24, 560, 300],
	['box Web', 'box Databases', 864, 80, 528, 48],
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
		region: 'main > box Activity',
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
	assert.deepEqual(kinds(pair(taller), [], 1440, pair(MAIN)), ['main > box Apps: box']);
});

test('two cards swapped fails', () => {
	const found = kinds(SWAPPED);
	assert.equal(found.filter((line) => line.endsWith(': order')).length, 1);
	assert.ok(found.some((line) => /^main > box (Apps|Databases): order$/.test(line)));
});

test('a card moved into another group fails', () => {
	assert.deepEqual(kinds(NESTED), ['main > box Apps > box Web: nesting']);
});

test('a region missing on this branch fails', () => {
	assert.deepEqual(kinds(MAIN.filter(({ name }) => name !== 'box Web')), [
		'main > box Apps > box Web: missing'
	]);
});

test('a region missing on main fails', () => {
	const fewer = MAIN.filter(({ name }) => name !== 'box Web');
	assert.deepEqual(kinds(MAIN, [], 1440, fewer), ['main > box Apps > box Web: extra']);
});

test('a missing group is reported once, and what was in it is still compared', () => {
	const flat = page(
		['main', null, 240, 0, 1200, 900],
		['box Web', 'main', 280, 80, 528, 48],
		['box Databases', 'main', 848, 24, 560, 300],
		['box Activity', 'main', 264, 348, 1144, 200]
	);
	assert.deepEqual(kinds(flat), ['main > box Apps: missing']);
});

test('a fix allowance passes within its cap', () => {
	assert.deepEqual(at(moved('box Activity', 12), [allowance('fix', 12)]), []);
	assert.deepEqual(at(moved('box Activity', 16), [allowance('fix', 16)]), []);
});

test('a fix allowance fails beyond what it allows', () => {
	assert.deepEqual(kinds(moved('box Activity', 13), [allowance('fix', 12)]), [
		'main > box Activity: box',
		'box Activity: allowance'
	]);
});

test('a fix allowance can never allow more than 16px', () => {
	const [difference] = at(moved('box Activity', 17), [allowance('fix', 17)]);
	assert.equal(difference.kind, 'allowance');
	assert.match(difference.what, /capped at 16px/);
	assert.deepEqual(kinds(moved('box Activity', 17), [allowance('fix', 17)]), [
		'box Activity: allowance',
		'main > box Activity: box'
	]);
});

test('a fix cannot excuse a swap, a move into another group or a missing region', () => {
	const fixes = ['box Apps', 'box Databases', 'box Web'].map((region) =>
		allowance('fix', 16, region)
	);
	assert.ok(kinds(SWAPPED, fixes).some((line) => line.endsWith(': order')));
	assert.ok(kinds(NESTED, fixes).includes('main > box Apps > box Web: nesting'));
	const fewer = MAIN.filter(({ name }) => name !== 'box Web');
	assert.ok(kinds(fewer, fixes).includes('main > box Apps > box Web: missing'));
});

test('a kept tweak excuses a box within its distance, never an order', () => {
	assert.deepEqual(at(moved('box Activity', 30), [allowance('keep-4', 30)]), []);
	assert.deepEqual(kinds(moved('box Activity', 31), [allowance('keep-4', 30)]), [
		'main > box Activity: box',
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
	assert.ok(found.some((line) => line.endsWith(': arrangement')));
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
		'main > box Activity: box',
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

const COLUMNS = (dy: number, order: 'first' | 'last') =>
	page(
		['main', null, 0, 0, 1000, 900],
		['box One', 'main', 0, 100, 480, 200],
		...(order === 'first' ? ([['box Tall', 'main', 520, 100 + dy, 480, 424]] as Shape[]) : []),
		['box Two', 'main', 0, 324, 480, 200],
		...(order === 'last' ? ([['box Tall', 'main', 520, 100 + dy, 480, 424]] as Shape[]) : [])
	);

test('a nudge that changes the reading order is not a change of order', () => {
	for (const dy of [-3, -1, 1, 3])
		for (const order of ['first', 'last'] as const)
			for (const from of ['first', 'last'] as const)
				assert.deepEqual(at(COLUMNS(dy, order), [], 1440, COLUMNS(0, from)), []);
});

const ROW = page(
	['main', null, 0, 0, 1000, 900],
	['box Left', 'main', 0, 0, 480, 300],
	['box Right', 'main', 520, 0, 480, 300]
);
const COLUMN = page(
	['main', null, 0, 0, 1000, 900],
	['box Left', 'main', 0, 0, 1000, 300],
	['box Right', 'main', 0, 324, 1000, 300]
);

test('a row turned into a column is an arrangement no kept tweak excuses', () => {
	const keeps = ['box Left', 'box Right'].map((region) => allowance('keep-4', 900, region));
	assert.ok(kinds(COLUMN, keeps, 1440, ROW).some((line) => line.endsWith(': arrangement')));
	assert.ok(kinds(ROW, keeps, 1440, COLUMN).some((line) => line.endsWith(': arrangement')));
	assert.ok(kinds(COLUMN, keeps, 1024, ROW).some((line) => line.endsWith(': arrangement')));
});

test('a row turned into a column is excused by keep-9 at 1024 only', () => {
	const responsive = [allowance('keep-9', undefined, 'main')];
	assert.deepEqual(at(COLUMN, responsive, 1024, ROW), []);
	assert.ok(kinds(COLUMN, responsive, 1440, ROW).some((line) => line.endsWith(': arrangement')));
});

const control = (height: number | null, y = 0) =>
	page(
		['main', null, 0, 0, 1000, 900],
		...(height ? ([['box Deploy', 'main', 0, y, 120, height]] as Shape[]) : [])
	);

test('a control that crosses the smallest size by polish is not missing or extra', () => {
	assert.deepEqual(at(control(33), [], 1440, control(31)), []);
	assert.deepEqual(at(control(31), [], 1440, control(33)), []);
	assert.deepEqual(at(control(29), [], 1440, control(null)), []);
	assert.deepEqual(at(control(null), [], 1440, control(31)), []);
});

test('a control of full size on one side only is missing or extra', () => {
	assert.deepEqual(kinds(control(33), [], 1440, control(null)), ['main > box Deploy: extra']);
	assert.deepEqual(kinds(control(null), [], 1440, control(32)), ['main > box Deploy: missing']);
});

const inset = (by: number) =>
	page(
		['main', null, 0, 0, 1000, 900],
		['box Card', 'main', 100, 100, 400, 300],
		['box Card', 'box Card', 100 + by, 100 + by, 400 - 2 * by, 300 - 2 * by],
		['box Row', 'box Card', 120, 140, 300, 40]
	);

test('a box nested a little deeper on one side is the same box', () => {
	assert.equal(settle(inset(2)).length, 3);
	assert.equal(settle(inset(3)).length, 4);
	assert.deepEqual(at(inset(3), [], 1440, inset(2)), []);
	assert.deepEqual(at(inset(2), [], 1440, inset(3)), []);
	assert.deepEqual(at(inset(6), [], 1440, inset(0)), []);
});

test('a box nested well inside another on one side only is missing or extra', () => {
	assert.deepEqual(kinds(inset(12), [], 1440, inset(2)), ['main > box Card > box Card: extra']);
	assert.deepEqual(kinds(inset(2), [], 1440, inset(12)), ['main > box Card > box Card: missing']);
});

const saves = (extra: boolean, dx = 0) =>
	page(
		['main', null, 0, 0, 1000, 900],
		['box Profile', 'main', 0, 0, 1000, 200],
		['box Save', 'box Profile', 20 + dx, 100, 120, 40],
		['box Danger', 'main', 0, 224, 1000, 200],
		...(extra ? ([['box Save', 'box Danger', 20, 324, 120, 40]] as Shape[]) : [])
	);

test('one more region with a label already on the page is one difference', () => {
	assert.deepEqual(kinds(saves(true), [], 1440, saves(false)), [
		'main > box Danger > box Save: extra'
	]);
	assert.deepEqual(kinds(saves(false), [], 1440, saves(true)), [
		'main > box Danger > box Save: missing'
	]);
});

test('an allowance still names a region when its label is repeated', () => {
	const moved = allowance('fix', 8, 'box Profile > box Save');
	assert.deepEqual(at(saves(true, 8), [moved], 1440, saves(true)), []);
	assert.deepEqual(kinds(saves(true, 8), [moved], 1440, saves(false)), [
		'main > box Danger > box Save: extra'
	]);
	const other = allowance('fix', 8, 'box Danger > box Save');
	assert.deepEqual(kinds(saves(true, 8), [other], 1440, saves(true)), [
		'main > box Profile > box Save: box',
		'box Danger > box Save: allowance'
	]);
});

test('regions with the same label pair up by parent and position', () => {
	const rows = (second: number) =>
		page(
			['main', null, 0, 0, 1000, 900],
			['box Running', 'main', 0, 0, 1000, 48],
			['box Running', 'main', 0, second, 1000, 48]
		);
	assert.deepEqual(at(rows(50), [], 1440, rows(48)), []);
	const [difference, ...rest] = at(rows(60), [], 1440, rows(48));
	assert.deepEqual(rest, []);
	assert.equal(difference.what, 'top +12px, bottom +12px');
});

const stack = (gap: number, count = 6) =>
	page(
		['main', null, 0, 0, 1000, 2000],
		...Array.from(
			{ length: count },
			(_, at) => [`box Card ${at}`, 'main', 0, gap + at * (100 + gap), 1000, 100] as Shape
		)
	);

test('small shifts that add up down the page fail', () => {
	const found = at(stack(27), [], 1440, stack(24));
	assert.deepEqual(
		found.map(({ region }) => region),
		['main > box Card 1', 'main > box Card 3', 'main > box Card 5']
	);
	assert.equal(
		found[0].what,
		"top +6px from its place on main's page, bottom +6px from its place on main's page"
	);
	assert.equal(found[0].by, 6);
});

test('a single small shift down the page passes', () => {
	const lower = stack(24).map((region) =>
		region.name === 'main' ? region : { ...region, box: { ...region.box, y: region.box.y + 3 } }
	);
	assert.deepEqual(at(lower, [], 1440, stack(24)), []);
});

const titled = (title: string, x = 264) =>
	page(
		['main', null, 240, 0, 1200, 900],
		[`box ${title}`, 'main', x, 24, 560, 300],
		['box Activity', 'main', 264, 348, 1144, 200]
	);

test('a card whose words changed is still compared by its place', () => {
	assert.deepEqual(at(titled('3 min ago'), [], 1440, titled('3m ago')), []);
	assert.deepEqual(kinds(titled('3 min ago', 272), [], 1440, titled('3m ago')), [
		'main > box 3m ago: box'
	]);
});

test('a card with other words somewhere else is missing and extra', () => {
	assert.deepEqual(kinds(titled('Databases', 848), [], 1440, titled('Apps')), [
		'main > box Apps: missing',
		'main > box Databases: extra'
	]);
});

test('same-named cards pair by place, whatever order they were read in', () => {
	const cards = (tall: number, first: 'low' | 'tall') => {
		const low: Shape = ['box Running', 'main', 0, 100, 480, 100];
		const high: Shape = ['box Running', 'main', 520, tall, 480, 400];
		return page(['main', null, 0, 0, 1000, 900], ...(first === 'low' ? [low, high] : [high, low]));
	};
	for (const first of ['low', 'tall'] as const)
		for (const tall of [97, 99, 101, 103])
			assert.deepEqual(at(cards(tall, first), [], 1440, cards(100, 'low')), []);
});

const wrapped = (under: boolean) =>
	page(
		['main', null, 0, 0, 1000, 900],
		['box Filters', 'main', 0, 0, 400, 100],
		['box Actions', 'main', 700, under ? 124 : 0, 300, 100]
	);

test('beside turned into diagonally below is an arrangement, and the reverse', () => {
	const keeps = ['box Filters', 'box Actions'].map((region) => allowance('keep-4', 900, region));
	const found = at(wrapped(true), keeps, 1440, wrapped(false));
	assert.ok(found.some(({ kind }) => kind === 'arrangement'));
	assert.match(
		found.find(({ kind }) => kind === 'arrangement')!.what,
		/beside box Actions on main, above and left of here/
	);
	assert.ok(
		kinds(wrapped(false), keeps, 1440, wrapped(true)).some((line) => line.endsWith(': arrangement'))
	);
});

test('cards that nearly touch are not rearranged by a nudge', () => {
	const pair = (overlap: number) =>
		page(
			['main', null, 0, 0, 1000, 900],
			['box Left', 'main', 0, 0, 480, 100],
			['box Right', 'main', 520, 100 - overlap, 480, 100]
		);
	for (const [was, is] of [
		[5, 2],
		[2, 5],
		[5, 4],
		[3, 6],
		[12, 8],
		[13, 9],
		[8, 12],
		[-4, 0],
		[0, -4]
	])
		assert.deepEqual(at(pair(is), [], 1440, pair(was)), [], `${was} to ${is}`);
});

test('in columns a growing card is blamed alone, not the card it pushes down', () => {
	const columns = (grow: number) =>
		page(
			['main', null, 0, 0, 1000, 900],
			['box One', 'main', 0, 100, 480, 200 + grow],
			['box Tall', 'main', 520, 100, 480, 424],
			['box Two', 'main', 0, 324 + grow, 480, 200]
		);
	assert.deepEqual(kinds(columns(10), [], 1440, columns(0)), ['main > box One: box']);
});
