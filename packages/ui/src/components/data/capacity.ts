export type CapacityTone = 'neutral' | 'warning' | 'error';

export function capacityTone(ratio: number, warning = 0.8, error = 0.9): CapacityTone {
  return ratio >= error ? 'error' : ratio >= warning ? 'warning' : 'neutral';
}

export function capacityWord(ratio: number, tone: CapacityTone) {
  if (tone === 'neutral') return '';
  if (ratio > 1) return 'Over the limit';
  return tone === 'error' ? 'Almost full' : 'Filling up';
}

const AMOUNT = /^(.*\d)(\s*\D+)$/;

export function capacityText(used: string, limit: string) {
  const [, amount, unit] = used.match(AMOUNT) ?? [];
  const shared = unit && unit === limit.match(AMOUNT)?.[2];
  return `${shared ? amount : used} / ${limit}`;
}
