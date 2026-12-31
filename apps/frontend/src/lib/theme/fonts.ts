import alloFont from '@orchardlabs/ui/fonts/Allo/Allo-Core.woff2';
import jakartaFont from '@orchardlabs/ui/fonts/Plus_Jakarta_Sans/PlusJakartaSans-VariableFont_wght.woff2';
import serifFont from '@orchardlabs/ui/fonts/Source_Serif_4/SourceSerif4-VariableFont_opsz,wght.woff2';
import monoFont from '@orchardlabs/ui/fonts/JetBrains_Mono/JetBrainsMono-Regular.woff2';
import monoMediumFont from '@orchardlabs/ui/fonts/JetBrains_Mono/JetBrainsMono-Medium.woff2';
import monoBoldFont from '@orchardlabs/ui/fonts/JetBrains_Mono/JetBrainsMono-Bold.woff2';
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
	faces?: { family: string; files: string[] };
};

const FIXED_TRACKING: Record<string, string> = {
	'--track-at-56': '-0.035em',
	'--track-at-32': '-0.022em',
	'--track-at-24': '-0.018em',
	'--track-at-20': '-0.014em',
	'--track-at-17': '-0.01em',
	'--track-at-15': '-0.006em'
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
		preload: alloFont,
		faces: { family: 'Allo', files: [alloFont] }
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
		tokens: FIXED_TRACKING,
		faces: {
			family: 'JetBrains Mono',
			files: [monoFont, monoMediumFont, monoBoldFont]
		}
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

type OptionalFace = { family: string; url: string; descriptors: FontFaceDescriptors };

const brought = new Set<string>();
let optionalFaces: OptionalFace[] = [];

function rulesOf(sheet: CSSStyleSheet) {
	try {
		return [...sheet.cssRules];
	} catch {
		return [];
	}
}

const bareFamily = (family: string) => family.replace(/["']/g, '');

function readOptionalFaces() {
	return [...document.styleSheets].flatMap((sheet) =>
		rulesOf(sheet).flatMap((rule): OptionalFace[] => {
			if (!(rule instanceof CSSFontFaceRule)) return [];
			const read = (name: string) => rule.style.getPropertyValue(name);
			const file = read('src').match(/url\(["']?([^"')]+)/)?.[1];
			if (!file || read('font-display') !== 'optional') return [];
			return [
				{
					family: bareFamily(read('font-family')),
					url: new URL(file, sheet.href ?? document.baseURI).href,
					descriptors: {
						weight: read('font-weight') || 'normal',
						style: read('font-style') || 'normal',
						unicodeRange: read('unicode-range') || 'U+0-10FFFF'
					}
				}
			];
		})
	);
}

const faceKey = ({ family, weight, style, unicodeRange }: FontFace) =>
	[bareFamily(family), weight, style, unicodeRange].join('|');

function bringFaces(wanted: (face: OptionalFace, arrived: boolean) => boolean) {
	if (!optionalFaces.length) optionalFaces = readOptionalFaces();
	const loaded = new Set(
		[...document.fonts].filter(({ status }) => status === 'loaded').map(faceKey)
	);
	for (const optional of optionalFaces) {
		const { family, url, descriptors } = optional;
		if (brought.has(url)) continue;
		const face = new FontFace(family, `url(${JSON.stringify(url)})`, descriptors);
		if (!wanted(optional, loaded.has(faceKey(face)))) continue;
		brought.add(url);
		face.load().then(
			() => document.fonts.add(face),
			() => brought.delete(url)
		);
	}
}

export function bringFont(id: FontId) {
	const { faces } = fontById(id);
	if (!faces) return;
	const files = faces.files.map((file) => new URL(file, document.baseURI).href);
	bringFaces(
		({ family, url }, arrived) => family === faces.family && (arrived || files.includes(url))
	);
}

export const bringArrivedFonts = () => bringFaces((_, arrived) => arrived);
