import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const FRONTEND_ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
export const REPO_ROOT = resolve(FRONTEND_ROOT, '..', '..');
export const COUNT_KEYS = [
	'hexColors',
	'legacyTokens',
	'legacyClasses',
	'statusTextFills',
	'rawControls'
];

const LEGACY_TOKENS =
	/var\(--(?:center-channel|sidebar-(?!animating)|mention-|online-indicator|away-indicator|dnd-indicator|control-(?:bg|hover-bg|text)|dropdown-(?:bg|border|hover-bg)|org-trigger|surface-(?:bg|border|muted)|card-bg|button-(?:bg|color)|error-text-color|link-color|new-message-separator|warning-(?:bg|border|text)|success-(?:bg|border|text|muted)|info-(?:bg|border|text))/g;

const LEGACY_CLASSES = new Set([
	'btn',
	'btn-primary',
	'btn-secondary',
	'btn-ghost',
	'btn-danger',
	'btn-sm',
	'card',
	'card-header',
	'card-body',
	'badge',
	'badge-success',
	'badge-warning',
	'badge-error',
	'badge-info',
	'badge-neutral',
	'input',
	'alert',
	'alert-error',
	'alert-warning',
	'alert-info',
	'alert-success',
	'dropdown',
	'dropdown-item',
	'skeleton'
]);

const STATUS_TEXT_FILLS =
	/background(?:-color)?:\s*var\(--status-(?:success|error|warning|info|neutral|progress|deploy)\)/g;
const HEX = /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b/g;
const RAW_CONTROL = /<(?:button|input|select|textarea)(?=[\s/>])/g;
const LIBRARY_DIRS = [
	join('src', 'lib', 'components', 'ui') + '/',
	join('packages', 'ui') + '/',
	join('packages', 'graft-ui', 'kept') + '/',
	join('apps', 'ui-docs') + '/'
];

export function isLibraryFile(file) {
	const normalized = file.split('\\').join('/');
	return LIBRARY_DIRS.some((dir) => normalized.includes(dir.split('\\').join('/')));
}

function markup(content) {
	return content
		.replace(/<script\b[\s\S]*?<\/script>/g, '')
		.replace(/<style\b[\s\S]*?<\/style>/g, '');
}

export const STYLE_KEYS = ['rawRadii', 'rawSpacing', 'rawSizes', 'rawDurations', 'rawType'];

const RADIUS_PROP = /^(?:border(?:-\w+)*-radius|--(?:[\w-]*-)?(?:r|radius))$/;
const CAPSULE = /var\(--radius-(?:mark|control|switch|strip)(?:-\w+)?\)/;
const SPACING_PROP =
	/^(?:(?:scroll-)?(?:padding|margin)(?:-\w+)*|(?:row-|column-)?gap|--(?:[\w-]*-)?(?:pad|gap|gutter)(?:-[xy])?)$/;
const SIZE_PROP = /^(?:min-)?(?:height|block-size)$/;
const DURATION_PROP =
	/^(?:transition|animation)(?:-(?:duration|delay|timing-function|property))?$|^--[\w-]*-(?:dur|duration|delay)$/;
const TYPE_PROP = /^(?:font|font-size|font-weight|letter-spacing)$/;
const STOCK_TEXT = /var\(--text-(?:xs|sm|base|lg|[2-9]?xl)[),]/;
const TYPE_CLASS =
	/(?<![\w-])(?:text-(?:xs|sm|base|lg|[2-9]?xl|\[(?:length:)?[\d.]+(?:px|rem|em)\])|font-(?:thin|extralight|light|bold|extrabold|black|\[\d+\])|tracking-(?:tighter|tight|wide|wider|widest|\[[^\]]+\]))(?![\w-])/g;
