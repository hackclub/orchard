import { normalizeHex } from './color-space';

export const RECENT_COLORS = 7;

const lists = $state<Record<string, string[]>>({});

function read(key: string): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    if (!Array.isArray(saved)) return [];
    return saved
      .flatMap((one) => (typeof one === 'string' ? (normalizeHex(one, true) ?? []) : []))
      .slice(0, RECENT_COLORS);
  } catch {
    return [];
  }
}

export function loadRecent(key: string) {
  lists[key] ??= read(key);
}

export const recentColors = (key: string | null) => (key ? (lists[key] ?? []) : []);

export function rememberColor(key: string, color: string) {
  const next = [color, ...read(key).filter((one) => one !== color)].slice(0, RECENT_COLORS);
  lists[key] = next;
  try {
    localStorage.setItem(key, JSON.stringify(next));
  } catch {
    return;
  }
}
