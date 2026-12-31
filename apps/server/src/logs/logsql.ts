export const LOG_LEVELS = ['error', 'warn', 'info', 'debug'] as const;
export type LogLevel = (typeof LOG_LEVELS)[number];

export const LOG_KINDS = ['app', 'access'] as const;
export type LogKind = (typeof LOG_KINDS)[number];

export type TimeInput = Date | string | number;

export interface LogScope {
  namespace: string;
  app: string;
  kind?: LogKind;
}

export interface TimeWindow {
  start: TimeInput;
  end: TimeInput;
}

export interface SearchOptions extends LogScope, TimeWindow {
  q?: string;
  levels?: readonly string[];
  pods?: readonly string[];
  limit?: number;
}

export type FilterOptions = Omit<SearchOptions, 'limit'>;

export interface AccessOptions extends TimeWindow {
  namespace: string;
  app: string;
}

export interface ContextOptions {
  namespace: string;
  app: string;
  pod?: string | null;
  at: TimeInput;
  beforeMs: number;
  afterMs: number;
  limit?: number;
}

export class LogQueryError extends Error {}

export const MAX_SEARCH_TERMS = 16;
export const MAX_TERM_LENGTH = 256;
export const MAX_LIST_VALUES = 100;
export const MAX_LIMIT = 5000;
export const MAX_CONTEXT_MS = 6 * 60 * 60 * 1000;

const SHORT_ESCAPES: Record<string, string> = { '\n': '\\n', '\r': '\\r', '\t': '\\t' };

export function quote(value: string): string {
  if (typeof value !== 'string') throw new LogQueryError('quote expects a string');
  let out = '"';
  for (const ch of value) {
    if (/^[\uD800-\uDFFF]$/.test(ch)) out += '\uFFFD';
    else if (ch === '\\') out += '\\\\';
    else if (ch === '"') out += '\\"';
    else if (SHORT_ESCAPES[ch]) out += SHORT_ESCAPES[ch];
    else if (/\p{Cc}/u.test(ch)) out += `\\u${ch.codePointAt(0)!.toString(16).padStart(4, '0')}`;
    else out += ch;
  }
  return `${out}"`;
}

function requireValue(name: string, value: unknown): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new LogQueryError(`${name} is required`);
  }
  return value;
}

function requireKind(kind: unknown): LogKind {
  if (!LOG_KINDS.includes(kind as LogKind))
    throw new LogQueryError(`unknown log kind: ${String(kind)}`);
  return kind as LogKind;
}

export function scope({ namespace, app, kind }: LogScope): string {
  const parts = [
    `namespace=${quote(requireValue('namespace', namespace))}`,
    `app=${quote(requireValue('app', app))}`
  ];
  if (kind !== undefined) parts.push(`kind=${quote(requireKind(kind))}`);
  return `{${parts.join(',')}}`;
}

export function toTime(value: TimeInput, name = 'time'): Date {
  const date = value instanceof Date ? new Date(value.getTime()) : new Date(value);
  if (Number.isNaN(date.getTime())) throw new LogQueryError(`${name} isn't a valid time`);
  return date;
}

export function timeRange(start: TimeInput, end: TimeInput): string {
  const from = toTime(start, 'start');
  const to = toTime(end, 'end');
  if (from.getTime() > to.getTime()) throw new LogQueryError('start is after end');
  return `_time:[${from.toISOString()}, ${to.toISOString()}]`;
}

export function searchTerms(q: string | undefined): string[] {
  if (!q) return [];
  const terms: string[] = [];
  const pattern = /"([^"]*)"|(\S+)/g;
  for (const match of q.matchAll(pattern)) {
    const term = (match[1] ?? match[2] ?? '').trim();
    if (term) terms.push(term);
  }
  if (terms.length > MAX_SEARCH_TERMS) {
    throw new LogQueryError(`search is limited to ${MAX_SEARCH_TERMS} terms`);
  }
  for (const term of terms) {
    if ([...term].length > MAX_TERM_LENGTH) {
      throw new LogQueryError(`search terms are limited to ${MAX_TERM_LENGTH} characters`);
    }
  }
  return terms;
}

function inList(field: string, values: readonly string[]): string {
  if (values.length > MAX_LIST_VALUES) {
    throw new LogQueryError(`${field} filter is limited to ${MAX_LIST_VALUES} values`);
  }
  for (const value of values) requireValue(field, value);
  return `${field}:in(${[...new Set(values)].map(quote).join(',')})`;
}

function levelFilter(levels: readonly string[] | undefined): string | null {
  if (!levels?.length) return null;
  for (const level of levels) {
    if (!LOG_LEVELS.includes(level as LogLevel))
      throw new LogQueryError(`unknown log level: ${level}`);
  }
  return inList('level', levels);
}

