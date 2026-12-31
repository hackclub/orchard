import { globSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import {
	COUNT_KEYS,
	FRONTEND_ROOT,
	REPO_ROOT,
	STYLE_KEYS,
	countLegacyTokens,
	rawStyles,
	scanPaths,
	scanStyles
} from './design-scan.mjs';

const DEFAULT_PATHS = ['apps/frontend/src', 'packages/graft-ui'];
const GENERATED = 'packages/graft-ui/src/';
const OUTSIDE_STYLES = 'packages/graft-ui/';
const KEYS = [...COUNT_KEYS, 'unknownTokens', ...STYLE_KEYS];
const HELP = {
	hexColors: 'use a color token from packages/ui/src/tokens',
	legacyTokens: 'use the library token with the same meaning',
	legacyClasses: 'use a component from @orchardlabs/ui',
	statusTextFills: 'fill with --status-*-solid and put --on-solid text on it',
	rawControls: 'use Button, IconButton, Input, Select, Textarea or Checkbox from @orchardlabs/ui',
	unknownTokens:
		'use a library token, or document the token in apps/frontend/design-app-tokens.json',
	rawRadii:
		'controls: var(--radius-control) with corner-shape: var(--corner-capsule). icon boxes: --radius-tile. cards, alerts, code and other boxes with several lines: calc(var(--radius-card) * var(--corner-scale)) with corner-shape: var(--corner). ends: --radius-pill',
	rawSpacing: 'use a gap token such as --gap-related, --card-pad or --space-4',
	rawSizes: 'use --control-sm, --control-md, --control-lg or a --row-* height',
	rawDurations: 'use a spring with its duration, or a fade such as --fade-color with --curve-out',
	rawType:
		'use --text-*, --wt-* or --weight-* and --track-*, or a class such as text-body and font-semibold'
};

const { values, positionals } = parseArgs({
	allowPositionals: true,
	options: {
		update: { type: 'boolean', default: false },
		baseline: { type: 'string', default: join(FRONTEND_ROOT, 'design-baseline.json') }
	}
});
const baselinePath = resolve(values.baseline);

const CODE = /'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`|\/\/.*|\/\*[\s\S]*?\*\//g;
const withoutCodeComments = (source) =>
	source.replace(CODE, (match) => (match.startsWith('/*') ? '' : match));
const withoutComments = (source, file) =>
	file.endsWith('.css')
		? withoutCodeComments(source)
		: source
				.replace(/<!--[\s\S]*?-->/g, '')
				.replace(/<(script|style)\b[\s\S]*?<\/\1>/g, withoutCodeComments);
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));

const libraryTokens = new Set(
	globSync('packages/ui/src/tokens/*.css', { cwd: REPO_ROOT }).flatMap((file) =>
		[
			...withoutComments(readFileSync(join(REPO_ROOT, file), 'utf8'), file).matchAll(
				/(--[\w-]+)\s*:/g
			)
		].map(([, name]) => name)
	)
);
const appTokens = readJson(join(FRONTEND_ROOT, 'design-app-tokens.json'));

const isLegacy = (name) => countLegacyTokens(`var(${name})`) > 0;

function unknownTokens(source, file) {
	return [...withoutComments(source, file).matchAll(/\(\s*(?:[a-z-]+:)?(--[\w-]+)(?![\w-]|\$?\{)/g)]
		.map(([, name]) => name)
		.filter((name) => !libraryTokens.has(name) && !(name in appTokens) && !isLegacy(name));
}

const paths = positionals.length ? positionals : DEFAULT_PATHS;
const scopes = paths.map((path) => relative(REPO_ROOT, resolve(REPO_ROOT, path)));
const scanned = (file) =>
	scopes.some((scope) => !scope || file === scope || file.startsWith(`${scope}/`));
const perFile = {};
for (const [file, counts] of Object.entries(
	scanPaths(paths, { extensions: ['.svelte', '.css'] })
).sort(([a], [b]) => (a < b ? -1 : 1))) {
	if (file.startsWith(GENERATED)) continue;
	const source = readFileSync(join(REPO_ROOT, file), 'utf8');
	const unknown = unknownTokens(source, file);
	const styled = !file.startsWith(OUTSIDE_STYLES);
	const found = {
		...counts,
		unknownTokens: unknown.length,
		...(styled ? scanStyles(source, file) : {})
	};
	const debt = Object.fromEntries(KEYS.filter((key) => found[key]).map((key) => [key, found[key]]));
	if (Object.keys(debt).length) {
		perFile[file] = {
			debt,
			unknown: [...new Set(unknown)],
			raw: styled ? rawStyles(source, file) : []
		};
	}
}

const total = (debts, key) => debts.reduce((sum, debt) => sum + (debt?.[key] ?? 0), 0);
const debts = Object.values(perFile).map(({ debt }) => debt);

if (values.update) {
	const untouched = positionals.length
		? Object.entries(readJson(baselinePath)).filter(([file]) => !scanned(file))
		: [];
	const next = Object.fromEntries(
		[...untouched, ...Object.entries(perFile).map(([file, { debt }]) => [file, debt])].sort(
			([a], [b]) => (a < b ? -1 : 1)
		)
	);
	writeFileSync(baselinePath, `${JSON.stringify(next, null, '\t')}\n`);
	for (const key of KEYS) console.log(`${key}: ${total(debts, key)}`);
	process.exit(0);
}

const baseline = Object.fromEntries(
	Object.entries(readJson(baselinePath)).filter(([file]) => scanned(file))
);
let failed = false;
let improved = false;

for (const key of KEYS) {
	const over = Object.entries(perFile).filter(
		([file, { debt }]) => (debt[key] ?? 0) > (baseline[file]?.[key] ?? 0)
	);
	const now = total(debts, key);
	if (!over.length) {
		console.log(`✓ ${key}: ${now}`);
		if (now < total(Object.values(baseline), key)) improved = true;
		continue;
	}
	failed = true;
	console.error(`✗ ${key}: ${HELP[key]}`);
	for (const [file, { debt, unknown, raw }] of over) {
		const names =
			key === 'unknownTokens'
				? ` ${unknown.join(' ')}`
				: raw
						.filter((found) => found.key === key)
						.map(({ prop, value }) => `\n        ${prop}: ${value.replace(/\s+/g, ' ')}`)
						.join('');
		console.error(`    ${file}: ${debt[key]}, allowed ${baseline[file]?.[key] ?? 0}${names}`);
	}
}

if (failed) {
	console.error('\ndesign check failed. See packages/ui/AGENTS.md and apps/frontend/DESIGN.md.');
	process.exit(1);
}
if (improved) console.log('\nbaseline can be tightened: pnpm check:design --update');
