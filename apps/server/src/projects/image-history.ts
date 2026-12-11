import { Logger, NotFoundException } from '@nestjs/common';
import type * as k8s from '@kubernetes/client-node';
import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { mirroredWorkload, type MirroredWorkload } from './image-updates';
import type { RecordReleaseInput, ReleasesService } from './releases.service';
import { digestOfRef, imageTagOf, rollbackImageFor } from './rollback-target';

export const IMAGE_HISTORY_KEEP = 10;
export const DIGEST_FILL_WINDOW_MS = 24 * 60 * 60 * 1000;
const DIGEST_FILL_BATCH = 50;
const CHANGE_MAX_WAIT_MS = 10_000;
const CHANGE_TIMEOUT_MS = 60_000;

export type ImageTriggerType = 'manual' | 'image_update' | 'webhook';

type Db = Pick<PrismaService, '$transaction' | 'deployment' | 'imageHistory' | 'k8sObject'>;
type MirrorDb = Pick<PrismaService, 'k8sObject'>;
type Releases = Pick<ReleasesService, 'record'>;

export interface ImageState {
  image: string | null;
  digest: string | null;
}

export interface HistoryEntry {
  id: string;
  image: string;
  digest: string | null;
}

export interface HistoryPlan {
  changed: boolean;
  fill: { id: string; digest: string } | null;
  baseline: { image: string; digest: string | null } | null;
  entry: { image: string; digest: string | null } | null;
}

export interface ImageChange {
  deploymentId: string;
  image: string;
  digest?: string | null;
  previousDigest?: string | null;
  triggerType: ImageTriggerType;
  triggeredById: string | null;
  reason: string;
}

export interface ImageChangeOutcome<T> {
  result: T;
  previous: ImageState;
  historyId: string | null;
  changed: boolean;
}

interface WorkloadRef {
  id: string;
  name: string | null;
  namespace: string | null;
  image: string | null;
}

const logger = new Logger('ImageHistory');

const agree = (a: string | null, b: string | null): boolean => a == null || b == null || a === b;

const represents = (entry: HistoryEntry, ref: string): boolean =>
  entry.image === ref || rollbackImageFor(entry) === ref;

export function planImageHistory(
  active: HistoryEntry | null,
  previous: ImageState,
  next: { image: string; digest: string | null }
): HistoryPlan {
  const prevDigest = previous.digest ?? (previous.image ? digestOfRef(previous.image) : null);
  const nextDigest = next.digest ?? digestOfRef(next.image);
  const current =
    active &&
    previous.image != null &&
    represents(active, previous.image) &&
    agree(active.digest, prevDigest)
      ? active
      : null;
  const unchanged = previous.image === next.image && agree(nextDigest, prevDigest);
  const known = prevDigest ?? (unchanged ? nextDigest : null);
  const fill = current && !current.digest && known ? { id: current.id, digest: known } : null;
  if (unchanged) {
    return {
      changed: false,
      fill,
      baseline: null,
      entry: current ? null : { image: next.image, digest: known }
    };
  }
  const baseline =
    !current && previous.image != null && !(previous.image === next.image && !prevDigest)
      ? { image: previous.image, digest: prevDigest }
      : null;
  return { changed: true, fill, baseline, entry: { image: next.image, digest: nextDigest } };
}

