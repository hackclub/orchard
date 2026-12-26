import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Look } from './app';
import type { Scheme } from './preferences';

type Changes = Record<string, string | null>;
type Recorded = {
	chromium: string;
	schemes: Partial<Record<Scheme, { default: Look; others: Record<string, Changes> }>>;
};

const FILE = 'looks.generated.json';
const CLASSES = 'html classes';
const BUILT = fileURLToPath(new URL('../../.svelte-kit/output/client/_app', import.meta.url));

export function readRecorded(folder: string): Recorded {
	const file = join(folder, FILE);
	return existsSync(file)
		? (JSON.parse(readFileSync(file, 'utf8')) as Recorded)
		: { chromium: '', schemes: {} };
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
	const { schemes } = readRecorded(folder);
	mkdirSync(folder, { recursive: true });
	writeFileSync(
		join(folder, FILE),
		JSON.stringify({ chromium, schemes: { ...schemes, [scheme]: { default: base, others } } })
	);
}

function builtCode() {
	return readdirSync(BUILT, { recursive: true, encoding: 'utf8' })
		.filter((file) => /\.(css|js)$/.test(file))
		.map((file) => readFileSync(join(BUILT, file), 'utf8'))
		.join('\n');
}

function keepsClasses(was: string, now = '') {
	const has = now.split(' ');
	return was.split(' ').every((name) => has.includes(name));
}

export function drift(recorded: Recorded, scheme: Scheme, looks: Record<string, Look>): string[] {
	const main = recorded.schemes[scheme];
	if (!main) return [`nothing is recorded for ${scheme}`];
	const code = builtCode();
	const unused = (name: string) =>
		name.startsWith('--') && !new RegExp(`${name}(?![\\w-])`).test(code);
	const found: string[] = [];
	for (const [name, look] of Object.entries(looks)) {
		const changed = name === 'default' ? {} : main.others[name];
		if (!changed) {
			found.push(`${name}: not recorded`);
			continue;
		}
		for (const [variable, value] of Object.entries(apply(main.default, changed))) {
			const now = look[variable];
			if (now === value || (now === undefined && unused(variable))) continue;
			if (variable === CLASSES && keepsClasses(value, now)) continue;
			found.push(`${name}: ${variable} was ${value || 'empty'}, now ${now ?? 'missing'}`);
		}
	}
	for (const name of Object.keys(main.others)) {
		if (!looks[name]) found.push(`${name}: no longer checked`);
	}
	return found;
}
