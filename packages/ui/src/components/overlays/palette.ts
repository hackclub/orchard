import type {
  CommandGroup,
  CommandItem,
  IconComponent,
  PaletteAction,
  PaletteItem,
  StatusMeta
} from '../../contracts';

export type Range = [from: number, to: number];

export interface Segment {
  text: string;
  hit: boolean;
}

export interface PaletteRow {
  key: string;
  source:
    | { type: 'item'; item: PaletteItem }
    | { type: 'action'; action: PaletteAction }
    | { type: 'command'; command: CommandItem };
  label: Segment[];
  detail: Segment[] | null;
  icon?: IconComponent;
  image?: string;
  kind?: PaletteItem['kind'];
  status?: StatusMeta;
  shortcut?: string;
  score: number;
}

export interface PaletteSection {
  key: string;
  title: string;
  rows: PaletteRow[];
}

export interface PaletteResults {
  sections: PaletteSection[];
  rows: PaletteRow[];
  total: number;
  term: string;
}

export interface PaletteSearch {
  query: string;
  items?: readonly PaletteItem[];
  actions?: readonly PaletteAction[];
  groups?: readonly CommandGroup[];
  limit?: number;
}

const KIND_TITLES: Record<PaletteItem['kind'], string> = {
  project: 'Projects',
  deployment: 'Deployments',
  database: 'Databases',
  job: 'Jobs'
};

const KIND_ORDER: PaletteItem['kind'][] = ['deployment', 'project', 'database', 'job'];

const DETAIL_SCORE = 8;
const KEYWORD_SCORE = 6;

function fold(text: string) {
  return text.replace(/[^]/gu, (char) => {
    const lower = char.toLowerCase();
    return lower.length > char.length ? lower.slice(0, char.length) : lower;
  });
}

export function locate(text: string, term: string): { score: number; ranges: Range[] } | null {
  const haystack = fold(text);
  const at = haystack.indexOf(term);
  if (at === 0) return { score: 0, ranges: [[0, term.length]] };
  if (at > 0) {
    const wordStart = /[\s\-_./]/.test(haystack[at - 1]);
    return { score: wordStart ? 1 : 2, ranges: [[at, at + term.length]] };
  }
  const needle = term.replace(/\s+/g, '');
  if (needle.length < 2) return null;
  const ranges: Range[] = [];
  let found = 0;
  for (let i = 0; i < haystack.length && found < needle.length; i++) {
    if (haystack[i] !== needle[found]) continue;
    const last = ranges[ranges.length - 1];
    if (last && last[1] === i) last[1] = i + 1;
    else ranges.push([i, i + 1]);
    found++;
  }
  if (found < needle.length) return null;
  if (ranges.length > Math.max(2, Math.ceil(needle.length / 2))) return null;
  return { score: 3 + ranges.length, ranges };
}

export function segments(text: string, ranges: readonly Range[]): Segment[] {
  const out: Segment[] = [];
  let at = 0;
  for (const [from, to] of ranges) {
    if (from > at) out.push({ text: text.slice(at, from), hit: false });
    out.push({ text: text.slice(from, to), hit: true });
    at = to;
  }
  if (at < text.length) out.push({ text: text.slice(at), hit: false });
  return out;
}

const plain = (text: string): Segment[] => [{ text, hit: false }];

type Candidate = Omit<PaletteRow, 'label' | 'detail' | 'score'> & {
  text: string;
  note?: string;
  searchNote?: boolean;
  keywords?: readonly string[];
};

function rank(candidate: Candidate, term: string): PaletteRow | null {
  const { text, note, searchNote, keywords, ...row } = candidate;
  const detail = note ? plain(note) : null;
  if (!term) return { ...row, label: plain(text), detail, score: 0 };
  const own = locate(text, term);
  if (own) return { ...row, label: segments(text, own.ranges), detail, score: own.score };
  if (keywords?.some((word) => fold(word).startsWith(term)))
    return { ...row, label: plain(text), detail, score: KEYWORD_SCORE };
  const at = note && searchNote ? fold(note).indexOf(term) : -1;
  if (!note || at < 0) return null;
  return {
    ...row,
    label: plain(text),
    detail: segments(note, [[at, at + term.length]]),
    score: DETAIL_SCORE
  };
}

const fromItem = (item: PaletteItem): Candidate => ({
  key: `item-${item.kind}-${item.id}`,
  source: { type: 'item', item },
  text: item.label,
  note: item.sublabel ?? item.project,
  searchNote: true,
  image: item.icon ?? undefined,
  kind: item.kind,
  status: item.status
});

const fromAction = (action: PaletteAction): Candidate => ({
  key: `action-${action.id}`,
  source: { type: 'action', action },
  text: action.label,
  note: action.hint,
  keywords: action.keywords,
  icon: action.icon,
  shortcut: action.shortcut
});

const fromCommand = (command: CommandItem, group: number): Candidate => ({
  key: `command-${group}-${command.id}`,
  source: { type: 'command', command },
  text: command.label,
  note: command.hint,
  icon: command.icon,
  shortcut: command.shortcut?.join(' ')
});

export function searchPalette({
  query,
  items = [],
  actions = [],
  groups = [],
  limit = 8
}: PaletteSearch): PaletteResults {
  const typed = query.trim();
  const scope = typed.startsWith('>') ? 'commands' : typed.startsWith('#') ? 'projects' : 'all';
  const term = fold((scope === 'all' ? typed : typed.slice(1)).trim());

  const pools: { key: string; title: string; from: Candidate[] }[] = [];
  if (scope !== 'projects') {
    groups.forEach((group, i) => {
      pools.push({
        key: `group-${i}`,
        title: group.label,
        from: group.items.map((item) => fromCommand(item, i))
      });
    });
  }
  if (scope !== 'commands') {
    for (const kind of KIND_ORDER) {
      if (scope === 'projects' && kind !== 'project') continue;
      pools.push({
        key: kind,
        title: KIND_TITLES[kind],
        from: items.filter((item) => item.kind === kind).map(fromItem)
      });
    }
  }
  if (scope !== 'projects')
    pools.push({ key: 'actions', title: 'Actions', from: actions.map(fromAction) });

  let total = 0;
  const sections: PaletteSection[] = [];
  for (const pool of pools) {
    const matched = pool.from
      .map((candidate) => rank(candidate, term))
      .filter((row): row is PaletteRow => row !== null);
    if (term) matched.sort((a, b) => a.score - b.score);
    total += matched.length;
    if (matched.length === 0) continue;
    sections.push({ key: pool.key, title: pool.title, rows: matched.slice(0, limit) });
  }
  if (term) sections.sort((a, b) => a.rows[0].score - b.rows[0].score);
  return { sections, rows: sections.flatMap((section) => section.rows), total, term };
}

export function selectedIndex(rows: readonly PaletteRow[], key: string | null) {
  return Math.max(
    0,
    rows.findIndex((row) => row.key === key)
  );
}

export function countLabel(shown: number, total: number) {
  if (total === 0) return 'No results';
  if (shown < total) return `${shown} of ${total} results`;
  return total === 1 ? '1 result' : `${total} results`;
}
