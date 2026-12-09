import { clusterArchivesWithPlugin } from '../kubernetes/cnpg-recovery';

export interface FleetGauge {
  metric: string;
  value: number;
  tags: string[];
}

interface ClusterLike {
  metadata?: {
    uid?: string;
    name?: string;
    namespace?: string;
    creationTimestamp?: string;
    annotations?: Record<string, string>;
  };
  spec?: {
    instances?: number;
    backup?: { barmanObjectStore?: unknown } | null;
    plugins?: unknown[];
  };
  status?: {
    readyInstances?: number;
    firstRecoverabilityPoint?: string;
    lastSuccessfulBackup?: string;
    conditions?: { type?: string; status?: string }[];
  };
}

interface BackupLike {
  metadata?: {
    namespace?: string;
    creationTimestamp?: string;
    ownerReferences?: { kind?: string; uid?: string }[];
  };
  spec?: { cluster?: { name?: string } };
  status?: { phase?: string; startedAt?: string; stoppedAt?: string } | null;
}

interface ScheduleLike {
  metadata?: { namespace?: string };
  spec?: { cluster?: { name?: string }; suspend?: boolean };
}

const TERMINAL = new Set(['completed', 'failed']);

const FAILING = new Set(['failed', 'walArchivingFailing']);

const SETTLE_MS = 60 * 60 * 1000;

export const UNSCHEDULED_FAILURE_MS = 24 * 60 * 60 * 1000;

function backupAt(b: BackupLike): number {
  return (
    Date.parse(b.status?.stoppedAt ?? '') ||
    Date.parse(b.status?.startedAt ?? '') ||
    Date.parse(b.metadata?.creationTimestamp ?? '') ||
    0
  );
}

function belongsTo(b: BackupLike, c: ClusterLike): boolean {
  const owner = b.metadata?.ownerReferences?.find((o) => o.kind === 'Cluster');
  if (owner?.uid && c.metadata?.uid) return owner.uid === c.metadata.uid;
  const clusterBorn = Date.parse(c.metadata?.creationTimestamp ?? '');
  const backupBorn = Date.parse(b.metadata?.creationTimestamp ?? '');
  if (!clusterBorn || !backupBorn) return true;
  return backupBorn >= clusterBorn;
}

export function backupFailing(
  c: ClusterLike,
  backups: BackupLike[],
  scheduled: boolean,
  now = Date.now()
): boolean {
  let success = Date.parse(c.status?.lastSuccessfulBackup ?? '') || 0;
  let failure = 0;
  let ongoing = false;
  for (const b of backups) {
    if (!belongsTo(b, c)) continue;
    const phase = b.status?.phase ?? '';
    if (phase === 'completed') success = Math.max(success, backupAt(b));
    else if (FAILING.has(phase)) {
      const at = backupAt(b);
      if (at >= failure) {
        failure = at;
        ongoing = phase === 'walArchivingFailing';
      }
    }
  }
  if (!failure || failure <= success) return false;
  return scheduled || ongoing || now - failure < UNSCHEDULED_FAILURE_MS;
}

export function backupFleetGauges(
  clusters: ClusterLike[],
  backups: BackupLike[],
  now = Date.now(),
  schedules: ScheduleLike[] = []
): FleetGauge[] {
  const waiting = new Map<string, number>();
  const byCluster = new Map<string, BackupLike[]>();
  for (const b of backups) {
    const key = `${b.metadata?.namespace}/${b.spec?.cluster?.name}`;
    const list = byCluster.get(key);
    if (list) list.push(b);
    else byCluster.set(key, [b]);
  }
  const scheduled = new Set<string>();
  for (const s of schedules) {
    if (s.spec?.suspend) continue;
    scheduled.add(`${s.metadata?.namespace}/${s.spec?.cluster?.name}`);
  }
  for (const b of backups) {
    const phase = b.status?.phase ?? '';
    if (TERMINAL.has(phase) || FAILING.has(phase)) continue;
    const key = `${b.metadata?.namespace}/${b.spec?.cluster?.name}`;
    waiting.set(key, (waiting.get(key) ?? 0) + 1);
  }

  const lastCompleted = new Map<string, number>();
  for (const b of backups) {
    if (b.status?.phase !== 'completed') continue;
    const at = Date.parse(b.status?.stoppedAt ?? '');
    if (!at) continue;
    const key = `${b.metadata?.namespace}/${b.spec?.cluster?.name}`;
    lastCompleted.set(key, Math.max(lastCompleted.get(key) ?? 0, at));
  }

  const gauges: FleetGauge[] = [];
  for (const c of clusters) {
    const namespace = c.metadata?.namespace;
    const name = c.metadata?.name;
    if (!namespace || !name) continue;
    if (c.metadata?.annotations?.['cnpg.io/hibernation'] === 'on') continue;
    const tags = [`kube_namespace:${namespace}`, `cnpg_cluster:${name}`];
    const ageMs = now - (Date.parse(c.metadata?.creationTimestamp ?? '') || now);
    const settled = ageMs > SETTLE_MS;
    gauges.push({
      metric: 'orchard.cnpg.down',
      value: settled && (c.status?.readyInstances ?? 0) === 0 ? 1 : 0,
      tags
    });
    const key = `${namespace}/${name}`;
    const archives =
      Boolean(c.spec?.backup?.barmanObjectStore) || clusterArchivesWithPlugin(c.spec);
    const recoverable = Boolean(c.status?.firstRecoverabilityPoint) || lastCompleted.has(key);
    gauges.push({
      metric: 'orchard.cnpg.unprotected',
      value: settled && (!archives || !recoverable) ? 1 : 0,
      tags
    });
    if (!archives) continue;
    gauges.push({
      metric: 'orchard.cnpg.backups_waiting',
      value: waiting.get(`${namespace}/${name}`) ?? 0,
      tags
    });
    gauges.push({
      metric: 'orchard.cnpg.backup_failed',
      value: backupFailing(c, byCluster.get(key) ?? [], scheduled.has(key), now) ? 1 : 0,
      tags
    });
    const archiving = c.status?.conditions?.find((x) => x.type === 'ContinuousArchiving');
    gauges.push({
      metric: 'orchard.cnpg.archiving_failing',
      value: archiving?.status === 'False' ? 1 : 0,
      tags
    });
    const since =
      Math.max(
        Date.parse(c.status?.lastSuccessfulBackup ?? '') || 0,
        lastCompleted.get(key) ?? 0
      ) || Date.parse(c.metadata?.creationTimestamp ?? '');
    if (since) {
      gauges.push({
        metric: 'orchard.cnpg.hours_since_backup',
        value: Math.max(0, (now - since) / 3_600_000),
        tags
      });
    }
  }
  return gauges;
}
