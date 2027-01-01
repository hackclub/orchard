import type { Toast } from './types';

export const TOAST_HEIGHT = 40;
export const TOAST_WIDTH = 350;
export const TOAST_GAP = 12;
export const TOAST_LIMIT = 3;
export const TOAST_PEEK = 10;
export const TOAST_SHRINK = 0.06;

export interface StackPlace {
  offset: number;
  tucked: boolean;
  depth: number;
  leaves?: 'edge' | 'stack';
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
  limit = TOAST_LIMIT,
  spread = true
): Map<string, StackPlace> {
  const live = toasts.filter((toast) => !toast.exiting);
  const shown = new Set(
    live
      .toSorted((a, b) => touchedAt(b.id) - touchedAt(a.id))
      .slice(0, limit)
      .map((toast) => toast.id)
  );
  const places = new Map<string, StackPlace>();
  const high = (toast: Toast) => heightOf(toast.id) ?? TOAST_HEIGHT;
  let offset = 0;
  let last = 0;
  let depth = -1;
  let front = TOAST_HEIGHT;
  for (const toast of toasts.toReversed()) {
    const behind = spread ? 0 : Math.max(0, depth);
    if (toast.exiting) {
      const leaves = depth < 0 ? 'edge' : 'stack';
      places.set(toast.id, { offset: last, tucked: false, depth: behind, leaves });
      continue;
    }
    if (!shown.has(toast.id)) {
      places.set(toast.id, { offset: last, tucked: true, depth: behind });
      continue;
    }
    depth += 1;
    if (depth === 0) front = high(toast);
    if (!spread) offset = depth && front - TOAST_HEIGHT + depth * TOAST_PEEK;
    places.set(toast.id, { offset, tucked: false, depth: spread ? 0 : depth });
    last = offset;
    if (spread) offset += high(toast) + TOAST_GAP;
  }
  return places;
}
