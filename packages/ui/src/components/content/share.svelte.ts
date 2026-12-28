import { untrack } from 'svelte';
import type { ProgressTone } from '../../contracts';
import { motionLevel, springTiming } from '../../motion';
import { EASE, FADE, tempo } from '../../tokens/springs';

export interface TrackPart {
  id: string;
  share: number;
  color?: string;
  working?: boolean;
}

export const PROGRESS_COLOR: Record<ProgressTone, string> = {
  accent: 'var(--accent)',
  neutral: 'var(--progress-fill)',
  success: 'var(--progress-success)',
  warning: 'var(--progress-warning)',
  error: 'var(--progress-error)'
};

export function shareOf(value: number | null | undefined, max = 1) {
  const share = max > 0 ? (value ?? 0) / max : 0;
  return Number.isNaN(share) ? 0 : Math.min(1, Math.max(0, share));
}

export function placeParts(parts: readonly TrackPart[]) {
  let from = 0;
  return parts.map((part) => {
    const placed = { ...part, from };
    from += part.share;
    return placed;
  });
}

export function settles(share: () => number | null) {
  return (el: HTMLElement) => {
    let last = untrack(share);
    let flash: Animation | undefined;
    $effect(() => {
      const next = share();
      const done = next !== null && next >= 1 && last !== null && last < 1;
      last = next;
      if (!done) {
        if (next === null || next < 1) flash?.cancel();
        return;
      }
      if (motionLevel() !== 'full') return;
      flash = el.animate(
        { opacity: [0, 0.6, 0], offset: [0, 0.25, 1] },
        {
          duration: FADE.long * 2 * tempo(),
          delay: Number(springTiming('glide').duration) / 2,
          easing: EASE.out
        }
      );
    });
    return () => flash?.cancel();
  };
}
