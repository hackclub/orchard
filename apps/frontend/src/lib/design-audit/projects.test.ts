import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { COUNT_KEYS, REPO_ROOT, scanPaths, type Counts } from '../../../scripts/design-scan.mjs';

const ROUTES = 'apps/frontend/src/routes/[orgSlug=orgSlug]';
const COMPONENTS = 'apps/frontend/src/lib/components';
const OWNED = [
	`${ROUTES}/projects`,
	`${ROUTES}/workspaces`,
	`${ROUTES}/new`,
	`${ROUTES}/template-instances`,
	`${COMPONENTS}/project`,
	`${COMPONENTS}/environment`
];

const REASONS = {
	hexColors:
		'fixed colours no library token matches in both schemes, and white text that antialiases differently as --on-solid',
	legacyTokens: 'no library token has the same value under every theme and contrast preference',
	legacyClasses:
		'the library Skeleton, Card and Input draw a different shimmer, shadow and padding',
	rawControls: 'the library has no unstyled control, and its styled ones change the size and colour'
} as const;

type Kept = Partial<Record<keyof typeof REASONS, number>>;

const KEPT: Record<string, Kept> = {
	[`${ROUTES}/projects/[projectSlug]/compose-stacks/new/+page.svelte`]: {
		legacyTokens: 20,
		rawControls: 2
	},
	[`${ROUTES}/projects/[projectSlug]/deployments/new/+page.svelte`]: { rawControls: 1 },
	[`${ROUTES}/projects/[projectSlug]/templates/+page.svelte`]: { legacyTokens: 19, rawControls: 4 },
	[`${ROUTES}/projects/[projectSlug]/templates/new/+page.svelte`]: {
		legacyTokens: 34,
		rawControls: 37
	},
	[`${ROUTES}/projects/new/+page.svelte`]: { hexColors: 3, legacyTokens: 8, rawControls: 6 },
	[`${ROUTES}/workspaces/+page.svelte`]: { legacyTokens: 10, rawControls: 1 },
	[`${ROUTES}/workspaces/[wsSlug]/+page.svelte`]: {
		hexColors: 1,
		legacyTokens: 37,
		legacyClasses: 10,
		rawControls: 8
	},
	[`${ROUTES}/workspaces/[wsSlug]/projects/[projectSlug]/+page.svelte`]: {
		hexColors: 7,
		legacyTokens: 34,
		legacyClasses: 12,
		rawControls: 5
	},
	[`${ROUTES}/workspaces/[wsSlug]/projects/[projectSlug]/templates/+page.svelte`]: {
		hexColors: 7,
		legacyTokens: 25,
		legacyClasses: 12,
		rawControls: 5
	},
	[`${ROUTES}/workspaces/[wsSlug]/projects/new/+page.svelte`]: {
		legacyTokens: 15,
		legacyClasses: 14,
		rawControls: 2
	},
	[`${ROUTES}/workspaces/new/+page.svelte`]: { hexColors: 1, legacyTokens: 19, rawControls: 5 }
};

const KEPT_TOKENS = new Set([
	'--button-color',
	'--control-bg',
	'--control-hover-bg',
	'--error-text-color',
	'--link-color',
	'--surface-bg',
	'--surface-border',
	'--surface-muted'
]);
const REPLACED_TOKENS = [
	'--button-bg',
	'--center-channel-bg',
	'--center-channel-color',
	'--sidebar-text-active-border'
];
const FROM_THE_LIBRARY = [
	'Alert',
	'Badge',
	'Button',
	'Card',
	'Checkbox',
	'Dropdown',
	'EmptyState',
	'Field',
	'Input',
	'Kbd',
	'Menu',
	'MenuHeader',
	'MenuItem',
	'MenuLabel',
	'MenuSeparator',
	'Metric',
	'Modal',
	'PageTabs',
	'PopoverPanel',
	'Progress',
	'RadioGroup',
	'SectionCard',
	'SegmentedControl',
	'Select',
	'SelectTrigger',
	'Sheet',
	'Skeleton',
	'Spinner',
	'StatusBadge',
	'StatusDot',
	'Switch',
	'Table',
	'Textarea',
	'ToggleRow',
	'Tooltip',
	'resourceStatus'
];

const NONE: Counts = {
	hexColors: 0,
	legacyTokens: 0,
	legacyClasses: 0,
	statusTextFills: 0,
	rawControls: 0
};
const scanned = scanPaths(OWNED);
const sources = Object.keys(scanned).map(
	(file) => [file, readFileSync(join(REPO_ROOT, file), 'utf8')] as const
);

function appImports(source: string) {
	const names: string[] = [];
	for (const [, clause, from] of source.matchAll(
		/import\s+(?:type\s+)?([^;]*?)\s+from\s+'(\$lib\/components\/ui(?:\/[^']*)?)'/g
	)) {
		const file = /\/ui\/(\w+)(?:\.svelte)?$/.exec(from)?.[1];
		if (file) names.push(file);
		for (const name of clause.replace(/[{}]/g, '').split(',')) {
			names.push(name.trim().replace(/^type\s+/, ''));
		}
	}
	return names;
}

test('every design violation left in the projects area is listed with its reason', () => {
	const found = Object.fromEntries(
		Object.entries(scanned).filter(([, counts]) => COUNT_KEYS.some((key) => counts[key] > 0))
	);
	const listed = Object.fromEntries(
		Object.entries(KEPT).map(([file, kept]) => [file, { ...NONE, ...kept }])
	);
	assert.deepEqual(found, listed, Object.values(REASONS).join('\n'));
});

test('tokens with an exact library equal are gone', () => {
	for (const [file, source] of sources) {
		for (const token of REPLACED_TOKENS) {
			assert.ok(!source.includes(`var(${token}`), `${file} still uses ${token}`);
		}
	}
});

test('only the listed legacy tokens are kept', () => {
	const legacy =
		/var\((--(?:surface|error-text|link|button|control|dropdown|mention|sidebar)-[\w-]+)/g;
	for (const [file, source] of sources) {
		for (const [, token] of source.matchAll(legacy)) {
			assert.ok(KEPT_TOKENS.has(token), `${file} uses ${token}`);
		}
	}
});

test('components the library has are imported from the library', () => {
	for (const [file, source] of sources) {
		const wrapped = appImports(source).filter((name) => FROM_THE_LIBRARY.includes(name));
		assert.deepEqual(wrapped, [], `${file} should import these from @orchardlabs/ui`);
	}
});
