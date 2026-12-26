import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test as base } from '@playwright/test';
import { PORT } from './app';

const FREEZE = new URL('freeze.mjs', import.meta.url).href;
const STARTUP = 60_000;

export const APP = fileURLToPath(new URL('../..', import.meta.url));
export const MOCK = { ...process.env, ORCHARD_MOCK: '1' };

const answers = (port: number) =>
	fetch(`http://localhost:${port}/login`).then(
		(response) => response.ok,
		() => false
	);

export const test = base.extend<object, { port: number; server: void }>({
	port: [PORT, { scope: 'worker' }],
	server: [
		async ({ port }, use) => {
			if (await answers(port)) throw new Error(`port ${port} is already in use`);
			const vite = join(APP, 'node_modules/vite/bin/vite.js');
			const args = ['preview', '--configLoader', 'runner', '--port', `${port}`, '--strictPort'];
			const server = spawn(process.execPath, ['--import', FREEZE, vite, ...args], {
				cwd: APP,
				env: MOCK,
				stdio: ['ignore', 'ignore', 'inherit']
			});
			const exited = once(server, 'exit');
			try {
				while (!(await answers(port))) {
					if (server.exitCode !== null) throw new Error(`the server on ${port} stopped`);
					await new Promise((again) => setTimeout(again, 100));
				}
				await use();
			} finally {
				server.kill();
				await exited;
			}
		},
		{ scope: 'worker', auto: true, timeout: STARTUP }
	]
});
