export const WINDOW_FROM = 200;
const SPARE = 10;
const FIRST = 60;

let nextId = 1;

export type Span = { start: number; end: number };

export const firstSpan = (count: number): Span => ({ start: 0, end: Math.min(FIRST, count) });

export function visibleSpan(top: number, height: number, row: number, count: number): Span {
  if (!(row > 0) || !(height > 0)) return firstSpan(count);
  const shown = Math.ceil(height / row) + SPARE * 2;
  const start = Math.min(Math.max(0, Math.floor(top / row) - SPARE), Math.max(0, count - shown));
  const even = start - (start % 2);
  return { start: even, end: Math.min(count, even + shown + 1) };
}

export function rowKeys<T>(rows: T[], ids: WeakMap<object, number>): unknown[] {
  const seen = new Set<object>();
  return rows.map((row, i) => {
    if (typeof row !== 'object' || row === null || seen.has(row)) return `at ${i}`;
    seen.add(row);
    const known = ids.get(row);
    if (known !== undefined) return known;
    const next = nextId++;
    ids.set(row, next);
    return next;
  });
}
