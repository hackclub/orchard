export type Box = { x: number; y: number; width: number; height: number };
export type Region = { name: string; role: string; box: Box; parent: string | null; order: number };

export const WIDTHS = [1440, 1024] as const;
export const SCHEMES = ['light', 'dark'] as const;
export const TOLERANCE = 4;
export const FIX_CAP = 16;
export const RESPONSIVE = 'keep-9';
export const RESPONSIVE_WIDTH = 1024;
export const REASONS = [
	'keep-1',
	'keep-2',
	'keep-3',
	'keep-4',
	'keep-5',
	'keep-6',
	'keep-7',
	'keep-8',
	'keep-9',
	'fix'
] as const;

export type Reason = (typeof REASONS)[number];
export type Allowance = {
	screen: string;
	region: string;
	because: Reason;
	note: string;
	within?: number;
};
export type Place = { screen: string; width: number; scheme: string };
export type Kind = 'missing' | 'extra' | 'nesting' | 'order' | 'box' | 'allowance';
export type Difference = Partial<Place> & {
	screen: string;
	region: string;
	kind: Kind;
	what: string;
	by: number;
};
export type Run = Place & { main: Region[]; branch: Region[] };

const EDGES = ['left', 'top', 'right', 'bottom'] as const;
const TOUCH = 0.5;
const ROOT = '';

type Side = { byName: Map<string, Region>; children: Map<string, Region[]> };

function side(regions: Region[]): Side {
	const byName = new Map(regions.map((region) => [region.name, region]));
	const children = new Map<string, Region[]>();
	for (const region of regions) {
		const key = region.parent ?? ROOT;
		children.set(key, [...(children.get(key) ?? []), region]);
	}
	for (const list of children.values()) list.sort((a, b) => a.order - b.order);
	return { byName, children };
}

function ancestors(from: Side, region: Region) {
	const chain: string[] = [];
	for (let up = region.parent; up !== null; up = from.byName.get(up)?.parent ?? null) {
		if (chain.includes(up)) break;
		chain.push(up);
	}
	return chain;
}

const sharedParent = (from: Side, other: Side, region: Region) =>
	ancestors(from, region).find((name) => other.byName.has(name)) ?? ROOT;

function kept(a: string[], b: string[]) {
	const rows = a.length + 1;
	const columns = b.length + 1;
	const longest = Array.from({ length: rows }, () => Array.from({ length: columns }, () => 0));
	for (let i = a.length - 1; i >= 0; i--)
		for (let j = b.length - 1; j >= 0; j--)
			longest[i][j] =
				a[i] === b[j] ? longest[i + 1][j + 1] + 1 : Math.max(longest[i + 1][j], longest[i][j + 1]);
	const stay = new Set<string>();
	for (let i = 0, j = 0; i < a.length && j < b.length;) {
		if (a[i] === b[j]) {
			stay.add(a[i]);
			i++;
			j++;
		} else if (longest[i + 1][j] >= longest[i][j + 1]) i++;
		else j++;
	}
	return stay;
}

type Frame = { beside: boolean; below: boolean };

function edges(box: Box, parent: Box | undefined, before: Box | undefined, frame: Frame) {
	const fromX = frame.beside && before ? before.x + before.width : (parent?.x ?? 0);
	const fromY = frame.below && before ? before.y + before.height : (parent?.y ?? 0);
	const left = box.x - fromX;
	const top = box.y - fromY;
	return { left, top, right: left + box.width, bottom: top + box.height };
}

const round = (value: number) => Math.round(value * 10) / 10;
const signed = (value: number) => `${value > 0 ? '+' : ''}${round(value)}px`;
const nth = (at: number) => `${at + 1}`;

