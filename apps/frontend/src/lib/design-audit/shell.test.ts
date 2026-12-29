import { test } from 'node:test';
import assert from 'node:assert/strict';
import { globSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import {
	COUNT_KEYS,
	REPO_ROOT,
	countHex,
	countLegacyTokens,
	scanPaths,
	scanSource
} from '../../../scripts/design-scan.mjs';
import {
	LIBRARY_COLOURS,
	LIBRARY_RULES,
	LOOKS,
	RULES,
	appRules,
	resolve,
	type Look
} from './shell-colours';
import {
	VAR,
	record,
	shellFiles,
	sourcesOf,
	type Colours
} from '../../../tests/look/shell-colours';
import { COMPARES, PAUSED } from '../../../tests/look/compare';

const ROUTES = 'apps/frontend/src/routes';
const COMPONENTS = 'apps/frontend/src/lib/components';
const HOME_CSS = `${ROUTES}/home-page.css`;
const OTHER_AREAS = new Set(['Toast.svelte', 'ConfirmModal.svelte']);

const OWNED = [
	`${ROUTES}/+layout.svelte`,
	`${ROUTES}/+page.svelte`,
	`${ROUTES}/+error.svelte`,
	`${ROUTES}/[orgSlug=orgSlug]/+layout.svelte`,
	`${ROUTES}/[orgSlug=orgSlug]/+page.svelte`,
	...['patterns', 'org-dashboard', 'anomalies', 'telemetry', 'icons'].map(
		(dir) => `${COMPONENTS}/${dir}`
	),
	...readdirSync(join(REPO_ROOT, COMPONENTS))
		.filter((file) => file.endsWith('.svelte') && !OTHER_AREAS.has(file))
		.map((file) => `${COMPONENTS}/${file}`)
];

type Kept = Record<string, { count: number; reason: string }>;

const NO_FIELD_TOKENS = 'old names, most of which app.css now points at library tokens';
const OWN_SHAPE =
	'library Button always draws its own height, radius, fill and press scale, and this control is drawn differently';
const BARE_FIELD = 'library Input always draws a bordered field, and this one is drawn bare';
const UNRENDERED = 'nothing renders this file, and library Button and Input would change its look';

const KEPT_HEX: Kept = {
	'DeploymentMetrics.svelte': {
		count: 3,
		reason: 'chart lines and the marker text have no library colour with the same value'
	},
	'DonutChart.svelte': {
		count: 10,
		reason: 'library hues lighten in dark where these slices do not'
	},
	'ErrorPage.svelte': { count: 1, reason: 'the indigo glow has no library colour' },
	'InvitationWelcome.svelte': { count: 2, reason: 'the GitHub tile has no library brand colour' },
	'NewResourceModal.svelte': {
		count: 8,
		reason:
			'brand marks have no library colour, and library hues lighten in dark where these do not'
	}
};

const KEPT_TOKENS: Kept = {
	'DatabaseProvisioning.svelte': { count: 21, reason: NO_FIELD_TOKENS },
	'ErrorPage.svelte': { count: 1, reason: NO_FIELD_TOKENS },
	'InvitationWelcome.svelte': { count: 4, reason: NO_FIELD_TOKENS },
	'OnboardingModal.svelte': { count: 4, reason: NO_FIELD_TOKENS }
};

const KEPT_RAW: Kept = {
	[`${ROUTES}/+page.svelte`]: { count: 1, reason: BARE_FIELD },
	'patterns/ProjectGroup.svelte': { count: 2, reason: OWN_SHAPE },
	'telemetry/TelemetryPrompt.svelte': { count: 1, reason: `text link: ${OWN_SHAPE}` },
	'CliModal.svelte': { count: 1, reason: OWN_SHAPE },
	'DatabaseProvisioning.svelte': { count: 3, reason: `panel header rows: ${OWN_SHAPE}` },
	'DeploymentMetrics.svelte': { count: 8, reason: UNRENDERED },
	'InvitationWelcome.svelte': { count: 5, reason: `steps and back links: ${OWN_SHAPE}` },
	'NewResourceModal.svelte': {
		count: 5,
		reason: `picker cards and a bare search field: ${OWN_SHAPE}`
	},
	'PodTerminal.svelte': { count: 1, reason: `terminal overlay: ${OWN_SHAPE}` },
	'TerminalSettings.svelte': { count: 3, reason: OWN_SHAPE }
};

const KEPT: Record<string, Kept> = {
	hexColors: KEPT_HEX,
	legacyTokens: KEPT_TOKENS,
	legacyClasses: {},
	statusTextFills: {},
	rawControls: KEPT_RAW
};

const KEPT_WRAPPERS: Kept = {
	Avatar: { count: 4, reason: 'library Avatar has no blob face for people without a picture' },
	SeriesTable: {
		count: 1,
		reason:
			'MetricPanel lists findings in a column and highlights a row, which the library table does not'
	},
	TimeChart: {
		count: 1,
		reason:
			'MetricPanel explains its chart in a tooltip and jumps to a finding, which the library panel does not'
	}
};

const KEPT_HOME_CSS = {
	hexColors: 6,
	legacyTokens: 6,
	reason: `stat tile hues lighten in dark in the library, and ${NO_FIELD_TOKENS}`
};

const scanned = scanPaths(OWNED);
const ACCEPTED = 'apps/frontend/tests/look/baseline/shell-colours.generated.json';

for (const key of COUNT_KEYS) {
	test(`the shell has no ${key} beyond the listed ones`, () => {
		const found = Object.fromEntries(
			Object.entries(scanned)
				.filter(([, counts]) => counts[key] > 0)
				.map(([file, counts]) => [file.replace(`${COMPONENTS}/`, ''), counts[key]])
		);
		const listed = Object.fromEntries(
			Object.entries(KEPT[key]).map(([file, { count }]) => [file, count])
		);
		assert.deepEqual(found, listed);
	});
}

test('the home page styles have no hex or legacy tokens beyond the listed ones', () => {
	const css = readFileSync(join(REPO_ROOT, HOME_CSS), 'utf8');
	assert.deepEqual(
		{ hexColors: countHex(css), legacyTokens: countLegacyTokens(css) },
		{ hexColors: KEPT_HOME_CSS.hexColors, legacyTokens: KEPT_HOME_CSS.legacyTokens }
	);
});

test('the shell takes every component the library has from the library', () => {
	const exported = new Set(
		globSync('packages/ui/src/components/*/index.ts', { cwd: REPO_ROOT }).flatMap((file) =>
			[...readFileSync(join(REPO_ROOT, file), 'utf8').matchAll(/default as (\w+)/g)].map(
				(match) => match[1]
			)
		)
	);
	const renamed = ['Modal', 'ModalIntro', 'PopoverPanel', 'SectionCard'];
	const local: Record<string, number> = {};
	for (const file of Object.keys(scanned)) {
		const source = readFileSync(join(REPO_ROOT, file), 'utf8');
		const names = [
			...[...source.matchAll(/import \{([^}]*)\} from '\$lib\/components\/ui'/g)].flatMap((match) =>
				match[1].split(',').map((name) => name.trim())
			),
			...[...source.matchAll(/from '\$lib\/components\/ui\/(\w+)\.svelte'/g)].map(
				(match) => match[1]
			)
		];
		for (const name of names) {
			if (exported.has(name) || renamed.includes(name)) local[name] = (local[name] ?? 0) + 1;
		}
	}
	assert.ok(exported.has('CommandPalette'));
	assert.deepEqual(
		local,
		Object.fromEntries(Object.entries(KEPT_WRAPPERS).map(([name, { count }]) => [name, count]))
	);
});

