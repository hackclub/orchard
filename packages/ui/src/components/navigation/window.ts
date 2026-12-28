export const WINDOW_FROM = 200;
const SPARE = 10;
const FIRST = 60;

let nextId = 1;

export type Span = { start: number; end: number };

export const firstSpan = (count: number): Span => ({ start: 0, end: Math.min(FIRST, count) });

export function rowTops(count: number, heightOf: (index: number) => number): number[] {
  const tops = [0];
  for (let i = 0; i < count; i++) tops.push(tops[i] + heightOf(i));
  return tops;
}

function rowAt(tops: number[], y: number) {
  let low = 0;
  let high = tops.length - 1;
  while (low < high) {
    const middle = (low + high + 1) >> 1;
    if (tops[middle] <= y) low = middle;
    else high = middle - 1;
  }
  return low;
}

export function visibleSpan(top: number, height: number, tops: number[]): Span {
  const count = tops.length - 1;
  const total = tops[count];
  if (!(total > 0) || !(height > 0)) return firstSpan(count);
  const from = Math.min(Math.max(0, top), Math.max(0, total - height));
  const start = Math.max(0, rowAt(tops, from) - SPARE);
  return {
    start: start - (start % 2),
    end: Math.min(count, rowAt(tops, from + height) + 1 + SPARE)
  };
}

export type RowPlace = { index: number; before: number };

export function placeRows(span: Span, tops: number[], kept: number): RowPlace[] {
  const drawn: number[] = [];
  if (kept >= 0 && kept < span.start) drawn.push(kept);
  for (let i = span.start; i < span.end; i++) drawn.push(i);
  if (kept >= span.end) drawn.push(kept);
  return drawn.map((index, i) => ({
    index,
    before: tops[index] - tops[i ? drawn[i - 1] + 1 : 0]
  }));
}

export function rowKeeper() {
  const ids = new WeakMap<object, number>();
  let last: unknown[] = [];
  return (rows: unknown[]): unknown[] => {
    const seen = new Set<unknown>();
    const known = rows.map((row) => {
      const id = typeof row === 'object' && row !== null ? ids.get(row) : undefined;
      if (id === undefined || seen.has(id)) return undefined;
      seen.add(id);
      return id;
    });
    last = rows.map((row, i) => {
      if (known[i] !== undefined) return known[i];
      if (typeof row !== 'object' || row === null) return `at ${i}`;
      if (ids.has(row)) return `again ${i}`;
      const before = last[i];
      const id = typeof before === 'number' && !seen.has(before) ? before : nextId++;
      seen.add(id);
      ids.set(row, id);
      return id;
    });
    return last;
  };
}

export function onlyOnce(names: string[]): Set<string> {
  const once = new Set<string>();
  const seen = new Set<string>();
  for (const name of names) {
    if (seen.has(name)) once.delete(name);
    else if (name) once.add(name);
    seen.add(name);
  }
  return once;
}
