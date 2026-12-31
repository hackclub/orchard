import { paletteVars, type Contrast } from '@orchardlabs/ui/tokens';
import type { ComposedPalette } from '@orchardlabs/ui/tokens/generate';
import type { Scheme, ThemeSpec } from '@orchardlabs/ui/tokens/spec';

export type { Contrast };
export type MotionTier = 'full' | 'reduced' | 'off';

export type LibraryTheme = {
	spec: ThemeSpec;
	scheme: Scheme;
	palette?: ComposedPalette;
	contrast?: Contrast;
};

export const libraryVars = ({ spec, scheme, palette, contrast }: LibraryTheme) =>
	paletteVars(spec, scheme, palette, contrast);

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
