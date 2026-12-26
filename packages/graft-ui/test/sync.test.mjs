import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { after, before, test } from 'node:test';

const pkg = resolve(import.meta.dirname, '..');
const manifest = JSON.parse(readFileSync(join(pkg, 'package.json'), 'utf8'));
const IMPORT =
  /^\s*(?:import|export)\s[^'"]*?from\s*['"]([^'"]+)['"]|^\s*import\s*['"]([^'"]+)['"]/gm;
let out;
let files;
let linked;
let linkedFiles;

function sync(mode) {
  const dir = mkdtempSync(join(tmpdir(), 'graft-ui-sync-'));
  execFileSync(process.execPath, [join(pkg, 'scripts/sync.mjs'), mode, dir]);
  const found = readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name));
  return [dir, found];
}

before(() => {
  [out, files] = sync('--bundle');
  [linked, linkedFiles] = sync('--link');
});

after(() => {
  for (const dir of [out, linked]) rmSync(dir, { recursive: true, force: true });
});

function imports(files) {
  return files
    .filter((file) => /\.(ts|js|svelte)$/.test(file))
    .flatMap((file) =>
      [...readFileSync(file, 'utf8').matchAll(IMPORT)].map((match) => ({
        file,
        spec: match[1] ?? match[2]
      }))
    );
}

test('the published package never mentions the private library', () => {
  const left = files.filter((file) => readFileSync(file, 'utf8').includes('@orchardlabs/ui'));
  assert.deepEqual(
    left.map((file) => relative(out, file)),
    []
  );
});

test('every relative import is part of the package', () => {
  const missing = [...imports(files), ...imports(linkedFiles)]
    .filter(({ spec }) => spec.startsWith('.'))
    .filter(({ file, spec }) => {
      const base = join(dirname(file), spec);
      return ![base, `${base}.ts`, `${base}.js`, `${base}/index.ts`].some((path) =>
        statSync(path, { throwIfNoEntry: false })?.isFile()
      );
    });
  assert.deepEqual(missing, []);
});

test('every package it imports is a declared dependency', () => {
  const declared = { ...manifest.dependencies, ...manifest.peerDependencies };
  const undeclared = imports(files)
    .map(({ spec }) => spec)
    .filter((spec) => !spec.startsWith('.'))
    .map((spec) => spec.split('/', spec.startsWith('@') ? 2 : 1).join('/'))
    .filter((name) => !(name in declared));
  assert.deepEqual(undeclared, []);
});

test('the overlays bring their styles', () => {
  assert.ok(files.includes(join(out, 'library/components/overlays/overlays.css')));
});

test('the workspace package re-exports the library instead of copying it', () => {
  assert.ok(!linkedFiles.some((file) => relative(linked, file).startsWith('library')));
  assert.equal(
    readFileSync(join(linked, 'components/ui/Button.svelte.ts'), 'utf8'),
    "export { default } from '@orchardlabs/ui/components/forms/Button.svelte';\n"
  );
  assert.equal(
    readFileSync(join(linked, 'tokens.css'), 'utf8'),
    "@import '@orchardlabs/ui/tokens.css';\n"
  );
});

test('every re-exported component keeps its import path', () => {
  for (const [dir, found] of [
    [out, files],
    [linked, linkedFiles]
  ]) {
    const actual = found
      .map((file) => relative(dir, file))
      .filter((file) => /^components\/.*\.svelte\.ts$/.test(file) && !file.includes('chart-axis'))
      .map((file) => [`./${file.slice(0, -3)}`, `./src/${file}`]);
    const declared = Object.entries(manifest.exports).filter(([path]) => path.endsWith('.svelte'));
    assert.deepEqual(actual.toSorted(), declared.toSorted());
  }
});
