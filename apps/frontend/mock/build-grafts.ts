import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const GRAFTS = resolve(import.meta.dirname, '../../../grafts');
const DEFAULT = resolve(import.meta.dirname, '../node_modules/.orchard-grafts');

async function buildGraft(id: string, out: string) {
	const cwd = join(GRAFTS, id);
	const child = spawn('pnpm', ['run', 'build'], { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
	const said: Buffer[] = [];
	child.stdout.on('data', (chunk) => said.push(chunk));
	child.stderr.on('data', (chunk) => said.push(chunk));
	const [code] = await once(child, 'close');
	if (code !== 0) throw new Error(`the ${id} graft did not build\n${Buffer.concat(said)}`);
	cpSync(join(cwd, 'dist'), join(out, id), { recursive: true });
}

export async function buildGrafts(out = DEFAULT) {
	rmSync(out, { recursive: true, force: true });
	mkdirSync(out, { recursive: true });
	const ids = readdirSync(GRAFTS).filter((id) => existsSync(join(GRAFTS, id, 'graft.json')));
	await Promise.all(ids.map((id) => buildGraft(id, out)));
	return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	process.stdout.write(`${await buildGrafts(process.argv[2] && resolve(process.argv[2]))}\n`);
}
