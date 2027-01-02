import { clamp, ensureContrastAll, hexToOklch, oklch } from '@orchardlabs/ui/tokens/color';
import {
	composePalette,
	type ComposedPalette,
	type SimpleThemeColors
} from '@orchardlabs/ui/tokens/generate';
import {
	HUE_SCALES,
	TEXT_TARGET,
	generateScales as libraryScales,
	paletteHues,
	type HueScale,
	type ScaleVars
} from '@orchardlabs/ui/tokens/scales';
import { maxChroma, type Scheme, type ThemeSpec } from '@orchardlabs/ui/tokens/spec';

export * from '@orchardlabs/ui/tokens/scales';

export const FAINT_TARGET = 3;

type Tone = { l: number; c: number };

const GROUND: Tone = { l: 0.972, c: 0.007 };
const SURFACE_L = 0.997;
const EDGE: Tone = { l: 0.67, c: 0.01 };
const FAINT: Tone = { l: 0.6, c: 0.01 };
const TEXT_STEP: Tone = { l: 0.5, c: 0.95 };
const STATUS_VIVIDNESS = 0.9;
const STATUS_HUE: Record<Exclude<HueScale, 'accent'>, number> = {
	red: 25,
	amber: 75,
	green: 152,
	blue: 255
};
const PIN: Partial<Record<HueScale, keyof SimpleThemeColors>> = {
	accent: 'accent',
	red: 'error',
	amber: 'warning',
	green: 'success'
};

function tone(hex: string): { hue: number; vividness: number } {
	const { l, c, h } = hexToOklch(hex);
	const ceiling = maxChroma(h, l);
	return { hue: h, vividness: ceiling > 0 ? clamp(c / ceiling, 0, 1) : 0 };
}

function mainLightScales(
	spec: ThemeSpec,
	{ simple, colors, pinned }: ComposedPalette,
	scales: ScaleVars
): ScaleVars {
	const ground = hexToOklch(colors.centerChannelBg);
	const card = hexToOklch(colors.cardBg);
	const tint = clamp(ground.c / GROUND.c, 0, 4);
	const hue = ground.c < 0.002 ? card.h : ground.h;
	const lift = (card.l - SURFACE_L) / 2;
	const neutral = ({ l, c }: Tone) => {
		const shifted = clamp(l + lift, 0.02, 0.999);
		return oklch(shifted, Math.min(c * tint, maxChroma(hue, shifted)), hue);
	};
	const grounds = ['app', 'surface', 'raised'].map((step) => scales[`--neutral-${step}`]);
	const own = (name: string) => [1, 2, 3].map((step) => scales[`--${name}-${step}`]);
	const out: ScaleVars = {
		...scales,
		'--neutral-7': neutral(EDGE),
		'--neutral-8': ensureContrastAll(neutral(FAINT), grounds, FAINT_TARGET),
		'--neutral-9': pinned.has('muted')
			? colors.surfaceMuted
			: ensureContrastAll(colors.surfaceMuted, [...grounds, ...own('neutral')], TEXT_TARGET)
	};
	const { accent, vividness } = paletteHues(spec);
	for (const name of HUE_SCALES) {
		const pin = PIN[name];
		const pinnedHex = pin && pinned.has(pin) ? simple[pin] : null;
		if (pinnedHex && name !== 'accent') {
			out[`--${name}-9`] = pinnedHex;
			continue;
		}
		const base = pinnedHex
			? tone(pinnedHex)
			: name === 'accent'
				? { hue: accent, vividness }
				: { hue: STATUS_HUE[name], vividness: STATUS_VIVIDNESS };
		const raw = oklch(
			TEXT_STEP.l,
			maxChroma(base.hue, TEXT_STEP.l) * clamp(base.vividness * TEXT_STEP.c, 0, 1),
			base.hue
		);
		out[`--${name}-9`] = ensureContrastAll(raw, [...grounds, ...own(name)], TEXT_TARGET);
	}
	return out;
}

export function readableScales(scales: ScaleVars): ScaleVars {
	const grounds = ['app', 'surface', 'raised'].map((step) => scales[`--neutral-${step}`]);
	const out: ScaleVars = { ...scales };
	for (const name of ['neutral', ...HUE_SCALES]) {
		const own = [1, 2, 3].map((step) => scales[`--${name}-${step}`]);
		out[`--${name}-9`] = ensureContrastAll(
			scales[`--${name}-9`],
			[...grounds, ...own],
			TEXT_TARGET
		);
	}
	return out;
}

export function generateScales(
	spec: ThemeSpec,
	scheme: Scheme,
	palette?: ComposedPalette
): ScaleVars {
	const composed = palette ?? composePalette(spec, scheme);
	const scales = libraryScales(spec, scheme, composed);
	return scheme === 'dark' ? scales : mainLightScales(spec, composed, scales);
}
