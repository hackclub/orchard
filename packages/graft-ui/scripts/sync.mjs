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
const args = process.argv.slice(2);
const dir = args.find((arg) => !arg.startsWith('--'));
const out = dir ? resolve(dir) : join(pkg, 'src');
const bundle =
  args.includes('--bundle') ||
  (!args.includes('--link') && ['pack', 'publish'].includes(process.env.npm_command));
if (!existsSync(lib)) {
  if (!existsSync(join(out, 'index.ts')))
    throw new Error('graft-ui: apps/frontend/src/lib is missing; run this inside the Orchard repo');
  process.stdout.write('graft-ui: no apps/frontend here; keeping the synced src\n');
  process.exit(0);
}
const EXTRA = ['components/ConfirmModal.svelte'];
const LIBRARY = '@orchardlabs/ui';
const OWNED = {
  Alert: 'content/Alert',
  Badge: 'content/Badge',
  Card: 'content/Card',
  EmptyState: 'content/EmptyState',
  Metric: 'content/Metric',
  Progress: 'content/Progress',
  Skeleton: 'content/Skeleton',
  Spinner: 'content/Spinner',
  StatusBadge: 'content/StatusBadge',
  StatusDot: 'content/StatusDot',
  Button: 'forms/Button',
  Field: 'forms/Field',
  Input: 'forms/Input',
  Kbd: 'forms/Kbd',
  RadioGroup: 'forms/Radio',
  SegmentedControl: 'forms/SegmentedControl',
  Select: 'forms/Select',
  SelectTrigger: 'forms/SelectTrigger',
  Switch: 'forms/Switch',
  Textarea: 'forms/Textarea',
  ToggleRow: 'forms/ToggleRow',
  NavItem: 'navigation/NavItem',
  Dropdown: 'overlays/Dropdown',
  Menu: 'overlays/Menu',
  MenuHeader: 'overlays/MenuHeader',
  MenuItem: 'overlays/MenuItem',
  MenuLabel: 'overlays/MenuLabel',
  MenuSeparator: 'overlays/MenuSeparator',
  Modal: 'overlays/Dialog',
  PopoverPanel: 'overlays/Popover',
  Tooltip: 'overlays/Tooltip'
};
const MOTION = "import './overlay-motion';\n";
const BESIDE = {
  Dropdown: MOTION,
  Menu: MOTION,
  Modal: MOTION,
  PopoverPanel: MOTION,
  StatusDot: `export type { DotStep } from '${LIBRARY}/contracts';\n`
};
const reexports = new Map(
  Object.entries(OWNED).map(([name, path]) => [
    join(lib, `components/ui/${name}.svelte`),
    `${BESIDE[name] ?? ''}export { default } from '${LIBRARY}/components/${path}.svelte';\n`
  ])
);
reexports.set(
  join(lib, 'components/ui/status.ts'),
  `export * from '${LIBRARY}/components/content/status';\n`
);
const LIBRARY_EXPORTS = JSON.parse(readFileSync(join(ui, 'package.json'), 'utf8')).exports;
const STATEMENT =
  /(?:import|export)\s+[^'"]*?from\s*(['"])([^'"]+)\1|import\s*\(\s*(['"])([^'"]+)\3\s*\)|import\s+(['"])([^'"]+)\5/g;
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
  if (spec.startsWith('$lib/') || spec.startsWith('.')) {
    const base = spec.startsWith('.')
      ? join(dirname(file), spec)
      : join(lib, spec.slice('$lib/'.length));
    return [base, `${base}.ts`].find((path) => reexports.has(path)) ?? findFile(base);
  }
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

const queue = [
  ...['components/ui/index.ts', ...EXTRA].map((rel) => join(lib, rel)),
  ...reexports.keys()
];
const seen = new Set();
const shimsUsed = new Set();
rmSync(out, { recursive: true, force: true });
while (queue.length) {
  const file = queue.shift();
  if (seen.has(file)) continue;
  seen.add(file);
  const reexport = reexports.get(file);
  const dest = destination(file) + (reexport && file.endsWith('.svelte') ? '.ts' : '');
  mkdirSync(dirname(dest), { recursive: true });
  if (!/\.(ts|js|svelte)$/.test(file)) {
    copyFileSync(file, dest);
    continue;
  }
  const rewritten = (reexport ?? readFileSync(file, 'utf8')).replace(
    STATEMENT,
    (statement, _q1, spec1, _q2, spec2, _q3, spec3) => {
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
      if (!target) throw new Error(`${relative(lib, file)} imports ${spec}, which does not exist`);
      if (isLibrary(spec) && !bundle) return statement;
      queue.push(target);
      if (spec.startsWith('.')) return statement;
      return statement.replace(spec, pathBetween(file, destination(target)).replace(/\.ts$/, ''));
    }
  );
  writeFileSync(dest, rewritten);
}
const names = Object.keys(OWNED).map(
  (name) => `export { default as ${name} } from './components/ui/${name}.svelte';\n`
);
writeFileSync(
  join(out, 'index.ts'),
  `export * from './components/ui/index';\n${names.join('')}export { default as ConfirmModal } from './components/ConfirmModal.svelte';\n`
);
writeFileSync(
  join(out, 'tokens.css'),
  bundle
    ? ['scales.css', 'semantic.css', 'springs.css']
        .map((file) => readFileSync(join(uiSrc, 'tokens', file), 'utf8'))
        .join('\n')
    : `@import '${LIBRARY}/tokens.css';\n`
);
for (const spec of shimsUsed) {
  mkdirSync(join(out, 'shims'), { recursive: true });
  writeFileSync(join(out, 'shims', `${spec.replace(/[$/]/g, '_')}.ts`), SHIMS[spec]);
}
process.stdout.write(
  `graft-ui: synced ${seen.size - reexports.size} files, ${reexports.size} re-exported from ${bundle ? 'the bundled library' : LIBRARY}\n`
);
