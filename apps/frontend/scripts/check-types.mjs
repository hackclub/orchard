import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const BASELINE = join(ROOT, 'type-errors-baseline.json');
const update = process.argv.includes('--update');

const sync = spawnSync('pnpm', ['exec', 'svelte-kit', 'sync'], { cwd: ROOT, stdio: 'inherit' });
if (sync.status !== 0) process.exit(sync.status ?? 1);

const run = spawnSync(
	'pnpm',
	['exec', 'svelte-check', '--tsconfig', './tsconfig.json', '--output', 'machine'],
	{ cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 }
);
if (run.error) throw run.error;

const counts = {};
for (const line of run.stdout.split('\n')) {
	const match = /^\d+ ERROR "([^"]+)" \d+:\d+ (".*")$/.exec(line);
	if (!match) continue;
	const key = `${match[1]} ${match[2]}`;
	counts[key] = (counts[key] ?? 0) + 1;
}
if (!/COMPLETED/.test(run.stdout)) {
	console.error(run.stdout.slice(-2000), run.stderr.slice(-2000));
	console.error('check-types: svelte-check did not complete');
	process.exit(1);
}

const total = Object.values(counts).reduce((a, b) => a + b, 0);
if (update) {
	const sorted = Object.fromEntries(Object.entries(counts).sort(([a], [b]) => a.localeCompare(b)));
	writeFileSync(BASELINE, JSON.stringify(sorted, null, 2) + '\n');
	console.log(`check-types: saved ${total} baseline errors`);
	process.exit(0);
}

const baseline = existsSync(BASELINE) ? JSON.parse(readFileSync(BASELINE, 'utf8')) : {};
const fresh = Object.entries(counts).filter(([key, n]) => n > (baseline[key] ?? 0));
const baselineTotal = Object.values(baseline).reduce((a, b) => a + b, 0);
if (fresh.length) {
	console.error(`check-types: ${fresh.length} type errors not in the baseline`);
	for (const [key, n] of fresh) console.error(`  ${key} (${n} vs ${baseline[key] ?? 0})`);
	process.exit(1);
}
console.log(`check-types: no new type errors (${total} now, ${baselineTotal} in the baseline)`);
