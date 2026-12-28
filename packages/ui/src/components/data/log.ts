import type { LogFilters, LogLevel, LogLine, LogRange } from './types';

export interface LogSegment {
  text: string;
  tone?: 'red' | 'green' | 'amber' | 'blue' | 'violet' | 'dim';
  bold?: boolean;
  match?: boolean;
}

export const NO_FILTERS: LogFilters = {
  query: '',
  level: 'all',
  source: null,
  range: 'all',
  from: null,
  to: null
};

export const LEVEL_WORD: Record<LogLevel, string> = {
  debug: 'DBG',
  info: 'INF',
  warn: 'WRN',
  error: 'ERR'
};

export const RANGES: { value: LogRange; label: string; ms: number }[] = [
  { value: 'all', label: 'Any time', ms: 0 },
  { value: '5m', label: 'Last 5 minutes', ms: 5 * 60_000 },
  { value: '15m', label: 'Last 15 minutes', ms: 15 * 60_000 },
  { value: '1h', label: 'Last hour', ms: 60 * 60_000 },
  { value: '24h', label: 'Last 24 hours', ms: 24 * 60 * 60_000 },
  { value: 'custom', label: 'Custom range', ms: 0 }
];

const ESC = String.fromCharCode(27);
const ANSI_RE = new RegExp(`${ESC}\\[[0-9;?]*[A-Za-z]`, 'g');
const COLOR_RE = new RegExp(`${ESC}\\[([0-9;]*)m`, 'g');
const ISO_RE =
  /^\s*\[?(\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:[.,]\d+)?(?:Z|[+-]\d{2}:?\d{2})?)\]?\s*/;
const ERROR_RE =
  /(^|[\s[(|:=])(fatal|panic|error|err|crit|critical|emerg)([\s\]):|=]|$)|\b(exception|traceback|uncaught|unhandled)\b/i;
const WARN_RE = /(^|[\s[(|:=])(warn|warning)([\s\]):|=]|$)/i;
const INFO_RE = /^\s*\[?(info|notice)\]?[\s:]/i;
const LEVEL_RE = /^(DEBUG|INFO|WARN|ERROR) +/;
const DEBUG_RE = /(^|[\s[(|:=])(debug|trace|dbg)([\s\]):|=]|$)/i;

const TONES: Record<number, LogSegment['tone']> = {
  2: 'dim',
  31: 'red',
  32: 'green',
  33: 'amber',
  34: 'blue',
  35: 'violet',
  36: 'blue',
  90: 'dim',
  91: 'red',
  92: 'green',
  93: 'amber',
  94: 'blue',
  95: 'violet',
  96: 'blue'
};

export function stripAnsi(text: string): string {
  return text.includes(ESC) ? text.replace(ANSI_RE, '') : text;
}

export function guessLevel(text: string): LogLevel | undefined {
  const head = stripAnsi(text).slice(0, 160);
  if (ERROR_RE.test(head)) return 'error';
  if (WARN_RE.test(head)) return 'warn';
  if (DEBUG_RE.test(head)) return 'debug';
  if (INFO_RE.test(head)) return 'info';
  return undefined;
}

const guessed = new WeakMap<LogLine, { text: string; level: LogLevel | undefined }>();

export function lineLevel(line: LogLine): LogLevel | undefined {
  if (line.level) return line.level;
  const known = guessed.get(line);
  if (known?.text === line.text) return known.level;
  const level = guessLevel(line.text);
  guessed.set(line, { text: line.text, level });
  return level;
}

export function plainLine(line: LogLine): string {
  return [
    line.time == null ? '' : new Date(line.time).toISOString(),
    line.level?.toUpperCase() ?? '',
    line.source ?? '',
    stripAnsi(line.text)
  ]
    .filter(Boolean)
    .join(' ');
}

export const plainText = (lines: readonly LogLine[]) => lines.map(plainLine).join('\n');

export function parseLogs(text: string, { blank = false } = {}): LogLine[] {
  const seen = new Map<string, number>();
  const out: LogLine[] = [];
  for (const raw of text.replace(/\r/g, '').split('\n')) {
    if (!blank && !stripAnsi(raw).trim()) continue;
    const stamp = ISO_RE.exec(stripAnsi(raw));
    const at = stamp ? Date.parse(stamp[1].replace(' ', 'T').replace(',', '.')) : NaN;
    const timed = stamp && Number.isFinite(at) && raw.startsWith(stamp[0]);
    const count = seen.get(raw) ?? 0;
    seen.set(raw, count + 1);
    const rest = timed ? raw.slice(stamp[0].length) : raw;
    const word = timed ? LEVEL_RE.exec(rest) : null;
    out.push({
      id: count ? `${raw}#${count}` : raw,
      text: word ? rest.slice(word[0].length) : rest,
      time: timed ? at : null,
      ...(word && { level: word[1].toLowerCase() as LogLevel })
    });
  }
  return out;
}

