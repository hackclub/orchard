import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { parseRules } from '../../../../../packages/ui/test/css';
import { PALETTES, VAR, type Vars } from '../../../tests/look/shell-colours';
import { PREFERENCES, SCHEMES, type Scheme } from '../../../tests/look/preferences';
import { REPO_ROOT } from '../../../scripts/design-scan.mjs';
import { composePalette, type SimpleThemeColors } from '../theme/generate';
import { LEGACY_THEMES } from '../theme/legacy';
import { generateScales } from '../theme/scales';
import { DEFAULT_PRESET_ID, PALETTE_PRESETS, sanitizeSpec, type ThemeSpec } from '../theme/spec';

type Recorded = { default: Vars; others: Record<string, Record<string, string | null>> };

const FRONTEND = join(REPO_ROOT, 'apps/frontend');
const LATE = '!late';
const read = (path: string) => readFileSync(path, 'utf8');

export function resolve(value: string, vars: Vars, seen: string[] = []): string {
	return value.replace(VAR, (whole, name: string, fallback?: string) => {
		if (!seen.includes(name) && vars[name] !== undefined) {
			return resolve(vars[name], vars, [...seen, name]);
		}
		return fallback === undefined ? whole : resolve(fallback.trim(), vars, seen);
	});
}

function withImports(path: string): string {
	return read(path).replace(/@import '([^']+)';/g, (_, from: string) => {
		if (from === '@orchardlabs/ui/tokens.css') {
			return withImports(join(REPO_ROOT, 'packages/ui/src/tokens/index.css'));
		}
		if (from.startsWith('@orchardlabs/ui/components/')) {
			return withImports(join(REPO_ROOT, 'packages/ui/src', from.slice('@orchardlabs/ui/'.length)));
		}
		return from.startsWith('.') ? withImports(join(dirname(path), from)) : '';
	});
}

export const RULES = parseRules(
	withImports(join(FRONTEND, 'src/app.css')).replaceAll('!important', LATE)
);

const declared = (selector: string): Vars =>
	Object.assign(
		{},
		...RULES.filter((rule) => rule.selector === selector).map((rule) => rule.decls)
	);

const palettes = Object.fromEntries(PALETTES.map((name) => [name, declared(`.${name}`)]));

export const MAPPED = [...new Set(PALETTES.flatMap((name) => Object.keys(palettes[name])))];
const LIBRARY = Object.keys(palettes['library-palette']);
const TRACKED = [
	...new Set([
		...MAPPED,
		...LIBRARY.map((name) => name.replace('--', '--library-')),
		...PALETTES.flatMap((name) =>
			Object.values(palettes[name]).flatMap((value) => value.match(/--[\w-]+/g) ?? [])
		)
	])
];

const themeNames = [
	...read(join(FRONTEND, 'src/lib/stores/theme.ts')).matchAll(/\['(--[\w-]+)', '(\w+)'\]/g)
].map(([, name, key]) => [name, key]);

function theme(storage: Record<string, string>, scheme: Scheme) {
	const legacy = LEGACY_THEMES.find(({ id }) => id === storage['active-theme-id']);
	if (legacy) return { spec: legacy.spec, pins: legacy.colours, scheme: legacy.mode };
	const stored = JSON.parse(storage['orchard-theme'] ?? '{}') as {
		spec?: ThemeSpec;
		overrides?: Partial<SimpleThemeColors>;
	};
	const orchard = PALETTE_PRESETS.find(({ id }) => id === DEFAULT_PRESET_ID)!;
	return {
		spec: sanitizeSpec(stored.spec ?? orchard.spec),
		pins: stored.overrides ?? {},
		scheme
	};
}

function rootVars(storage: Record<string, string>, system: Scheme): Vars {
	const { spec, pins, scheme } = theme(storage, system);
	const palette = composePalette(spec, scheme, pins);
	const dark = scheme === 'dark';
	const high = storage['contrast-level'] === 'high';
	const sheets = [
		declared(':root'),
		high ? declared('html.contrast-high') : {},
		dark ? declared(':root.dark') : {},
		dark && high ? declared('html.dark.contrast-high') : {}
	];
	const vars: Vars = Object.assign({}, ...sheets);
	for (const [name, key] of themeNames) {
		vars[name] = palette.colors[key as keyof typeof palette.colors];
	}
	Object.assign(vars, generateScales(spec, scheme, palette));
	for (const sheet of sheets) {
		for (const [name, value] of Object.entries(sheet)) {
			if (value.endsWith(LATE)) vars[name] = value.slice(0, -LATE.length).trim();
		}
	}
	return Object.fromEntries(TRACKED.map((name) => [name, resolve(vars[name] ?? '', vars)]));
}

export const LOOKS = SCHEMES.flatMap((scheme) => {
	const recorded = JSON.parse(
		read(join(FRONTEND, `tests/look/baseline/looks-${scheme}.generated.json`))
	) as Recorded;
	return Object.entries(PREFERENCES).map(([name, storage]) => {
		const main = { ...recorded.default, ...recorded.others[name] } as Vars;
		for (const kept of LIBRARY) main[kept.replace('--', '--library-')] ??= main[kept];
		return { name: `${scheme}, ${name}`, main, now: { ...main, ...rootVars(storage, scheme) } };
	});
});

export type Look = (typeof LOOKS)[number];

export function inside(names: string[], root: Vars): Vars {
	return names.reduce((vars, name) => {
		const set = Object.entries(palettes[name]).map(([key, value]) => [key, resolve(value, vars)]);
		return { ...vars, ...Object.fromEntries(set) };
	}, root);
}
