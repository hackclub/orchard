import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { parse } from 'svelte/compiler';

export type Vars = Record<string, string>;
export type Styles = Record<string, { value: string; palettes: string[][] }>;
export type Colours = { styles: Styles; markup: { name: string; palettes: string[] }[] };
type Place = {
	name?: string;
	start: number;
	end: number;
	classes: string[];
	palettes: string[];
};

const SRC = join(import.meta.dirname, '../../src');
const HOME = 'routes/+page.svelte';
export const PALETTES = ['orchard-palette', 'orchard-status', 'library-palette'];
const RECORD_TO = process.env.LOOK_RECORD_SHELL;
export const VAR = /var\(\s*(--[\w-]+)\s*(?:,((?:[^()]|\((?:[^()]|\([^()]*\))*\))*))?\)/g;

const OTHER_AREAS = ['Toast.svelte', 'ConfirmModal.svelte'];
const svelteIn = (folder: string) =>
	readdirSync(join(SRC, folder))
		.filter((file) => file.endsWith('.svelte') && !OTHER_AREAS.includes(file))
		.map((file) => `${folder}/${file}`);

export const shellFiles = () => [
	HOME,
	'routes/+layout.svelte',
	'routes/+error.svelte',
	'routes/[orgSlug=orgSlug]/+layout.svelte',
	'routes/[orgSlug=orgSlug]/+page.svelte',
	...['', '/patterns', '/org-dashboard', '/anomalies', '/telemetry', '/aura', '/icons'].flatMap(
		(folder) => svelteIn(`lib/components${folder}`)
	)
];

export const sourcesOf = (file: string): [string, string] => [
	readFileSync(join(SRC, file), 'utf8'),
	file === HOME ? readFileSync(join(SRC, 'routes/home-page.css'), 'utf8') : ''
];

export const withoutStyle = (source: string) =>
	source.replace(/<style[\s\S]*<\/style>/, (style) => ' '.repeat(style.length));

export function rulesOf(source: string, css: string) {
	const seen = new Map<string, number>();
	const style = css || (source.match(/<style[^>]*>([\s\S]*)<\/style>/)?.[1] ?? '');
	return style
		.replace(/\/\*[\s\S]*?\*\//g, '')
		.matchAll(/([^{};]+)\{([^{}]*)\}/g)
		.flatMap(([, selector, body]) =>
			body
				.split(';')
				.filter((line) => line.includes('var(--'))
				.map((line) => {
					const colon = line.indexOf(':');
					const name = selector.trim().replace(/\s+/g, ' ');
					const place = `${name} { ${line.slice(0, colon).trim()}`;
					const count = (seen.get(place) ?? 0) + 1;
					seen.set(place, count);
					return {
						selector: name,
						key: count > 1 ? `${place} #${count}` : place,
						value: line
							.slice(colon + 1)
							.trim()
							.replace(/\s+/g, ' ')
					};
				})
		)
		.toArray();
}

export function places(source: string): Place[] {
	const found: Place[] = [];
	const walk = (node: unknown, above: string[]) => {
		if (Array.isArray(node)) return node.forEach((child) => walk(child, above));
		if (!node || typeof node !== 'object') return;
		const { attributes, name, start, end } = node as { [key: string]: unknown } & Place;
		let here = above;
		if (Array.isArray(attributes)) {
			const own = attributes
				.filter(({ type, name }) => type === 'Attribute' && name === 'class')
				.flatMap((attribute) => source.slice(attribute.start, attribute.end).match(/[\w-]+/g) ?? [])
				.slice(1);
			here = [...above, ...own.filter((name) => PALETTES.includes(name))];
			found.push({ name, start, end, classes: own, palettes: here });
		}
		for (const [key, child] of Object.entries(node)) if (key !== 'parent') walk(child, here);
	};
	walk(parse(source, { modern: true }).fragment, []);
	return found;
}

export function record(source: string, css = ''): Colours {
	const elements = places(source);
	const root = elements[0]?.palettes ?? [];
	const styles: Styles = {};
	for (const { selector, key, value } of rulesOf(source, css)) {
		const names = (selector.match(/\.[\w-]+/g) ?? []).map((name) => name.slice(1)).reverse();
		const name = names.find((own) => elements.some(({ classes }) => classes.includes(own)));
		const found = elements.filter(({ classes }) => name && classes.includes(name));
		styles[key] = {
			value,
			palettes: found.length ? found.map(({ palettes }) => palettes) : [root]
		};
	}
	const markup = [...withoutStyle(source).matchAll(VAR)].map((match) => {
		const around = elements.filter(({ start, end }) => start <= match.index && match.index < end);
		return { name: match[1], palettes: around.at(-1)?.palettes ?? root };
	});
	return { styles, markup };
}

if (RECORD_TO) {
	const colours = [
		...shellFiles().map((file) => [file, record(...sourcesOf(file))]),
		['app.css', record('', readFileSync(join(SRC, 'app.css'), 'utf8'))]
	];
	mkdirSync(dirname(RECORD_TO), { recursive: true });
	writeFileSync(RECORD_TO, JSON.stringify(Object.fromEntries(colours)));
}
