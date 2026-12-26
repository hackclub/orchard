import { test } from 'node:test';
import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { COUNT_KEYS, REPO_ROOT, scanPaths, scanSource } from '../../../scripts/design-scan.mjs';

const ROUTES = 'apps/frontend/src/routes';
const COMPONENTS = 'apps/frontend/src/lib/components';

const OWNED = [
	`${ROUTES}/[orgSlug=orgSlug]/settings`,
	`${ROUTES}/[orgSlug=orgSlug]/usage`,
	`${ROUTES}/user`,
	`${ROUTES}/admin`,
	...['org-settings', 'user-settings', 'admin', 'notifications', 'theme'].map(
		(dir) => `${COMPONENTS}/${dir}`
	)
];

const KEPT_RAW: Record<string, { tag: RegExp; reason: string }> = {
	'org-settings/SsoProviderModal.svelte': {
		tag: /<input\b[^>]*type="file"[^>]*\bhidden\b/g,
		reason: 'a hidden file picker that the library Button beside it opens'
	},
	'user-settings/UserAppearance.svelte': {
		tag: /<input\b[^>]*type="file"[^>]*class="file-input"/g,
		reason: 'a hidden file picker that the Import theme item opens'
	},
	'admin/KubeconfigField.svelte': {
		tag: /<input\b[^>]*type="file"[^>]*\bhidden\b/g,
		reason: 'a hidden file picker that the library Button beside it opens'
	},
	'theme/ThemeStudio.svelte': {
		tag: /<button\b[^>]*class="studio-grab"/g,
		reason: 'the invisible drag surface over the color wheel, which has no library control'
	}
};

const RENAMED = ['Modal', 'PageTabs', 'PopoverPanel', 'RadioGroup', 'SectionCard'];

const KEPT_LOCAL: Record<string, string> = {
	Avatar: 'draws the generated face for people without a photo, inside the library Avatar',
	ModalIntro: 'sets the solid, fixed size icon tile inside the library DialogIntro'
};

const scanned = scanPaths(OWNED);
const short = (file: string) => file.replace(`${COMPONENTS}/`, '');
const read = (file: string) => readFileSync(join(REPO_ROOT, file), 'utf8');

function libraryNames() {
	return new Set(
		globSync('packages/ui/src/components/*/index.ts', { cwd: REPO_ROOT }).flatMap((file) =>
			[...read(file).matchAll(/default as (\w+)/g)].map((match) => match[1])
		)
	);
}

function localNames(source: string) {
	return [
		...[...source.matchAll(/import (?:type )?\{([^}]*)\} from '\$lib\/components\/ui'/g)].flatMap(
			(match) => match[1].split(',').map((name) => name.trim())
		),
		...[...source.matchAll(/from '\$lib\/components\/ui\/(\w+)(?:\.svelte)?'/g)].map(
			(match) => match[1]
		)
	];
}

for (const key of COUNT_KEYS) {
	test(`settings and admin have no ${key} beyond the listed ones`, () => {
		const found = Object.entries(scanned)
			.filter(([, counts]) => counts[key] > 0)
			.map(([file, counts]) => [short(file), counts[key]]);
		const listed = key === 'rawControls' ? Object.keys(KEPT_RAW).map((file) => [file, 1]) : [];
		assert.deepEqual(Object.fromEntries(found), Object.fromEntries(listed));
	});
}

test('each listed raw control is still the one described', () => {
	for (const [file, { tag, reason }] of Object.entries(KEPT_RAW)) {
		assert.equal(read(`${COMPONENTS}/${file}`).match(tag)?.length, 1, `${file}: ${reason}`);
	}
});

test('settings and admin take every component the library has from the library', () => {
	const exported = libraryNames();
	assert.ok(exported.has('Card') && exported.has('Dialog'));
	const local = Object.keys(scanned).flatMap((file) =>
		localNames(read(file))
			.filter((name) => (exported.has(name) || RENAMED.includes(name)) && !(name in KEPT_LOCAL))
			.map((name) => `${short(file)}: ${name}`)
	);
	assert.deepEqual(local, []);
});

test('the scan covers every owned folder and still catches old markup', () => {
	for (const path of OWNED) {
		assert.ok(
			Object.keys(scanned).some((file) => file.startsWith(`${path}/`)),
			path
		);
	}
	const old = `<button class="btn btn-primary">Save</button>
<style>
	.a { color: var(--center-channel-color); border-color: #ff0000; background: var(--status-error); }
</style>`;
	const counts = scanSource(old, `${COMPONENTS}/admin/Old.svelte`);
	for (const key of COUNT_KEYS) assert.ok(counts[key] > 0, key);
	assert.deepEqual(localNames(`import { Button, List } from '$lib/components/ui';`), [
		'Button',
		'List'
	]);
	assert.deepEqual(localNames(`import type { A } from '$lib/components/ui/Table.svelte';`), [
		'Table'
	]);
});
