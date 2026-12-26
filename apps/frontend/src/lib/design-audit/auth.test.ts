import test from 'node:test';
import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { COUNT_KEYS, REPO_ROOT, scanPaths, type CountKey } from '../../../scripts/design-scan.mjs';

const COMPONENTS = 'apps/frontend/src/lib/components';
const ROUTES = 'apps/frontend/src/routes';
const OWNED = [
	...['login', 'setup', 'status'].map((dir) => `${COMPONENTS}/${dir}`),
	...['auth', 'sso', 'oauth', 'invite', 'setup', 'cli', 'mcp', 'status'].map(
		(dir) => `${ROUTES}/${dir}`
	),
	`${ROUTES}/[orgSlug=orgSlug]/login`
];

const RENAMED: Record<string, string> = {
	SectionCard: 'Card',
	RadioGroup: 'Radio',
	Modal: 'Dialog',
	ModalIntro: 'DialogIntro',
	PopoverPanel: 'Popover',
	TabBar: 'Tabs',
	UnderlineTabs: 'Tabs'
};

const MUTED =
	'--surface-muted and --surface-border have their own high contrast values, which --text-muted and --border-default do not match';
const FILLS =
	'--control-bg, --surface-bg, --error-text-color, --online-indicator and --warning-* have no library token of the same color in every theme';

type Kept = Record<string, { count: number; reasons: string[] }>;

const KEPT: Record<CountKey, Kept> = {
	hexColors: {},
	legacyTokens: {
		'auth/protect/+page.svelte': { count: 9, reasons: [MUTED, FILLS] },
		'cli/done/+page.svelte': { count: 3, reasons: [MUTED, FILLS] },
		'invite/[token]/+page.svelte': { count: 17, reasons: [MUTED, FILLS] },
		'oauth/callback/+page.svelte': { count: 5, reasons: [MUTED, FILLS] }
	},
	legacyClasses: {
		'invite/[token]/+page.svelte': {
			count: 3,
			reasons: ['.card draws a border and its own shadow, and the library Card has no border']
		},
		'oauth/callback/+page.svelte': {
			count: 4,
			reasons: ['.btn is 37.5px tall and lifts on hover, and no library Button size does either']
		}
	},
	statusTextFills: {
		'status/[slug]/+page.svelte': {
			count: 3,
			reasons: ['the uptime bars use the text shade, and the solid tokens are a different color']
		}
	},
	rawControls: {
		'login/SignInFlow.svelte': {
			count: 1,
			reasons: ['a hidden username field that password managers read, never seen or focused']
		},
		'mcp/authorize/+page.svelte': {
			count: 1,
			reasons: ['the browser checkbox, which the library Checkbox does not look like']
		}
	}
};

const UI_IMPORT =
	/(?:import|export)\s+(?:type\s+)?([^'";]*?)\s*from\s*['"](?:\$lib\/components|[./]+(?:lib\/components)?)\/ui(?:\/([\w-]+))?(?:\.\w+)?['"]/g;
const BARRELS = ['index', 'forms', 'content', 'overlays', 'navigation'];

const localImports = (source: string) =>
	[...source.matchAll(UI_IMPORT)].flatMap(([, clause, path = 'index']) => {
		if (!BARRELS.includes(path)) return [path];
		const named = clause.match(/\{([^}]*)\}/);
		if (!named) return [clause];
		return named[1]
			.split(',')
			.map((name) =>
				name
					.trim()
					.replace(/^type\s+/, '')
					.replace(/\s+as\s+\w+$/, '')
			)
			.filter(Boolean);
	});

const scanned = scanPaths(OWNED);
const short = (file: string) => file.replace(`${COMPONENTS}/`, '').replace(`${ROUTES}/`, '');

for (const key of COUNT_KEYS) {
	test(`the auth screens have no ${key} beyond the listed ones`, () => {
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

test('the auth screens take every component the library has from the library', () => {
	const exported = new Set(
		globSync('packages/ui/src/components/*/index.ts', { cwd: REPO_ROOT }).flatMap((file) =>
			[...readFileSync(join(REPO_ROOT, file), 'utf8').matchAll(/default as (\w+)/g)].map(
				([, name]) => name
			)
		)
	);
	const local: string[] = [];
	for (const file of Object.keys(scanned)) {
		const source = readFileSync(join(REPO_ROOT, file), 'utf8');
		const names = localImports(source);
		for (const name of names) {
			if (name === 'status' || name.startsWith('*') || exported.has(RENAMED[name] ?? name))
				local.push(`${short(file)} ${name}`);
		}
	}
	assert.ok(exported.has('Button'));
	assert.deepEqual(local, []);
});
