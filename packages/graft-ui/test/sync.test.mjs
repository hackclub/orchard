import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { after, before, test } from 'node:test';

const pkg = resolve(import.meta.dirname, '..');
const manifest = JSON.parse(readFileSync(join(pkg, 'package.json'), 'utf8'));
const IMPORT =
  /^\s*(import|export)\s(type\s)?[^'"]*?from\s*['"]([^'"]+)['"]|^\s*import\s*['"]([^'"]+)['"]/gm;
let out;
let files;

before(() => {
  out = mkdtempSync(join(tmpdir(), 'graft-ui-sync-'));
  execFileSync(process.execPath, [join(pkg, 'scripts/sync.mjs'), out]);
  files = readdirSync(out, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name));
});

after(() => rmSync(out, { recursive: true, force: true }));

function imports() {
  return files
    .filter((file) => /\.(ts|js|svelte)$/.test(file))
    .flatMap((file) =>
      [...readFileSync(file, 'utf8').matchAll(IMPORT)].map((match) => ({
        file,
        typeOnly: !!match[2],
        spec: match[3] ?? match[4]
      }))
    );
}

test('the synced package never mentions the private library', () => {
  const left = files.filter((file) => readFileSync(file, 'utf8').includes('@orchardlabs/ui'));
  assert.deepEqual(
    left.map((file) => relative(out, file)),
    []
  );
});

test('every relative import is part of the package', () => {
  const missing = imports()
    .filter(({ spec, typeOnly }) => spec.startsWith('.') && !typeOnly)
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
  const undeclared = imports()
    .map(({ spec }) => spec)
    .filter((spec) => !spec.startsWith('.'))
    .map((spec) => spec.split('/', spec.startsWith('@') ? 2 : 1).join('/'))
    .filter((name) => !(name in declared));
  assert.deepEqual(undeclared, []);
});

test('the overlays bring their styles', () => {
  assert.ok(files.includes(join(out, 'library/components/overlays/overlays.css')));
});
