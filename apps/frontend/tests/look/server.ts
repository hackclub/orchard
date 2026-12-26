import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test as base } from '@playwright/test';
import { PORT } from './app';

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

export const test = base.extend<object, { port: number; grafts: boolean; server: void }>({
	grafts: [false, { scope: 'worker', option: true }],
	port: [PORT, { scope: 'worker' }],
	server: [
		async ({ port, grafts }, use) => {
			if (await answers(port)) throw new Error(`port ${port} is already in use`);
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
