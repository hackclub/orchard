import type { Toast } from './types';

export const TOAST_HEIGHT = 40;
export const TOAST_GAP = 12;
export const TOAST_LIMIT = 3;

export interface StackPlace {
  offset: number;
  tucked: boolean;
}

export function createTouchOrder() {
  const seen = new Map<string, { version: number; at: number }>();
  let clock = 0;
  return (toasts: readonly Toast[]) => {
    for (const id of seen.keys()) if (!toasts.some((toast) => toast.id === id)) seen.delete(id);
    for (const { id, version = 0 } of toasts)
      if (seen.get(id)?.version !== version) seen.set(id, { version, at: ++clock });
    return (id: string) => seen.get(id)?.at ?? 0;
  };
}

export function stackToasts(
  toasts: readonly Toast[],
  touchedAt: (id: string) => number,
  heightOf: (id: string) => number | undefined,
  limit = TOAST_LIMIT
): Map<string, StackPlace> {
  const live = toasts.filter((toast) => !toast.exiting);
  const shown = new Set(
    live
      .toSorted((a, b) => touchedAt(b.id) - touchedAt(a.id))
      .slice(0, limit)
      .map((toast) => toast.id)
  );
  const places = new Map<string, StackPlace>();
  let offset = 0;
  let last = 0;
  for (const toast of toasts.toReversed()) {
    if (toast.exiting) {
      places.set(toast.id, { offset, tucked: false });
      continue;
    }
    if (!shown.has(toast.id)) {
      places.set(toast.id, { offset: last, tucked: true });
      continue;
    }
    places.set(toast.id, { offset, tucked: false });
    last = offset;
    offset += (heightOf(toast.id) ?? TOAST_HEIGHT) + TOAST_GAP;
  }
  return places;
}
