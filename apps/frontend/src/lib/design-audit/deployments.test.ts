import { test } from 'node:test';
import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { COUNT_KEYS, REPO_ROOT, scanPaths, scanSource } from '../../../scripts/design-scan.mjs';

const ORG = 'apps/frontend/src/routes/[orgSlug=orgSlug]';
const COMPONENTS = 'apps/frontend/src/lib/components/deployment';
const PAGE_CSS = `${ORG}/deployments/[id]/deployment-page.css`;
const OWNED = [COMPONENTS, `${ORG}/deployments`, `${ORG}/pods`, `${ORG}/compose-stacks`];

type Kept = Record<string, { count: number; reason: string }>;

const KEPT_RAW: Kept = {
	'BuildProgressModal.svelte': {
		count: 2,
		reason: 'the 24px collapse and open controls in the draggable build window header'
	},
	'DeploymentHeader.svelte': {
		count: 1,
		reason: 'the inline "+3" domain count, which opens a library Menu and sits in a line of text'
	},
	'EnvironmentTab.svelte': {
		count: 1,
		reason: 'the resource reference token, which sits inside a variable value field'
	},
	'FilesTab.svelte': {
		count: 2,
		reason: 'hidden file and folder pickers, which nobody sees and only the browser can provide'
	},
	'HistoryTab.svelte': {
		count: 1,
		reason: 'the title of a folded run of deploys, set as timeline text'
	},
	'build/BuildTerminal.svelte': {
		count: 3,
		reason: 'phase, stage and step rows of the build log, which are full width lines of output'
	},
	'files/FileListing.svelte': {
		count: 2,
		reason: 'the column sort headings and the row menu trigger, sized to the file table rows'
	},
	'files/FilePreview.svelte': {
		count: 1,
		reason: 'the preview close control, pulled into the title line by its own margins'
	},
	'files/PathBar.svelte': {
		count: 1,
		reason: 'the path edit control, a 24px square at the end of the breadcrumb bar'
	},
	'files/UploadTray.svelte': {
		count: 2,
		reason: 'the dismiss and retry controls, sized to the upload rows'
	},
	'network/DomainsCard.svelte': {
		count: 1,
		reason: 'a library Badge that opens the protection dialog'
	},
	'observe/RequestsView.svelte': {
		count: 1,
		reason: 'a client address in a table cell, which filters the requests by that address'
	},
	'deployments/[id]/+page.svelte': {
		count: 1,
		reason: 'the reload control takes the colour of the disconnected banner it sits in'
	},
	'deployments/[id]/progress/+page.svelte': {
		count: 1,
		reason: 'the back link above the build, set as plain text'
	},
	'pods/[name]/+page.svelte': {
		count: 1,
		reason: 'a whole container row, which picks the container to show'
	}
};

const KEPT: Record<string, Kept> = {
	hexColors: {
		'deployments/[id]/deployment-page.css': {
			count: 7,
			reason:
				'the live deploy green (#22c55e, #15803d), which no library token matches, and a mixed white border that --on-solid renders one shade off'
		}
	},
	legacyTokens: {
		'BuildProgressModal.svelte': {
			count: 4,
			reason: '--surface-muted has its own value in high contrast that no library token matches'
		},
		'deployments/[id]/deployment-page.css': {
			count: 107,
			reason:
				'surface, control, accent, presence, warning and error tokens that each differ from every library token in at least one theme'
		}
	},
	legacyClasses: {},
	statusTextFills: {
		'deployments/[id]/deployment-page.css': {
			count: 4,
			reason:
				'solid fills of the usage meters, the terminal bell dot and a hovered delete button, which carry no status text'
		}
	},
	rawControls: KEPT_RAW
};

const RENAMED = [
	'Modal',
	'PageTabs',
	'PopoverPanel',
	'RadioGroup',
	'SectionCard',
	'TabBar',
	'UnderlineTabs'
];
const FROM_APP = new Set(['Avatar']);
const SAME_VALUE =
	/var\(--(?:center-channel-color|center-channel-bg|control-text)\b|:\s*#fff(?:fff)?\b/gi;

const short = (file: string) => file.replace(`${COMPONENTS}/`, '').replace(`${ORG}/`, '');
const read = (file: string) => readFileSync(join(REPO_ROOT, file), 'utf8');
const styles = OWNED.flatMap((path) =>
	globSync('**/*.css', { cwd: join(REPO_ROOT, path) }).map((file) => `${path}/${file}`)
);
const scanned = {
	...scanPaths(OWNED),
	...Object.fromEntries(styles.map((file) => [file, scanSource(read(file), file)]))
};

for (const key of COUNT_KEYS) {
	test(`the deployment screens have no ${key} beyond the listed ones`, () => {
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

test('the deployment screens take every component the library has from the library', () => {
	const exported = new Set(
		globSync('packages/ui/src/components/*/index.ts', { cwd: REPO_ROOT }).flatMap((file) =>
			[...read(file).matchAll(/default as (\w+)/g)].map((match) => match[1])
		)
	);
	assert.ok(exported.has('Dialog') && exported.has('Tabs'));
	const local: string[] = [];
	for (const file of Object.keys(scanned)) {
		const source = read(file);
		const names = [
			...[...source.matchAll(/import \{([^}]*)\} from '\$lib\/components\/ui'/g)].flatMap((match) =>
				match[1].split(',').map((name) => name.trim())
			),
			...[...source.matchAll(/from '\$lib\/components\/ui\/(\w+)\.svelte'/g)].map(
				(match) => match[1]
			)
		];
		for (const name of names) {
			if (FROM_APP.has(name)) continue;
			if (exported.has(name) || RENAMED.includes(name)) local.push(`${short(file)}: ${name}`);
		}
	}
	assert.deepEqual(local, []);
});

test('the status helpers come from the library', () => {
	const files = OWNED.flatMap((path) =>
		globSync('**/*.{svelte,ts}', { cwd: join(REPO_ROOT, path) }).map((file) => `${path}/${file}`)
	);
	const local = files.filter((file) => read(file).includes("'$lib/components/ui/status'"));
	assert.deepEqual(local.map(short), []);
});

test('the page styles use library tokens wherever one has the same value in every theme', () => {
	for (const file of styles) assert.deepEqual(read(file).match(SAME_VALUE) ?? [], [], file);
});

test('every listed exception says why it stays', () => {
	for (const list of Object.values(KEPT)) {
		for (const [file, { reason }] of Object.entries(list)) assert.ok(reason.length > 20, file);
	}
});

test('the scan covers every deployment screen and still catches old markup', () => {
	assert.ok(Object.keys(scanned).length > 60);
	assert.ok(styles.includes(PAGE_CSS));
	const old = `<button class="btn btn-primary">Deploy</button>
<style>
	.a { color: var(--surface-muted); border-color: #ff0000; background: var(--status-error); }
</style>`;
	const counts = scanSource(old, `${COMPONENTS}/Old.svelte`);
	for (const key of COUNT_KEYS) assert.ok(counts[key] > 0, key);
});
