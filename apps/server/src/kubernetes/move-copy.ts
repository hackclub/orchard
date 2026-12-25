import { ROLLOUT_GATE_TIMEOUT_MS } from './rollout-strategy';

export const MOVE_COPY_ANNOTATION = 'orchard.my/move-of';
export const MOVE_STARTED_ANNOTATION = 'orchard.my/move-started-at';
export const COPIED_SECRET_LABEL = 'orchard.my/copied-by-move';

export const MOVE_COPY_MAX_AGE_MS = ROLLOUT_GATE_TIMEOUT_MS + 5 * 60_000;

export function moveCopyAnnotations(deploymentId: string, now: number): Record<string, string> {
  return { [MOVE_COPY_ANNOTATION]: deploymentId, [MOVE_STARTED_ANNOTATION]: String(now) };
}

export function moveCopyInProgress(copy: { startedAt: number }, now = Date.now()): boolean {
  return now - copy.startedAt < MOVE_COPY_MAX_AGE_MS;
}
