export type CapacityTone = 'neutral' | 'warning' | 'error';

export function capacityTone(ratio: number, warning = 0.8, error = 0.9): CapacityTone {
  return ratio >= error ? 'error' : ratio >= warning ? 'warning' : 'neutral';
}
