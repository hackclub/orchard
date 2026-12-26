import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { COUNT_KEYS, REPO_ROOT, scanPaths, type Counts } from '../../../scripts/design-scan.mjs';
import { composePalette } from '../theme/generate';
import { generateScales } from '../theme/scales';
import { PALETTE_PRESETS } from '../theme/spec';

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

type Kept = Partial<Record<(typeof COUNT_KEYS)[number], { count: number; why: string }>>;

const KEPT: Record<string, Kept> = {
	[`${ROUTES}/projects/[projectSlug]/compose-stacks/new/+page.svelte`]: {
		legacyTokens: {
			count: 28,
			why: '--surface-border rules and --surface-muted hints differ from --border-default and --text-muted in high contrast; the page title gradient and .cs-name-input focus ring use the raw accent and --link-color; --center-channel-color text, the --surface-bg card and --error-text-color warnings change with pinned colours or theme'
		},
		rawControls: {
			count: 2,
			why: '.cs-name-input has a semibold name, tight tracking and padding that Input changes, and the auto-deploy checkbox is the browser one, which Checkbox redraws'
		}
	},
	[`${ROUTES}/projects/[projectSlug]/deployments/new/+page.svelte`]: {
		rawControls: {
			count: 1,
			why: 'the app icon file picker is an sr-only input opened from a button; Input would give it a visible box'
		}
	},
	[`${ROUTES}/projects/[projectSlug]/templates/+page.svelte`]: {
		legacyTokens: {
			count: 31,
			why: 'the active category, card hover border and card icon use the raw accent from --sidebar-text-active-border, which --color-primary-500 clamps; --button-color labels, --error-text-color delete states, --surface-bg cards, --surface-border, --surface-muted and --center-channel-color text change in high contrast or with pinned colours'
		},
		rawControls: {
			count: 4,
			why: 'the back button, the two .tpl-cat-btn category pills and .tpl-card-delete would take the height, padding and hover fill of Button'
		}
	},
	[`${ROUTES}/projects/[projectSlug]/templates/new/+page.svelte`]: {
		legacyTokens: {
			count: 44,
			why: 'the .nt-input borders and labels use --surface-border and --surface-muted, which differ from --border-default and --text-muted in high contrast; focus borders, .nt-link, the header icon and the active mode use the raw accent; --button-color, --error-text-color, --surface-bg and --center-channel-color change with pinned colours or theme'
		},
		rawControls: {
			count: 37,
			why: 'the .nt-input grid, .nt-yaml-editor, checkboxes, .nt-mode-btn switch, .nt-link and the remove and collapse buttons are smaller than any Input, Textarea or Button size, so every resource row would grow'
		}
	},
	[`${ROUTES}/projects/new/+page.svelte`]: {
		hexColors: {
			count: 8,
			why: 'GitHub purple, Docker blue and database amber icons are fixed in both schemes, and the five #fff glass highlights, gradients and dark border are decoration that --on-solid would turn into text ink'
		},
		legacyTokens: {
			count: 19,
			why: 'the hovered and selected .np-card and .np-banner borders are the raw accent, which --color-primary-500 clamps; --center-channel-color text and glass tints, --surface-border and --surface-muted change with a pinned card colour or in high contrast'
		},
		rawControls: {
			count: 6,
			why: '.np-banner, .np-icon-edit, the .np-name title field, two hidden file pickers and the .np-card choices are custom shapes that Button, Input and Radio would restyle'
		}
	},
	[`${ROUTES}/workspaces/+page.svelte`]: {
		legacyTokens: {
			count: 14,
			why: 'the .ws-card-icon tint and glyph are the raw accent; card outlines, descriptions, titles and errors use --surface-border, --surface-muted, --center-channel-color and --error-text-color, which change in high contrast or with pinned colours'
		},
		rawControls: {
			count: 1,
			why: '.ws-card-del is a 1.5rem icon button that appears on card hover; Button would change its size and fill'
		}
	},
	[`${ROUTES}/workspaces/[wsSlug]/+page.svelte`]: {
		hexColors: {
			count: 1,
			why: 'the white .ws-btn-primary label is antialiased differently when written as --on-solid'
		},
		legacyTokens: {
			count: 54,
			why: 'the .ws-btn-primary fill, search focus, project icons and highlighted cards are the raw accent; member rows, project cards and dialogs use --surface-border, --surface-muted, --surface-bg, --center-channel-color and --error-text-color, which change in high contrast or with pinned colours'
		},
		legacyClasses: {
			count: 10,
			why: 'the .skeleton loading header and project cards have their own shimmer, which Skeleton replaces with a different animation and fill'
		},
		rawControls: {
			count: 8,
			why: 'seven .ws-btn buttons and .ws-search-input have their own height, radius and hover fill, which Button and Input change'
		}
	},
	[`${ROUTES}/workspaces/[wsSlug]/projects/[projectSlug]/+page.svelte`]: {
		hexColors: {
			count: 7,
			why: 'six --pj-color status greens, ambers and reds for light and dark match no --status token, and the white .pj-btn-primary label is antialiased differently as --on-solid'
		},
		legacyTokens: {
			count: 52,
			why: 'the .pj-btn-primary fill, search focus, member initials and highlighted cards are the raw accent; card outlines, metadata, headings and errors use --surface-border, --surface-muted, --surface-bg, --center-channel-color and --error-text-color, and --control-hover-bg has no equal'
		},
		legacyClasses: {
			count: 12,
			why: 'the .skeleton loading header and deployment cards have their own shimmer, which Skeleton replaces with a different animation and fill'
		},
		rawControls: {
			count: 5,
			why: 'the .pj-btn buttons and .pj-search-input have their own height, radius and hover fill, which Button and Input change'
		}
	},
	[`${ROUTES}/workspaces/[wsSlug]/projects/[projectSlug]/templates/+page.svelte`]: {
		hexColors: {
			count: 7,
			why: 'the violet, blue, green and amber category colours are fixed in both schemes, and the white .tpl-cat-active and .tpl-btn-primary labels are antialiased differently as --on-solid'
		},
		legacyTokens: {
			count: 39,
			why: 'the active category, .tpl-btn-primary fill and card hover are the raw accent; the search field, cards and delete states use --surface-border, --surface-muted, --surface-bg, --center-channel-color and --error-text-color, which change in high contrast or with pinned colours'
		},
		legacyClasses: {
			count: 12,
			why: 'the .skeleton loading search, pills and template cards have their own shimmer, which Skeleton replaces with a different animation and fill'
		},
		rawControls: {
			count: 5,
			why: 'the back button, .tpl-search, two .tpl-cat-btn pills and .tpl-card-delete would take the height, padding and hover fill of Input and Button'
		}
	},
	[`${ROUTES}/workspaces/[wsSlug]/projects/new/+page.svelte`]: {
		legacyTokens: {
			count: 20,
			why: 'the --link-color loading ring and progress bar and the --control-bg fill have no equal token; labels, hints and panels use --center-channel-color, --surface-muted, --surface-border and --surface-bg, which change in high contrast or with pinned colours'
		},
		legacyClasses: {
			count: 14,
			why: 'the .skeleton loading form, the .card and .card-body panels and the .input description have a different shimmer, shadow, padding and focus ring from Skeleton, Card and Textarea'
		},
		rawControls: {
			count: 2,
			why: 'the plain back button and the description textarea with the .input class would take the padding and focus ring of Button and Textarea'
		}
	},
	[`${ROUTES}/workspaces/new/+page.svelte`]: {
		hexColors: {
			count: 1,
			why: 'the white .nw-btn-primary label is antialiased differently when written as --on-solid'
		},
		legacyTokens: {
			count: 29,
			why: 'the .nw-btn-primary fill, .nw-input focus, header icon and slug preview are the raw accent; labels, hints, borders and errors use --center-channel-color, --surface-muted, --surface-border, --surface-bg and --error-text-color, and --control-hover-bg has no equal'
		},
		rawControls: {
			count: 5,
			why: 'the three .nw-input fields and two .nw-btn buttons have their own height, radius and focus ring, which Input, Textarea and Button change'
		}
	}
};