function count(name: string, value: number, max = MAX_LIMIT): number {
  if (!Number.isInteger(value) || value < 1 || value > max) {
    throw new LogQueryError(`${name} must be an integer between 1 and ${max}`);
  }
  return value;
}

function limitPipe(limit: number | undefined): string {
  return limit === undefined ? '' : ` | limit ${count('limit', limit)}`;
}

export function buildFilter(opts: FilterOptions): string {
  const parts = [scope(opts), timeRange(opts.start, opts.end)];
  const levels = levelFilter(opts.levels);
  if (levels) parts.push(levels);
  if (opts.pods?.length) parts.push(inList('pod', opts.pods));
  for (const term of searchTerms(opts.q)) parts.push(`i(${quote(term)})`);
  return parts.join(' ');
}

export function buildSearch(opts: SearchOptions): string {
  return `${buildFilter(opts)} | sort by (_time desc)${limitPipe(opts.limit)}`;
}

export const MAX_SKIP = 100_000;

const EXACT_TIME = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.(\d{1,9}))?Z$/;

export function exactTime(value: unknown): string | null {
  const match = typeof value === 'string' ? EXACT_TIME.exec(value) : null;
  if (!match) return null;
  const ms = Date.parse(`${match[1]}Z`);
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0, 19) !== match[1]) return null;
  return `${match[1]}.${(match[2] ?? '').padEnd(9, '0')}Z`;
}

export interface LogPosition {
  time: string;
  skip: number;
}

export interface PageOptions extends SearchOptions {
  before?: LogPosition;
}

function skipCount(skip: number): number {
  if (!Number.isInteger(skip) || skip < 0 || skip > MAX_SKIP) {
    throw new LogQueryError(`skip must be an integer between 0 and ${MAX_SKIP}`);
  }
  return skip;
}

export function buildPage(opts: PageOptions): string {
  const parts = [buildFilter(opts)];
  let offset = '';
  if (opts.before) {
    const time = exactTime(opts.before.time);
    if (!time) throw new LogQueryError('the page position needs an RFC 3339 UTC time');
    parts.push(`_time:<=${time}`);
    const skip = skipCount(opts.before.skip);
    if (skip > 0) offset = ` offset ${skip}`;
  }
  const limit = opts.limit === undefined ? '' : ` limit ${count('limit', opts.limit)}`;
  return `${parts.join(' ')} | sort by (_time desc, _stream_id desc, _msg desc)${offset}${limit}`;
}

