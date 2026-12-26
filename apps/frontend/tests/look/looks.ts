import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Look } from './app';
import { DROPPED } from './dropped';
import type { Scheme } from './preferences';

type Changes = Record<string, string | null>;
type Recorded = { chromium: string; default: Look; others: Record<string, Changes> };

const file = (folder: string, scheme: Scheme) => join(folder, `looks-${scheme}.generated.json`);
const CLASSES = 'html classes';
const dropped = new Set<string>(DROPPED);

export function readRecorded(folder: string, scheme: Scheme): Recorded | undefined {
	const from = file(folder, scheme);
	return existsSync(from) ? (JSON.parse(readFileSync(from, 'utf8')) as Recorded) : undefined;
}

function changes(from: Look, to: Look): Changes {
	const names = new Set([...Object.keys(from), ...Object.keys(to)]);
	return Object.fromEntries(
		[...names].filter((name) => from[name] !== to[name]).map((name) => [name, to[name] ?? null])
	);
}

function apply(from: Look, changed: Changes): Look {
	return Object.fromEntries(
		Object.entries({ ...from, ...changed }).filter(
			(entry): entry is [string, string] => entry[1] !== null
		)
	);
}

export function recordLooks(
	folder: string,
	chromium: string,
	scheme: Scheme,
	looks: Record<string, Look>
) {
	const { default: base, ...rest } = looks;
	const others = Object.fromEntries(
		Object.entries(rest).map(([name, look]) => [name, changes(base, look)])
	);
	mkdirSync(folder, { recursive: true });
	writeFileSync(file(folder, scheme), JSON.stringify({ chromium, default: base, others }));
}

function keepsClasses(was: string, now = '') {
	const has = now.split(' ');
	return was.split(' ').every((name) => has.includes(name));
}

export function drift(main: Recorded | undefined, looks: Record<string, Look>): string[] {
	if (!main) return ['nothing is recorded'];
	const found: string[] = [];
	for (const [name, look] of Object.entries(looks)) {
		for (const variable of DROPPED) {
			if (variable in look) found.push(`${name}: ${variable} is listed as dropped but still there`);
		}
		const changed = name === 'default' ? {} : main.others[name];
		if (!changed) {
			found.push(`${name}: not recorded`);
			continue;
		}
		for (const [variable, value] of Object.entries(apply(main.default, changed))) {
			const now = look[variable];
			if (now === value || (now === undefined && dropped.has(variable))) continue;
			if (variable === CLASSES && keepsClasses(value, now)) continue;
			found.push(`${name}: ${variable} was ${value || 'empty'}, now ${now ?? 'missing'}`);
		}
	}
	for (const name of Object.keys(main.others)) {
		if (!looks[name]) found.push(`${name}: no longer checked`);
	}
	return found;
}
