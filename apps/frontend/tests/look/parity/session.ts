import { execFile } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { delimiter, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { chromium, devices, type Page } from '@playwright/test';
import { hideVersion, ORIGIN, prepare, quiet, signIn, signOut, usePort, visit } from '../app.ts';
import { SCHEMES, WIDTHS, type Allowance, type Region } from './compare.ts';

const run = promisify(execFile);
const HERE = fileURLToPath(new URL('.', import.meta.url));
const ROOT = resolve(HERE, '../../../../..');
const BROWSERS = ['chromium', 'chromium-browser', 'google-chrome'];
const FLAGS = [
	'--font-render-hinting=none',
	'--disable-lcd-text',
	'--disable-gpu',
	'--disable-partial-raster'
];
const WORKERS = Number(process.env.PARITY_WORKERS ?? Math.min(availableParallelism(), 8));
if (!Number.isInteger(WORKERS) || WORKERS < 1)
	throw new Error(
		`PARITY_WORKERS must be a whole number from 1, not ${process.env.PARITY_WORKERS}`
	);
const INDENT = '  ';
const AT = ' @ ';

export const AREAS = [
	'shell',
	'dashboards',
	'deployment',
	'observe',
	'data',
	'create',
	'settings',
	'auth'
];

export type Screen = {
	name: string;
	path: string | (() => Promise<string>);
	signedIn?: boolean;
	steps?: (page: Page) => Promise<void>;
};
export type Area = { screens: Screen[]; allow: Allowance[] };
export type Recorded = { commit: string | null; screens: Record<string, Record<string, string[]>> };

const areaFile = (area: string) => join(HERE, 'areas', `${area}.ts`);
const recordedFile = (area: string) => join(HERE, 'recorded', `${area}.json`);

export async function readArea(area: string): Promise<Area> {
	if (!existsSync(areaFile(area)))
		throw new Error(`there is no area called ${area}. The areas are ${AREAS.join(', ')}`);
	const { screens, allow } = await import(areaFile(area));
	return { screens, allow };
}

export const readRecorded = (area: string): Recorded =>
	existsSync(recordedFile(area))
		? JSON.parse(readFileSync(recordedFile(area), 'utf8'))
		: { commit: null, screens: {} };

export async function writeRecorded(area: string, recorded: Recorded) {
	writeFileSync(recordedFile(area), `${JSON.stringify(recorded, null, '\t')}\n`);
	await run('pnpm', ['exec', 'oxfmt', recordedFile(area)], { cwd: ROOT });
}

export const key = (width: number, scheme: string) => `${width} ${scheme}`;

export function toLines(regions: Region[]) {
	const depth: number[] = [];
	return regions.map((region, at) => {
		depth[at] = region.parent === null ? 0 : depth[region.parent] + 1;
		const { x, y, width, height } = region.box;
		return `${INDENT.repeat(depth[at])}${region.name}${AT}${x} ${y} ${width} ${height}`;
	});
}

export function fromLines(lines: string[]): Region[] {
	const open: number[] = [];
	const orders = new Map<number | null, number>();
	return lines.map((line, at) => {
		const text = line.trimStart();
		const level = (line.length - text.length) / INDENT.length;
		const cut = text.lastIndexOf(AT);
		const name = text.slice(0, cut);
		const [x, y, width, height] = text
			.slice(cut + AT.length)
			.split(' ')
			.map(Number);
		const parent = level ? open[level - 1] : null;
		const order = orders.get(parent) ?? 0;
		orders.set(parent, order + 1);
		open.length = level;
		open[level] = at;
		return { name, role: name.split(' ')[0], box: { x, y, width, height }, parent, order };
	});
}

function browserPath() {
	if (process.env.PW_CHROMIUM_PATH) return process.env.PW_CHROMIUM_PATH;
	if (existsSync(chromium.executablePath())) return undefined;
	return (process.env.PATH ?? '')
		.split(delimiter)
		.flatMap((dir) => BROWSERS.map((name) => join(dir, name)))
		.find((file) => existsSync(file));
}

export const launch = (args: string[] = []) =>
	chromium.launch({ executablePath: browserPath(), args: [...FLAGS, ...args] });

export type Shot = { screen: string; width: number; scheme: string };

export async function capture<T>(
	port: number,
	screens: Screen[],
	take: (page: Page, shot: Shot) => Promise<T>
) {
	usePort(port);
	const browser = await launch([`--host-resolver-rules=MAP look.localhost:80 127.0.0.1:${port}`]);
	const taken: (Shot & { result: T })[] = [];
	try {
		for (const signedIn of [true, false]) {
			const queue = screens
				.filter((screen) => (screen.signedIn ?? true) === signedIn)
				.flatMap((screen) =>
					WIDTHS.flatMap((width) => SCHEMES.map((scheme) => ({ screen, width, scheme })))
				);
			if (!queue.length) continue;
			await (signedIn ? signIn() : signOut());
			const worker = async () => {
				for (let next = queue.shift(); next; next = queue.shift()) {
					const { screen, width, scheme } = next;
					const context = await browser.newContext({
						...devices['Desktop Chrome'],
						baseURL: ORIGIN,
						locale: 'en-US',
						timezoneId: 'UTC',
						serviceWorkers: 'block'
					});
					try {
						const page = await context.newPage();
						await prepare(page, scheme, width);
						await visit(page, typeof screen.path === 'string' ? screen.path : await screen.path());
						if (screen.steps) {
							await screen.steps(page);
							await quiet(page);
						}
						await hideVersion(page);
						const shot = { screen: screen.name, width, scheme };
						taken.push({ ...shot, result: await take(page, shot) });
					} finally {
						await context.close();
					}
				}
			};
			await Promise.all(Array.from({ length: WORKERS }, worker));
		}
	} finally {
		await browser.close();
	}
	const expected = screens.length * WIDTHS.length * SCHEMES.length;
	if (taken.length !== expected)
		throw new Error(`measured ${taken.length} of ${expected} pages on port ${port}`);
	return taken;
}
