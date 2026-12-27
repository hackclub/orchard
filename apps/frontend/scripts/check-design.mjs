import { globSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import {
	COUNT_KEYS,
	FRONTEND_ROOT,
	REPO_ROOT,
	countLegacyTokens,
	scanPaths
} from './design-scan.mjs';

const DEFAULT_PATHS = ['apps/frontend/src', 'packages/graft-ui'];
const GENERATED = 'packages/graft-ui/src/';
const KEYS = [...COUNT_KEYS, 'unknownTokens'];
const HELP = {
	hexColors: 'use a color token from packages/ui/src/tokens',
	legacyTokens: 'use the library token with the same meaning',
	legacyClasses: 'use a component from @orchardlabs/ui',
	statusTextFills: 'fill with --status-*-solid and put --on-solid text on it',
	rawControls: 'use Button, IconButton, Input, Select, Textarea or Checkbox from @orchardlabs/ui',
	unknownTokens:
		'use a library token, or document the token in apps/frontend/design-app-tokens.json'
};

const { values, positionals } = parseArgs({
	allowPositionals: true,
	options: {
		update: { type: 'boolean', default: false },
		baseline: { type: 'string', default: join(FRONTEND_ROOT, 'design-baseline.json') }
	}
});
const baselinePath = resolve(values.baseline);

const withoutComments = (source) =>
	source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '');
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));

const libraryTokens = new Set(
	globSync('packages/ui/src/tokens/*.css', { cwd: REPO_ROOT }).flatMap((file) =>
		[
			...withoutComments(readFileSync(join(REPO_ROOT, file), 'utf8')).matchAll(/(--[\w-]+)\s*:/g)
		].map(([, name]) => name)
	)
);
const appTokens = readJson(join(FRONTEND_ROOT, 'design-app-tokens.json'));

const isLegacy = (name) => countLegacyTokens(`var(${name})`) > 0;

function unknownTokens(source) {
	const content = withoutComments(source);
	const local = new Set(
		[...content.matchAll(/(--[\w-]+)(?=\s*[:=]|['"`])/g)].map(([, name]) => name)
	);
	return [...content.matchAll(/\(\s*(--[\w-]+)(?![\w-]|\$?\{)/g)]
		.map(([, name]) => name)
		.filter(
			(name) =>
				!libraryTokens.has(name) && !(name in appTokens) && !local.has(name) && !isLegacy(name)
		);
}

const paths = positionals.length ? positionals : DEFAULT_PATHS;
const perFile = {};
for (const [file, counts] of Object.entries(
	scanPaths(paths, { extensions: ['.svelte', '.css'] })
).sort(([a], [b]) => (a < b ? -1 : 1))) {
	if (file.startsWith(GENERATED)) continue;
	const unknown = unknownTokens(readFileSync(join(REPO_ROOT, file), 'utf8'));
	const found = { ...counts, unknownTokens: unknown.length };
	const debt = Object.fromEntries(KEYS.filter((key) => found[key]).map((key) => [key, found[key]]));
	if (Object.keys(debt).length) perFile[file] = { debt, unknown: [...new Set(unknown)] };
}

const total = (debts, key) => debts.reduce((sum, debt) => sum + (debt?.[key] ?? 0), 0);
const debts = Object.values(perFile).map(({ debt }) => debt);

if (values.update) {
	const next = Object.fromEntries(Object.entries(perFile).map(([file, { debt }]) => [file, debt]));
	writeFileSync(baselinePath, `${JSON.stringify(next, null, '\t')}\n`);
	for (const key of KEYS) console.log(`${key}: ${total(debts, key)}`);
	process.exit(0);
}

const baseline = readJson(baselinePath);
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
	for (const [file, { debt, unknown }] of over) {
		const names = key === 'unknownTokens' ? ` ${unknown.join(' ')}` : '';
		console.error(`    ${file}: ${debt[key]}, allowed ${baseline[file]?.[key] ?? 0}${names}`);
	}
}

if (failed) {
	console.error('\ndesign check failed. See packages/ui/AGENTS.md and apps/frontend/DESIGN.md.');
	process.exit(1);
}
if (improved) console.log('\nbaseline can be tightened: pnpm check:design --update');
