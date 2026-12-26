import { test } from 'node:test';
import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
	COUNT_KEYS,
	REPO_ROOT,
	countHex,
	countLegacyTokens,
	scanPaths,
	scanSource
} from '../../../scripts/design-scan.mjs';

const ORG = 'apps/frontend/src/routes/[orgSlug=orgSlug]';
const COMPONENTS = 'apps/frontend/src/lib/components';
const OWNED = [`${ORG}/databases`, `${ORG}/jobs`, `${COMPONENTS}/database`, `${COMPONENTS}/jobs`];

type Kept = Record<string, { count: number; reason: string }>;

const KEPT_TOKENS: Kept = {
	'jobs/[id]/runs/[runId]/+page.svelte': {
		count: 1,
		reason: '--surface-muted has no library token with the same colour in high contrast'
	}
};

const KEPT_RAW: Kept = {
	'jobs/EnvVarsEditor.svelte': {
		count: 4,
		reason:
			'compact key and value cells with their add and remove buttons, denser than Input and Button'
	},
	'jobs/JobCard.svelte': {
		count: 1,
		reason: 'the menu trigger over the card, smaller and quieter than a library Button'
	},
	'jobs/RunHistoryStrip.svelte': {
		count: 1,
		reason: 'a run bar a few pixels wide, far smaller than any library Button'
	},
	'jobs/RunStepLogs.svelte': {
		count: 1,
		reason: 'the refresh icon in the log toolbar, coloured for the dark log panel'
	},
	'jobs/ScriptEditor.svelte': {
		count: 1,
		reason: 'a bare textarea laid over the highlighted script, so it has no field of its own'
	},
	'jobs/StepEditor.svelte': {
		count: 1,
		reason: 'the inline Advanced toggle, whose arrow springs as the section opens'
	},
	'jobs/StepList.svelte': {
		count: 8,
		reason: 'the step cards and their handles, which library Buttons would resize and restyle'
	}
};

const KEPT: Record<string, Kept> = {
	hexColors: {},
	legacyTokens: KEPT_TOKENS,
	legacyClasses: {},
	statusTextFills: {},
	rawControls: KEPT_RAW
};

const KEPT_CSS: Record<string, { hex: number; tokens: number; reason: string }> = {
	'jobs/jobs-page.css': {
		hex: 0,
		tokens: 9,
		reason: 'surface and border tokens that differ from the library ones in high contrast'
	},
	'jobs/[id]/job-page.css': {
		hex: 0,
		tokens: 13,
		reason: 'surface and border tokens that differ from the library ones in high contrast'
	},
	'database/database.css': {
		hex: 0,
		tokens: 8,
		reason: 'surface, border and error tokens the library has no exact match for'
	},
	'jobs/jobs.css': {
		hex: 23,
		tokens: 105,
		reason: 'the violet and green of script and app steps, and tokens without an exact match'
	}
};

const LOCAL_NAMES = [
	'ConfirmModal',
	'Modal',
	'ModalIntro',
	'PageTabs',
	'PopoverPanel',
	'RadioGroup',
	'SectionCard',
	'TabBar',
	'UnderlineTabs'
];

const short = (file: string) => file.replace(`${COMPONENTS}/`, '').replace(`${ORG}/`, '');
const read = (file: string) => readFileSync(join(REPO_ROOT, file), 'utf8');
const scanned = scanPaths(OWNED);

for (const key of COUNT_KEYS) {
	test(`the database and job screens have no ${key} beyond the listed ones`, () => {
		const found = Object.fromEntries(
			Object.entries(scanned)
				.filter(([, counts]) => counts[key] > 0)
				.map(([file, counts]) => [short(file), counts[key]])
		);
		const listed = Object.fromEntries(
			Object.entries(KEPT[key]).map(([file, { count }]) => [file, count])
		);
		assert.deepEqual(found, listed);
	});
}

test('their stylesheets have no hex or legacy tokens beyond the listed ones', () => {
	const found = OWNED.flatMap((dir) =>
		globSync('**/*.css', { cwd: join(REPO_ROOT, dir) }).map((file) => `${dir}/${file}`)
	).map((file) => [short(file), [countHex(read(file)), countLegacyTokens(read(file))]]);
	const listed = Object.entries(KEPT_CSS).map(([file, { hex, tokens }]) => [file, [hex, tokens]]);
	assert.deepEqual(Object.fromEntries(found), Object.fromEntries(listed));
});

test('they take every component the library has from the library', () => {
	const exported = new Set(
		globSync('packages/ui/src/components/*/index.ts', { cwd: REPO_ROOT }).flatMap((file) =>
			[...read(file).matchAll(/default as (\w+)/g)].map((match) => match[1])
		)
	);
	assert.ok(exported.has('Dialog'));
	const local = Object.keys(scanned).flatMap((file) => {
		const source = read(file);
		const names = [
			...[...source.matchAll(/import \{([^}]*)\} from '\$lib\/components\/ui'/g)].flatMap((match) =>
				match[1].split(',').map((name) => name.trim())
			),
			...[...source.matchAll(/from '\$lib\/components\/ui\/(\w+)\.svelte'/g)].map(
				(match) => match[1]
			)
		];
		return names
			.filter((name) => exported.has(name) || LOCAL_NAMES.includes(name))
			.map((name) => `${short(file)}: ${name}`);
	});
	assert.deepEqual(local, []);
});

test('every listed exception says why it stays', () => {
	for (const list of [...Object.values(KEPT), KEPT_CSS]) {
		for (const [file, { reason }] of Object.entries(list)) assert.ok(reason.length > 20, file);
	}
});

test('the scan covers these screens and still catches old markup', () => {
	assert.ok(Object.keys(scanned).length > 30);
	const old = `<button class="btn btn-primary">New</button>
<style>
	.a { color: var(--center-channel-color); border-color: #ff0000; background: var(--status-error); }
</style>`;
	const counts = scanSource(old, `${COMPONENTS}/Old.svelte`);
	for (const key of COUNT_KEYS) assert.ok(counts[key] > 0, key);
});
