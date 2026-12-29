const COARSE_STEP_MS = 15_000;
const FINE_WINDOW_MS = 90_000;

export const clock = $state({ now: Date.now(), coarse: Date.now() });

if (typeof window !== 'undefined') {
  setInterval(() => {
    const t = Date.now();
    clock.now = t;
    if (t - clock.coarse >= COARSE_STEP_MS) clock.coarse = t;
  }, 1_000);
}

export function elapsedSince(t: number): number {
  if (typeof window === 'undefined') return Date.now() - t;
  const coarseElapsed = clock.coarse - t;
  return coarseElapsed < FINE_WINDOW_MS ? clock.now - t : coarseElapsed;
}
