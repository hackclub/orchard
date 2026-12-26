import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '../../../..');
const BASELINE = join(import.meta.dirname, 'baseline');
const RECORDED = resolve(import.meta.dirname, '../../test-results/look-baseline');
const CHECK = [
	'apps/frontend/mock',
	'apps/frontend/tests/look',
	'apps/frontend/src/lib/theme/drift.test.ts'
];

const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim();
const ref = process.argv[2] ?? git('merge-base', 'HEAD', 'origin/main');
const commit = git('rev-parse', '--verify', `${ref}^{commit}`);
const onMain = spawnSync('git', ['merge-base', '--is-ancestor', commit, 'origin/main'], {
	cwd: ROOT
});
if (onMain.status !== 0) {
	console.error(`${ref} is not on origin/main, so it can't be the baseline`);
	process.exit(1);
}

const copy = mkdtempSync(join(tmpdir(), 'orchard-look-'));
const app = join(copy, 'apps/frontend');
const run = (command, args, cwd, env = {}) =>
	execFileSync(command, args, { cwd, stdio: 'inherit', env: { ...process.env, ...env } });

try {
	const archive = join(copy, 'main.tar');
	git('archive', '--output', archive, commit);
	run('tar', ['-xf', archive, '-C', copy], copy);
	rmSync(archive);
	for (const path of CHECK) {
		rmSync(join(copy, path), { recursive: true, force: true });
		cpSync(join(ROOT, path), join(copy, path), {
			recursive: true,
			filter: (from) => from !== BASELINE
		});
	}
	run('pnpm', ['install', '--frozen-lockfile', '--prefer-offline'], copy);
	rmSync(RECORDED, { recursive: true, force: true });
	run('pnpm', ['exec', 'tsx', 'src/lib/theme/drift.test.ts'], app, {
		LOOK_RECORD_THEMES: join(RECORDED, 'themes.generated.json')
	});
	run('pnpm', ['exec', 'tsx', 'tests/look/shell-colours.ts'], app, {
		LOOK_RECORD_SHELL: join(RECORDED, 'shell-colours.generated.json')
	});
	run(
		'pnpm',
		[
			'exec',
			'playwright',
			'test',
			'-c',
			'tests/look/playwright.config.ts',
			'--update-snapshots=all'
		],
		app,
		{ LOOK_BASELINE: RECORDED }
	);
	writeFileSync(join(RECORDED, 'commit.txt'), `${commit}\n`);
	rmSync(BASELINE, { recursive: true, force: true });
	renameSync(RECORDED, BASELINE);
	console.log(`recorded ${commit} in ${BASELINE}`);
} finally {
	rmSync(copy, { recursive: true, force: true });
}
