import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { CHECKS, type Check } from './checks.ts';
import type { Reach } from './hands.ts';
import { group, KNOWN, merge, REPORTS, write, type Seen } from './known.ts';

type Run = { seen: Seen[]; reached: Reach[] };

const folders = process.argv.slice(2);
if (!folders.length) throw new Error('Pass the folders that GUARDS_REPORT named, one for each run');

for (const folder of folders) {
  const gone = REPORTS.filter((name) => !existsSync(resolve(folder, `${name}.json`)));
  if (gone.length)
    throw new Error(`${folder} is not a whole run, so nothing was written: no ${gone.join(', ')}`);
}

const runs = folders.map((folder) =>
  REPORTS.map((name) => JSON.parse(readFileSync(resolve(folder, `${name}.json`), 'utf8')) as Run)
);
const lines = merge(runs.map((files) => group(files.flatMap(({ seen }) => seen))));
const reached = runs[0].flatMap(({ reached }) => reached);
const code = (text: string) => `\`${text.replaceAll('`', "'")}\``;
const plain = (text: string) =>
  text.replace(/[*_|<]/g, (mark) => (mark === '<' ? '&lt;' : `\\${mark}`));

const kinds = new Map<string, typeof lines>();
for (const line of lines) {
  const id = `${line.check} | ${line.at}`;
  kinds.set(id, [...(kinds.get(id) ?? []), line]);
}
const sections = (Object.keys(CHECKS) as Check[]).map((check) => ({
  check,
  lines: lines.filter((line) => line.check === check).length,
  kinds: [...kinds.values()]
    .filter(([first]) => first.check === check)
    .sort((a, b) => b.length - a.length)
}));
const most = (paths: string[]) =>
  paths.length > 4
    ? `${paths.slice(0, 3).join(', ')} and ${paths.length - 3} more`
    : paths.join(', ');
const left = reached.filter(({ missed, covered }) => missed.length + covered.length);

writeFileSync(KNOWN, lines.map((line) => `${write(line)}\n`).join(''));
writeFileSync(
  resolve(import.meta.dirname, '../../../../packages/ui/research/guard-findings.md'),
  [
    '# Guard findings',
    '',
    `The guard suite finds ${kinds.size} elements that break a check, in ${lines.length} places. Every place is a line in \`apps/ui-docs/tests/guards/known.txt\`: check, page, selector, how many, widths, schemes. Fix one, then delete its lines.`,
    '',
    'Elements are listed once here, with the pages they are on and the numbers from the first.',
    '',
    '| Check | What it means | Elements | Places |',
    '| --- | --- | --- | --- |',
    ...sections.map(
      ({ check, lines, kinds }) =>
        `| \`${check}\` | ${CHECKS[check]} | ${kinds.length} | ${lines} |`
    ),
    ...sections
      .filter(({ kinds }) => kinds.length)
      .flatMap(({ check, kinds }) => [
        '',
        `## ${CHECKS[check]}`,
        '',
        ...kinds.map((own) => {
          const [{ at, sample }] = own;
          return `- ${code(at)}: ${plain(sample.detail)} (${sample.mode}). On ${most(own.map(({ path }) => path))}.`;
        })
      ]),
    '',
    '## Not tried',
    '',
    '- On each page, at most two of the same kind of button, menu, row or tooltip are tried: the first and the last.',
    '- Parts every component page repeats (contents list, code bar, arrows, props and keyboard tables) are tried on the Card page. The app sidebar is tried on the Your apps screen. They are still measured everywhere.',
    "- The docs site's own header, sidebar and phone menu are on every page and are tried once, as `docs chrome` in the list: rows, menus, tooltips, buttons and the sidebar highlight at 1440px, tooltips and menus at 320px, and the phone menu, opened at 320px, all in light. They are measured on the introduction, on the component page with the longest title and on the Organization settings screen, and not on the other pages.",
    '- Menus and tooltips are opened at 320px, and again at 1440px when they are near an edge or new there, in light.',
    '- Dark is measured at 1440, 1024, 375 and 320px. The loading, empty and error states of a screen are measured at 1440, 768 and 320px, in light.',
    '- These sit under another element, so a pointer cannot reach them:',
    ...left.map(
      ({ path, what, missed, covered }) =>
        `  - ${path}, ${what}: ${[...new Set([...covered, ...missed])].map(code).join(', ')}`
    ),
    ''
  ].join('\n')
);
