import { execFile, spawn, type ExecFileOptions } from 'node:child_process';
import { once } from 'node:events';
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify, stripVTControlCharacters } from 'node:util';

const start = promisify(execFile);
const HERE = fileURLToPath(new URL('.', import.meta.url));
const APP = resolve(HERE, '../../..');
const ROOT = resolve(APP, '../..');
const MOCK = { ...process.env, ORCHARD_MOCK: '1', ORCHARD_GRAFTS_DIR: '' };
const FREEZE = 'apps/frontend/tests/look/freeze.mjs';
const SHARED = ['apps/frontend/mock', FREEZE];
const SPAN = 10;
const READY = 60_000;
const ANSWER = 5_000;

export const MAIN: string = JSON.parse(readFileSync(join(HERE, 'main.json'), 'utf8')).commit;

export type Served = { port: number; stop: () => Promise<void> };

const taken = new Set<number>();
const undo = new Set<() => void>();

process.on('exit', () => {
	for (const each of [...undo].toReversed()) each();
});
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => process.exit(1));

async function run(command: string, args: string[], options: ExecFileOptions) {
	const running = start(command, args, options);
	const kill = () => {
		running.child.kill('SIGKILL');
	};
	undo.add(kill);
	try {
		return await running;
	} finally {
		undo.delete(kill);
	}
}

async function free(port: number) {
	const server = createServer().listen(port, 'localhost');
	const bound = await once(server, 'listening').then(
		() => (server.address() as { port: number }).port,
		(error: NodeJS.ErrnoException) => {
			if (error.code !== 'EADDRINUSE') throw error;
			return 0;
		}
	);
	if (!bound) return 0;
	server.close();
	await once(server, 'close');
	return bound;
}

export async function claimPort() {
	const first = Number(process.env.PARITY_PORT ?? process.env.TESSEL_PORT);
	const wanted = Number.isInteger(first)
		? Array.from({ length: SPAN }, (_, at) => first + at)
		: [0];
	for (const port of wanted.toReversed()) {
		if (taken.has(port)) continue;
		if (port) taken.add(port);
		const bound = await free(port);
		if (bound) taken.add(bound);
		else taken.delete(port);
		if (bound) return bound;
	}
	throw new Error(`no free port from ${first} to ${first + SPAN - 1}`);
}

const answers = (port: number) =>
	fetch(`http://localhost:${port}/login`, { signal: AbortSignal.timeout(ANSWER) }).then(
		(response) => response.ok,
		() => false
	);

const build = (app: string) =>
	run('pnpm', ['exec', 'vite', 'build'], { cwd: app, env: MOCK, maxBuffer: Infinity });

async function serve(app: string): Promise<Served> {
	const port = await claimPort();
	const vite = join(app, 'node_modules/vite/bin/vite.js');
	const args = ['preview', '--configLoader', 'runner', '--port', `${port}`, '--strictPort'];
	const server = spawn(
		process.execPath,
		['--import', join(app, 'tests/look/freeze.mjs'), vite, ...args],
		{
			cwd: app,
			env: { ...MOCK, NO_COLOR: '1', FORCE_COLOR: '0' },
			stdio: ['ignore', 'pipe', 'inherit']
		}
	);
	const exited = once(server, 'exit');
	const kill = () => {
		server.kill('SIGKILL');
	};
	undo.add(kill);
	const stop = async () => {
		kill();
		await exited;
		undo.delete(kill);
		taken.delete(port);
	};
	let said = '';
	server.stdout.on('data', (chunk) => {
		said = stripVTControlCharacters(`${said}${chunk}`);
	});
	const deadline = Date.now() + READY;
	for (;;) {
		const stopped = server.exitCode ?? server.signalCode;
		if (stopped !== null) {
			await stop();
			throw new Error(`the server on ${port} stopped (${stopped})`);
		}
		if (said.includes(`:${port}`) && (await answers(port))) break;
		if (Date.now() > deadline) {
			await stop();
			throw new Error(`the server on ${port} did not answer in ${READY / 1000} seconds`);
		}
		await new Promise((again) => setTimeout(again, 100));
	}
	if ((server.exitCode ?? server.signalCode) !== null) {
		await stop();
		throw new Error(`the server on ${port} stopped after it answered`);
	}
	return { port, stop };
}

export async function startBranch(): Promise<Served> {
	if (process.env.PARITY_BUILD !== '0') await build(APP);
	return serve(APP);
}

export async function startMain(): Promise<Served> {
	const copy = mkdtempSync(join(tmpdir(), 'orchard-parity-'));
	const app = join(copy, 'apps/frontend');
	const remove = () => {
		rmSync(copy, { recursive: true, force: true });
		undo.delete(remove);
	};
	undo.add(remove);
	try {
		const archive = join(copy, 'main.tar');
		await run('git', ['archive', '--output', archive, MAIN], { cwd: ROOT });
		await run('tar', ['-xf', archive, '-C', copy], {});
		rmSync(archive);
		for (const path of SHARED) {
			rmSync(join(copy, path), { recursive: true, force: true });
			cpSync(join(ROOT, path), join(copy, path), { recursive: true });
		}
		await run(
			'pnpm',
			['install', '--frozen-lockfile', '--prefer-offline', '--filter', 'frontend...'],
			{ cwd: copy, maxBuffer: Infinity }
		);
		await build(app);
		const served = await serve(app);
		return {
			port: served.port,
			stop: async () => {
				await served.stop();
				remove();
			}
		};
	} catch (error) {
		remove();
		throw error;
	}
}
