import type * as k8s from '@kubernetes/client-node';
import { isPlatformBuiltImage } from '../docker/build-platform';
import { summarizeRollout } from '../kubernetes/rollout-strategy';
import { resolvePullPolicy } from '../kubernetes/trusted-images';

export const IMAGE_CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;

export type ImageTrackingBlocker = 'no_image' | 'source' | 'platform' | 'digest' | 'pull_policy';

export type AutoUpdatePause = ImageTrackingBlocker | 'recreate';

export interface MirroredWorkload {
  recreate: boolean;
  rollingOut: boolean;
  runningDigests: string[];
}

export interface ImageTrackingRow {
  image: string | null;
  imagePullPolicy: string | null;
  githubRepo: string | null;
  buildContextKey: string | null;
  gitConnectionId: string | null;
}

export interface ImageUpdateRow extends ImageTrackingRow {
  stopped: boolean;
  imageAutoUpdate: boolean;
  imageCheckedRef: string | null;
  imageRunningDigest: string | null;
  imageLatestDigest: string | null;
  imageAttemptedDigest: string | null;
  imageCheckedAt: Date | null;
  imageCheckError: string | null;
  imageUpdatedAt: Date | null;
}

export interface ImageUpdateStatus {
  image: string | null;
  tracked: boolean;
  blocker: ImageTrackingBlocker | null;
  autoUpdate: boolean;
  autoUpdatePaused: AutoUpdatePause | null;
  runningDigest: string | null;
  latestDigest: string | null;
  updateAvailable: boolean;
  pending: boolean;
  checkedAt: string | null;
  error: string | null;
  updatedAt: string | null;
}

export function imageTrackingBlocker(row: ImageTrackingRow): ImageTrackingBlocker | null {
  const image = row.image?.trim();
  if (!image) return 'no_image';
  if (row.githubRepo || row.buildContextKey || row.gitConnectionId) return 'source';
  if (isPlatformBuiltImage(image)) return 'platform';
  if (image.includes('@')) return 'digest';
  if (resolvePullPolicy(row.imagePullPolicy, image) !== 'Always') return 'pull_policy';
  return null;
}

export function runningDigestAgainst(running: string[], latest: string | null): string | null {
  if (running.length === 0) return null;
  if (!latest) return running[0];
  return running.find((digest) => digest !== latest) ?? latest;
}

function checkedForCurrentImage(row: ImageUpdateRow): boolean {
  return row.imageCheckedRef != null && row.imageCheckedRef === row.image;
}

export function rolloutPending(row: ImageUpdateRow): boolean {
  if (!row.imageUpdatedAt) return false;
  return !row.imageCheckedAt || row.imageCheckedAt < row.imageUpdatedAt;
}

export function isUpdateAvailable(row: ImageUpdateRow): boolean {
  if (imageTrackingBlocker(row) || row.stopped || !checkedForCurrentImage(row)) return false;
  if (rolloutPending(row)) return false;
  return (
    row.imageLatestDigest != null &&
    row.imageRunningDigest != null &&
    row.imageLatestDigest !== row.imageRunningDigest
  );
}

export function shouldAutoUpdate(row: ImageUpdateRow): boolean {
  return (
    row.imageAutoUpdate &&
    isUpdateAvailable(row) &&
    !row.imageCheckError?.startsWith('restart_failed') &&
    row.imageAttemptedDigest !== row.imageLatestDigest
  );
}

export function needsCheck(row: ImageUpdateRow, now: number): boolean {
  if (imageTrackingBlocker(row) || row.stopped) return false;
  if (!checkedForCurrentImage(row) || !row.imageCheckedAt) return true;
  return now - row.imageCheckedAt.getTime() >= IMAGE_CHECK_INTERVAL_MS;
}

export function autoUpdatePause(
  row: ImageUpdateRow,
  workload: MirroredWorkload | null
): AutoUpdatePause | null {
  if (!row.imageAutoUpdate) return null;
  const blocker = imageTrackingBlocker(row);
  if (blocker) return blocker;
  if (workload?.recreate) return 'recreate';
  return null;
}

export function autoUpdateHeldBy(workload: MirroredWorkload | null): string | null {
  if (!workload) return 'the app is not in the cluster mirror yet';
  if (workload.recreate) return 'the app replaces its pod in place';
  if (workload.rollingOut) return 'a rollout is in progress';
  return null;
}

export function mirroredWorkload(
  name: string,
  image: string,
  deployment: k8s.V1Deployment | null,
  replicaSets: readonly k8s.V1ReplicaSet[],
  pods: readonly k8s.V1Pod[]
): MirroredWorkload | null {
  if (!deployment) return null;
  const owned = replicaSets.filter((rs) =>
    rs.metadata?.ownerReferences?.some((ref) => ref.kind === 'Deployment' && ref.name === name)
  );
  const digests = new Set<string>();
  for (const pod of pods) {
    if (pod.metadata?.deletionTimestamp) continue;
    const containers = pod.spec?.containers ?? [];
    const container = containers.find((c) => c.name === name) ?? containers[0];
    if (!container || container.image !== image) continue;
    const statuses = pod.status?.containerStatuses ?? [];
    const status = statuses.find((s) => s.name === container.name) ?? statuses[0];
    const digest = status?.imageID?.match(/@(sha256:[a-f0-9]{64})$/)?.[1];
    if (digest) digests.add(digest);
  }
  return {
    recreate: deployment.spec?.strategy?.type === 'Recreate',
    rollingOut: summarizeRollout(deployment, owned).state === 'progressing',
    runningDigests: [...digests]
  };
}

export function imageUpdateStatus(
  row: ImageUpdateRow,
  workload: MirroredWorkload | null = null
): ImageUpdateStatus {
  const blocker = imageTrackingBlocker(row);
  const current = !blocker && checkedForCurrentImage(row);
  return {
    image: row.image,
    tracked: blocker === null,
    blocker,
    autoUpdate: row.imageAutoUpdate,
    autoUpdatePaused: autoUpdatePause(row, workload),
    runningDigest: current ? row.imageRunningDigest : null,
    latestDigest: current ? row.imageLatestDigest : null,
    updateAvailable: isUpdateAvailable(row),
    pending: !blocker && rolloutPending(row),
    checkedAt: current ? (row.imageCheckedAt?.toISOString() ?? null) : null,
    error: current ? row.imageCheckError : null,
    updatedAt: row.imageUpdatedAt?.toISOString() ?? null
  };
}
