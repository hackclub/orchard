import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { RULES, scan } from './native-scan.mjs';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const PLACES = ['packages/ui/src', 'apps/ui-docs/src', 'apps/frontend/src'];

const files = execFileSync('git', ['ls-files', '-co', '--exclude-standard', '--', ...PLACES], {
  cwd: root,
  encoding: 'utf8',
  maxBuffer: 1 << 26
})
  .split('\n')
  .filter((file) => /\.(svelte|css|ts)$/.test(file) && !/\.(test|spec|d)\.ts$/.test(file))
  .filter((file) => existsSync(root + file));

const found = files.flatMap((file) =>
  scan(readFileSync(root + file, 'utf8'), file).map(
    ({ kind, line }) => `${file}:${line} ${kind}: ${RULES[kind]}`
  )
);

if (found.length) {
  process.stderr.write(
    `${found.join('\n')}\n\n${found.length} browser controls outside the library\n`
  );
  process.exit(1);
}
process.stdout.write(`✓ no browser controls outside the library in ${files.length} files\n`);
