import { apiFetch } from '$lib/stores';
import { ansiToHtml } from '$lib/utils/format';
import { htmlToText, podBadge, type LogFilters, type LogLine } from '$lib/utils/log-lines';
import { errorMessage } from '$lib/components/database/recovery';
import { levelOf } from './log-levels';
import { stripLeadingTime } from './log-text';

export type LogEntry = {
	timestamp?: string;
	level?: string;
	message?: string;
	lines?: string[];
	raw?: string;
	metadata?: { pod?: unknown };
	_key?: string;
};

const TRY_AGAIN = 'Try again in a moment.';
const INITIAL = 1000;
const PAGE = 2000;
const MAX = 20000;

function clock(ts?: string): string {
	if (!ts) return '';
	const d = new Date(ts);
	if (Number.isNaN(d.getTime())) return '';
	const p = (n: number, w = 2) => String(n).padStart(w, '0');
	return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}.${p(d.getMilliseconds(), 3)}`;
}

function keyed(next: LogEntry[], prev: LogEntry[]): LogEntry[] {
	const seen = new Map<string, number>();
	for (const e of next) {
		const base = `${e.timestamp ?? ''}|${e.raw ?? e.message ?? ''}`;
		const n = seen.get(base) ?? 0;
		seen.set(base, n + 1);
		e._key = n ? `${base}#${n}` : base;
	}
	if (!prev.length) return next;
	const known = new Map(prev.map((e) => [e._key, e]));
	return next.map((e) => known.get(e._key) ?? e);
}

export function entryLine(e: LogEntry): LogLine {
	const body = stripLeadingTime((e.lines?.length ? e.lines : [e.message ?? '']).join('\n'));
	const { label: pod, html: podHtml } = podBadge(e.metadata?.pod);
	const time = clock(e.timestamp);
	const message = ansiToHtml(body);
	const ts = e.timestamp ? new Date(e.timestamp).getTime() : NaN;
	return {
		key: e._key ?? '',
		level: levelOf(e.level),
		ts: Number.isFinite(ts) ? ts : null,
		source: pod || null,
		text: [time, pod, htmlToText(message)].filter(Boolean).join(' '),
		html: `<span class="log-ts">${time}</span>${podHtml}${message}`
	};
}

export type LogsSource = 'store' | 'live';

export type LogsQuery = {
	start: number;
	end: number | null;
	q: string;
	levels: string[];
	pods: string[];
};

const LEVEL_SETS: Record<LogFilters['level'], string[]> = {
	all: [],
	warn: ['warn', 'error'],
	error: ['error']
};

export function queryFrom(
	range: { start: number; end: number | null },
	filters: LogFilters | null
): LogsQuery {
	const w = filters?.window;
	return {
		start: w ? Math.max(range.start, w[0]) : range.start,
		end: w?.[1] != null ? (range.end == null ? w[1] : Math.min(range.end, w[1])) : range.end,
		q: filters?.query ?? '',
		levels: LEVEL_SETS[filters?.level ?? 'all'],
		pods: []
	};
}

export class LogsState {
	paused = $state(false);
	source = $state<LogsSource | null>(null);
	cursor = $state<string | null>(null);
	query = $state<LogsQuery | null>(null);

	entries = $state<LogEntry[]>([]);
	loading = $state(false);
	loadingMore = $state(false);
	error = $state<string | null>(null);
	tail = $state(INITIAL);
	atMax = $state(false);
	earlierFailed = $state(false);

	atStart = $derived(
		this.source === 'store' ? this.cursor === null : this.atMax || this.tail >= MAX
	);

	lines = $derived<LogLine[]>(this.entries.map(entryLine));

	#seq = 0;
	#paged: LogsQuery | null = null;
	#widening = false;
	#missed = false;

	resetTail() {
		this.tail = INITIAL;
		this.atMax = false;
	}

	searchParams(q: LogsQuery, extra: Record<string, string> = {}) {
		const params = new URLSearchParams({
			start: String(q.start),
			end: String(q.end ?? Date.now()),
			...extra
		});
		if (q.q) params.set('q', q.q);
		if (q.levels.length) params.set('levels', q.levels.join(','));
		if (q.pods.length) params.set('pods', q.pods.join(','));
		return params;
	}

	exportUrl(id: string, format: 'text' | 'ndjson') {
		if (!this.query) return null;
		const params = this.searchParams(this.query, { format });
		return `/apiv1/observe/deployments/${encodeURIComponent(id)}/logs/export?${params}`;
	}

	async fetch(id: string, quiet = false): Promise<number | 'failed' | null> {
		if (quiet && this.#widening) {
			this.#missed = true;
			return null;
		}
		return this.#read(id, quiet);
	}

