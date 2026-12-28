export function rowKeys<T extends object>(nameOf?: (row: T) => string) {
  const ids = new WeakMap<T, number>();
  let last: number[] = [];
  let shown: readonly T[] = [];
  let planned = false;
  let next = 0;
  const fresh = () => ++next;
  const plan = (ids: number[]) => {
    last = ids;
    planned = true;
  };
  const follows = (row: T, i: number) => {
    if (planned || !nameOf) return true;
    const before = shown[i];
    const name = nameOf(row).trim();
    return !!before && name !== '' && name === nameOf(before).trim();
  };
  const keysOf = (rows: readonly T[]) => {
    const kept = new Set(rows.map((row) => ids.get(row)));
    const replaced = rows.length === last.length;
    last = rows.map((row, i) => {
      const known = ids.get(row);
      if (known !== undefined) return known;
      const id = replaced && !kept.has(last[i]) && follows(row, i) ? last[i] : fresh();
      ids.set(row, id);
      return id;
    });
    shown = [...rows];
    planned = false;
    return last;
  };
  return { keysOf, plan, fresh, keyOf: (row: T) => ids.get(row) ?? -1 };
}