export async function writeImageHistory(
  tx: Prisma.TransactionClient,
  input: {
    deploymentId: string;
    previous: ImageState;
    image: string;
    digest: string | null;
    triggerType: ImageTriggerType;
    triggeredById: string | null;
    now?: number;
  }
): Promise<{ id: string | null; changed: boolean }> {
  const { deploymentId } = input;
  const now = input.now ?? Date.now();
  const active = await tx.imageHistory.findFirst({
    where: { deploymentId, isActive: true },
    orderBy: { createdAt: 'desc' },
    select: { id: true, image: true, digest: true }
  });
  const plan = planImageHistory(active, input.previous, {
    image: input.image,
    digest: input.digest
  });
  if (plan.fill) {
    await tx.imageHistory.update({
      where: { id: plan.fill.id },
      data: { digest: plan.fill.digest }
    });
  }
  if (!plan.entry) return { id: active?.id ?? null, changed: plan.changed };
  const newest = await tx.imageHistory.findFirst({
    where: { deploymentId },
    orderBy: { createdAt: 'desc' },
    select: { createdAt: true }
  });
  const at = Math.max(now, (newest?.createdAt.getTime() ?? -Infinity) + 2);
  if (plan.baseline) {
    await tx.imageHistory.create({
      data: {
        deploymentId,
        image: plan.baseline.image,
        tag: imageTagOf(plan.baseline.image),
        digest: plan.baseline.digest,
        isActive: false,
        createdAt: new Date(at - 1)
      }
    });
  }
  await tx.imageHistory.updateMany({
    where: { deploymentId, isActive: true },
    data: { isActive: false }
  });
  const entry = await tx.imageHistory.create({
    data: {
      deploymentId,
      image: plan.entry.image,
      tag: imageTagOf(plan.entry.image),
      digest: plan.entry.digest,
      triggerType: input.triggerType,
      triggeredById: input.triggeredById,
      buildCompletedAt: new Date(now),
      isActive: true,
      createdAt: new Date(at)
    },
    select: { id: true }
  });
  const all = await tx.imageHistory.findMany({
    where: { deploymentId },
    orderBy: { createdAt: 'desc' },
    select: { id: true }
  });
  if (all.length > IMAGE_HISTORY_KEEP) {
    await tx.imageHistory.deleteMany({
      where: { id: { in: all.slice(IMAGE_HISTORY_KEEP).map((h) => h.id) } }
    });
  }
  return { id: entry.id, changed: plan.changed };
}

export async function readMirroredWorkload(
  db: MirrorDb,
  row: WorkloadRef
): Promise<MirroredWorkload | null> {
  if (!row.image || !row.name || !row.namespace) return null;
  const objects = await db.k8sObject.findMany({
    where: {
      OR: [
        { kind: 'Deployment', apiVersion: 'apps/v1', namespace: row.namespace, name: row.name },
        { kind: 'ReplicaSet', deploymentId: row.id },
        { kind: 'Pod', deploymentId: row.id }
      ]
    },
    select: { kind: true, name: true, manifest: true }
  });
  const deployment = objects.find((o) => o.kind === 'Deployment' && o.name === row.name);
  return mirroredWorkload(
    row.name,
    row.image,
    (deployment?.manifest as k8s.V1Deployment | undefined) ?? null,
    objects.filter((o) => o.kind === 'ReplicaSet').map((o) => o.manifest as k8s.V1ReplicaSet),
    objects.filter((o) => o.kind === 'Pod').map((o) => o.manifest as k8s.V1Pod)
  );
}

export function settledDigest(workload: MirroredWorkload | null): string | null {
  if (!workload || workload.rollingOut || workload.runningDigests.length !== 1) return null;
  return workload.runningDigests[0];
}

export async function currentImageDigest(
  db: MirrorDb,
  row: WorkloadRef & { imageCheckedRef: string | null; imageRunningDigest: string | null }
): Promise<string | null> {
  if (!row.image) return null;
  const pinned = digestOfRef(row.image);
  if (pinned) return pinned;
  const workload = await readMirroredWorkload(db, row).catch(() => null);
  return (
    settledDigest(workload) ?? (row.imageCheckedRef === row.image ? row.imageRunningDigest : null)
  );
}

export async function fillActiveDigest(
  db: Pick<PrismaService, 'imageHistory'>,
  deploymentId: string,
  image: string,
  workload: MirroredWorkload | null
): Promise<number> {
  const digest = digestOfRef(image) ?? settledDigest(workload);
  if (!digest) return 0;
  const written = await db.imageHistory.updateMany({
    where: { deploymentId, isActive: true, image, digest: null },
    data: { digest }
  });
  return written.count;
}

