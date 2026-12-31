import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { join, resolve as path } from 'node:path';
import { test } from 'node:test';
import { contrastRatio, hexToOklch, oklch } from '@orchardlabs/ui/tokens/color';
import { composePalette, type SimpleThemeColors } from '@orchardlabs/ui/tokens/generate';
import { PALETTE_PRESETS, type Scheme, type ThemeSpec } from '@orchardlabs/ui/tokens/spec';
import {
	mediaRules,
	parseRules,
	resolve,
	scopeVars,
	type Rule
} from '../../../../../packages/ui/test/css';
import { LEGACY_THEMES } from './legacy';
import {
	contrastClasses,
	libraryVars,
	motionClasses,
	transparencyClasses,
	type Contrast,
	type MotionTier
} from './mapping';

type Vars = Record<string, string>;
type Theme = {
	name: string;
	spec: ThemeSpec;
	schemes: Scheme[];
	pins?: Partial<SimpleThemeColors>;
};
type Preference = { contrast?: Contrast; clear?: boolean; motion?: MotionTier };

const SRC = path(import.meta.dirname, '../..');
const TOKENS = path(SRC, '../../../packages/ui/src/tokens');
const read = (file: string) => readFileSync(file, 'utf8');
const app = read(join(SRC, 'app.css'));

