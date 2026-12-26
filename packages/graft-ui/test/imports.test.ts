import assert from 'node:assert/strict';
import { globSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative, resolve } from 'node:path';
import { test } from 'node:test';
import ts from 'typescript';

interface GraftImport {
  file: string;
  path: string;
  names: string[];
}

const KIT = '@orchardlabs/graft-ui';
const root = resolve(import.meta.dirname, '../../..');
const scripts = /<script(?=[\s>])([^>]*)>([\s\S]*?)<\/script>/g;
const isFile = (path: string) => statSync(path, { throwIfNoEntry: false })?.isFile();
const isKit = (path: string) => path === KIT || path.startsWith(`${KIT}/`);

function code(file: string, moduleOnly = false) {
  const text = readFileSync(file, 'utf8');
  if (!file.endsWith('.svelte')) return text;
  return [...text.matchAll(scripts)]
    .filter(([, attributes]) => !moduleOnly || /\bmodule\b/.test(attributes))
    .map(([, , body]) => body)
    .join('\n');
}

function namesOf(node: ts.ImportDeclaration | ts.ExportDeclaration) {
  const clause = ts.isImportDeclaration(node) ? node.importClause : undefined;
  const bindings = ts.isImportDeclaration(node) ? clause?.namedBindings : node.exportClause;
  const named =
    bindings && (ts.isNamedImports(bindings) || ts.isNamedExports(bindings))
      ? [...bindings.elements].map((element) => (element.propertyName ?? element.name).text)
      : [];
  return clause?.name ? ['default', ...named] : named;
}

function importsIn(file: string) {
  const source = ts.createSourceFile(file, code(file), ts.ScriptTarget.Latest, true);
  const found: GraftImport[] = [];
  const visit = (node: ts.Node) => {
    if (
      (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
      node.moduleSpecifier &&
      ts.isStringLiteral(node.moduleSpecifier)
    )
      found.push({ file, path: node.moduleSpecifier.text, names: namesOf(node) });
    if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
      const [path] = node.arguments;
      if (path && ts.isStringLiteral(path)) found.push({ file, path: path.text, names: [] });
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found.filter(({ path }) => isKit(path));
}

function locate(path: string, from: string) {
  if (path.startsWith('.')) {
    const base = join(dirname(from), path);
    return [base, `${base}.ts`, join(base, 'index.ts')].find(isFile);
  }
  try {
    return createRequire(from).resolve(path);
  } catch {
    return undefined;
  }
}

function missing(imports: GraftImport[]) {
  const located = imports.map((entry) => ({ ...entry, target: locate(entry.path, entry.file) }));
  const options: ts.CompilerOptions = {
    noLib: true,
    target: ts.ScriptTarget.ESNext,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler
  };
  const host = ts.createCompilerHost(options);
  const virtual = (file: string) => (file.endsWith('.svelte') ? `${file}.d.ts` : file);
  const actual = (file: string) => file.replace(/\.svelte\.d\.ts$/, '.svelte');
  const read = host.getSourceFile;
  host.fileExists = (file) => !!isFile(actual(file));
  host.getSourceFile = (file, target, ...rest) =>
    file === actual(file)
      ? read(file, target, ...rest)
      : ts.createSourceFile(
          file,
          `${code(actual(file), true)}\ndeclare const component: unknown;\nexport default component;\n`,
          target
        );
  host.resolveModuleNameLiterals = (paths, from) =>
    paths.map(({ text }) => {
      const local = text.startsWith('.') || text.startsWith('@orchardlabs/');
      const file = local ? locate(text, actual(from)) : undefined;
      if (!file || !/\.(ts|svelte)$/.test(file)) return { resolvedModule: undefined };
      const resolvedFileName = virtual(file);
      const extension = file.endsWith('.svelte') ? ts.Extension.Dts : ts.Extension.Ts;
      return { resolvedModule: { resolvedFileName, extension } };
    });
  const targets = located.flatMap(({ target }) => (target ? [virtual(target)] : []));
  const program = ts.createProgram([...new Set(targets)], options, host);
  const checker = program.getTypeChecker();

  function exports(target: string) {
    const source = program.getSourceFile(virtual(target));
    const symbol = source && checker.getSymbolAtLocation(source);
    const all = symbol ? checker.getExportsOfModule(symbol) : [];
    return all
      .filter((entry) =>
        entry.flags & ts.SymbolFlags.Alias
          ? checker.getAliasedSymbol(entry).declarations?.length
          : true
      )
      .map(({ name }) => name);
  }

  return located.flatMap(({ file, path, names, target }) => {
    const where = `${path} (${relative(root, file)})`;
    if (!target) return [where];
    const known = exports(target);
    return names.filter((name) => !known.includes(name)).map((name) => `${name} from ${where}`);
  });
}

test('every import a graft makes from the kit resolves', () => {
  const files = globSync('grafts/**/*.{svelte,ts}', {
    cwd: root,
    exclude: (path) => /(^|\/)(node_modules|dist)$/.test(path)
  });
  const imports = files.flatMap((file) => importsIn(join(root, file)));
  assert.ok(imports.length > 0);
  assert.deepEqual(missing(imports), []);
});

test('a name or path the kit does not have is reported', () => {
  const file = join(root, 'grafts/forum/ui/src/Board.svelte');
  const button = `${KIT}/components/ui/Button.svelte`;
  assert.deepEqual(
    missing([
      { file, path: KIT, names: ['Button', 'StatusMeta', 'Nope'] },
      { file, path: button, names: ['default', 'nope'] },
      { file, path: `${KIT}/components/ui/Nope.svelte`, names: ['default'] }
    ]).map((entry) => entry.split(' (')[0]),
    [`Nope from ${KIT}`, `nope from ${button}`, `${KIT}/components/ui/Nope.svelte`]
  );
});
