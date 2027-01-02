import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

registerHooks({
	load(url, context, next) {
		if (!url.endsWith('.woff2')) return next(url, context);
		return {
			format: 'module',
			source: `export default ${JSON.stringify(fileURLToPath(url))}`,
			shortCircuit: true
		};
	}
});

const { DEFAULT_FONT, FONT_OPTIONS, FONT_TOKEN_NAMES, fontById } = await import('./fonts');

const FONTS = resolve(import.meta.dirname, '../../../../../packages/ui/src/tokens/fonts');
const SYSTEM =
	'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
const MAIN_FILES: Record<string, string> = {
	'Allo/Allo-BoldOblique.woff2': '2fcbeba84f64c9e56e6317cd3fe32d6b092bc34fae74b8952fca5a602b985da6',
	'Allo/Allo-LightOblique.woff2':
		'7d9c2f52b654f6565ae5eb3ce7e11917d1bd629d717ff2de23c481d3c61284b2',
	'Allo/Allo-MediumOblique.woff2':
		'2e536bf2e557db91430c2f28e3b192d424d3233205e440fb79905b614a04657e',
	'Allo/Allo-Oblique.woff2': '1cf0fd3b58f0d70ef6ab41fef4ad9581cfa03b35ab2e5cee9702be4e6a62758b',
	'Allo/Allo-SemiBoldOblique.woff2':
		'd7697e0bb48b36fc244fbedb91674b68cfb0312f6ab283b6a599f250dc949930',
	'Allo/Allo-Variable.woff2': '518367aa4fb848d72cab44f6e5addc7e6747f610978aa758f085d4036995f788',
	'Allo/OFL.txt': 'abd0d6f604be7d1471efaa0bf89bca030d4a666437bfb507b85974d127902690',
	'Atkinson_Hyperlegible/AtkinsonHyperlegibleNext-Italic-VariableFont_wght.woff2':
		'eaf98dc43e54e401fb364902a0006379acd59e7ecc1df3cc83fb127e61e7ec28',
	'Atkinson_Hyperlegible/AtkinsonHyperlegibleNext-VariableFont_wght.woff2':
		'8d9467c6a377f7044969f791f2f63c8e64fb6a6e6b02777463fa3b16e0f18317',
	'JetBrains_Mono/JetBrainsMono-Bold.woff2':
		'c503cc5ec5f8b2c7666b7ecda1adf44bd45f2e6579b2eba0fc292150416588a2',
	'JetBrains_Mono/JetBrainsMono-BoldItalic.woff2':
		'3a013466c0eee979fb9d42c2d7a8887cd3645dc8b897cfc5b71781cf982efc5a',
	'JetBrains_Mono/JetBrainsMono-Italic.woff2':
		'cb6a1b246318ed3885d7dffa14a2609297fe80e9b8e500bea33b52fa312a36a4',
	'JetBrains_Mono/JetBrainsMono-Regular.woff2':
		'a9cb1cd82332b23a47e3a1239d25d13c86d16c4220695e34b243effa999f45f2',
	'OpenDyslexic/OpenDyslexic-Bold.woff2':
		'b534a0b84ef3cca941ebdb506ce3f4e0010aa4ef881271bac8b6959dbf694fbf',
	'OpenDyslexic/OpenDyslexic-BoldItalic.woff2':
		'd055755690b99774a69e90600d1efc60b99ce05b3092155165609453b4b81c34',
	'OpenDyslexic/OpenDyslexic-Italic.woff2':
		'b18685dcb99b4ba903549d215c0ae2ab39a5087097614fd4100ae6d387332b47',
	'OpenDyslexic/OpenDyslexic-Regular.woff2':
		'0441bc21071e42db57c217f93fbc48d3b55a2987c02814c94dc93621c42e8695',
	'Plus_Jakarta_Sans/PlusJakartaSans-Italic-VariableFont_wght.woff2':
		'5624abfa2676b44a436cc534fda6f34387cd5024acfff27fe2464b3741c76131',
	'Plus_Jakarta_Sans/PlusJakartaSans-VariableFont_wght.woff2':
		'8eef75960d22121d98c3c72d935edd93e3797c016e264e09b204f86776f013d0',
	'Source_Serif_4/SourceSerif4-Italic-VariableFont_opsz,wght.woff2':
		'da5cb2c79a71c5c13623cd3c7fa545a407cbc90d3cb6ff47e9e7b1bcc926c19b',
	'Source_Serif_4/SourceSerif4-VariableFont_opsz,wght.woff2':
		'e637c3266370aa7d0fe04a80c81e95507d3a04d403cb48595a7979ac326f3288',
	'Space_Mono/SpaceMono-Bold.woff2':
		'0f7b8a91153f621a5e433c693694f26e07109bbc67c41e33f3b397acf352f2b5',
	'Space_Mono/SpaceMono-BoldItalic.woff2':
		'cbdbf3bc6101155a4edcde1d3747d9ffd2555ee1ceb50e70d1e15b9daa858e59',
	'Space_Mono/SpaceMono-Italic.woff2':
		'dc250c461bde78626d88fb9f569f7b7a2695347a785e8b9d5cee67a89af812db',
	'Space_Mono/SpaceMono-Regular.woff2':
		'8a5ae143219460729b4326f6a9e58ab7076354622478a463f872c94b15f9cb80'
};
const MAIN_CHOICES = [
	{
		id: 'default',
		name: 'Allo',
		hint: 'Orchard default',
		stack: `'Allo', ${SYSTEM}`,
		preview: "'Allo', sans-serif",
		file: 'Allo-Variable.woff2'
	},
	{
		id: 'jakarta',
		name: 'Jakarta',
		hint: 'Plus Jakarta Sans',
		stack: `'Plus Jakarta Sans', ${SYSTEM}`,
		preview: "'Plus Jakarta Sans', sans-serif",
		file: 'PlusJakartaSans-VariableFont_wght.woff2'
	},
	{ id: 'system', name: 'System', hint: 'Matches your OS', stack: SYSTEM, preview: SYSTEM },
	{
		id: 'serif',
		name: 'Serif',
		hint: 'Source Serif 4',
		stack: `'Source Serif 4', Georgia, 'Times New Roman', serif`,
		preview: "'Source Serif 4', serif",
		file: 'SourceSerif4-VariableFont_opsz,wght.woff2'
	},
	{
		id: 'mono',
		name: 'Mono',
		hint: 'JetBrains Mono',
		stack: `'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace`,
		preview: "'JetBrains Mono', monospace",
		file: 'JetBrainsMono-Regular.woff2'
	},
	{
		id: 'hyperlegible',
		name: 'Hyperlegible',
		hint: 'Built for low vision',
		stack: `'Atkinson Hyperlegible Next', ${SYSTEM}`,
		preview: "'Atkinson Hyperlegible Next', sans-serif",
		file: 'AtkinsonHyperlegibleNext-VariableFont_wght.woff2'
	},
	{
		id: 'dyslexic',
		name: 'Dyslexic',
		hint: 'Weighted letterforms',
		stack: `'OpenDyslexic', ${SYSTEM}`,
		preview: "'OpenDyslexic', sans-serif",
		file: 'OpenDyslexic-Regular.woff2'
	}
];
const MAIN_JAKARTA_TOKENS = {
	'--track-at-32': '-0.022em',
	'--track-at-24': '-0.018em',
	'--track-at-20': '-0.014em',
	'--track-at-17': '-0.01em',
	'--weight-regular': '450',
	'--weight-medium': '550',
	'--weight-semibold': '650',
	'--weight-display': '800',
	'--font-weight-normal': '450',
	'--font-weight-medium': '550',
	'--font-weight-semibold': '650',
	'--font-features-body': "'cv02', 'cv03', 'cv04', 'cv11'"
};

