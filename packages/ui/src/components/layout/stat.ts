import type { StatTone } from './types';

export function meterTone(ratio: number, warnAt = 0.7, errorAt = 0.9): StatTone {
  if (ratio >= errorAt) return 'error';
  if (ratio >= warnAt) return 'warning';
  return 'neutral';
}
