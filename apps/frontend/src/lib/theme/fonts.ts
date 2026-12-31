import alloFont from '@orchardlabs/ui/fonts/Allo/Allo-Core.woff2';
import jakartaFont from '@orchardlabs/ui/fonts/Plus_Jakarta_Sans/PlusJakartaSans-VariableFont_wght.woff2';
import serifFont from '@orchardlabs/ui/fonts/Source_Serif_4/SourceSerif4-VariableFont_opsz,wght.woff2';
import monoFont from '@orchardlabs/ui/fonts/JetBrains_Mono/JetBrainsMono-Regular.woff2';
import hyperlegibleFont from '@orchardlabs/ui/fonts/Atkinson_Hyperlegible/AtkinsonHyperlegibleNext-VariableFont_wght.woff2';
import dyslexicFont from '@orchardlabs/ui/fonts/OpenDyslexic/OpenDyslexic-Regular.woff2';

export type FontId =
	| 'default'
	| 'jakarta'
	| 'system'
	| 'serif'
	| 'mono'
	| 'hyperlegible'
	| 'dyslexic';

export type FontOption = {
	id: FontId;
	name: string;
	hint: string;
	stack: string;
	preview: string;
	preload?: string;
	tokens?: Record<string, string>;
};

const FIXED_TRACKING: Record<string, string> = {
	'--track-hero': '-0.035em',
	'--track-display': '-0.022em',
	'--track-title-1': '-0.018em',
	'--track-title-2': '-0.014em',
	'--track-title-3': '-0.01em',
	'--track-headline': '-0.006em'
};

const CLASSIC_TOKENS: Record<string, string> = {
	...FIXED_TRACKING,
	'--weight-regular': '450',
	'--weight-medium': '550',
	'--weight-semibold': '650',
	'--weight-display': '800',
	'--font-weight-normal': '450',
	'--font-weight-medium': '550',
	'--font-weight-semibold': '650',
	'--font-features-body': "'cv02', 'cv03', 'cv04', 'cv11'"
};

const SYSTEM =
	'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

export const FONT_OPTIONS: FontOption[] = [
	{
		id: 'default',
		name: 'Allo',
		hint: 'Orchard default',
		stack: `'Allo', 'Allo Fallback', ${SYSTEM}`,
		preview: "'Allo', sans-serif",
		preload: alloFont
	},
	{
		id: 'jakarta',
		name: 'Jakarta',
		hint: 'Plus Jakarta Sans',
		stack: `'Plus Jakarta Sans', ${SYSTEM}`,
		preview: "'Plus Jakarta Sans', sans-serif",
		preload: jakartaFont,
		tokens: CLASSIC_TOKENS
	},
	{
		id: 'system',
		name: 'System',
		hint: 'Matches your OS',
		stack: SYSTEM,
		preview: SYSTEM,
		tokens: FIXED_TRACKING
	},
	{
		id: 'serif',
		name: 'Serif',
		hint: 'Source Serif 4',
		stack: `'Source Serif 4', Georgia, 'Times New Roman', serif`,
		preview: "'Source Serif 4', serif",
		preload: serifFont,
		tokens: FIXED_TRACKING
	},
	{
		id: 'mono',
		name: 'Mono',
		hint: 'JetBrains Mono',
		stack: `'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace`,
		preview: "'JetBrains Mono', monospace",
		preload: monoFont,
		tokens: FIXED_TRACKING
	},
	{
		id: 'hyperlegible',
		name: 'Hyperlegible',
		hint: 'Built for low vision',
		stack: `'Atkinson Hyperlegible Next', ${SYSTEM}`,
		preview: "'Atkinson Hyperlegible Next', sans-serif",
		preload: hyperlegibleFont,
		tokens: FIXED_TRACKING
	},
	{
		id: 'dyslexic',
		name: 'Dyslexic',
		hint: 'Weighted letterforms',
		stack: `'OpenDyslexic', ${SYSTEM}`,
		preview: "'OpenDyslexic', sans-serif",
		preload: dyslexicFont,
		tokens: FIXED_TRACKING
	}
];

export const DEFAULT_FONT: FontId = 'default';

export const FONT_TOKEN_NAMES = [
	...new Set(FONT_OPTIONS.flatMap((font) => Object.keys(font.tokens ?? {})))
];

export function fontById(id: string | null | undefined): FontOption {
	return FONT_OPTIONS.find((f) => f.id === id) ?? FONT_OPTIONS[0];
}
