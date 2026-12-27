import { execFileSync } from 'node:child_process';
import { renameSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';

const APP = resolve(import.meta.dirname, '../..');
const BASELINE = join(import.meta.dirname, 'baseline');
const RECORDED = join(APP, 'test-results/look-baseline');

const run = (args, env) =>
	execFileSync('pnpm', ['exec', ...args], {
		cwd: APP,
		stdio: 'inherit',
		env: { ...process.env, LOOK_DRIFT: 'on', ...env }
	});

rmSync(RECORDED, { recursive: true, force: true });
run(['tsx', 'src/lib/theme/drift.test.ts'], {
	LOOK_RECORD_THEMES: join(RECORDED, 'themes.generated.json')
});
run(['tsx', 'tests/look/shell-colours.ts'], {
	LOOK_RECORD_SHELL: join(RECORDED, 'shell-colours.generated.json')
});
run(['playwright', 'test', '-c', 'tests/look/playwright.config.ts', '--update-snapshots=all'], {
	LOOK_BASELINE: RECORDED
});
rmSync(BASELINE, { recursive: true, force: true });
renameSync(RECORDED, BASELINE);
console.log('recorded the look, now check what changed: git status tests/look/baseline');
