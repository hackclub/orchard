import type { TabItem } from '../../../contracts';

export function tabStop<T extends string>(tabs: readonly TabItem<T>[], value?: T) {
  const open = tabs.filter((item) => !item.disabled);
  return (open.find((item) => item.id === value) ?? open[0])?.id;
}

export function nextTab<T extends string>(
  tabs: readonly TabItem<T>[],
  value: T | undefined,
  step: 1 | -1
): TabItem<T> | undefined {
  const open = tabs.filter((item) => !item.disabled);
  if (!open.length) return;
  const at = open.findIndex((item) => item.id === value);
  if (at < 0) return step > 0 ? open[0] : open[open.length - 1];
  return open[(at + step + open.length) % open.length];
}