	async #read(id: string, quiet: boolean): Promise<number | 'failed' | null> {
		if (this.query) return this.search(id, quiet);
		return this.fetchTail(id, quiet);
	}

	async search(id: string, quiet = false): Promise<number | 'failed' | null> {
		const q = this.query;
		if (!q) return null;
		const seq = ++this.#seq;
		if (!quiet) this.earlierFailed = false;
		if (!this.entries.length && !quiet) this.loading = true;
		const limit = this.source === 'live' ? this.tail : INITIAL;
		const params = this.searchParams(q, { limit: String(limit) });
		try {
			const res = await apiFetch(
				`/apiv1/observe/deployments/${encodeURIComponent(id)}/logs/search?${params}`
			);
			if (seq !== this.#seq) return null;
			if (res.status === 404) {
				this.query = null;
				return this.fetchTail(id, quiet);
			}
			if (!res.ok) throw new Error(await errorMessage(res, TRY_AGAIN));
			const body = await res.json();
			if (seq !== this.#seq) return null;
			const next: LogEntry[] = [...(body?.entries ?? [])].reverse();
			this.source = body?.source === 'store' ? 'store' : 'live';
			if (this.source === 'store') {
				const oldest = next[0]?.timestamp ?? '\uffff';
				const fresh = !quiet || this.#paged !== q;
				const kept = fresh ? [] : this.entries.filter((e) => (e.timestamp ?? '') < oldest);
				this.entries = keyed([...kept, ...next], this.entries);
				if (fresh) this.cursor = body?.cursor ?? null;
				this.#paged = q;
			} else {
				this.entries = keyed(next, this.entries);
				this.cursor = null;
				this.#paged = null;
			}
			this.error = null;
			return next.length;
		} catch (err) {
			if (seq !== this.#seq) return null;
			this.error = (err as Error).message;
			return 'failed';
		} finally {
			if (seq === this.#seq) this.loading = false;
		}
	}

	async fetchTail(id: string, quiet = false): Promise<number | 'failed' | null> {
		const seq = ++this.#seq;
		if (!quiet) this.earlierFailed = false;
		if (!this.entries.length && !quiet) this.loading = true;
		const params = new URLSearchParams({ tailLines: String(this.tail) });
		try {
			const res = await apiFetch(
				`/apiv1/observe/deployments/${encodeURIComponent(id)}/logs/structured?${params}`
			);
			if (seq !== this.#seq) return null;
			if (!res.ok) throw new Error(await errorMessage(res, TRY_AGAIN));
			const body = await res.json();
			if (seq !== this.#seq) return null;
			const next: LogEntry[] = body?.entries ?? body?.logs ?? body ?? [];
			this.entries = keyed(next, this.entries);
			this.error = null;
			return next.length;
		} catch (err) {
			if (seq !== this.#seq) return null;
			this.error = (err as Error).message;
			return 'failed';
		} finally {
			if (seq === this.#seq) this.loading = false;
		}
	}

	async loadEarlier(id: string) {
		if (this.loadingMore || this.atStart) return;
		if (this.source === 'store' && this.query && this.cursor) {
			this.loadingMore = true;
			this.earlierFailed = false;
			const { query, cursor } = this;
			const current = () => this.query === query && this.cursor === cursor;
			try {
				const params = this.searchParams(query, { limit: String(PAGE), cursor });
				const res = await apiFetch(
					`/apiv1/observe/deployments/${encodeURIComponent(id)}/logs/search?${params}`
				);
				if (!current()) return;
				if (!res.ok) throw new Error(`HTTP ${res.status}`);
				const body = await res.json();
				if (!current()) return;
				const older: LogEntry[] = [...(body?.entries ?? [])].reverse();
				this.entries = keyed([...older, ...this.entries], this.entries);
				this.cursor = body?.cursor ?? null;
			} catch {
				if (current()) this.earlierFailed = true;
			} finally {
				this.loadingMore = false;
			}
			return;
		}
		this.loadingMore = true;
		this.earlierFailed = false;
		const before = { count: this.entries.length, tail: this.tail };
		this.tail = Math.min(before.tail + PAGE, MAX);
		try {
			this.#widening = true;
			const count = await this.#read(id, true);
			if (typeof count === 'number' && count <= before.count) this.atMax = true;
			if (count === 'failed') {
				this.tail = before.tail;
				this.earlierFailed = true;
			}
		} finally {
			this.loadingMore = false;
			this.#widening = false;
			if (this.#missed) void this.fetch(id, true);
			this.#missed = false;
		}
	}
}
