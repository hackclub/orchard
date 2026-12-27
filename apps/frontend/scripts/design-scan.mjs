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
