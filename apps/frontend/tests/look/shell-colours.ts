import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

export type Vars = Record<string, string>;
export type Colours = { styles: Record<string, string>; markup: string[] };

const SRC = join(import.meta.dirname, '../../src');
const HOME = 'routes/+page.svelte';
const RECORD_TO = process.env.LOOK_RECORD_SHELL;
export const VAR = /var\(\s*(--[\w-]+)\s*(?:,((?:[^()]|\((?:[^()]|\([^()]*\))*\))*))?\)/g;

const OTHER_AREAS = ['Toast.svelte', 'ConfirmModal.svelte'];
const svelteIn = (folder: string) =>
	readdirSync(join(SRC, folder))
		.filter((file) => file.endsWith('.svelte') && !OTHER_AREAS.includes(file))
		.map((file) => `${folder}/${file}`);

const LIBRARY = '../../../packages/ui/src/components';

export const shellFiles = () => [
	HOME,
	'routes/+layout.svelte',
	'routes/+error.svelte',
	'routes/[orgSlug=orgSlug]/+layout.svelte',
	'routes/[orgSlug=orgSlug]/+page.svelte',
	...['', '/patterns', '/org-dashboard', '/anomalies', '/telemetry', '/icons'].flatMap((folder) =>
		svelteIn(`lib/components${folder}`)
	),
	`${LIBRARY}/navigation/Sidebar.svelte`,
	`${LIBRARY}/overlays/CommandPalette.svelte`,
	...svelteIn(`${LIBRARY}/shell`)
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

export function record(source: string, css = ''): Colours {
	return {
		styles: Object.fromEntries(rulesOf(source, css).map(({ key, value }) => [key, value])),
		markup: [...withoutStyle(source).matchAll(VAR)].map((match) => match[1])
	};
}

if (RECORD_TO) {
	const colours = shellFiles().map((file) => [file, record(...sourcesOf(file))]);
	mkdirSync(dirname(RECORD_TO), { recursive: true });
	writeFileSync(RECORD_TO, JSON.stringify(Object.fromEntries(colours)));
}