const outsideMedia = (css: string) => {
	let out = '';
	for (let i = 0; i < css.length; i++) {
		if (!css.startsWith('@media', i)) {
			out += css[i];
			continue;
		}
		let depth = 0;
		do {
			if (css[i] === '{') depth++;
			if (css[i] === '}') depth--;
			i++;
		} while (depth > 0 || css[i - 1] !== '}');
		i--;
	}
	return out;
};
const RULES: Rule[] = parseRules(
	outsideMedia(
		['semantic.css', 'materials.css', 'springs.css']
			.map((file) => read(join(TOKENS, file)).replace(/\/\*[\s\S]*?\*\//g, ''))
			.join('\n') + app.replace(/\/\*[\s\S]*?\*\//g, '')
	).replace(/@supports not \(backdrop-filter[^{]*\{(?:[^{}]|\{[^{}]*\})*\}/g, '')
);

const ORCHARD = PALETTE_PRESETS[0].spec;
const THEMES: Theme[] = [
	...PALETTE_PRESETS.map(({ name, spec }) => ({
		name,
		spec,
		schemes: ['light', 'dark'] as Scheme[]
	})),
	...LEGACY_THEMES.map(({ name, spec, mode, colours }) => ({
		name: `old ${name}`,
		spec,
		schemes: [mode] as Scheme[],
		pins: colours
	})),
	...Array.from({ length: 12 }, (_, i) => ({
		name: `accent ${i * 30}`,
		spec: { ...ORCHARD, angle: i * 30 },
		schemes: ['light', 'dark'] as Scheme[]
	})),
	{ name: 'faint pins', spec: ORCHARD, schemes: ['light'], pins: { muted: '#b8b0b0' } },
	{ name: 'dim pins', spec: ORCHARD, schemes: ['dark'], pins: { muted: '#5a5050' } }
];

const PREFERENCES: Record<string, Preference> = {
	default: {},
	'high contrast': { contrast: 'high' },
	'reduced transparency': { clear: true },
	'reduced motion': { motion: 'reduced' },
	'motion off': { motion: 'off' },
	everything: { contrast: 'high', clear: true, motion: 'off' }
};

const matches = (selector: string, classes: Set<string>) => {
	if (!/^(?:html|:root)[\w.:-]*$/.test(selector) || selector.includes(':not')) return false;
	return [...selector.matchAll(/\.([\w-]+)/g)].every(([, name]) => classes.has(name));
};
const weight = (selector: string) =>
	(selector.match(/\.|:root/g) ?? []).length * 10 + (selector.startsWith('html') ? 1 : 0);

function painted(theme: Theme, scheme: Scheme, preference: Preference): Vars {
	const { contrast = 'default', clear = false, motion = 'full' } = preference;
	const classes = new Set(
		Object.entries({
			dark: scheme === 'dark',
			...contrastClasses(contrast),
			...transparencyClasses(clear),
			...motionClasses(motion, false)
		})
			.filter(([, on]) => on)
			.map(([name]) => name)
	);
	const applied = RULES.filter(({ selector }) => matches(selector, classes)).sort(
		(a, b) => weight(a.selector) - weight(b.selector)
	);
	return {
		...Object.assign({}, ...applied.map(({ decls }) => decls)),
		...libraryVars({
			spec: theme.spec,
			scheme,
			contrast,
			palette: composePalette(theme.spec, scheme, theme.pins ?? {})
		})
	};
}

const everywhere = (visit: (label: string, vars: Vars, preference: Preference) => void) => {
	for (const theme of THEMES) {
		for (const scheme of theme.schemes) {
			for (const [name, preference] of Object.entries(PREFERENCES)) {
				visit(`${theme.name}, ${scheme}, ${name}`, painted(theme, scheme, preference), preference);
			}
		}
	}
};

function hex(value: string): string {
	if (/^#[0-9a-f]{6}$/i.test(value)) return value;
	const mixed = value
		.replace(/\s+/g, ' ')
		.match(/^color-mix\( ?in oklab, (#\w{6}) ([\d.]+)%, (#\w{6}) ?\)$/);
	assert.ok(mixed, `can't read ${value}`);
	const at = Number(mixed[2]) / 100;
	const [a, b] = [mixed[1], mixed[3]].map((color) => {
		const { l, c, h } = hexToOklch(color);
		const turn = (h * Math.PI) / 180;
		return { l, x: c * Math.cos(turn), y: c * Math.sin(turn) };
	});
	const between = (from: number, to: number) => from * at + to * (1 - at);
	const [x, y] = [between(a.x, b.x), between(a.y, b.y)];
	return oklch(between(a.l, b.l), Math.hypot(x, y), (Math.atan2(y, x) * 180) / Math.PI);
}

const color = (name: string, vars: Vars) => hex(resolve(`var(${name})`, vars));
const LIBRARY_TOKENS = Object.keys(
	Object.assign(
		{},
		...['semantic.css', 'materials.css', 'springs.css', 'scales.css'].map((file) =>
			scopeVars(parseRules(outsideMedia(read(join(TOKENS, file)))), ':root')
		)
	)
);

test('every library token has a value in each theme and preference', () => {
	assert.ok(LIBRARY_TOKENS.length > 250);
	const missing = new Set<string>();
	everywhere((label, vars) => {
		for (const name of LIBRARY_TOKENS) {
			const value = resolve(`var(${name})`, vars);
			if (!value || value.includes('var(')) missing.add(`${label}: ${name} is ${value}`);
		}
	});
	assert.deepEqual([...missing].slice(0, 20), []);
});

test('high contrast keeps borders at 3:1, muted text and text on the accent at 4.5:1', () => {
	const weak: string[] = [];
	everywhere((label, vars, { contrast }) => {
		if (contrast !== 'high') return;
		const grounds = ['--bg-app', '--bg-surface', '--bg-raised', '--bg-sunken', '--bg-hover'];
		for (const [name, target] of [
			['--border-default', 3],
			['--border-strong', 3],
			['--surface-border', 3],
			['--divider-color', 3],
			['--text-muted', 4.5],
			['--surface-muted', 4.5],
			['--text-faint', 4.5],
			['--text-default', 7]
		] as const) {
			for (const ground of grounds) {
				const ratio = contrastRatio(color(name, vars), color(ground, vars));
				if (ratio < target) weak.push(`${label}: ${name} on ${ground} is ${ratio.toFixed(2)}:1`);
			}
		}
		for (const fill of ['--accent', '--accent-hover']) {
			const ratio = contrastRatio(color('--text-on-accent', vars), color(fill, vars));
			if (ratio < 4.5) weak.push(`${label}: text on ${fill} is ${ratio.toFixed(2)}:1`);
		}
	});
	assert.deepEqual(weak, []);
});

const EXACT_PINS = [
	'old Light: --text-muted',
	'old Light: --status-success',
	'old Light: --status-warning',
	'old Light: --status-error',
	'old Cream: --text-muted',
	'old Cream: --status-success',
	'old Cream: --status-warning',
	'old Cream: --status-error',
	'faint pins: --text-muted',
	'dim pins: --text-muted'
];

test('text, links and status keep 4.5:1 on every ground except colors a theme pins', () => {
	const weak: string[] = [];
	const exact = new Set<string>();
	const tones = ['--text-default', '--text-muted', '--text-faint', '--text-link'].concat(
		['success', 'warning', 'error', 'info'].map((kind) => `--status-${kind}`)
	);
	let checked = 0;
	everywhere((label, vars, { contrast }) => {
		for (const ground of ['--bg-app', '--bg-surface', '--bg-raised', '--bg-sunken']) {
			for (const tone of tones) {
				checked++;
				const ratio = contrastRatio(color(tone, vars), color(ground, vars));
				if (ratio >= 4.5) continue;
				const pair = `${label.split(', ')[0]}: ${tone}`;
				if (contrast !== 'high' && EXACT_PINS.includes(pair)) exact.add(pair);
				else weak.push(`${label}: ${tone} on ${ground} is ${ratio.toFixed(2)}:1`);
			}
		}
	});
	assert.ok(checked > 9000);
	assert.deepEqual(weak, []);
	assert.deepEqual([...exact].sort(), [...EXACT_PINS].sort());
});

test('a pinned color paints exactly until high contrast is on', () => {
	const muted = '#b8b0b0';
	const palette = composePalette(ORCHARD, 'light', { muted });
	const normal = libraryVars({ spec: ORCHARD, scheme: 'light', palette });
	const high = libraryVars({ spec: ORCHARD, scheme: 'light', palette, contrast: 'high' });
	assert.equal(normal['--neutral-9'], muted);
	assert.notEqual(high['--neutral-9'], muted);
});

test('materials turn solid and springs stop moving through the same classes', () => {
	everywhere((label, vars, { contrast, clear, motion }) => {
		const solid = contrast === 'high' || clear;
		for (const material of ['thin', 'regular', 'thick', 'chrome']) {
			const filter = resolve(`var(--material-${material}-filter)`, vars);
			assert.equal(filter === 'none', Boolean(solid), `${label}: ${material} is ${filter}`);
		}
		assert.equal(resolve('var(--glass-blur)', vars) === 'none', Boolean(solid), label);
		assert.equal(resolve('var(--motion-move)', vars), motion ? '0' : '1', label);
	});
});

test('the system contrast setting changes the same tokens as the preference', () => {
	const media = mediaRules(read(join(TOKENS, 'semantic.css')), 'prefers-contrast: more');
	const preference = parseRules(read(join(TOKENS, 'semantic.css')));
	assert.deepEqual(
		Object.keys(scopeVars(media, 'html:root')).sort(),
		Object.keys(scopeVars(preference, 'html.contrast-high')).sort()
	);
});

test('nothing else in orchard maps a theme or a preference', () => {
	const classes =
		/classList\.(?:toggle|add|remove)\(\s*'(?:contrast-high|motion-(?:reduce|off|full)|reduce-transparency)'/;
	const found = globSync('**/*.{ts,svelte}', { cwd: SRC })
		.filter((file) => !/\.test\.ts$|^lib\/(?:theme|design-audit)\/|^routes\/dev\//.test(file))
		.filter((file) => {
			const source = read(join(SRC, file));
			return classes.test(source) || /\b(?:generateScales|materialVars)\(/.test(source);
		});
	assert.deepEqual(found, []);
});
