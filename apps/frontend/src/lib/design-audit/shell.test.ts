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
import { inside, LOOKS, MAPPED, resolve, RULES, type Look } from './shell-colours';
import {
	places,
	record,
	rulesOf,
	shellFiles,
	sourcesOf,
	VAR,
	type Colours
} from '../../../tests/look/shell-colours';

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
	...['patterns', 'org-dashboard', 'anomalies', 'telemetry', 'aura', 'icons'].map(
		(dir) => `${COMPONENTS}/${dir}`
	),
	...readdirSync(join(REPO_ROOT, COMPONENTS))
		.filter((file) => file.endsWith('.svelte') && !OTHER_AREAS.has(file))
		.map((file) => `${COMPONENTS}/${file}`)
];

type Kept = Record<string, { count: number; reason: string }>;

const NO_FIELD_TOKENS =
	'the library has no token equal to the field fill, error text, online, away or muted success colour, or the text colour on a custom accent';
const OWN_SHAPE =
	'library Button always draws its own height, radius, fill and press scale, and this control is drawn differently';
const BARE_FIELD = 'library Input always draws a bordered field, and this one is drawn bare';
const UNRENDERED = 'nothing renders this file, and library Button and Input would change its look';

const KEPT_HEX: Kept = {
	'DeploymentMetrics.svelte': {
		count: 4,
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
	'DatabaseProvisioning.svelte': { count: 25, reason: NO_FIELD_TOKENS },
	'ErrorPage.svelte': { count: 1, reason: NO_FIELD_TOKENS },
	'InvitationWelcome.svelte': { count: 7, reason: NO_FIELD_TOKENS },
	'OnboardingModal.svelte': { count: 6, reason: NO_FIELD_TOKENS }
};

const KEPT_RAW: Kept = {
	[`${ROUTES}/+page.svelte`]: { count: 1, reason: BARE_FIELD },
	'patterns/AlertStack.svelte': { count: 1, reason: OWN_SHAPE },
	'patterns/CommandPalette.svelte': { count: 1, reason: BARE_FIELD },
	'patterns/EntityCard.svelte': { count: 1, reason: OWN_SHAPE },
	'patterns/FeatureHero.svelte': { count: 1, reason: `slide dot: ${OWN_SHAPE}` },
	'patterns/IslandPill.svelte': { count: 1, reason: OWN_SHAPE },
	'patterns/LiquidNewButton.svelte': { count: 2, reason: `liquid menu: ${OWN_SHAPE}` },
	'patterns/LiveIsland.svelte': { count: 4, reason: `liquid island: ${OWN_SHAPE}` },
	'patterns/Notifier.svelte': { count: 5, reason: `liquid island: ${OWN_SHAPE}` },
	'patterns/ProjectGroup.svelte': { count: 2, reason: OWN_SHAPE },
	'patterns/ProjectSpotlight.svelte': { count: 1, reason: `slide dot: ${OWN_SHAPE}` },
	'patterns/Shelf.svelte': { count: 2, reason: OWN_SHAPE },
	'patterns/Sidebar.svelte': {
		count: 5,
		reason: `organization and account rows and the fold button: ${OWN_SHAPE}`
	},
	'patterns/SpotlightSearch.svelte': { count: 1, reason: BARE_FIELD },
	'telemetry/TelemetryPrompt.svelte': { count: 1, reason: `text link: ${OWN_SHAPE}` },
	'CliModal.svelte': { count: 1, reason: OWN_SHAPE },
	'DatabaseProvisioning.svelte': { count: 3, reason: `panel header rows: ${OWN_SHAPE}` },
	'DeploymentMetrics.svelte': { count: 14, reason: UNRENDERED },
	'InvitationWelcome.svelte': { count: 5, reason: `steps and back links: ${OWN_SHAPE}` },
	'MobileTopBar.svelte': { count: 2, reason: OWN_SHAPE },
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
	Avatar: { count: 4, reason: 'library Avatar has no blob face for people without a picture' }
};

const KEPT_HOME_CSS = {
	hexColors: 6,
	legacyTokens: 7,
	reason: `stat tile hues lighten in dark in the library, and ${NO_FIELD_TOKENS}`
};

const scanned = scanPaths(OWNED);
const MAIN_COLOURS = 'apps/frontend/tests/look/baseline/shell-colours.generated.json';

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

const main = JSON.parse(readFileSync(join(REPO_ROOT, MAIN_COLOURS), 'utf8')) as Record<
	string,
	Colours
>;
const SRC = join(REPO_ROOT, 'apps/frontend/src');
const HOME = 'routes/+page.svelte';
const WELCOME = 'lib/components/InvitationWelcome.svelte';
const NEW_RESOURCE = 'lib/components/NewResourceModal.svelte';
const BONE = ['background', 'border-radius', 'corner-shape'];

const MOVED: Record<string, [string, string]> = {
	...Object.fromEntries(
		BONE.flatMap((prop) => [
			[`${HOME} .hp-bone { ${prop}`, ['app.css', `.skeleton { ${prop}`]],
			[`${NEW_RESOURCE} .nr-bone { ${prop}`, ['app.css', `.skeleton { ${prop}`]]
		])
	),
	[`${HOME} .hp-bone--icon { border-radius`]: ['app.css', '.skeleton-icon { border-radius'],
	[`${WELCOME} .setup-card { border`]: ['app.css', '.card { border-color'],
	[`${WELCOME} .setup-card { background-color`]: ['app.css', '.card { background-color'],
	[`${WELCOME} .setup-card { color`]: ['app.css', '.card { color'],
	[`${WELCOME} .setup-card-head { border-bottom`]: ['app.css', '.card-header { border-color'],
	...Object.fromEntries(
		['dot { background-color', 'dot { color', 'label { color'].map((end) => [
			`${WELCOME} .setup-tab--active .setup-step-${end}`,
			[WELCOME, `.setup-step--active .setup-step-${end}`]
		])
	)
};

const ADDED: Record<string, string> = {
	[`${WELCOME} .setup-card { border-radius`]: 'main rounds the same card with rounded-xl',
	[`${WELCOME} .setup-tab { --focus-ring-color`]: 'main gives every button here this focus ring'
};

type Side = { value: string; palettes: string[] };
type Pair = { where: string; was: Side; now: Side };

function pairs(file: string): { found: Pair[]; missing: string[] } {
	const now = record(...sourcesOf(file));
	const was = main[file] ?? { styles: {}, markup: [] };
	const left = new Set(Object.keys(was.styles));
	const missing: string[] = [];
	const found: Pair[] = [];
	for (const [key, { value, palettes }] of Object.entries(now.styles)) {
		const where = `${file} ${key}`;
		const moved = key in was.styles ? undefined : MOVED[where];
		const [from, old] = moved ?? [file, key];
		const before = main[from]?.styles[old];
		if (from === file) left.delete(old);
		if (!before) {
			if (!ADDED[where]) missing.push(`${where} is not on main`);
			continue;
		}
		palettes.forEach((around, index) =>
			found.push({
				where,
				was: { value: before.value, palettes: before.palettes[index] ?? before.palettes[0] },
				now: { value: moved ? value.replace('1px solid ', '') : value, palettes: around }
			})
		);
	}
	for (const key of left) missing.push(`${file} ${key} is gone`);
	if (now.markup.length !== was.markup.length) missing.push(`${file} markup colours`);
	const side = ({ name, palettes }: Colours['markup'][number]) => ({
		value: `var(${name})`,
		palettes
	});
	was.markup.slice(0, now.markup.length).forEach((before, index) =>
		found.push({
			where: `${file} markup ${index}`,
			was: side(before),
			now: side(now.markup[index])
		})
	);
	return { found, missing };
}

const compared = shellFiles().map(pairs);
const swapped = compared.flatMap(({ found }) => found);

function differences(look: Look) {
	const scopes = new Map<string, Record<string, string>>();
	const value = (at: 'main' | 'now', side: Side) => {
		const scope = [at, ...side.palettes].join(' ');
		if (!scopes.has(scope)) scopes.set(scope, inside(side.palettes, look[at]));
		return resolve(side.value, scopes.get(scope)!);
	};
	return swapped.flatMap(({ where, was, now }) => {
		const before = value('main', was);
		const after = value('now', now);
		return before === after ? [] : [`${where}: ${was.value} ${before} -> ${now.value} ${after}`];
	});
}

const LIBRARY_PARTS = Object.fromEntries(
	globSync('packages/ui/src/components/**/*.svelte', { cwd: REPO_ROOT }).map((file) => [
		basename(file, '.svelte'),
		readFileSync(join(REPO_ROOT, file), 'utf8')
	])
);

const libraryParts = shellFiles().flatMap((file) => {
	const [source] = sourcesOf(file);
	return places(source).flatMap(({ name = '', start, end, palettes }) => {
		if (!LIBRARY_PARTS[name] || !palettes.length) return [];
		const markup = source.slice(start, end);
		const variant = name === 'Button' && markup.match(/variant="(\w+)"/)?.[1];
		const drawn = rulesOf(LIBRARY_PARTS[name], '')
			.filter(
				({ selector }) =>
					!variant || !selector.includes('.button--') || selector.includes(`.button--${variant}`)
			)
			.flatMap(({ value }) => [...value.matchAll(VAR)].map(([, token]) => token));
		const tokens = MAPPED.filter((token) => drawn.includes(token));
		const line = source.slice(0, start).split('\n').length;
		return [{ where: `${file}:${line} ${name}`, tokens, palettes }];
	});
});

test('every colour the shell uses has a counterpart on main', () => {
	assert.deepEqual(
		compared.flatMap(({ missing }) => missing),
		[]
	);
	assert.ok(swapped.length > 500);
});

for (const look of LOOKS) {
	test(`every colour in the shell equals main's: ${look.name}`, () => {
		assert.deepEqual(differences(look), []);
	});
}

test('library parts inside a swapped screen keep the library colours they have on main', () => {
	assert.ok(libraryParts.length > 20);
	const changed = LOOKS.flatMap((look) =>
		libraryParts.flatMap(({ where, tokens, palettes }) => {
			const here = inside(palettes, look.now);
			return tokens
				.filter((token) => here[token] !== look.main[token])
				.map((token) => `${where} ${token}`);
		})
	);
	assert.deepEqual([...new Set(changed)], []);
});

test('nothing but the theme and the shared palettes sets a swapped library token', () => {
	const homes = new Set([
		...['', '.dark', '.contrast-high', '.dark.contrast-high'].flatMap((mode) => [
			`:root${mode}`,
			`html${mode}`
		]),
		'.orchard-palette',
		'.orchard-status',
		'.library-palette',
		'.setup-step',
		'[data-scheme]'
	]);
	const sets = (decls: Record<string, string>) => MAPPED.filter((name) => name in decls);
	const elsewhere = RULES.filter(({ selector }) => !homes.has(selector))
		.filter(({ decls }) => sets(decls).length)
		.map(({ selector, decls }) => `${selector}: ${sets(decls)}`);
	const inFiles = globSync(['**/*.svelte', 'routes/**/*.css'], { cwd: SRC }).flatMap((file) => {
		const source = readFileSync(join(SRC, file), 'utf8');
		return MAPPED.filter((name) =>
			new RegExp(`(?:[{;"'\`\\s]|style:)${name}\\s*[:=]`).test(source)
		).map((name) => `${file}: ${name}`);
	});
	assert.deepEqual({ elsewhere, inFiles }, { elsewhere: [], inFiles: [] });
});