export async function fillActiveDigests(
  db: Pick<PrismaService, 'imageHistory' | 'k8sObject'>,
  now = Date.now()
): Promise<number> {
  const entries = await db.imageHistory.findMany({
    where: {
      isActive: true,
      digest: null,
      createdAt: { gte: new Date(now - DIGEST_FILL_WINDOW_MS) },
      deployment: {
        stopped: false,
        githubRepo: null,
        buildContextKey: null,
        gitConnectionId: null
      }
    },
    select: {
      image: true,
      deployment: { select: { id: true, name: true, namespace: true, image: true } }
    },
    orderBy: { createdAt: 'desc' },
    take: DIGEST_FILL_BATCH
  });
  let filled = 0;
  for (const entry of entries) {
    const row = entry.deployment;
    if (entry.image !== row.image) continue;
    const workload = digestOfRef(entry.image)
      ? null
      : await readMirroredWorkload(db, row).catch(() => null);
    filled += await fillActiveDigest(db, row.id, entry.image, workload);
  }
  return filled;
}

export async function changeImage<T>(
  db: Db,
  releases: Releases,
  change: ImageChange,
  apply: (previous: ImageState) => Promise<T>
): Promise<ImageChangeOutcome<T>> {
  const { deploymentId } = change;
  const run: { applied?: { result: T; previous: ImageState } } = {};
  let recorded: { id: string | null; changed: boolean } | null;
  try {
    recorded = await db.$transaction(
      async (tx) => {
        const key = `image-change:${deploymentId}`;
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
        const row = await tx.deployment.findUnique({
          where: { id: deploymentId },
          select: {
            id: true,
            name: true,
            namespace: true,
            image: true,
            imageCheckedRef: true,
            imageRunningDigest: true
          }
        });
        if (!row) throw new NotFoundException('Deployment not found');
        const previous: ImageState = {
          image: row.image,
          digest:
            change.previousDigest !== undefined
              ? change.previousDigest
              : await currentImageDigest(db, row)
        };
        run.applied = { result: await apply(previous), previous };
        return writeImageHistory(tx, {
          deploymentId,
          previous,
          image: change.image,
          digest: change.digest ?? null,
          triggerType: change.triggerType,
          triggeredById: change.triggeredById
        });
      },
      { maxWait: CHANGE_MAX_WAIT_MS, timeout: CHANGE_TIMEOUT_MS }
    );
  } catch (err) {
    if (!run.applied) throw err;
    logger.warn(
      `image history for ${deploymentId} failed: ${err instanceof Error ? err.message : err}`
    );
    recorded = null;
  }
  const { result, previous } = run.applied as { result: T; previous: ImageState };
  return { result, previous, ...(await recordRelease(db, releases, change, previous, recorded)) };
}

async function recordRelease(
  db: Pick<PrismaService, 'deployment'>,
  releases: Releases,
  change: ImageChange,
  previous: ImageState,
  recorded: { id: string | null; changed: boolean } | null
): Promise<{ historyId: string | null; changed: boolean }> {
  const changed =
    recorded?.changed ??
    planImageHistory(null, previous, { image: change.image, digest: change.digest ?? null })
      .changed;
  const historyId = recorded?.id ?? null;
  if (!changed) return { historyId, changed };
  const strategy = await db.deployment
    .findUnique({ where: { id: change.deploymentId }, select: { deployStrategy: true } })
    .then((row) => row?.deployStrategy ?? null)
    .catch(() => null);
  await releases.record(change.deploymentId, {
    image: change.image,
    imageHistoryId: historyId,
    strategy: (strategy as RecordReleaseInput['strategy'] | null) ?? 'rollingUpdate',
    status: 'live',
    reason: change.reason,
    createdById: change.triggeredById
  });
  return { historyId, changed };
}
