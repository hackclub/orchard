/**
 * Tool results are billed to the caller's context window, so they are
 * serialised compactly. Indenting a response costs 23% more tokens on a single
 * deployment and 34% on a listing, buying nothing: the model parses either form
 * the same, and nobody reads raw tool output.
 *
 * Every tool returns through here so that stays true as tools are added.
 */
const BUILD_LOGS_OMITTED = '<omitted, call get_build_logs>';

const ENV_VALUES_OMITTED = '<omitted, call get_env_vars>';

const COMPOSE_OMITTED = '<omitted, may contain secrets>';

const ENV_KEYS = new Set(['env', 'envSnapshot']);

function envNames(value: unknown) {
  const names = Array.isArray(value)
    ? value.map((v: { key?: string; name?: string }) => v.key ?? v.name)
    : Object.keys(value as object);
  return { names, values: ENV_VALUES_OMITTED };
}

export function omitSecretFields(this: object, key: string, value: unknown) {
  if (key === 'composeYaml' && value) return COMPOSE_OMITTED;
  const envHolder = ENV_KEYS.has(key) || (key === 'envVars' && 'replicas' in this);
  if (envHolder && value && typeof value === 'object') return envNames(value);
  return value;
}

function omitLargeFields(this: object, key: string, value: unknown) {
  if (key === 'buildLogs' && value) return BUILD_LOGS_OMITTED;
  return omitSecretFields.call(this, key, value);
}

export function json(value: unknown) {
  return { content: [{ type: 'text' as const, text: JSON.stringify(value, omitLargeFields) }] };
}

/** For results that are already prose or a raw log, not a structure. */
export function text(value: string) {
  return { content: [{ type: 'text' as const, text: value }] };
}

export function structured<T extends Record<string, unknown>>(value: T) {
  const text = JSON.stringify(value, omitLargeFields);
  return {
    content: [{ type: 'text' as const, text }],
    structuredContent: JSON.parse(text) as T
  };
}

export function failure(message: string) {
  return { isError: true, content: [{ type: 'text' as const, text: message }] };
}

export const TEXT_CAP = 20_000;

export function capText(value: string, max = TEXT_CAP): { text: string; truncated: boolean } {
  if (value.length <= max) return { text: value, truncated: false };
  const omitted = value.length - max;
  return {
    text: `[truncated: ${omitted} earlier characters omitted, showing the last ${max}]\n${value.slice(-max)}`,
    truncated: true
  };
}

export interface Page<T> {
  items: T[];
  total: number;
  nextCursor?: string;
}

export const DEFAULT_PAGE_SIZE = 50;

export function paginate<T>(
  items: T[] | null | undefined,
  options: { limit?: number; cursor?: string },
  defaultLimit = DEFAULT_PAGE_SIZE
): Page<T> {
  const all = Array.isArray(items) ? items : [];
  const offset = Math.max(0, Number.parseInt(options.cursor ?? '0', 10) || 0);
  const limit = Math.max(1, options.limit ?? defaultLimit);
  const slice = all.slice(offset, offset + limit);
  const next = offset + slice.length;
  return {
    items: slice,
    total: all.length,
    ...(next < all.length ? { nextCursor: String(next) } : {})
  };
}

export const OUTPUT_CAP = 40_000;

type LogEntry = {
  timestamp?: string;
  level?: string;
  raw?: string;
  message?: string;
  lines?: string[];
  metadata?: { pod?: string };
};

export type LogPage = {
  source?: string | null;
  entries?: LogEntry[];
  cursor?: string | null;
  truncated?: boolean;
};

const LEADING_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z\s*/;

export function logLine(e: LogEntry): string {
  const body = (e.raw ?? e.message ?? '').replace(LEADING_TIME, '');
  return [e.timestamp ?? '', e.metadata?.pod ?? '', e.level ?? '', body].filter(Boolean).join(' ');
}

function fitLines(entries: LogEntry[], cap: number): { lines: string[]; rows: number } {
  const lines: string[] = [];
  let size = 0;
  let rows = 0;
  for (const entry of entries) {
    let line = logLine(entry);
    if (lines.length === 0 && line.length + 1 > cap) {
      const marker = ` [line truncated, ${line.length} chars]`;
      line = `${line.slice(0, Math.max(0, cap - 1 - marker.length))}${marker}`;
    }
    if (size + line.length + 1 > cap) break;
    lines.push(line);
    size += line.length + 1;
    rows += Math.max(1, entry.lines?.length ?? 1);
  }
  return { lines, rows };
}

export function capLines(
  entries: LogEntry[],
  cap = OUTPUT_CAP
): { lines: string[]; truncated: boolean } {
  const { lines } = fitLines(entries, cap);
  return { lines, truncated: lines.length < entries.length };
}

export async function fitLogPage(
  fetchPage: (limit: number) => Promise<LogPage | null | undefined>,
  limit: number,
  cap = OUTPUT_CAP
): Promise<{ source: string | null; lines: string[]; truncated: boolean; cursor: string | null }> {
  let size = Math.max(1, Math.floor(limit));
  for (let attempt = 0; ; attempt++) {
    const page = await fetchPage(size);
    const entries = page?.entries ?? [];
    const cursor = page?.cursor ?? null;
    const source = page?.source ?? null;
    const { lines, rows } = fitLines(entries, cap);
    if (lines.length === entries.length) {
      return { source, lines, truncated: !!cursor || !!page?.truncated, cursor };
    }
    if (source !== 'store' || size === 1) {
      return { source, lines, truncated: true, cursor: source === 'store' ? cursor : null };
    }
    const bound = attempt === 0 ? size - 1 : Math.floor(size / 2);
    size = Math.max(1, Math.min(rows, bound));
  }
}

export function capJson<T>(value: T, cap = OUTPUT_CAP): T | { truncated: true; preview: string } {
  const text = JSON.stringify(value);
  if (text.length <= cap) return value;
  return { truncated: true, preview: text.slice(0, cap) };
}

export function capList<T>(
  items: T[],
  cap = OUTPUT_CAP
): { items: T[]; truncated: boolean; nextCursor?: string } {
  let size = 2;
  const out: T[] = [];
  for (let i = 0; i < items.length; i++) {
    const len = JSON.stringify(items[i]).length + 1;
    if (size + len > cap) return { items: out, truncated: true, nextCursor: String(i) };
    out.push(items[i]);
    size += len;
  }
  return { items: out, truncated: false };
}