const LENGTH = /(?<![\w.#-])-?(?:\d+\.?\d*|\.\d+)(?:rem|px|em|ch|vw|vh|vmin|vmax)\b/g;
const TIME = /(?<![\w.-])-?(?:\d+\.?\d*|\.\d+)m?s\b/g;
const EASING =
	/cubic-bezier\(|(?<![\w-])(?:ease(?:-in)?(?:-out)?|linear)(?![\w(-])|(?<![\w-])all(?![\w-])|--dur-(?:fast|base)/;
const HAIRLINE = /^-?[12]px$/;
const CONTROL_HEIGHTS = new Set([28, 30, 32, 34, 36, 38, 40, 42, 44, 48, 52, 56]);
const SPACE_CLASS =
	/(?<![\w-])-?(?:gap(?:-[xy])?|[pm][xytblrse]?|space-[xy])-(\[[^\]]+\]|\d+(?:\.\d+)?)(?![\w.-])/g;
const SPACE_STEPS = new Set(['0', '0.5', '1', '2', '3', '4', '5', '6', '8', '10', '12', '16']);
const RADIUS_CLASS = /(?<![\w-])rounded(?:-[trblse]{1,2})?-\[[^\]]+\]/g;
const MOTION_CLASS =
	/(?<![\w-])(?:duration-(?:\d+|\[[^\]]+\])|delay-(?:\d+|\[[^\]]+\])|ease-(?:in|out|in-out|linear|\[[^\]]+\])|transition-all)(?![\w-])/g;
