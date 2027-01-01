export type Box = { x: number; y: number; width: number; height: number };
export type Region = {
	name: string;
	role: string;
	box: Box;
	parent: number | null;
	order: number;
};

export const WIDTHS = [1440, 1024] as const;
export const SCHEMES = ['light', 'dark'] as const;
export const TOLERANCE = 4;
export const FIX_CAP = 16;
export const SMALLEST = { width: 96, height: 32 };
export const SAME = 2;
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
export type Kind = 'missing' | 'extra' | 'nesting' | 'order' | 'arrangement' | 'box' | 'allowance';
export type Difference = Partial<Place> & {
	screen: string;
	region: string;
	kind: Kind;
	what: string;
	by: number;
};
export type Run = Place & { main: Region[]; branch: Region[] };

type Found = { path: string[]; kind: Kind; what: string; by: number };
type Edges = { left: number; top: number; right: number; bottom: number };

const EDGES = ['left', 'top', 'right', 'bottom'] as const;
const TOUCH = 0.5;
const PAGE = -1;
const SEPARATOR = ' > ';
const NAMED = 3;
const SAME_PLACE = 0.5;
const CLEAR = TOLERANCE * 3;

const edgesOf = ({ x, y, width, height }: Box): Edges => ({
	left: x,
	top: y,
	right: x + width,
	bottom: y + height
});

const near = (a: Box, b: Box, slack: number) => {
	const one = edgesOf(a);
	const other = edgesOf(b);
	return EDGES.every((edge) => Math.abs(one[edge] - other[edge]) <= slack);
};

function overlap(a: Box, b: Box) {
	const wide = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
	const tall = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
	if (wide <= 0 || tall <= 0) return 0;
	const both = wide * tall;
	return both / (a.width * a.height + b.width * b.height - both);
}

export function settle(regions: Region[]): Region[] {
	const kept = regions.map((region) => ({ ...region }));
	const gone = new Set<number>();
	const holder = (at: number) => {
		let up = kept[at].parent;
		while (up !== null && gone.has(up)) up = kept[up].parent;
		return up;
	};
	kept.forEach((region, at) => {
		const up = holder(at);
		if (up === null) return;
		const above = kept[up];
		if (region.role !== 'box' && above.role !== 'box') return;
		if (!near(region.box, above.box, SAME)) return;
		if (region.role !== 'box') {
			above.role = region.role;
			above.name = region.name;
		}
		gone.add(at);
	});
	const moved = new Map<number, number>();
	const orders = new Map<number, number>();
	const out: Region[] = [];
	kept.forEach((region, at) => {
		if (gone.has(at)) return;
		const up = holder(at);
		const parent = up === null ? null : moved.get(up)!;
		const order = orders.get(parent ?? PAGE) ?? 0;
		orders.set(parent ?? PAGE, order + 1);
		moved.set(at, out.length);
		out.push({ ...region, parent, order });
	});
	return out;
}

type Tree = { regions: Region[]; kids: Map<number, number[]> };

function tree(regions: Region[]): Tree {
	const kids = new Map<number, number[]>();
	regions.forEach((region, at) => {
		const key = region.parent ?? PAGE;
		kids.set(key, [...(kids.get(key) ?? []), at]);
	});
	return { regions, kids };
}

function byName(from: Tree, ids: number[]) {
	const names = new Map<string, number[]>();
	for (const id of ids) {
		const { name } = from.regions[id];
		names.set(name, [...(names.get(name) ?? []), id]);
	}
	return names;
}

