import { paletteVars, type Contrast } from '@orchardlabs/ui/tokens';
import type { ComposedPalette } from '@orchardlabs/ui/tokens/generate';
import { materialVars } from '@orchardlabs/ui/tokens/materials';
import type { Scheme, ThemeSpec } from '@orchardlabs/ui/tokens/spec';
import { generateScales, readableScales } from './scales';

export type { Contrast };
export type MotionTier = 'full' | 'reduced' | 'off';

export type LibraryTheme = {
	spec: ThemeSpec;
	scheme: Scheme;
	palette?: ComposedPalette;
	contrast?: Contrast;
};

const LEGACY_NAMES = {
	'--surface-border': 'var(--border-default)',
	'--dropdown-border': 'var(--border-default)',
	'--surface-muted': 'var(--text-muted)'
};

const MAIN_HIGH_LIGHT: Record<string, string> = {
	'--border-default': 'var(--neutral-6)',
	'--text-faint': 'var(--neutral-9)',
	'--surface-border': '#9a7c7e',
	'--dropdown-border': '#9a7c7e',
	'--surface-muted': '#645254'
};

const MAIN_HIGH_DARK: typeof LEGACY_NAMES = { ...LEGACY_NAMES, '--surface-muted': '#efdddf' };

export const CONTRAST_NAMES = Object.keys(MAIN_HIGH_LIGHT).filter(
	(name) => !(name in LEGACY_NAMES)
);

export function libraryVars({
	spec,
	scheme,
	palette,
	contrast
}: LibraryTheme): Record<string, string> {
	const high = contrast === 'high';
	if (scheme === 'dark') {
		return {
			...paletteVars(spec, scheme, palette, contrast),
			...(high ? MAIN_HIGH_DARK : LEGACY_NAMES)
		};
	}
	const generated = generateScales(spec, scheme, palette);
	if (high) {
		const scales = readableScales(generated);
		return { ...scales, ...materialVars(scales, scheme), ...MAIN_HIGH_LIGHT };
	}
	const materials = Object.entries(paletteVars(spec, scheme, palette, contrast)).filter(([name]) =>
		name.startsWith('--material-')
	);
	return { ...generated, ...Object.fromEntries(materials), ...LEGACY_NAMES };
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