const KEPT_TOKENS = new Set([
	'--button-color',
	'--center-channel-color',
	'--control-bg',
	'--control-hover-bg',
	'--error-text-color',
	'--link-color',
	'--sidebar-text-active-border',
	'--surface-bg',
	'--surface-border',
	'--surface-muted'
]);
const REPLACED_TOKENS = ['--button-bg', '--center-channel-bg'];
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

const SEMANTIC = readFileSync(join(REPO_ROOT, 'packages/ui/src/tokens/semantic.css'), 'utf8');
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
		Object.entries(KEPT).map(([file, kept]) => [
			file,
			{
				...NONE,
				...Object.fromEntries(Object.entries(kept).map(([key, { count }]) => [key, count]))
			}
		])
	);
	const reasons = Object.entries(KEPT).flatMap(([file, kept]) =>
		Object.entries(kept).map(([key, { count, why }]) => `${file} ${count} ${key}: ${why}`)
	);
	assert.deepEqual(found, listed, `only these are allowed:\n${reasons.join('\n')}`);
});

test('tokens with an exact library equal are gone', () => {
	for (const [file, source] of sources) {
		for (const token of REPLACED_TOKENS) {
			assert.ok(!source.includes(`var(${token}`), `${file} still uses ${token}`);
		}
	}
});

test('replaced tokens match their library equals for any custom accent', () => {
	assert.match(SEMANTIC, /--bg-app:\s*var\(--neutral-app\);/);
	for (const { spec } of PALETTE_PRESETS) {
		for (const scheme of ['light', 'dark'] as const) {
			for (const accent of ['#000000', '#ffffff']) {
				const palette = composePalette(spec, scheme, { accent });
				const scales = generateScales(spec, scheme, palette);
				const { buttonBg, primary600, centerChannelBg } = palette.colors;
				assert.equal(primary600, buttonBg, `--button-bg, ${scheme}, ${accent}`);
				assert.equal(
					scales['--neutral-app'],
					centerChannelBg,
					`--center-channel-bg, ${scheme}, ${accent}`
				);
			}
		}
	}
});

test('only the listed legacy tokens are kept', () => {
	const legacy =
		/var\((--(?:center-channel|surface|error-text|link|button|control|dropdown|mention|sidebar)-[\w-]+)/g;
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
