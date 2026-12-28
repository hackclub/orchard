import { createHash } from 'node:crypto';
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
import { parse, parseCss } from 'svelte/compiler';

const pkg = resolve(import.meta.dirname, '..');
const lib = resolve(pkg, '../../apps/frontend/src/lib');
const kept = join(pkg, 'kept');
const styles = join(pkg, 'styles');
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
  Divider: 'content/Divider',
  GitHostMark: 'shell/GitHostMark',
  MenuHeader: 'overlays/MenuHeader',
  MenuSeparator: 'overlays/MenuSeparator',
  AsciiVine: 'shell/AsciiVine',
  Breadcrumbs: 'shell/Breadcrumbs',
  Page: 'shell/Page',
  RemoteImg: 'shell/RemoteImg',
  IconTile: 'shell/IconTile',
  ToneTile: 'shell/ToneTile',
  Swap: 'shell/Swap',
  RelativeTime: 'shell/RelativeTime'
};
const reexports = new Map(
  Object.entries(OWNED).map(([name, path]) => [
    join(lib, `components/ui/${name}.svelte`),
    `export { default } from '${LIBRARY}/components/${path}.svelte';\n`
  ])
);
reexports.set(
  join(lib, 'components/ui/status.ts'),
  `export * from '${LIBRARY}/components/content/status';\n`
);
reexports.set(
  join(lib, 'components/ui/git-host.ts'),
  `export * from '${LIBRARY}/components/shell/git-host';\n`
);
const RENAMED = { Dialog: 'Modal', Popover: 'PopoverPanel' };
const LIBRARY_EXPORTS = JSON.parse(readFileSync(join(ui, 'package.json'), 'utf8')).exports;
const STATEMENT =
  /(?:import|export)\s+[^'"]*?from\s*(['"])([^'"]+)\1|import\s*\(\s*(['"])([^'"]+)\3\s*\)|import\s+(['"])([^'"]+)\5/g;
const SHIMS = {
  '$app/environment':
    "export const browser = typeof window !== 'undefined';\nexport const dev = false;\nexport const building = false;\nexport const version = 'graft';\n"
};

const MARK = 'data-graft-ui';
const ROOTS = `:where(.graft-screen, [${MARK}]:not(.graft-screen *, [${MARK}] *))`;
const WITHIN = `:where([${MARK}], [${MARK}] *, .graft-screen *)`;
const PAGE = ':root { --graft-ui-page-muted: var(--neutral-9); }';

const isFile = (file) => statSync(file, { throwIfNoEntry: false })?.isFile();
const keptPath = (file) => join(kept, relative(lib, file));
const sourceOf = (file) => (!inLibrary(file) && isFile(keptPath(file)) ? keptPath(file) : file);
const isLibrary = (spec) => spec === LIBRARY || spec.startsWith(`${LIBRARY}/`);
const inLibrary = (file) => file.startsWith(uiSrc + sep);

function findFile(base) {
  return [base, `${base}.ts`, `${base}.js`, `${base}/index.ts`, `${base}.svelte.ts`].find((file) =>
    isFile(sourceOf(file))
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

function keepToday(source) {
  return source.replace(
    /^([ \t]*)import \{([^}]*)\} from '@orchardlabs\/ui';\n/gm,
    (_statement, indent, list) => {
      const rest = [];
      const lines = [];
      for (const name of list
        .split(',')
        .map((part) => part.trim())
        .filter(Boolean)) {
        const [imported, local = imported] = name.split(' as ');
        const path = `components/ui/${RENAMED[imported] ?? imported}.svelte`;
        const own = isFile(join(kept, path)) || reexports.has(join(lib, path));
        if (own) lines.push(`import ${local} from '$lib/${path}';`);
        else if (isFile(join(kept, `components/ui/${imported}.ts`)))
          lines.push(`import { ${name} } from '$lib/components/ui/${imported}';`);
        else rest.push(name);
      }
      if (rest.length) lines.push(`import { ${rest.join(', ')} } from '${LIBRARY}';`);
      return lines.map((line) => `${indent}${line}\n`).join('');
    }
  );
}

function pathBetween(file, target) {
  const path = relative(dirname(destination(file)), target)
    .split('\\')
    .join('/');
  return path.startsWith('.') ? path : `./${path}`;
}

function edit(source, edits) {
  return edits
    .toSorted((a, b) => b.start - a.start)
    .reduce(
      (text, { start, end, text: next }) => text.slice(0, start) + next + text.slice(end),
      source
    );
}

const isElement = (node) => node.type === 'RegularElement' || node.type === 'SvelteElement';

function rootsOf(node) {
  if (isElement(node)) return [node];
  if (node.type === 'Fragment') return node.nodes.flatMap(rootsOf);
  return Object.values(node)
    .filter((child) => child?.type === 'Fragment')
    .flatMap(rootsOf);
}

function markRoots(source, stylesPath) {
  const ast = parse(source, { modern: true });
  const roots = rootsOf(ast.fragment);
  if (!roots.length) return source;
  const edits = roots.map((node) => {
    const at = node.start + /^<[^\s/>]+/.exec(source.slice(node.start))[0].length;
    return { start: at, end: at, text: ` ${MARK}` };
  });
  const load = `import '${stylesPath}';`;
  const at = ast.instance?.content.start ?? 0;
  const text = ast.instance ? `\n\t${load}` : `<script>\n\t${load}\n</script>\n\n`;
  return edit(source, [...edits, { start: at, end: at, text }]);
}

function scopeSelectors(css, scope) {
  const edits = [];
  const visit = (node) => {
    if (node.type === 'Rule')
      for (const { start, end } of node.prelude.children)
        edits.push({ start, end, text: scope(css.slice(start, end)) });
    else (node.block ?? node).children?.forEach(visit);
  };
  visit(parseCss(css));
  return edit(css, edits);
}

const readStyles = (...names) =>
  names.map((name) => readFileSync(join(styles, `${name}.css`), 'utf8')).join('\n');
const onRoots = (selector) => (selector === ':root' ? ROOTS : `:where(${selector}) ${ROOTS}`);
const onClasses = (selector) => selector.replace(/\.ui-[\w-]+/, (name) => name + WITHIN);

function kitStyles() {
  const css = [
    PAGE,
    scopeSelectors(readStyles('neutrals', 'tokens', 'springs'), onRoots),
    scopeSelectors(readStyles('shared'), onClasses)
  ]
    .join('\n')
    .replace(/\s+/g, ' ');
  const id = createHash('sha256').update(css).digest('hex').slice(0, 8);
  return `export const id = '${id}';\nexport const css = ${JSON.stringify(css)};\n`;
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
    copyFileSync(sourceOf(file), dest);
    continue;
  }
  const source = reexport ?? readFileSync(sourceOf(file), 'utf8');
  const rewritten = (inLibrary(file) || reexport ? source : keepToday(source)).replace(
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
  writeFileSync(
    dest,
    file.endsWith('.svelte') && !reexport && !inLibrary(file)
      ? markRoots(rewritten, pathBetween(file, join(out, 'styles/index')))
      : rewritten
  );
}
mkdirSync(join(out, 'styles'), { recursive: true });
copyFileSync(join(styles, 'index.ts'), join(out, 'styles/index.ts'));
writeFileSync(join(out, 'styles/css.ts'), kitStyles());
writeFileSync(
  join(out, 'index.ts'),
  "import './styles/index';\nexport * from './components/ui/index';\nexport { default as ConfirmModal } from './components/ConfirmModal.svelte';\n"
);
writeFileSync(
  join(out, 'tokens.css'),
  [
    ...['scales', 'semantic', 'springs', 'theme'].map((name) =>
      readFileSync(join(uiSrc, `tokens/${name}.css`), 'utf8')
    ),
    readStyles('scales', 'tokens', 'springs')
  ].join('\n')
);
for (const spec of shimsUsed) {
  mkdirSync(join(out, 'shims'), { recursive: true });
  writeFileSync(join(out, 'shims', `${spec.replace(/[$/]/g, '_')}.ts`), SHIMS[spec]);
}
process.stdout.write(
  `graft-ui: synced ${seen.size - reexports.size} files, ${reexports.size} re-exported from ${bundle ? 'the bundled library' : LIBRARY}\n`
);
