import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync
} from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';

const pkg = resolve(import.meta.dirname, '..');
const lib = resolve(pkg, '../../apps/frontend/src/lib');
const ui = resolve(pkg, '../ui');
const uiSrc = join(ui, 'src');
const out = process.argv[2] ? resolve(process.argv[2]) : join(pkg, 'src');
if (!existsSync(lib)) {
  if (!existsSync(join(out, 'index.ts')))
    throw new Error('graft-ui: apps/frontend/src/lib is missing; run this inside the Orchard repo');
  process.stdout.write('graft-ui: no apps/frontend here; keeping the synced src\n');
  process.exit(0);
}
const EXTRA = ['components/ConfirmModal.svelte'];
const LIBRARY = '@orchardlabs/ui';
const LIBRARY_EXPORTS = JSON.parse(readFileSync(join(ui, 'package.json'), 'utf8')).exports;
const STATEMENT =
  /(?:import|export)\s+(type\s+)?[^'"]*?from\s*(['"])([^'"]+)\2|import\s*\(\s*(['"])([^'"]+)\4\s*\)|import\s+(['"])([^'"]+)\6/g;
const SHIMS = {
  '$app/environment':
    "export const browser = typeof window !== 'undefined';\nexport const dev = false;\nexport const building = false;\nexport const version = 'graft';\n"
};

const isLibrary = (spec) => spec === LIBRARY || spec.startsWith(`${LIBRARY}/`);
const inLibrary = (file) => file.startsWith(uiSrc + sep);

function findFile(base) {
  return [base, `${base}.ts`, `${base}.js`, `${base}/index.ts`, `${base}.svelte.ts`].find((file) =>
    statSync(file, { throwIfNoEntry: false })?.isFile()
  );
}

function libraryPath(spec) {
  const name = `.${spec.slice(LIBRARY.length)}`;
  const path = (entry) => (typeof entry === 'string' ? entry : entry.default);
  if (LIBRARY_EXPORTS[name]) return join(ui, path(LIBRARY_EXPORTS[name]));
  for (const [key, entry] of Object.entries(LIBRARY_EXPORTS)) {
    const [start, end] = key.split('*');
    if (end === undefined || !name.startsWith(start) || !name.endsWith(end)) continue;
    const match = name.slice(start.length, name.length - end.length);
    return join(
      ui,
      path(entry).replace('*', () => match)
    );
  }
  return null;
}

function resolveSpec(file, spec) {
  if (spec.startsWith('$lib/')) return findFile(join(lib, spec.slice('$lib/'.length)));
  if (spec.startsWith('.')) return findFile(join(dirname(file), spec));
  const path = libraryPath(spec);
  return path && findFile(path);
}

function destination(file) {
  return inLibrary(file)
    ? join(out, 'library', relative(uiSrc, file))
    : join(out, relative(lib, file));
}

function pathBetween(file, target) {
  const path = relative(dirname(destination(file)), target)
    .split('\\')
    .join('/');
  return path.startsWith('.') ? path : `./${path}`;
}

const queue = ['components/ui/index.ts', ...EXTRA].map((rel) => join(lib, rel));
const seen = new Set();
const shimsUsed = new Set();
rmSync(out, { recursive: true, force: true });
while (queue.length) {
  const file = queue.shift();
  if (seen.has(file)) continue;
  seen.add(file);
  const dest = destination(file);
  mkdirSync(dirname(dest), { recursive: true });
  if (!/\.(ts|js|svelte)$/.test(file)) {
    copyFileSync(file, dest);
    continue;
  }
  const rewritten = readFileSync(file, 'utf8').replace(
    STATEMENT,
    (statement, typeOnly, _q1, spec1, _q2, spec2, _q3, spec3) => {
      const spec = spec1 ?? spec2 ?? spec3;
      if (spec in SHIMS) {
        shimsUsed.add(spec);
        return statement.replace(
          spec,
          pathBetween(file, join(out, 'shims', spec.replace(/[$/]/g, '_')))
        );
      }
      if (!spec.startsWith('$lib/') && !spec.startsWith('.') && !isLibrary(spec)) {
        if (spec.startsWith('$'))
          throw new Error(
            `${relative(lib, file)} imports ${spec}, which a graft build cannot resolve`
          );
        return statement;
      }
      const target = resolveSpec(file, spec);
      const needed = !typeOnly || isLibrary(spec) || inLibrary(file);
      if (!target) {
        if (!needed) return statement;
        throw new Error(`${relative(lib, file)} imports ${spec}, which does not exist`);
      }
      if (needed) queue.push(target);
      if (spec.startsWith('.')) return statement;
      return statement.replace(spec, pathBetween(file, destination(target)).replace(/\.ts$/, ''));
    }
  );
  writeFileSync(dest, rewritten);
}
writeFileSync(
  join(out, 'index.ts'),
  "export * from './components/ui/index';\nexport { default as ConfirmModal } from './components/ConfirmModal.svelte';\n"
);
writeFileSync(
  join(out, 'tokens.css'),
  ['scales.css', 'semantic.css', 'springs.css']
    .map((file) => readFileSync(join(uiSrc, 'tokens', file), 'utf8'))
    .join('\n')
);
for (const spec of shimsUsed) {
  mkdirSync(join(out, 'shims'), { recursive: true });
  writeFileSync(join(out, 'shims', `${spec.replace(/[$/]/g, '_')}.ts`), SHIMS[spec]);
}
process.stdout.write(
  `graft-ui: synced ${seen.size} files from apps/frontend/src/lib and packages/ui/src\n`
);