export function matcher(query: string): RegExp | null {
  const needle = query.trim();
  return needle ? new RegExp(needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi') : null;
}

function colored(text: string): LogSegment[] {
  if (!text.includes(ESC)) return [{ text }];
  const out: LogSegment[] = [];
  let tone: LogSegment['tone'];
  let bold = false;
  let at = 0;
  const push = (part: string) => {
    const clean = stripAnsi(part);
    if (clean) out.push({ text: clean, tone, bold });
  };
  for (const code of text.matchAll(COLOR_RE)) {
    push(text.slice(at, code.index));
    at = code.index + code[0].length;
    const values = code[1].split(';').map(Number);
    if (values[0] === 38 || values[0] === 48) continue;
    for (const value of values) {
      if (value === 0) {
        tone = undefined;
        bold = false;
      } else if (value === 1) bold = true;
      else if (value === 22) {
        bold = false;
        if (tone === 'dim') tone = undefined;
      } else if (value === 39) tone = undefined;
      else if (TONES[value]) tone = TONES[value];
    }
  }
  push(text.slice(at));
  return out;
}

export function segments(text: string, match: RegExp | null): LogSegment[] {
  const parts = colored(text);
  if (!match) return parts;
  const plain = parts.map((part) => part.text).join('');
  const hits = [...plain.matchAll(match)].map((hit) => [hit.index, hit.index + hit[0].length]);
  if (!hits.length) return parts;
  const out: LogSegment[] = [];
  let start = 0;
  for (const part of parts) {
    const end = start + part.text.length;
    let at = start;
    for (const [from, to] of hits) {
      if (to <= at || from >= end) continue;
      if (from > at) out.push({ ...part, text: plain.slice(at, from) });
      const until = Math.min(to, end);
      out.push({ ...part, text: plain.slice(Math.max(at, from), until), match: true });
      at = until;
    }
    if (at < end) out.push({ ...part, text: plain.slice(at, end) });
    start = end;
  }
  return out;
}

export interface LogPiece {
  text: string;
  after?: boolean;
  whole?: boolean;
}

const MEASURE = /\d[\d,.]*(?:\s|\s\/\s)(?:ms|s|m|h|d|[KMGT]i?B|B|%)(?![\w/])/g;
const BREAKS = /([/\\,;&?|=)\]}]+)(?=[^\s/\\,;&?|=)\]}])/g;
const LONG_TOKEN = /\S{13,}/;
const BREAK_LIMIT = 4000;

export function pieces(text: string): LogPiece[] {
  const out: LogPiece[] = [];
  const push = (part: string) => {
    if (!part) return;
    if (part.length > BREAK_LIMIT || !LONG_TOKEN.test(part)) {
      out.push({ text: part });
      return;
    }
    let at = 0;
    for (const stop of part.matchAll(BREAKS)) {
      const end = stop.index + stop[0].length;
      out.push({ text: part.slice(at, end), after: at > 0 });
      at = end;
    }
    if (at < part.length) out.push({ text: part.slice(at), after: at > 0 });
  };
  let at = 0;
  for (const measure of text.matchAll(MEASURE)) {
    push(text.slice(at, measure.index));
    out.push({ text: measure[0], whole: true });
    at = measure.index + measure[0].length;
  }
  push(text.slice(at));
  return out;
}

export function rangeOf(filters: LogFilters, now: number): [number, number] {
  if (filters.range === 'custom') return [filters.from ?? -Infinity, filters.to ?? Infinity];
  const span = RANGES.find((range) => range.value === filters.range)?.ms;
  return [span ? now - span : -Infinity, Infinity];
}

export const isFiltering = (filters: LogFilters) =>
  !!filters.query.trim() ||
  filters.level !== 'all' ||
  filters.source !== null ||
  (filters.range === 'custom'
    ? filters.from !== null || filters.to !== null
    : filters.range !== 'all');

export function filterLines(lines: readonly LogLine[], filters: LogFilters): readonly LogLine[] {
  if (!isFiltering(filters)) return lines;
  const needle = filters.query.trim().toLowerCase();
  let latest = Date.now();
  for (const line of lines) if (line.time != null && line.time > latest) latest = line.time;
  const [from, to] = rangeOf(filters, latest);
  const timed = from !== -Infinity || to !== Infinity;
  let time: number | null = null;
  return lines.filter((line) => {
    time = line.time ?? time;
    if (filters.source !== null && line.source !== filters.source) return false;
    if (filters.level !== 'all') {
      const level = lineLevel(line);
      if (level !== 'error' && (filters.level === 'error' || level !== 'warn')) return false;
    }
    if (timed && (time === null || time < from || time > to)) return false;
    return !needle || stripAnsi(line.text).toLowerCase().includes(needle);
  });
}

const pad = (value: number) => String(value).padStart(2, '0');

export function clock(time: number, precise = false): string {
  const date = new Date(time);
  const text = `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
  return precise ? `${text}.${String(date.getMilliseconds()).padStart(3, '0')}` : text;
}

export function toLocalInput(time: number | null): string {
  if (time === null) return '';
  const date = new Date(time);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${clock(time)}`;
}

export function fromLocalInput(value: string): number | null {
  const time = Date.parse(value);
  return Number.isNaN(time) ? null : time;
}

export function rangeLabel(filters: LogFilters): string {
  if (filters.range !== 'custom')
    return RANGES.find((range) => range.value === filters.range)?.label ?? 'Any time';
  const show = (time: number) =>
    new Date(time).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  if (filters.from !== null && filters.to !== null)
    return `${show(filters.from)} to ${show(filters.to)}`;
  if (filters.from !== null) return `Since ${show(filters.from)}`;
  return filters.to === null ? 'Any time' : `Until ${show(filters.to)}`;
}
