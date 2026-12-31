import type { FontId } from '../../src/lib/theme/fonts';
import { LEGACY_THEMES } from '../../src/lib/theme/legacy';
import { PALETTE_PRESETS } from '../../src/lib/theme/spec';

export const SCHEMES = ['light', 'dark'] as const;
export type Scheme = (typeof SCHEMES)[number];
export type Storage = Record<string, string>;

const theme = (state: Record<string, unknown>): Storage => ({
	'orchard-theme': JSON.stringify(state)
});

const FONTS: Record<FontId, true> = {
	default: true,
	jakarta: true,
	system: true,
	serif: true,
	mono: true,
	hyperlegible: true,
	dyslexic: true
};

const orchard = PALETTE_PRESETS.find(({ id }) => id === 'orchard')!.spec;
const pins = {
	accent: '#7c3aed',
	accentForeground: '#ffffff',
	error: '#e11d48',
	success: '#0d9488',
	warning: '#d97706'
};

export const PREFERENCES: Record<string, Storage> = {
	default: {},
	...Object.fromEntries(
		PALETTE_PRESETS.map((preset) => [`preset ${preset.id}`, theme({ spec: preset.spec })])
	),
	...Object.fromEntries(
		LEGACY_THEMES.map((legacy) => [`old theme ${legacy.id}`, { 'active-theme-id': legacy.id }])
	),
	...Object.fromEntries(
		Object.keys(FONTS).map((font) => [`font ${font}`, theme({ spec: orchard, font })])
	),
	'accent and status colours pinned': theme({ spec: orchard, overrides: pins }),
	'three colours with grain': theme({
		spec: { angle: 200, radius: 0.9, count: 3, blend: 0.6, grain: 0.7 }
	}),
	'high contrast': { 'contrast-level': 'high' },
	'high contrast midnight': {
		...theme({ spec: PALETTE_PRESETS.find((p) => p.id === 'midnight')!.spec }),
		'contrast-level': 'high'
	},
	'small text': { 'text-scale': 'sm' },
	'large text': { 'text-scale': 'lg' },
	'extra large text': { 'text-scale': 'xl' },
	'reduced transparency': { 'reduce-transparency': 'true' },
	'full motion': { 'animation-level': 'full' },
	'reduced motion': { 'animation-level': 'reduced' },
	'motion off': { 'animation-level': 'off' },
	'compact dashboard': { 'dashboard-density': 'compact' },
	'plain projects': { 'project-gradient-enabled': 'false' }
};

export const PREFERENCE_SCREENS = [
	'old theme cream',
	'preset midnight',
	'font serif',
	'high contrast',
	'extra large text',
	'compact dashboard',
	'plain projects'
];
