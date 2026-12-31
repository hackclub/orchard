import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer, type AddressInfo } from 'node:net';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test as base } from '@playwright/test';
import { PORT, usePort } from './app';

const FREEZE = new URL('freeze.mjs', import.meta.url).href;
const STARTUP = 60_000;
const READY = 40_000;
const ANSWER = 5_000;

export const APP = fileURLToPath(new URL('../..', import.meta.url));
export const GRAFTS = join(APP, 'test-results/look-grafts');
export const MOCK = { ...process.env, ORCHARD_MOCK: '1', ORCHARD_GRAFTS_DIR: '' };

const answers = (port: number) =>
	fetch(`http://localhost:${port}/login`, { signal: AbortSignal.timeout(ANSWER) }).then(
		(response) => response.ok,
		() => false
	);

async function bind(port: number) {
	const server = createServer().listen(port, 'localhost');
	await once(server, 'listening');
	const { port: bound } = server.address() as AddressInfo;
	server.close();
	await once(server, 'close');
	return bound;
}

export async function openPort(wanted: number) {
	if (await answers(wanted)) throw new Error(`port ${wanted} is already in use`);
	return bind(wanted).catch((error: NodeJS.ErrnoException) => {
		if (error.code !== 'EADDRINUSE') throw error;
		return bind(0);
	});
}

export const test = base.extend<
	object,
	{ wanted: number; port: number; grafts: boolean; server: void }
>({
	grafts: [false, { scope: 'worker', option: true }],
	wanted: [PORT, { scope: 'worker' }],
	port: [
		async ({ wanted }, use) => {
			usePort(await openPort(wanted));
			await use(PORT);
		},
		{ scope: 'worker' }
	],
	launchOptions: [
		async ({ launchOptions, port }, use) => {
			const rule = `--host-resolver-rules=MAP look.localhost:80 127.0.0.1:${port}`;
			await use({ ...launchOptions, args: [...(launchOptions.args ?? []), rule] });
		},
		{ scope: 'worker' }
	],
	server: [
		async ({ port, grafts }, use) => {
			const vite = join(APP, 'node_modules/vite/bin/vite.js');
			const args = ['preview', '--configLoader', 'runner', '--port', `${port}`, '--strictPort'];
			const server = spawn(process.execPath, ['--import', FREEZE, vite, ...args], {
				cwd: APP,
				env: { ...MOCK, ...(grafts ? { ORCHARD_GRAFTS_DIR: GRAFTS } : {}) },
				stdio: ['ignore', 'ignore', 'inherit']
			});
			const exited = once(server, 'exit');
			try {
				const deadline = Date.now() + READY;
				while (!(await answers(port))) {
					const stopped = server.exitCode ?? server.signalCode;
					if (stopped !== null) throw new Error(`the server on ${port} stopped (${stopped})`);
					if (Date.now() > deadline)
						throw new Error(`the server on ${port} did not answer in ${READY / 1000} seconds`);
					await new Promise((again) => setTimeout(again, 100));
				}
				await use();
			} finally {
				server.kill('SIGKILL');
				await exited;
			}
		},
		{ scope: 'worker', auto: true, timeout: STARTUP }
	]
});
