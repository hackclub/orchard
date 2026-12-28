export function rowKeys<T extends object>() {
  const ids = new WeakMap<T, number>();
  let last: number[] = [];
  let next = 0;
  const fresh = () => ++next;
  const plan = (ids: number[]) => {
    last = ids;
  };
  const keysOf = (rows: readonly T[]) => {
    const kept = new Set(rows.map((row) => ids.get(row)));
    const replaced = rows.length === last.length;
    last = rows.map((row, i) => {
      const known = ids.get(row);
      if (known !== undefined) return known;
      const id = replaced && !kept.has(last[i]) ? last[i] : fresh();
      ids.set(row, id);
      return id;
    });
    return last;
  };
  return { keysOf, plan, fresh, keyOf: (row: T) => ids.get(row) ?? -1 };
}