test('the font choices are the ones on main, with its stacks and previews', () => {
	assert.deepEqual(
		FONT_OPTIONS.map(({ id, name, hint, stack, preview, preload }) => ({
			id,
			name,
			hint,
			stack,
			preview,
			...(preload ? { file: basename(preload) } : {})
		})),
		MAIN_CHOICES
	);
	assert.equal(DEFAULT_FONT, 'default');
	assert.equal(fontById('nothing').id, 'default');
	assert.equal(fontById(null).id, 'default');
});

test('only Jakarta changes tokens, to the weights, tracking and features it has on main', () => {
	for (const font of FONT_OPTIONS) {
		assert.deepEqual(font.tokens, font.id === 'jakarta' ? MAIN_JAKARTA_TOKENS : undefined, font.id);
	}
	assert.deepEqual(FONT_TOKEN_NAMES, Object.keys(MAIN_JAKARTA_TOKENS));
});

test('every preloaded font is a file the library ships', () => {
	for (const { id, preload } of FONT_OPTIONS) {
		if (!preload) continue;
		assert.ok(preload.startsWith(FONTS), `${id} loads ${preload}`);
		assert.ok(readFileSync(preload).length > 0, id);
	}
});

test('the font files are the set on main, byte for byte', () => {
	const found = Object.fromEntries(
		readdirSync(FONTS, { recursive: true, withFileTypes: true })
			.filter((entry) => entry.isFile())
			.map((entry) => {
				const file = join(entry.parentPath, entry.name);
				return [
					file.slice(FONTS.length + 1),
					createHash('sha256').update(readFileSync(file)).digest('hex')
				];
			})
			.sort(([a], [b]) => a.localeCompare(b))
	);
	assert.deepEqual(found, MAIN_FILES);
});
