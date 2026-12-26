import type { TableColumn, TableSort } from '../../contracts';

export function cellValue<T>(item: T, column: TableColumn<T>) {
  if (column.sortValue) return column.sortValue(item);
  return (item as Record<string, unknown>)[column.id] as string | number | null | undefined;
}

export function sortRows<T>(
  rows: T[],
  columns: TableColumn<T>[],
  sort: TableSort | null | undefined
): T[] {
  const column = sort && columns.find((c) => c.id === sort.id);
  if (!sort || !column) return rows;
  const dir = sort.dir === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    const x = cellValue(a, column);
    const y = cellValue(b, column);
    if (x == null && y == null) return 0;
    if (x == null) return 1;
    if (y == null) return -1;
    if (typeof x === 'number' && typeof y === 'number') return (x - y) * dir;
    return String(x).localeCompare(String(y), undefined, { numeric: true }) * dir;
  });
}

export function nextSort<T>(
  sort: TableSort | null | undefined,
  column: TableColumn<T>
): TableSort | null {
  const first = column.numeric ? 'desc' : 'asc';
  if (sort?.id !== column.id) return { id: column.id, dir: first };
  if (sort.dir === first) return { id: column.id, dir: first === 'asc' ? 'desc' : 'asc' };
  return null;
}

export function ariaSort<T>(sort: TableSort | null | undefined, column: TableColumn<T>) {
  if (!column.sortable) return undefined;
  if (sort?.id !== column.id) return 'none' as const;
  return sort.dir === 'asc' ? ('ascending' as const) : ('descending' as const);
}