test('every listed exception says why it stays', () => {
	assert.ok(KEPT_HOME_CSS.reason.length > 20);
	for (const list of [...Object.values(KEPT), KEPT_WRAPPERS]) {
		for (const [file, { reason }] of Object.entries(list)) assert.ok(reason.length > 20, file);
	}
});

test('the scan covers the whole shell and still catches old markup', () => {
	assert.ok(Object.keys(scanned).length > 50);
	const old = `<button class="btn btn-primary">New</button>
<style>
	.a { color: var(--center-channel-color); border-color: #ff0000; background: var(--status-error); }
</style>`;
	const counts = scanSource(old, `${COMPONENTS}/Old.svelte`);
	for (const key of COUNT_KEYS) assert.ok(counts[key] > 0, key);
});

const accepted = JSON.parse(readFileSync(join(REPO_ROOT, ACCEPTED), 'utf8')) as Record<
	string,
	Colours
>;
const current = Object.fromEntries(shellFiles().map((file) => [file, record(...sourcesOf(file))]));
const used = [
	...new Set(
		Object.values(current).flatMap(({ styles, markup }) => [
			...Object.values(styles),
			...markup.map((name) => `var(${name})`)
		])
	)
];

function differences(look: Look) {
	return used.flatMap((value) => {
		const before = resolve(value, look.accepted);
		const after = resolve(value, look.now);
		return before === after ? [] : [`${value}: ${before} -> ${after}`];
	});
}

