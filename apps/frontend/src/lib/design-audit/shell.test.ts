import { test } from 'node:test';
import assert from 'node:assert/strict';
import { globSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
	COUNT_KEYS,
	REPO_ROOT,
	countHex,
	countLegacyTokens,
	scanPaths,
	scanSource
} from '../../../scripts/design-scan.mjs';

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

const KEPT_HEX: Kept = {
	'NewResourceModal.svelte': {
		count: 2,
		reason: 'the two Docker brand blues, which the library has no mark colour for'
	}
};

const KEPT_RAW: Kept = {
	'patterns/FeatureHero.svelte': {
		count: 1,
		reason: 'a slide dot, far smaller than any library Button, inside a tab list'
	},
	'patterns/IslandPill.svelte': {
		count: 1,
		reason: 'the island itself is the control, and its shape and size follow the island'
	},
	'patterns/LiquidNewButton.svelte': {
		count: 2,
		reason: 'the trigger and options are the liquid shape as it pours, measured on every frame'
	},
	'patterns/LiveIsland.svelte': {
		count: 2,
		reason: 'invisible hit areas sized and placed over the liquid island on every frame'
	},
	'patterns/Notifier.svelte': {
		count: 2,
		reason: 'the island faces, which the island moves and resizes on every frame'
	},
	'patterns/ProjectGroup.svelte': {
		count: 1,
		reason: 'the whole two line project heading opens the group, and Button holds one line'
	},
	'patterns/ProjectSpotlight.svelte': {
		count: 1,
		reason: 'a slide dot that stretches as slides advance, far smaller than any library Button'
	}
};

const KEPT: Record<string, Kept> = {
	hexColors: KEPT_HEX,
	legacyTokens: {},
	legacyClasses: {},
	statusTextFills: {},
	rawControls: KEPT_RAW
};

const BUILT_ON: Record<string, string[]> = {
	[`${COMPONENTS}/patterns/Sidebar.svelte`]: ['Sidebar', 'NavItem'],
	[`${COMPONENTS}/patterns/CommandPalette.svelte`]: ['CommandPalette'],
	[`${COMPONENTS}/patterns/SpotlightSearch.svelte`]: ['CommandPalette'],
	[`${COMPONENTS}/SidebarDeck.svelte`]: ['Avatar'],
	[`${ROUTES}/[orgSlug=orgSlug]/+page.svelte`]: ['PageHeader', 'EmptyState'],
	[`${COMPONENTS}/patterns/NeedsAttention.svelte`]: ['Card'],
	[`${COMPONENTS}/patterns/RecentBuilds.svelte`]: ['Card'],
	[`${COMPONENTS}/patterns/EntityCard.svelte`]: ['StatusDot', 'IconButton'],
	[`${ROUTES}/+page.svelte`]: ['Card', 'Metric', 'EmptyState']
};

const scanned = scanPaths(OWNED);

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

test('the home page styles have no hex or legacy tokens', () => {
	const css = readFileSync(join(REPO_ROOT, HOME_CSS), 'utf8');
	assert.deepEqual([countHex(css), countLegacyTokens(css)], [0, 0]);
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
	assert.deepEqual(local, {});
});

test('the sidebar, palette, page header and dashboard cards are built on the library', () => {
	for (const [file, names] of Object.entries(BUILT_ON)) {
		const source = readFileSync(join(REPO_ROOT, file), 'utf8');
		const imported = [...source.matchAll(/import \{([^}]*)\} from '@orchardlabs\/ui'/g)].flatMap(
			(match) => match[1].split(',').map((name) => name.trim())
		);
		for (const name of names) {
			assert.ok(imported.includes(name), `${file} imports ${name}`);
			assert.match(source, new RegExp(`<${name}[\\s>]`), `${file} renders ${name}`);
		}
	}
});

test('every listed exception says why it stays', () => {
	for (const list of Object.values(KEPT)) {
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
