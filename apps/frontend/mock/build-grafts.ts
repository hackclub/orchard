import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const GRAFTS = resolve(import.meta.dirname, '../../../grafts');
const GRAFT_UI = resolve(import.meta.dirname, '../../../packages/graft-ui');
const DEFAULT = resolve(import.meta.dirname, '../node_modules/.orchard-grafts');

async function runScript(cwd: string, script: string, failure: string) {
	const child = spawn('pnpm', ['run', script], { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
	const said: Buffer[] = [];
	child.stdout.on('data', (chunk) => said.push(chunk));
	child.stderr.on('data', (chunk) => said.push(chunk));
	const [code] = await once(child, 'close');
	if (code !== 0) throw new Error(`${failure}\n${Buffer.concat(said)}`);
}

async function syncGraftUi() {
	const { scripts } = JSON.parse(readFileSync(join(GRAFT_UI, 'package.json'), 'utf8'));
	if (scripts?.sync) await runScript(GRAFT_UI, 'sync', 'graft-ui did not sync');
}

async function buildGraft(id: string, out: string) {
	const cwd = join(GRAFTS, id);
	await runScript(cwd, 'build', `the ${id} graft did not build`);
	cpSync(join(cwd, 'dist'), join(out, id), { recursive: true });
}

export async function buildGrafts(out = DEFAULT) {
	await syncGraftUi();
	rmSync(out, { recursive: true, force: true });
	mkdirSync(out, { recursive: true });
	const ids = readdirSync(GRAFTS).filter((id) => existsSync(join(GRAFTS, id, 'graft.json')));
	await Promise.all(ids.map((id) => buildGraft(id, out)));
	return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	process.stdout.write(`${await buildGrafts()}\n`);
}