const MOTION_PARAM =
	/\b(?:in|out|transition):\w+=\{\{[^}]*\b(?:duration|delay):\s*-?(?!0\b)[\d.]+/g;

const isZero = (length) => Number.parseFloat(length) === 0;
const literals = (value, pattern) =>
	(value.match(pattern) ?? []).filter((literal) => !isZero(literal));
const offGrid = (value) => literals(value, LENGTH).filter((literal) => !HAIRLINE.test(literal));
const QUOTED =
	/\/\*[\s\S]*?\*\/|url\((?:"[^"]*"|'[^']*'|[^)]*)\)|"(?:[^"\\]|\\[\s\S])*"|'(?:[^'\\]|\\[\s\S])*'/g;
const plain = (css) =>
	css.replace(QUOTED, (text) => {
		if (text.startsWith('/*')) return '';
		return text.startsWith('url(') ? 'url()' : '""';
	});

export function cssRules(css) {
	const rules = [];
	const open = [{ selector: '', declarations: [] }];
	let text = '';
	let depth = 0;
	const declare = () => {
		const colon = text.indexOf(':');
		if (colon > 0 && !text.trim().startsWith('@')) {
			open.at(-1).declarations.push({
				prop: text.slice(0, colon).trim(),
				value: text
					.slice(colon + 1)
					.replace(/!\s*important\s*$/, '')
					.trim()
			});
		}
		text = '';
	};
	for (const char of plain(css)) {
		if (char === '(') depth++;
		if (char === ')') depth--;
		if (depth > 0 || !'{};'.includes(char)) {
			text += char;
			continue;
		}
		if (char === '{') {
			open.push({ selector: text.trim(), declarations: [] });
			text = '';
			continue;
		}
		declare();
		if (char === '}' && open.length > 1) rules.push(open.pop());
	}
	declare();
	rules.push(open[0]);
	return rules.filter((rule) => rule.declarations.length);
}

const FIXED = /^(\d+\.?\d*|\.\d+)(rem|px)$/;
const DEEP_PAD = /^var\(--(?:space-(?:[3-9]|\d\d)|card-pad(?:-\w+)?)\)/;
const CONTROL_PX = { sm: 28, md: 32, lg: 40 };
const MARK = /var\(--radius-mark(?:-\w+)?\)/;
const MARK_HEIGHT = 24;
const FIELD = /(?:input|btn|button|tab|toggle|search|trigger)\b(?!.*-icon)/;

const declared = (rule, prop) => rule.declarations.find((d) => d.prop === prop)?.value;
const interactive = (rule) => declared(rule, 'cursor') === 'pointer' || FIELD.test(rule.selector);

function iconBox(rule) {
	const width = declared(rule, 'width');
	const size = width?.match(FIXED);
	if (!size || width !== declared(rule, 'height') || interactive(rule)) return false;
	return Number(size[1]) * (size[2] === 'rem' ? 16 : 1) >= 20;
}

function pixels(value = '') {
	const fixed = value.match(FIXED);
	if (fixed) return Number(fixed[1]) * (fixed[2] === 'rem' ? 16 : 1);
	return CONTROL_PX[value.match(/^var\(--control-(sm|md|lg)\)$/)?.[1]] ?? 0;
}

const tallMark = (rule, value) =>
	MARK.test(value) &&
	['height', 'min-height', 'block-size', 'min-block-size'].some(
		(prop) => pixels(declared(rule, prop)) > MARK_HEIGHT
	);

function textBox(rule) {
	if (declared(rule, 'flex-direction') === 'column') return true;
	if (declared(rule, 'white-space')?.startsWith('pre')) return true;
	const pad = declared(rule, 'padding-block') ?? declared(rule, 'padding') ?? '';
	return DEEP_PAD.test(pad);
}

const WRAPPED = /<(?:Textarea|textarea|ToneTile|IconTile)\b/g;

function wrappersOf(content) {
	const template = markup(content);
	return [...template.matchAll(WRAPPED)].flatMap((match) => {
		const before = template.slice(0, match.index).trimEnd();
		if (!before.endsWith('>')) return [];
		const tag = before.slice(before.lastIndexOf('<'));
		return [...(tag.match(/^<[a-z][\s\S]*?\sclass="([^"]*)"/)?.[1].matchAll(/[\w-]+/g) ?? [])].map(
			([name]) => name
		);
	});
}

const wraps = (rule, wrappers) =>
	wrappers.some((name) =>
		rule.selector.split(',').some((selector) => selector.trim().endsWith(`.${name}`))
	);

function rawRadius(prop, value, rule, wrappers) {
	if (value === '50%') return false;
	if (offGrid(value).length) return true;
	if (/(?<![\w.-])[1-9]\d*%/.test(value)) return true;
	if (prop.startsWith('--')) return false;
	const shape = rule.declarations.find((d) => d.prop === 'corner-shape')?.value;
	const scaled = value.includes('--corner-scale');
	if (scaled) return !shape || shape.includes('--corner-capsule') || CAPSULE.test(value);
	if (CAPSULE.test(value))
		return (
			shape !== 'var(--corner-capsule)' ||
			iconBox(rule) ||
			textBox(rule) ||
			tallMark(rule, value) ||
			wraps(rule, wrappers)
		);
	return /var\(--radius-(?!pill)/.test(value);
}

const squareOf = (rule, value) =>
	rule.declarations.some(
		({ prop, value: other }) => /^(?:min-)?width$/.test(prop) && other === value
	);

function rawSize(value, rule) {
	const literal = value.match(/^(\d+\.?\d*|\.\d+)(rem|px)$/);
	if (!literal || squareOf(rule, value)) return false;
	return CONTROL_HEIGHTS.has(Number(literal[1]) * (literal[2] === 'rem' ? 16 : 1));
}

function rawType(prop, value) {
	if (STOCK_TEXT.test(value)) return true;
	if (prop === 'font-weight') return /^\d+$/.test(value);
	if (prop === 'font' && /(?<![\w.-])[1-9]\d{2}(?=\s)/.test(value)) return true;
	return literals(value, LENGTH).length > 0;
}

function rawDuration(prop, value) {
	return value
		.split(/,(?![^(]*\))/)
		.filter((item) => !/\binfinite\b/.test(item))
		.some((item) => literals(item, TIME).length > 0 || EASING.test(item));
}

export function rawDeclarations(css, wrappers = []) {
	return cssRules(css).flatMap((rule) =>
		rule.declarations.flatMap(({ prop, value }) => {
			const found = (key) => [{ key, selector: rule.selector, prop, value }];
			if (RADIUS_PROP.test(prop))
				return rawRadius(prop, value, rule, wrappers) ? found('rawRadii') : [];
			if (SPACING_PROP.test(prop)) {
				return offGrid(value).length ? found('rawSpacing') : [];
			}
			if (TYPE_PROP.test(prop)) return rawType(prop, value) ? found('rawType') : [];
			if (SIZE_PROP.test(prop)) return rawSize(value, rule) ? found('rawSizes') : [];
			if (DURATION_PROP.test(prop)) return rawDuration(prop, value) ? found('rawDurations') : [];
			return [];
		})
	);
}

function styleSources(content, file) {
	if (file.endsWith('.css')) return [content];
	const template = markup(content);
	return [
		...[...content.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)].map((match) => match[1]),
		...attributeTexts(template, /\sstyle=(?=["'{])/g).map(({ text }) => text),
		...attributeTexts(template, /\sstyle:([\w-]+)=(?=["'{])/g).map(
			({ name, text }) => `${name}: ${text}`
		)
	];
}

function attributeTexts(content, opening) {
	return [...content.matchAll(opening)].flatMap((match) => {
		const start = match.index + match[0].length;
		const texts =
			content[start] === '{'
				? expressionTexts(content.slice(start + 1, closingBrace(content, start)))
				: quotedTexts(content, start).texts;
		return texts.map((text) => ({ name: match[1], text }));
	});
}

function quotedTexts(source, start) {
	const quote = source[start];
	const found = [];
	let text = '';
	let i = start + 1;
	for (; i < source.length && source[i] !== quote; i++) {
		if (source[i] === '\\') {
			text += source.slice(i, ++i + 1);
		} else if (source[i] === '{' || (source[i] === '$' && source[i + 1] === '{')) {
			const open = source.indexOf('{', i);
			const end = closingBrace(source, open);
			found.push(...expressionTexts(source.slice(open + 1, end)));
			text += 'var(--set)';
			i = end;
		} else {
			text += source[i];
		}
	}
	return { texts: [text, ...found], end: i };
}

function expressionTexts(source) {
	const expression = source.replace(COMPARED, '');
	const found = [];
	for (let i = 0; i < expression.length; i++) {
		if (!'\'"`'.includes(expression[i])) continue;
		const { texts, end } = quotedTexts(expression, i);
		found.push(...texts);
		i = end;
	}
	return found;
}

const badClass = (step) =>
	step.startsWith('[') ? !step.includes('var(--') : !SPACE_STEPS.has(step);

const classTexts = (template) =>
	[...template.matchAll(/\s(?:\w*C|c)lass=(?=["'{])/g)]
		.flatMap((match) => attributeClasses(template, match.index + match[0].length))
		.concat([...template.matchAll(/\sclass:([^\s=>]+)/g)].map((match) => match[1]))
		.join('\n');

export function rawStyles(content, file = '') {
	const css = file.endsWith('.css');
	const classes = css
		? [...content.matchAll(/@apply([^;]*);/g)].map((match) => match[1]).join('\n')
		: markup(content);
	const wrappers = css ? [] : wrappersOf(content);
	const listed = (key, matches) =>
		matches.map((value) => ({ key, selector: '', prop: 'class', value }));
	return [
		...styleSources(content, file).flatMap((source) => rawDeclarations(source, wrappers)),
		...listed(
			'rawRadii',
			(classes.match(RADIUS_CLASS) ?? []).filter((c) => !c.includes('var(--'))
		),
		...listed(
			'rawSpacing',
			[...(css ? classes : classTexts(classes)).matchAll(SPACE_CLASS)]
				.filter((match) => badClass(match[1]))
				.map(([text]) => text)
		),
		...listed('rawType', (css ? classes : classTexts(classes)).match(TYPE_CLASS) ?? []),
		...listed('rawDurations', [
			...(classes.match(MOTION_CLASS) ?? []),
			...(classes.match(MOTION_PARAM) ?? [])
		])
	];
}

export function scanStyles(content, file = '') {
	const raw = rawStyles(content, file);
	return Object.fromEntries(
		STYLE_KEYS.map((key) => [key, raw.filter((found) => found.key === key).length])
	);
}

export function countHex(content) {
	return (content.match(HEX) ?? []).length;
}

export function countLegacyTokens(content) {
	return (content.match(LEGACY_TOKENS) ?? []).length;
}

export function countStatusTextFills(content) {
	return (content.match(STATUS_TEXT_FILLS) ?? []).length;
}

const COMPARED = /[!=]==?\s*(?:'[^']*'|"[^"]*")|(?:'[^']*'|"[^"]*")\s*[!=]==?/g;
const STRING = /'([^'\n]*)'|"([^"\n]*)"|`([^`]*)`/g;

function closingBrace(content, start) {
	let depth = 0;
	for (let i = start; i < content.length; i++) {
		if (content[i] === '{') depth++;
		else if (content[i] === '}' && --depth === 0) return i;
	}
	return content.length;
}

function expressionClasses(source) {
	const expression = source.replace(COMPARED, '');
	return [
		...[...expression.matchAll(STRING)].map((match) => match[1] ?? match[2] ?? match[3]),
		...[...expression.replace(STRING, '').matchAll(/[{,]\s*(\w+)\s*:/g)].map((match) => match[1])
	];
}

function attributeClasses(content, start) {
	const quote = content[start];
	if (quote === '{')
		return expressionClasses(content.slice(start + 1, closingBrace(content, start)));
	const found = [];
	let text = '';
	for (let i = start + 1; i < content.length && content[i] !== quote; i++) {
		if (content[i] !== '{') {
			text += content[i];
			continue;
		}
		const end = closingBrace(content, i);
		found.push(...expressionClasses(content.slice(i + 1, end)));
		text += ' ';
		i = end;
	}
	return [text, ...found];
}

export function countLegacyClasses(content) {
	const found = [
		...[...content.matchAll(/\bclass=(?=["'{])/g)].flatMap((match) =>
			attributeClasses(content, match.index + match[0].length)
		),
		...[...content.matchAll(/\sclass:([\w-]+)/g)].map((match) => match[1])
	];
	return found.flatMap((text) => text.split(/[\s${}]+/)).filter((name) => LEGACY_CLASSES.has(name))
		.length;
}

export function countRawControls(content) {
	return (markup(content).match(RAW_CONTROL) ?? []).length;
}

export function scanSource(content, file = '') {
	const library = isLibraryFile(file);
	return {
		hexColors: countHex(content),
		legacyTokens: countLegacyTokens(content),
		legacyClasses: library ? 0 : countLegacyClasses(content),
		statusTextFills: countStatusTextFills(content),
		rawControls: library ? 0 : countRawControls(content)
	};
}

function walk(path, out, extensions) {
	const stat = statSync(path);
	if (stat.isDirectory()) {
		for (const entry of readdirSync(path)) {
			if (entry === 'node_modules' || entry === '.svelte-kit') continue;
			walk(join(path, entry), out, extensions);
		}
	} else if (extensions.some((extension) => path.endsWith(extension))) {
		out.push(path);
	}
	return out;
}

export function scanPaths(paths, { root = REPO_ROOT, extensions = ['.svelte'] } = {}) {
	const result = {};
	for (const input of Array.isArray(paths) ? paths : [paths]) {
		const abs = resolve(root, input);
		for (const file of walk(abs, [], extensions)) {
			result[relative(root, file)] = scanSource(readFileSync(file, 'utf8'), relative(root, file));
		}
	}
	return result;
}

export function totals(perFile, prefix = '') {
	const sum = Object.fromEntries(COUNT_KEYS.map((key) => [key, 0]));
	for (const [file, counts] of Object.entries(perFile)) {
		if (prefix && file !== prefix && !file.startsWith(`${prefix}/`)) continue;
		for (const key of COUNT_KEYS) sum[key] += counts[key];
	}
	return sum;
}

export function scanTotals(paths, options) {
	const perFile = scanPaths(paths, options);
	return Object.fromEntries(
		(Array.isArray(paths) ? paths : [paths]).map((input) => {
			const rel = relative(options?.root ?? REPO_ROOT, resolve(options?.root ?? REPO_ROOT, input));
			return [input, totals(perFile, rel)];
		})
	);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const targets = process.argv.slice(2);
	const scanned = scanTotals(targets.length ? targets : ['apps/frontend/src']);
	console.log(JSON.stringify(scanned, null, 2));
}