function pairs(there: Tree, here: Tree) {
	const twin = new Map<number, number>();
	const back = new Map<number, number>();
	const pair = (a: number, b: number) => {
		twin.set(a, b);
		back.set(b, a);
	};
	const loose = (from: Tree, taken: Map<number, number>, under: number, deep: boolean) => {
		const ids: number[] = [];
		const walk = (at: number) => {
			for (const kid of from.kids.get(at) ?? []) {
				if (!taken.has(kid)) ids.push(kid);
				if (deep && !taken.has(kid)) walk(kid);
			}
		};
		walk(under);
		return ids;
	};
	const placed = (from: Tree, id: number, under: number) => {
		const { x, y, width, height } = from.regions[id].box;
		const origin = under === PAGE ? { x: 0, y: 0 } : from.regions[under].box;
		return { x: x - origin.x, y: y - origin.y, width, height };
	};
	const away = (a: Box, b: Box) => {
		const one = edgesOf(a);
		const other = edgesOf(b);
		return EDGES.reduce((sum, edge) => sum + Math.abs(one[edge] - other[edge]), 0);
	};
	const match = (mine: number[], theirs: number[], a = PAGE, b = PAGE) => {
		const names = byName(here, theirs);
		let made = 0;
		for (const [name, ids] of byName(there, mine)) {
			const others = names.get(name) ?? [];
			const close = ids
				.flatMap((id) =>
					others.map((other) => ({
						id,
						other,
						far: away(placed(there, id, a), placed(here, other, b))
					}))
				)
				.sort((one, two) => one.far - two.far || one.id - two.id || one.other - two.other);
			for (const { id, other } of close) {
				if (twin.has(id) || back.has(other)) continue;
				pair(id, other);
				made++;
			}
		}
		return made;
	};
	const all = (from: Tree) => from.regions.map((_, at) => at);
	const once = (from: Tree) =>
		new Map([...byName(from, all(from))].filter(([, ids]) => ids.length === 1));
	const single = once(here);
	for (const [name, [id]] of once(there)) if (single.has(name)) pair(id, single.get(name)![0]);

	const named = () => {
		for (let made = 1; made;) {
			made = 0;
			for (const deep of [false, true])
				for (let again = 1; again;) {
					again = 0;
					for (const [a, b] of [[PAGE, PAGE], ...twin])
						again += match(loose(there, twin, a, deep), loose(here, back, b, deep), a, b);
					made += again;
				}
			made += match(
				all(there).filter((id) => !twin.has(id)),
				all(here).filter((id) => !back.has(id))
			);
		}
	};
	const inPlace = () => {
		const close: { a: number; b: number; share: number }[] = [];
		for (const [a, b] of [[PAGE, PAGE], ...twin])
			for (const mine of loose(there, twin, a, true))
				for (const other of loose(here, back, b, true)) {
					if (there.regions[mine].role !== here.regions[other].role) continue;
					const share = overlap(placed(there, mine, a), placed(here, other, b));
					if (share >= SAME_PLACE) close.push({ a: mine, b: other, share });
				}
		close.sort((one, other) => other.share - one.share || one.a - other.a || one.b - other.b);
		let made = 0;
		for (const { a, b } of close) {
			if (twin.has(a) || back.has(b)) continue;
			pair(a, b);
			made++;
		}
		return made;
	};
	do named();
	while (inPlace());
	return { twin, back };
}

const pathOf = (from: Tree, id: number) => {
	const path: string[] = [];
	for (let at: number | null = id; at !== null; at = from.regions[at].parent)
		path.unshift(from.regions[at].name);
	return path;
};

const round = (value: number) => Math.round(value * 10) / 10;
const signed = (value: number) => `${value > 0 ? '+' : ''}${round(value)}px`;

