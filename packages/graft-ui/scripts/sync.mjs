import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

const pkg = resolve(import.meta.dirname, '..');
const lib = resolve(pkg, '../../apps/frontend/src/lib');
const ui = resolve(pkg, '../ui');
const out = join(pkg, 'src');
if (!existsSync(lib)) {
  if (!existsSync(join(out, 'index.ts')))
    throw new Error('graft-ui: apps/frontend/src/lib is missing; run this inside the Orchard repo');
  process.stdout.write('graft-ui: no apps/frontend here; keeping the synced src\n');
  process.exit(0);
}
const EXTRA = ['components/ConfirmModal.svelte'];
const STATEMENT =
  /(?:import|export)\s+(type\s+)?[^'"]*?from\s*(['"])([^'"]+)\2|import\s*\(\s*(['"])([^'"]+)\4\s*\)|import\s+(['"])([^'"]+)\6/g;
const SHIMS = {
  '$app/environment':
    "export const browser = typeof window !== 'undefined';\nexport const dev = false;\nexport const building = false;\nexport const version = 'graft';\n"
};

const LIBRARY = 'library/';
const LIBRARY_SPEC = /^@orchardlabs\/ui\/(components\/.+|contracts)$/;

const sourceOf = (rel) =>
  rel.startsWith(LIBRARY) ? join(ui, 'src', rel.slice(LIBRARY.length)) : join(lib, rel);

function resolveLibrary(path) {
  const found = [path, `${path}.ts`, `${path}/index.ts`]
    .map((candidate) => `${LIBRARY}${candidate}`)
    .find((rel) => statSync(sourceOf(rel), { throwIfNoEntry: false })?.isFile());
  if (!found) throw new Error(`cannot resolve @orchardlabs/ui/${path}`);
  return found;
}

function resolveLib(spec) {
  const rel = spec.slice('$lib/'.length);
  for (const candidate of [rel, `${rel}.ts`, `${rel}.js`, `${rel}/index.ts`, `${rel}.svelte.ts`]) {
    if (existsSync(join(lib, candidate)) && !candidate.endsWith('/')) {
      const full = join(lib, candidate);
      try {
        readFileSync(full);
        return candidate;
      } catch {
        continue;
      }
    }
  }
  throw new Error(`cannot resolve ${spec}`);
}

const queue = ['components/ui/index.ts', ...EXTRA];
const seen = new Set();
const shimsUsed = new Set();
rmSync(out, { recursive: true, force: true });
while (queue.length) {
  const rel = queue.shift();
  if (seen.has(rel)) continue;
  seen.add(rel);
  let source = readFileSync(sourceOf(rel), 'utf8');
  const tokenShim = source.match(/^export \* from '@orchardlabs\/ui\/tokens\/([\w-]+)';\s*$/);
  if (tokenShim) source = readFileSync(join(ui, 'src', 'tokens', `${tokenShim[1]}.ts`), 'utf8');
  const rewritten = source.replace(
    STATEMENT,
    (statement, typeOnly, _q1, spec1, _q2, spec2, _q3, spec3) => {
      const spec = spec1 ?? spec2 ?? spec3;
      const runtime = !typeOnly;
      let target = null;
      const library = spec.match(LIBRARY_SPEC);
      if (spec.startsWith('$lib/')) target = resolveLib(spec);
      else if (library) target = resolveLibrary(library[1]);
      else if (spec.startsWith('.')) {
        const joined = join(dirname(rel), spec);
        target =
          [joined, `${joined}.ts`, `${joined}.js`].find(
            (t) => existsSync(sourceOf(t)) && !t.endsWith('/')
          ) ?? null;
        if (target && (runtime || target.startsWith(LIBRARY))) queue.push(target);
        return statement;
      } else if (spec in SHIMS) {
        shimsUsed.add(spec);
        const shimPath = relative(
          dirname(join(out, rel)),
          join(out, 'shims', spec.replace(/[$/]/g, '_'))
        )
          .split('\\')
          .join('/');
        return statement.replace(spec, shimPath.startsWith('.') ? shimPath : `./${shimPath}`);
      } else {
        if (spec.startsWith('$'))
          throw new Error(`${rel} imports ${spec}, which a graft build cannot resolve`);
        return statement;
      }
      if (runtime || library) queue.push(target);
      let path = relative(dirname(join(out, rel)), join(out, target))
        .split('\\')
        .join('/');
      if (!path.startsWith('.')) path = `./${path}`;
      return statement.replace(spec, path.replace(/\.ts$/, ''));
    }
  );
  mkdirSync(dirname(join(out, rel)), { recursive: true });
  writeFileSync(join(out, rel), rewritten);
}
writeFileSync(
  join(out, 'index.ts'),
  "export * from './components/ui/index';\nexport { default as ConfirmModal } from './components/ConfirmModal.svelte';\n"
);
writeFileSync(
  join(out, 'tokens.css'),
  ['scales.css', 'semantic.css', 'springs.css']
    .map((file) => readFileSync(resolve(ui, 'src', 'tokens', file), 'utf8'))
    .join('\n')
);
for (const spec of shimsUsed) {
  mkdirSync(join(out, 'shims'), { recursive: true });
  writeFileSync(join(out, 'shims', `${spec.replace(/[$/]/g, '_')}.ts`), SHIMS[spec]);
}
process.stdout.write(
  `graft-ui: synced ${seen.size} files from apps/frontend/src/lib and packages/ui\n`
);
