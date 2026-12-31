import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { after, before, test } from 'node:test';
import { parse, parseCss } from 'svelte/compiler';
import ts from 'typescript';

const pkg = resolve(import.meta.dirname, '..');
const manifest = JSON.parse(readFileSync(join(pkg, 'package.json'), 'utf8'));
const root = resolve(pkg, '../..');
const today = join(import.meta.dirname, 'today');
const IMPORT =
  /^\s*(?:import|export)\s[^'"]*?from\s*['"]([^'"]+)['"]|^\s*import\s*['"]([^'"]+)['"]/gm;
const PAGE_CLASSES = ['motion-echo', 'motion-entering', 'motion-pinned'];
const OLD_KIT_CLASSES = [
  'alert-body',
  'alert-content',
  'alert-error',
  'alert-icon',
  'alert-info',
  'alert-success',
  'alert-title',
  'alert-warning',
  'badge-error',
  'badge-info',
  'badge-neutral',
  'badge-success',
  'badge-warning',
  'btn-danger',
  'btn-ghost',
  'btn-primary',
  'btn-secondary',
  'btn-sm',
  'card',
  'input-error',
  'section-card-actions',
  'section-card-desc',
  'section-card-head',
  'section-card-heading',
  'section-card-title',
  'ui-dropdown-chevron',
  'ui-dropdown-list',
  'ui-dropdown-option',
  'ui-dropdown-trigger',
  'ui-dropdown-trigger--open',
  'ui-dropdown-value',
  'ui-dropdown-value--placeholder',
  'ui-empty',
  'ui-empty-action',
  'ui-empty-desc',
  'ui-empty-icon',
  'ui-empty-title',
  'ui-field',
  'ui-field-error',
  'ui-field-hint',
  'ui-field-label',
  'ui-menu',
  'ui-menu-item',
  'ui-modal',
  'ui-modal-body',
  'ui-modal-close',
  'ui-modal-footer',
  'ui-modal-header',
  'ui-modal-title',
  'ui-popover',
  'ui-select',
  'ui-select-chevron',
  'ui-select-wrap',
  'ui-skeleton'
];
const KIT_CLASSES = [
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
  'ui-dropdown-trigger',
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

test('a file copied from Orchard uses the kept components, not the library', () => {
  const direct = linkedFiles
    .filter((file) => readFileSync(file, 'utf8').includes('@orchardlabs/ui'))
    .map((file) => relative(linked, file))
    .sort();
  assert.deepEqual(direct, [
    'components/ui/AsciiVine.svelte.ts',
    'components/ui/Breadcrumbs.svelte.ts',
    'components/ui/Divider.svelte.ts',
    'components/ui/GitHostMark.svelte.ts',
    'components/ui/IconTile.svelte.ts',
    'components/ui/MenuHeader.svelte.ts',
    'components/ui/MenuSeparator.svelte.ts',
    'components/ui/Page.svelte.ts',
    'components/ui/RelativeTime.svelte.ts',
    'components/ui/RemoteImg.svelte.ts',
    'components/ui/Swap.svelte.ts',
    'components/ui/ToneTile.svelte.ts',
    'components/ui/git-host.ts',
    'components/ui/status.ts'
  ]);
  assert.match(
    readFileSync(join(linked, 'components/ui/LogViewer.svelte'), 'utf8'),
    /import Popover from '\.\/PopoverPanel\.svelte'/
  );
});

test('a kept component wins over the one Orchard uses', () => {
  const kept = join(pkg, 'kept');
  const names = readdirSync(kept, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(kept, join(entry.parentPath, entry.name)));
  const local = (file) =>
    readFileSync(file, 'utf8')
      .replace(/^(?:<script>)?\s*import '[./]*styles\/index';(?:\s*<\/script>\s*)?/m, '')
      .replaceAll(' data-graft-ui', '')
      .replace(/(['"])(?:\$|\.)[^'"]*\1/g, '')
      .replace(/\s+/g, ' ');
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
  assert.match(readFileSync(join(out, 'tokens.css'), 'utf8'), /--radius-sm: 0\.375rem;/);

  const compiled = (file) =>
    ts
      .transpileModule(readFileSync(file, 'utf8'), {
        compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ESNext }
      })
      .outputText.replace(/\s+/g, ' ');
  assert.equal(compiled(join(library, 'content/status.ts')), compiled(join(today, 'status.ts')));
});

for (const [kit, classes] of [
  ['the kit', PAGE_CLASSES],
  ['a graft built with kit 1.1.0', OLD_KIT_CLASSES]
])
  test(`Orchard still styles the page classes ${kit} relies on`, () => {
    const css = ['apps/frontend/src/app.css', 'packages/ui/src/components/overlays/overlays.css']
      .map((file) => readFileSync(join(root, file), 'utf8'))
      .join('\n');
    const missing = classes.filter((name) => !new RegExp(`\\.${name}(?![\\w-])`).test(css));
    assert.deepEqual(missing, []);
  });

const kitCss = () => {
  const [, css] = /css = (".*");/.exec(readFileSync(join(out, 'styles/css.ts'), 'utf8'));
  return JSON.parse(css);
};

test('the kit styles the menus, popovers, dialogs and dropdowns it draws', () => {
  const css = kitCss();
  const missing = KIT_CLASSES.filter((name) => !new RegExp(`\\.${name}(?![\\w-])`).test(css));
  assert.deepEqual(missing, []);
});

test('the kit styles nothing outside a graft', () => {
  const selectors = [];
  const visit = (node) => {
    if (node.type === 'Rule') selectors.push(...node.prelude.children);
    else (node.block ?? node).children?.forEach(visit);
  };
  const css = kitCss();
  visit(parseCss(css));
  const open = selectors
    .map(({ start, end }) => css.slice(start, end))
    .filter((selector) => !selector.includes('[data-graft-ui]'));
  assert.deepEqual(open, [':root']);
  assert.match(css, /^:root \{ --graft-ui-page-muted: var\(--neutral-9\); \}/);
});

test('every element a component starts with is marked as part of the kit', () => {
  for (const name of ['Button', 'Menu', 'Modal', 'PopoverPanel', 'Tooltip', 'Dropdown', 'Alert'])
    for (const dir of [out, linked]) {
      const source = readFileSync(join(dir, `components/ui/${name}.svelte`), 'utf8');
      const { fragment, instance } = parse(source, { modern: true });
      const roots = [];
      const visit = (node) => {
        if (node.type === 'RegularElement' || node.type === 'SvelteElement') roots.push(node);
        else if (node.type === 'Fragment') node.nodes.forEach(visit);
        else
          Object.values(node)
            .filter((child) => child?.type === 'Fragment')
            .forEach(visit);
      };
      visit(fragment);
      assert.ok(roots.length > 0);
      for (const node of roots)
        assert.ok(node.attributes.some((attribute) => attribute.name === 'data-graft-ui'));
      assert.match(
        source.slice(instance.start, instance.end),
        /import '\.\.\/\.\.\/styles\/index'/
      );
    }
});

test('tokens.css ends with the values grafts have today', () => {
  const css = readFileSync(join(out, 'tokens.css'), 'utf8');
  const last = (block, name) =>
    [...css.matchAll(new RegExp(`(?:^|\\n)${block} \\{([^}]*)\\}`, 'g'))]
      .flatMap(([, body]) => [...body.matchAll(new RegExp(`${name}: ([^;]+);`, 'g'))])
      .at(-1)?.[1];
  assert.equal(last(':root', '--neutral-8'), '#877c7c');
  assert.equal(last(':root\\.dark', '--neutral-9'), '#a19594');
  assert.equal(last(':root', '--focus-ring-color'), 'var(--accent-7)');
  assert.equal(last(':root', '--lh-micro'), '0.875rem');
  assert.equal(last(':root', '--fade-in'), 'calc(90ms * var(--tempo))');
});

test('every gray the kit works out comes from the page', () => {
  const css = readFileSync(join(pkg, 'styles/neutrals.css'), 'utf8');
  const scopes = [...css.matchAll(/(:root\S*) \{/g)].map(([, scope]) => scope);
  assert.deepEqual(scopes, [':root:not(.dark)', ':root.dark', ':root.dark.contrast-high']);
  for (const [, name] of css.matchAll(/from var\((--[\w-]+)\)/g))
    assert.match(name, /^--(graft-ui|neutral)-/);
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
