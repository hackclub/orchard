import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { after, before, test } from 'node:test';
import ts from 'typescript';

const pkg = resolve(import.meta.dirname, '..');
const manifest = JSON.parse(readFileSync(join(pkg, 'package.json'), 'utf8'));
const root = resolve(pkg, '../..');
const today = join(import.meta.dirname, 'today');
const IMPORT =
  /^\s*(?:import|export)\s[^'"]*?from\s*['"]([^'"]+)['"]|^\s*import\s*['"]([^'"]+)['"]/gm;
const SHARED_CLASSES = [
  'motion-echo',
  'motion-entering',
  'motion-pinned',
  'ui-dropdown-check',
  'ui-dropdown-empty',
  'ui-dropdown-icon',
  'ui-dropdown-list',
  'ui-dropdown-mono',
  'ui-dropdown-option',
  'ui-dropdown-option--rich',
  'ui-dropdown-option-desc',
  'ui-dropdown-option-main',
  'ui-dropdown-text',
  'ui-float-body',
  'ui-menu',
  'ui-menu-item',
  'ui-menu-item--danger',
  'ui-menu-item--reason',
  'ui-modal',
  'ui-modal--closing',
  'ui-modal--content',
  'ui-modal-body',
  'ui-modal-close',
  'ui-modal-content',
  'ui-modal-footer',
  'ui-modal-header',
  'ui-modal-morph',
  'ui-modal-title',
  'ui-popover',
  'ui-popover--match',
  'ui-popover--menu'
];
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

test('the workspace package re-exports the library instead of copying it', () => {
  assert.ok(!linkedFiles.some((file) => relative(linked, file).startsWith('library')));
  assert.equal(
    readFileSync(join(linked, 'components/ui/MenuHeader.svelte.ts'), 'utf8'),
    "export { default } from '@orchardlabs/ui/components/overlays/MenuHeader.svelte';\n"
  );
});

test('a kept component wins over the one Orchard uses', () => {
  const kept = join(pkg, 'kept');
  const names = readdirSync(kept, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(kept, join(entry.parentPath, entry.name)));
  const local = (file) => readFileSync(file, 'utf8').replace(/(['"])(?:\$|\.)[^'"]*\1/g, '');
  assert.ok(names.length > 0);
  for (const name of names)
    for (const dir of [out, linked]) assert.equal(local(join(dir, name)), local(join(kept, name)));
});

test('a re-exported component is the one grafts have today', () => {
  const component = (file) =>
    readFileSync(file, 'utf8')
      .replace(/<script[^>]*>\s*<\/script>/, '')
      .replaceAll('var(--radius-sm)', '0.5rem')
      .replace(/\s+/g, ' ')
      .trim();
  const library = join(out, 'library/components');
  for (const name of ['MenuHeader.svelte', 'MenuSeparator.svelte'])
    assert.equal(component(join(library, 'overlays', name)), component(join(today, name)));
  assert.match(readFileSync(join(out, 'tokens.css'), 'utf8'), /--radius-sm: 0\.5rem;/);

  const compiled = (file) =>
    ts
      .transpileModule(readFileSync(file, 'utf8'), {
        compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ESNext }
      })
      .outputText.replace(/\s+/g, ' ');
  assert.equal(compiled(join(library, 'content/status.ts')), compiled(join(today, 'status.ts')));
});

test('Orchard still styles the shared classes the kit relies on', () => {
  const css = readFileSync(join(root, 'apps/frontend/src/app.css'), 'utf8');
  const missing = SHARED_CLASSES.filter((name) => !new RegExp(`\\.${name}(?![\\w-])`).test(css));
  assert.deepEqual(missing, []);
});

test('every re-exported component keeps its import path', () => {
  for (const [dir, found] of [
    [out, files],
    [linked, linkedFiles]
  ]) {
    const actual = found
      .map((file) => relative(dir, file))
      .filter((file) => /^components\/.*\/[A-Z]\w*\.svelte\.ts$/.test(file))
      .map((file) => [`./${file.slice(0, -3)}`, `./src/${file}`]);
    const declared = Object.entries(manifest.exports).filter(([path]) => path.endsWith('.svelte'));
    assert.deepEqual(actual.toSorted(), declared.toSorted());
  }
});
