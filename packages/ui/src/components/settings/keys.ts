import { untrack } from 'svelte';

export function rowKeys<T extends object>(same: (row: T, before: T) => boolean = () => true) {
  const ids = new WeakMap<T, number>();
  const states = new Map<number, number>();
  let last: number[] = [];
  let shown: readonly T[] = [];
  let planned = false;
  let next = 0;
  const fresh = () => ++next;
  const plan = (ids: number[]) => {
    last = ids;
    planned = true;
  };
  const keysOf = (rows: readonly T[]) => {
    const kept = new Set(rows.map((row) => ids.get(row)));
    const replaced = rows.length === last.length;
    last = rows.map((row, i) => {
      const known = ids.get(row);
      if (known !== undefined) return known;
      const id = replaced && !kept.has(last[i]) ? last[i] : fresh();
      const before = shown[i];
      if (!planned && before && !untrack(() => same(row, before))) states.set(id, fresh());
      ids.set(row, id);
      return id;
    });
    const now = new Set(rows);
    for (const row of shown) if (!now.has(row)) ids.delete(row);
    shown = [...rows];
    planned = false;
    return last;
  };
  const keyOf = (row: T) => ids.get(row) ?? -1;
  const stateOf = (row: T) => states.get(keyOf(row)) ?? keyOf(row);
  return { keysOf, plan, fresh, keyOf, stateOf };
}
