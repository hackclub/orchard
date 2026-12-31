import { contrastRatio, ensureContrastAll, mixHex } from '@orchardlabs/ui/tokens/color';
import type { ComposedPalette } from '@orchardlabs/ui/tokens/generate';
import { materialVars } from '@orchardlabs/ui/tokens/materials';
import { HUE_SCALES, generateScales } from '@orchardlabs/ui/tokens/scales';
import type { Scheme, ThemeSpec } from '@orchardlabs/ui/tokens/spec';

export type Contrast = 'default' | 'high';
export type MotionTier = 'full' | 'reduced' | 'off';

export type LibraryTheme = {
	spec: ThemeSpec;
	scheme: Scheme;
	palette?: ComposedPalette;
	contrast?: Contrast;
};

const HIGH = { text: 7, soft: 4.5, edge: 3 };
const SOFT_SHARE = 0.7;
const GROUNDS = ['app', 'surface', 'raised', '1', '2', '3'];

const weakest = (color: string, grounds: string[]) =>
	Math.min(...grounds.map((ground) => contrastRatio(color, ground)));

function sharpened(scales: Record<string, string>): Record<string, string> {
	const grounds = GROUNDS.map((step) => scales[`--neutral-${step}`]);
	const ink = ensureContrastAll(scales['--neutral-10'], grounds, HIGH.text);
	const softened = (step: string, target: number) => {
		const color = scales[step];
		return weakest(mixHex(color, ink, SOFT_SHARE), grounds) >= target
			? color
			: ensureContrastAll(color, grounds, target);
	};
	const hues = HUE_SCALES.map((hue) => `--${hue}-9`);
	return {
		...scales,
		...Object.fromEntries(
			hues.map((step) => [step, ensureContrastAll(scales[step], grounds, HIGH.soft)])
		),
		'--neutral-10': ink,
		'--neutral-9': softened('--neutral-9', HIGH.text),
		'--neutral-8': ensureContrastAll(softened('--neutral-8', HIGH.soft), grounds, HIGH.edge),
		'--neutral-7': ensureContrastAll(scales['--neutral-7'], grounds, HIGH.edge)
	};
}

export function libraryVars({
	spec,
	scheme,
	palette,
	contrast = 'default'
}: LibraryTheme): Record<string, string> {
	const generated = generateScales(spec, scheme, palette);
	const scales = contrast === 'high' ? sharpened(generated) : generated;
	return { ...scales, ...materialVars(scales, scheme) };
}

export const contrastClasses = (contrast: Contrast) => ({ 'contrast-high': contrast === 'high' });

export const transparencyClasses = (reduced: boolean) => ({ 'reduce-transparency': reduced });

export const motionClasses = (tier: MotionTier, forced: boolean) => ({
	'motion-reduce': tier !== 'full',
	'motion-off': tier === 'off',
	'motion-full': forced
});

export function paintClasses(root: Element, classes: Record<string, boolean>) {
	for (const [name, on] of Object.entries(classes)) root.classList.toggle(name, on);
}
