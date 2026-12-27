import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
	composePalette,
	deriveSimpleColors,
	fieldFalloff,
	fieldNeutral,
	fieldWheel,
	generateChrome,
	nodeSwatch,
	pageWash,
	samplePalette,
	specChip,
	type SimpleThemeColors
} from './generate';
import { LEGACY_THEMES } from './legacy';
import { generateScales } from './scales';
import {
	DEFAULT_PRESET_ID,
	PALETTE_PRESETS,
	matchPresetId,
	sanitizeSpec,
	specNodes,
	type Scheme,
	type ThemeSpec
} from './spec';
import { PAUSED } from '../../../tests/look/compare';

type Recorded = { orchard: Record<Scheme, unknown>; themes: Record<string, string> };

const RECORDED = fileURLToPath(
	new URL('../../../tests/look/baseline/themes.generated.json', import.meta.url)
);
const RECORD_TO = process.env.LOOK_RECORD_THEMES;
const SCHEMES: Scheme[] = ['light', 'dark'];
const PINS: Partial<SimpleThemeColors>[] = [
	{},
	{ accent: '#7c3aed' },
	{ accent: '#facc15', accentForeground: '#1c1917', error: '#e11d48', success: '#0d9488' },
	{ background: '#808080', card: '#8a8a8a', foreground: '#111111', muted: '#333333' },
	{ border: '#c0c0c0', sidebarBackground: '#203040', sidebarForeground: '#f0f0f0' }
];

function output(spec: ThemeSpec, scheme: Scheme, pins: Partial<SimpleThemeColors> = {}) {
	const palette = composePalette(spec, scheme, pins);
	return {
		simple: palette.simple,
		colors: palette.colors,
		scales: generateScales(spec, scheme, palette),
		chrome: generateChrome(spec, scheme),
		derived: deriveSimpleColors(spec, scheme),
		wash: pageWash(spec, scheme),
		chip: specChip(spec, scheme),
		nodes: specNodes(spec),
		swatches: samplePalette(spec).map((sample) => nodeSwatch(sample, scheme)),
		field: [fieldNeutral(scheme), fieldFalloff(scheme), fieldWheel(scheme)],
		preset: matchPresetId(spec)
	};
}

const plain = (value: unknown) => JSON.parse(JSON.stringify(value)) as unknown;
const digest = (value: unknown) =>
	createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0, 12);

function record(): Recorded {
	const themes: Record<string, string> = {};
	const add = (name: string, spec: ThemeSpec, pins?: Partial<SimpleThemeColors>) => {
		for (const scheme of SCHEMES) themes[`${name}, ${scheme}`] = digest(output(spec, scheme, pins));
	};

	for (const preset of PALETTE_PRESETS) {
		PINS.forEach((pins, i) => add(`${preset.id} with pins ${i}`, preset.spec, pins));
	}
	for (const legacy of LEGACY_THEMES) add(`old ${legacy.id}`, legacy.spec, legacy.colours);
	for (let angle = 0; angle < 360; angle += 24) {
		for (const radius of [0, 0.3, 0.65, 1]) {
			for (const [count, blend, grain] of [
				[1, 0, 0],
				[2, 0.5, 0.1],
				[3, 1, 0.2]
			]) {
				const spec = sanitizeSpec({ angle, radius, count, blend, grain });
				add(`angle ${angle} radius ${radius} count ${count} blend ${blend}`, spec);
			}
		}
	}

	const { spec } = PALETTE_PRESETS.find((preset) => preset.id === DEFAULT_PRESET_ID)!;
	return plain({
		orchard: { light: output(spec, 'light'), dark: output(spec, 'dark') },
		themes
	}) as Recorded;
}

if (RECORD_TO) {
	mkdirSync(dirname(RECORD_TO), { recursive: true });
	writeFileSync(RECORD_TO, JSON.stringify(record()));
} else {
	const recorded = JSON.parse(readFileSync(RECORDED, 'utf8')) as Recorded;
	const current = record();

	test('the orchard theme generates exactly what was last accepted', { skip: PAUSED }, () => {
		assert.deepEqual(current.orchard, recorded.orchard);
	});

	test('every other theme generates exactly what was last accepted', { skip: PAUSED }, () => {
		const changed = Object.keys(recorded.themes).filter(
			(name) => current.themes[name] !== recorded.themes[name]
		);
		assert.deepEqual(changed, []);
		assert.equal(Object.keys(current.themes).length, Object.keys(recorded.themes).length);
	});
}