test('every colour the shell uses is the one last accepted', () => {
	if (COMPARES) assert.deepEqual(current, accepted);
	assert.ok(used.length > 200);
});

for (const look of LOOKS) {
	test(`every colour in the shell keeps its value: ${look.name}`, { skip: PAUSED }, () => {
		assert.deepEqual(differences(look), []);
	});
}

const libraryParts = globSync('packages/ui/src/components/**/*.svelte', { cwd: REPO_ROOT })
	.map((file) => ({ name: basename(file, '.svelte'), file }))
	.filter(({ name }) =>
		shellFiles().some((file) => new RegExp(`<${name}\\b`).test(sourcesOf(file)[0]))
	)
	.map(({ name, file }) => {
		const source = readFileSync(join(REPO_ROOT, file), 'utf8');
		const drawn = new Set([...source.matchAll(VAR)].map(([, token]) => token));
		return { name, tokens: LIBRARY_COLOURS.filter((token) => drawn.has(token)) };
	});

test('library parts inside the shell keep the library colours last accepted', () => {
	assert.ok(libraryParts.length > 20);
	const changed = LOOKS.flatMap(({ accepted, now }) =>
		libraryParts.flatMap(({ name, tokens }) =>
			tokens
				.filter((token) => now[token] !== accepted[token])
				.map((token) => `${name} ${token}: ${accepted[token]} -> ${now[token]}`)
		)
	);
	if (COMPARES) assert.deepEqual([...new Set(changed)], []);
});

const APP_HOMES = [
	...['', '.dark', '.contrast-high', '.dark.contrast-high'].flatMap((mode) => [
		`:root${mode}`,
		`html${mode}`
	]),
	'html:root.reduce-transparency',
	'[data-scheme]',
	"[data-scheme='light']",
	"[data-scheme='dark']"
];
const TOKEN_HOMES = [
	'html:root',
	'html:root.dark',
	'html:root:root',
	...['html.contrast-high', 'html:root', 'html:root:root'].map((mode) => `${mode} [data-scheme]`),
	...['html.contrast-high', 'html:root'].map((mode) => `${mode} [data-scheme='dark']`),
	...['thin', 'regular', 'chrome'].map((name) => `[data-material='${name}']`)
];

const coloursOutside = (homes: string[], rules: typeof RULES) =>
	rules
		.filter(({ selector }) => !homes.includes(selector))
		.flatMap(({ selector, decls }) =>
			LIBRARY_COLOURS.filter((name) => name in decls).map((name) => `${selector}: ${name}`)
		);

test('nothing but the theme sets a library colour', () => {
	assert.ok(LIBRARY_COLOURS.length > 50);
	assert.equal(appRules().length + LIBRARY_RULES.length, RULES.length);
	const elsewhere = [
		...coloursOutside(APP_HOMES, appRules()),
		...coloursOutside([...APP_HOMES, ...TOKEN_HOMES], LIBRARY_RULES)
	];
	const src = join(REPO_ROOT, 'apps/frontend/src');
	const inFiles = globSync(['**/*.svelte', 'routes/**/*.css'], { cwd: src }).flatMap((file) => {
		const source = readFileSync(join(src, file), 'utf8');
		return LIBRARY_COLOURS.filter((name) =>
			new RegExp(`(?:[{;"'\`\\s]|style:)${name}\\s*[:=]`).test(source)
		).map((name) => `${file}: ${name}`);
	});
	assert.deepEqual({ elsewhere, inFiles }, { elsewhere: [], inFiles: [] });
});

test('a library colour set in app.css under a selector only the tokens use is reported', () => {
	for (const selector of TOKEN_HOMES) {
		const added = `${selector} { --text-muted: #777777; }`;
		assert.deepEqual(coloursOutside(APP_HOMES, appRules(added)), [`${selector}: --text-muted`]);
	}
});