function differences(main: Region[], branch: Region[]) {
	const there = side(main);
	const here = side(branch);
	const found: Omit<Difference, keyof Place>[] = [];
	const moved = new Set<string>();

	for (const region of main) {
		if (here.byName.has(region.name)) continue;
		if (region.parent !== null && !here.byName.has(region.parent)) continue;
		found.push({ region: region.name, kind: 'missing', what: 'only on main', by: 0 });
	}
	for (const region of branch) {
		if (there.byName.has(region.name)) continue;
		if (region.parent !== null && !there.byName.has(region.parent)) continue;
		found.push({ region: region.name, kind: 'extra', what: 'only on this branch', by: 0 });
	}

	const groups = new Map<string, string[]>();
	for (const region of main) {
		const twin = here.byName.get(region.name);
		if (!twin) continue;
		const was = sharedParent(there, here, region);
		const is = sharedParent(here, there, twin);
		if (was !== is) {
			moved.add(region.name);
			found.push({
				region: region.name,
				kind: 'nesting',
				what: `inside ${was || 'the page'} on main, inside ${is || 'the page'} here`,
				by: 0
			});
			continue;
		}
		groups.set(was, [...(groups.get(was) ?? []), region.name]);
	}

	for (const [parent, names] of groups) {
		const inMain = names.toSorted(inOrder(there));
		const inBranch = names.toSorted(inOrder(here));
		const stay = kept(inMain, inBranch);
		for (const name of inMain) {
			if (stay.has(name)) continue;
			moved.add(name);
			const was = inMain.indexOf(name);
			const is = inBranch.indexOf(name);
			found.push({
				region: name,
				kind: 'order',
				what: `${nth(was)} of ${inMain.length} on main, ${nth(is)} here`,
				by: Math.abs(is - was)
			});
		}
		const steady = inMain.filter((name) => stay.has(name));
		steady.forEach((name, at) => {
			const was = there.byName.get(name)!;
			const is = here.byName.get(name)!;
			const before = steady[at - 1];
			const beforeWas = before ? there.byName.get(before)!.box : undefined;
			const beforeIs = before ? here.byName.get(before)!.box : undefined;
			const frame = {
				beside: !!beforeWas && beforeWas.x + beforeWas.width <= was.box.x + TOUCH,
				below: !!beforeWas && beforeWas.y + beforeWas.height <= was.box.y + TOUCH
			};
			const a = edges(was.box, there.byName.get(parent)?.box, beforeWas, frame);
			const b = edges(is.box, here.byName.get(parent)?.box, beforeIs, frame);
			const off = EDGES.map((edge) => ({ edge, by: b[edge] - a[edge] })).filter(
				({ by }) => Math.abs(by) > TOLERANCE
			);
			if (!off.length) return;
			found.push({
				region: name,
				kind: 'box',
				what: off.map(({ edge, by }) => `${edge} ${signed(by)}`).join(', '),
				by: round(Math.max(...off.map(({ by }) => Math.abs(by))))
			});
		});
	}
	return found;
}

function path(from: Side, name: string) {
	const orders: number[] = [];
	for (
		let at = from.byName.get(name);
		at && orders.length <= from.byName.size;
		at = at.parent === null ? undefined : from.byName.get(at.parent)
	)
		orders.unshift(at.order);
	return orders;
}

function inOrder(from: Side) {
	return (a: string, b: string) => {
		const one = path(from, a);
		const other = path(from, b);
		const at = one.findIndex((order, depth) => order !== other[depth]);
		return at < 0 ? one.length - other.length : one[at] - (other[at] ?? -1);
	};
}

function invalid(allowance: Allowance) {
	if (!REASONS.includes(allowance.because)) return `because must be one of ${REASONS.join(', ')}`;
	if (!allowance.note?.trim()) return 'needs a note saying what is kept';
	if (allowance.because === RESPONSIVE) return null;
	if (!(Number(allowance.within) > TOLERANCE)) return `within must be a number above ${TOLERANCE}`;
	if (allowance.because === 'fix' && allowance.within! > FIX_CAP)
		return `a fix is capped at ${FIX_CAP}px per edge`;
	return null;
}

function covers(allowance: Allowance, run: Run, difference: Omit<Difference, keyof Place>) {
	if (allowance.screen !== run.screen) return false;
	const responsive = allowance.because === RESPONSIVE;
	if (responsive && run.width !== RESPONSIVE_WIDTH) return false;
	const owners = [difference.region];
	if (responsive)
		for (const regions of [run.main, run.branch]) {
			const from = side(regions);
			const region = from.byName.get(difference.region);
			if (region) owners.push(...ancestors(from, region));
		}
	if (!owners.includes(allowance.region)) return false;
	if (difference.kind !== 'box') return responsive;
	return allowance.within === undefined || difference.by <= allowance.within;
}

export function check(runs: Run[], allow: Allowance[]) {
	const found: Difference[] = [];
	const sound = allow.filter((allowance) => {
		const problem = invalid(allowance);
		if (problem)
			found.push({
				screen: allowance.screen,
				region: allowance.region,
				kind: 'allowance',
				what: problem,
				by: 0
			});
		return !problem;
	});
	const needed = new Set<Allowance>();
	for (const run of runs) {
		const { screen, width, scheme } = run;
		for (const difference of differences(run.main, run.branch)) {
			const excuses = sound.filter((allowance) => covers(allowance, run, difference));
			for (const allowance of excuses) needed.add(allowance);
			if (!excuses.length) found.push({ screen, width, scheme, ...difference });
		}
	}
	for (const allowance of sound) {
		if (needed.has(allowance)) continue;
		found.push({
			screen: allowance.screen,
			region: allowance.region,
			kind: 'allowance',
			what: `nothing needs this ${allowance.because} allowance, remove it`,
			by: 0
		});
	}
	return found;
}

export function describe(difference: Difference) {
	const at = difference.width ? `${difference.width} ${difference.scheme}` : 'allowance';
	return `${difference.screen}  ${at}  ${difference.region}  ${difference.kind}: ${difference.what}`;
}
