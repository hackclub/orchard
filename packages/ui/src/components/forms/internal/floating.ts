import type { PlacementLock } from '../../overlays/placement.svelte';

const GAP = 8;

export function floating(lock: PlacementLock) {
  return { ...lock.config(), offset: { mainAxis: GAP }, shift: { padding: GAP } };
}