export function buildLevelCounts(opts: Omit<FilterOptions, 'levels'>): string {
  return `${buildFilter({ ...opts, levels: undefined })} | stats by (level) count() hits`;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function ingressServicePattern(namespace: string, app: string): string {
  const ns = escapeRegex(requireValue('namespace', namespace));
  const name = escapeRegex(requireValue('app', app));
  return `^${ns}-${name}(--green)?-[^-]+$`;
}

export function accessStreams(namespace: string, app: string): string {
  const labelled = scope({ namespace, app, kind: 'access' });
  const routed = `{kind="access",ingress_service=~${quote(ingressServicePattern(namespace, app))}}`;
  return `(_stream:${labelled} or _stream:${routed})`;
}

function accessScope(opts: AccessOptions): string {
  return `${accessStreams(opts.namespace, opts.app)} ${timeRange(opts.start, opts.end)}`;
}

export function buildAccessPresence(opts: AccessOptions): string {
  return `${accessScope(opts)} | limit 1`;
}

export function buildRouteStats(opts: AccessOptions & { limit?: number }): string {
  return (
    `${accessScope(opts)} | stats by (host, route) count() requests, count() if (status:>=500) errors, ` +
    'quantile(0.5, duration_ms) p50, quantile(0.9, duration_ms) p90, quantile(0.95, duration_ms) p95, ' +
    'quantile(0.99, duration_ms) p99, max(duration_ms) slowest' +
    ` | sort by (requests desc)${limitPipe(opts.limit)}`
  );
}

export function buildClients(opts: AccessOptions, n = 10): { ips: string; agents: string } {
  const top = count('n', n, 1000);
  const base = accessScope(opts);
  return {
    ips: `${base} | top ${top} by (client_ip)`,
    agents: `${base} | top ${top} by (user_agent)`
  };
}

export function buildLatencySeries(opts: AccessOptions, stepMs: number): string {
  const step = Math.max(1, Math.round(stepMs / 1000));
  return (
    `${accessScope(opts)} | stats by (_time:${step}s) count() requests, count() if (status:>=500) errors, ` +
    'quantile(0.5, duration_ms) p50, quantile(0.95, duration_ms) p95, quantile(0.99, duration_ms) p99' +
    ' | sort by (_time)'
  );
}

export type RecentFilters = {
  methods?: readonly string[];
  statusClasses?: readonly number[];
  path?: string;
  client?: string;
  minMs?: number;
};

const METHOD = /^[A-Z]{3,10}$/;

export function recentFilters(f: RecentFilters = {}): string {
  const parts: string[] = [];
  const methods = (f.methods ?? []).filter((m) => METHOD.test(m));
  if (methods.length) parts.push(`method:in(${methods.map(quote).join(', ')})`);
  const classes = [
    ...new Set((f.statusClasses ?? []).filter((c) => Number.isInteger(c) && c >= 1 && c <= 5))
  ];
  if (classes.length) {
    parts.push(
      `(${classes.map((c) => `status:range[${c * 100}, ${c * 100 + 100})`).join(' or ')})`
    );
  }
  const path = f.path?.trim().slice(0, 200);
  if (path) parts.push(`path:~${quote(path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))}`);
  const client = f.client?.trim().slice(0, 64);
  if (client) parts.push(`client_ip:=${quote(client)}`);
  if (Number.isFinite(f.minMs) && (f.minMs ?? 0) > 0) {
    parts.push(`duration_ms:>=${Math.min(Math.round(f.minMs!), 3_600_000)}`);
  }
  return parts.length ? ` ${parts.join(' ')}` : '';
}

export function buildRecent(opts: AccessOptions, n = 100, filters: RecentFilters = {}): string {
  return `${accessScope(opts)}${recentFilters(filters)} | sort by (_time desc) | limit ${count('n', n, 2000)}`;
}

const SUSPICIOUS_PATH =
  '(?i)(\\.env|wp-admin|wp-login|\\.git/|phpmyadmin|vendor/phpunit|cgi-bin|\\.aws|server-status|\\.\\./|\\.\\.%2f|%2e%2e|<script|%3cscript|\\$\\{jndi|union[ +%20]+select|%27|\\x27|\\bor[ +%20]+1=1)';
const SCANNER_AGENT = '(?i)(sqlmap|nikto|nuclei|masscan|zgrab)';

export function buildSuspicious(opts: AccessOptions, n = 20_000): string {
  return (
    `${accessScope(opts)} (status:>=400 or path:~${quote(SUSPICIOUS_PATH)} or user_agent:~${quote(SCANNER_AGENT)})` +
    ` | fields _time, client_ip, method, path, status, user_agent, host | limit ${count('n', n, 50_000)}`
  );
}

export function buildIpCounts(opts: AccessOptions, n = 5_000): string {
  return `${accessScope(opts)} | stats by (client_ip) count() requests | sort by (requests desc) | limit ${count('n', n, 20_000)}`;
}

export function buildIpSeries(opts: AccessOptions, ips: readonly string[], stepMs: number): string {
  const step = Math.max(1, Math.round(stepMs / 1000));
  return `${accessScope(opts)} ${inList('client_ip', ips)} | stats by (_time:${step}s) count() requests | sort by (_time)`;
}

export function buildSlowest(opts: AccessOptions, n = 20): string {
  return `${accessScope(opts)} | sort by (duration_ms desc) | limit ${count('n', n, 1000)}`;
}

function windowMs(name: string, ms: number): number {
  if (!Number.isFinite(ms) || ms < 0 || ms > MAX_CONTEXT_MS) {
    throw new LogQueryError(`${name} must be between 0 and ${MAX_CONTEXT_MS}`);
  }
  return ms;
}

export function buildContext(opts: ContextOptions): string {
  const at = toTime(opts.at, 'at').getTime();
  const start = at - windowMs('beforeMs', opts.beforeMs);
  const end = at + windowMs('afterMs', opts.afterMs);
  const pod = opts.pod ? ` pod:=${quote(opts.pod)}` : '';
  return (
    `${scope({ namespace: opts.namespace, app: opts.app, kind: 'app' })} ${timeRange(start, end)}` +
    `${pod} | sort by (_time)${limitPipe(opts.limit)}`
  );
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HEX = /^[0-9a-f]{16,}$/i;
const LONG_TOKEN = /^[A-Za-z0-9_-]{20,}$/;
const SHORT_TOKEN = /^[A-Za-z0-9]{8,}$/;

function isIdSegment(segment: string): boolean {
  return (
    /^\d+$/.test(segment) ||
    UUID.test(segment) ||
    HEX.test(segment) ||
    (LONG_TOKEN.test(segment) && /\d/.test(segment)) ||
    (SHORT_TOKEN.test(segment) && /\d.*\d.*\d/.test(segment))
  );
}

export function normalizeRoute(path: string): string {
  let clean = path ?? '';
  const query = clean.indexOf('?');
  if (query >= 0) clean = clean.slice(0, query);
  const fragment = clean.indexOf('#');
  if (fragment >= 0) clean = clean.slice(0, fragment);
  if (clean === '') return '/';
  return clean
    .split('/')
    .map((segment) => (isIdSegment(segment) ? ':id' : segment))
    .join('/');
}