function differences(mainRegions: Region[], branchRegions: Region[]) {
	const there = tree(settle(mainRegions));
	const here = tree(settle(branchRegions));
	const { twin, back } = pairs(there, here);
	const found: Found[] = [];

	const alone = (from: Tree, taken: Map<number, number>, kind: Kind, what: string) => {
		const reported = new Set<number>();
		from.regions.forEach((region, id) => {
			if (taken.has(id)) return;
			if (region.role === 'box') {
				const { width, height } = region.box;
				if (width < SMALLEST.width || height < SMALLEST.height) return;
				const around = [region.parent ?? PAGE, ...(from.kids.get(id) ?? [])].filter(
					(other) => other !== PAGE
				);
				if (around.some((other) => near(region.box, from.regions[other].box, SAME + TOLERANCE)))
					return;
			}
			reported.add(id);
			if (region.parent !== null && reported.has(region.parent)) return;
			found.push({ path: pathOf(from, id), kind, what, by: 0 });
		});
	};
	alone(there, twin, 'missing', 'only on main');
	alone(here, back, 'extra', 'only on this branch');

	const shared = (from: Tree, taken: Map<number, number>, id: number) => {
		let up = from.regions[id].parent;
		while (up !== null && !taken.has(up)) up = from.regions[up].parent;
		return up;
	};
	const title = (from: Tree, id: number | null) =>
		id === null ? 'the page' : from.regions[id].name;

	const groups = new Map<number, number[]>();
	for (const [a, b] of [...twin].toSorted(([one], [other]) => one - other)) {
		const was = shared(there, twin, a);
		const is = shared(here, back, b);
		if ((is === null ? null : back.get(is)!) !== was) {
			found.push({
				path: pathOf(there, a),
				kind: 'nesting',
				what: `inside ${title(there, was)} on main, inside ${title(here, is)} here`,
				by: 0
			});
			continue;
		}
		groups.set(was ?? PAGE, [...(groups.get(was ?? PAGE) ?? []), a]);
	}

	const boxOf = (id: number) => there.regions[id].box;
	const twinBox = (id: number) => here.regions[twin.get(id)!].box;
	type Side = 1 | -1 | 0 | null;
	type Relation = { x: Side; y: Side };
	const apart = (a: Box, b: Box, start: 'x' | 'y', size: 'width' | 'height'): Side => {
		const ahead = b[start] - (a[start] + a[size]);
		const behind = a[start] - (b[start] + b[size]);
		const gap = Math.max(ahead, behind);
		if (gap >= -TOLERANCE) return ahead >= behind ? 1 : -1;
		return gap < -CLEAR ? 0 : null;
	};
	const relation = (a: Box, b: Box): Relation => ({
		x: apart(a, b, 'x', 'width'),
		y: apart(a, b, 'y', 'height')
	});
	const shape = ({ x, y }: Relation) => {
		if (x === null || y === null || (!x && !y)) return null;
		if (x && y) return 'diagonal';
		return x ? 'beside' : 'stacked';
	};
	const words = ({ x, y }: Relation, turn: number) => {
		const down = y ? (y * turn > 0 ? 'above' : 'below') : '';
		const across = x ? (x * turn > 0 ? 'left of' : 'right of') : '';
		if (down && across) return `${down} and ${across}`;
		return down || 'beside';
	};
	const sideways = ({ x, y }: Relation, turn: number) =>
		x && !y ? (x * turn > 0 ? 'left of' : 'right of') : words({ x, y }, turn);

	const accounted = new Map<number, Edges>();
	const shift = (id: number): Edges => {
		const was = edgesOf(boxOf(id));
		const is = edgesOf(twinBox(id));
		return {
			left: is.left - was.left,
			top: is.top - was.top,
			right: is.right - was.right,
			bottom: is.bottom - was.bottom
		};
	};

	for (const [parent, ids] of [...groups].toSorted(([one], [other]) => one - other)) {
		type Flip = {
			a: number;
			b: number;
			kind: 'order' | 'arrangement';
			was: Relation;
			is: Relation;
		};
		let flips: Flip[] = [];
		for (let i = 0; i < ids.length; i++)
			for (let j = i + 1; j < ids.length; j++) {
				const [a, b] = [ids[i], ids[j]];
				const was = relation(boxOf(a), boxOf(b));
				const is = relation(twinBox(a), twinBox(b));
				const [before, after] = [shape(was), shape(is)];
				if (before && after && before !== after) flips.push({ a, b, kind: 'arrangement', was, is });
				else if ((was.x && is.x && was.x !== is.x) || (was.y && is.y && was.y !== is.y))
					flips.push({ a, b, kind: 'order', was, is });
			}
		const moved = new Set<number>();
		while (flips.length) {
			const counts = new Map<number, number>();
			for (const { a, b } of flips)
				for (const id of [a, b]) counts.set(id, (counts.get(id) ?? 0) + 1);
			const most = Math.max(...counts.values());
			const id = Math.min(...[...counts].filter(([, count]) => count === most).map(([one]) => one));
			const mine = flips.filter(({ a, b }) => a === id || b === id);
			flips = flips.filter((flip) => !mine.includes(flip));
			moved.add(id);
			const [first] = mine;
			const turn = first.b === id ? -1 : 1;
			const tell = first.kind === 'order' ? sideways : words;
			const was = tell(first.was, turn);
			const is = tell(first.is, turn);
			const others = mine.map(({ a, b }) => there.regions[a === id ? b : a].name);
			const more = others.length > NAMED ? ` and ${others.length - NAMED} more` : '';
			found.push({
				path: pathOf(there, id),
				kind: mine.some(({ kind }) => kind === 'arrangement') ? 'arrangement' : 'order',
				what: `${was} ${others.slice(0, NAMED).join(', ')}${more} on main, ${is} here`,
				by: 0
			});
		}

		const steady = ids.filter((id) => !moved.has(id));
		const known = (id: number) => accounted.get(id) ?? shift(id);
		const done: number[] = [];
		const end = (box: Box, along: 'x' | 'y') =>
			box[along] + (along === 'x' ? box.width : box.height);
		steady.forEach((id) => {
			const box = boxOf(id);
			const from = (along: 'x' | 'y', near: 'right' | 'bottom', far: 'left' | 'top') => {
				const cross = along === 'x' ? 'y' : 'x';
				const before = done.filter((other) => {
					const one = boxOf(other);
					const shared =
						Math.min(end(one, cross), end(box, cross)) - Math.max(one[cross], box[cross]);
					return end(one, along) <= box[along] + TOUCH && shared > TOUCH;
				});
				const nearest = Math.max(...before.map((other) => end(boxOf(other), along)));
				const held = before
					.filter((other) => end(boxOf(other), along) >= nearest - TOUCH)
					.map((other) => ({ moved: shift(other)[near], explained: known(other)[near] }));
				if (!held.length)
					held.push(
						parent === PAGE
							? { moved: 0, explained: 0 }
							: { moved: shift(parent)[far], explained: known(parent)[far] }
					);
				const mine = shift(id)[far];
				return held.reduce((best, next) =>
					Math.abs(mine - next.moved) < Math.abs(mine - best.moved) ? next : best
				);
			};
			const across = from('x', 'right', 'left');
			const down = from('y', 'bottom', 'top');
			done.push(id);
			const moves = shift(id);
			const explained = { ...moves };
			const parts: string[] = [];
			let by = 0;
			for (const edge of EDGES) {
				const origin = edge === 'left' || edge === 'right' ? across : down;
				const local = moves[edge] - origin.moved;
				const plain = Math.abs(local) > TOLERANCE;
				if (plain) {
					parts.push(`${edge} ${signed(local)}`);
					by = Math.max(by, Math.abs(local));
					continue;
				}
				const adrift = moves[edge] - origin.explained;
				if (Math.abs(adrift) > TOLERANCE) {
					parts.push(`${edge} ${signed(adrift)} from its place on main's page`);
					by = Math.max(by, Math.abs(adrift));
					continue;
				}
				explained[edge] = origin.explained;
			}
			accounted.set(id, explained);
			if (parts.length)
				found.push({ path: pathOf(there, id), kind: 'box', what: parts.join(', '), by: round(by) });
		});
	}
	return found;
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

const names = (path: string[], region: string) => {
	const whole = path.join(SEPARATOR);
	return whole === region || whole.endsWith(`${SEPARATOR}${region}`);
};

function covers(allowance: Allowance, run: Run, difference: Found) {
	if (allowance.screen !== run.screen) return false;
	const responsive = allowance.because === RESPONSIVE;
	if (responsive && run.width !== RESPONSIVE_WIDTH) return false;
	const owners = responsive
		? difference.path.map((_, at) => difference.path.slice(0, at + 1))
		: [difference.path];
	if (!owners.some((path) => names(path, allowance.region))) return false;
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
		for (const { path, ...difference } of differences(run.main, run.branch)) {
			const excuses = sound.filter((allowance) => covers(allowance, run, { path, ...difference }));
			for (const allowance of excuses) needed.add(allowance);
			if (!excuses.length)
				found.push({ screen, width, scheme, region: path.join(SEPARATOR), ...difference });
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
