import { test } from 'node:test';
import assert from 'node:assert/strict';
import { backupFleetGauges } from '../src/projects/backup-telemetry';

const now = Date.parse('2026-10-07T22:00:00Z');
const hoursAgo = (h: number) => new Date(now - h * 3_600_000).toISOString();

test('every archiving cluster gets a waiting count, an archiving flag and a backup age; stopped ones are skipped', () => {
  const clusters = [
    {
      metadata: { name: 'pg-a', namespace: 'ns', creationTimestamp: hoursAgo(100) },
      spec: { backup: { barmanObjectStore: {} } },
      status: {
        lastSuccessfulBackup: hoursAgo(3),
        conditions: [{ type: 'ContinuousArchiving', status: 'True' }]
      }
    },
    {
      metadata: { name: 'pg-b', namespace: 'ns', creationTimestamp: hoursAgo(72) },
      spec: { backup: { barmanObjectStore: {} } },
      status: { conditions: [{ type: 'ContinuousArchiving', status: 'False' }] }
    },
    {
      metadata: {
        name: 'pg-stopped',
        namespace: 'ns',
        annotations: { 'cnpg.io/hibernation': 'on' }
      },
      spec: { backup: { barmanObjectStore: {} } }
    },
    { metadata: { name: 'pg-nobackup', namespace: 'ns' }, spec: {} }
  ];
  const backups = [
    {
      metadata: { namespace: 'ns' },
      spec: { cluster: { name: 'pg-b' } },
      status: { phase: 'pending' }
    },
    { metadata: { namespace: 'ns' }, spec: { cluster: { name: 'pg-b' } }, status: null },
    {
      metadata: { namespace: 'ns' },
      spec: { cluster: { name: 'pg-b' } },
      status: { phase: 'completed' }
    },
    {
      metadata: { namespace: 'ns' },
      spec: { cluster: { name: 'pg-a' } },
      status: { phase: 'running' }
    }
  ];
  const gauges = backupFleetGauges(clusters, backups, now);
  const get = (metric: string, cluster: string) =>
    gauges.find((g) => g.metric === metric && g.tags.includes(`cnpg_cluster:${cluster}`))?.value;
  assert.equal(get('orchard.cnpg.backups_waiting', 'pg-a'), 1);
  assert.equal(get('orchard.cnpg.backups_waiting', 'pg-b'), 2);
  assert.equal(get('orchard.cnpg.archiving_failing', 'pg-a'), 0);
  assert.equal(get('orchard.cnpg.archiving_failing', 'pg-b'), 1);
  assert.equal(get('orchard.cnpg.hours_since_backup', 'pg-a'), 3);
  assert.equal(get('orchard.cnpg.hours_since_backup', 'pg-b'), 72);
  assert.equal(
    gauges.some((g) => g.tags.includes('cnpg_cluster:pg-stopped')),
    false
  );
  assert.equal(
    gauges.some(
      (g) =>
        g.tags.includes('cnpg_cluster:pg-nobackup') && g.metric === 'orchard.cnpg.backups_waiting'
    ),
    false
  );
  assert.deepEqual(gauges[0].tags, ['kube_namespace:ns', 'cnpg_cluster:pg-a']);
});

test('a cluster with no backups at all is reported unprotected instead of disappearing', () => {
  const clusters = [
    {
      metadata: { name: 'orchard-db', namespace: 'orchard', creationTimestamp: hoursAgo(2000) },
      spec: { instances: 3 },
      status: { readyInstances: 3 }
    },
    {
      metadata: { name: 'pg-dead', namespace: 'ns', creationTimestamp: hoursAgo(50) },
      spec: { instances: 1, backup: { barmanObjectStore: {} } },
      status: { readyInstances: 0, firstRecoverabilityPoint: hoursAgo(40) }
    },
    {
      metadata: { name: 'pg-new', namespace: 'ns', creationTimestamp: hoursAgo(0.1) },
      spec: { instances: 1, backup: { barmanObjectStore: {} } },
      status: { readyInstances: 0 }
    }
  ];
  const gauges = backupFleetGauges(clusters, [], now);
  const get = (metric: string, cluster: string) =>
    gauges.find((g) => g.metric === metric && g.tags.includes(`cnpg_cluster:${cluster}`))?.value;
  assert.equal(get('orchard.cnpg.unprotected', 'orchard-db'), 1);
  assert.equal(get('orchard.cnpg.down', 'orchard-db'), 0);
  assert.equal(get('orchard.cnpg.hours_since_backup', 'orchard-db'), undefined);
  assert.equal(get('orchard.cnpg.down', 'pg-dead'), 1);
  assert.equal(get('orchard.cnpg.unprotected', 'pg-dead'), 0);
  assert.equal(get('orchard.cnpg.down', 'pg-new'), 0);
  assert.equal(get('orchard.cnpg.unprotected', 'pg-new'), 0);
});

test('backup_failed follows the newest finished backup, so a later success clears it', () => {
  const clusters = ['pg-ok', 'pg-broken', 'pg-recovered', 'pg-none'].map((name) => ({
    metadata: { name, namespace: 'ns', creationTimestamp: hoursAgo(500) },
    spec: { backup: { barmanObjectStore: {} } },
    status: {}
  }));
  const backup = (
    cluster: string,
    phase: string,
    stoppedHoursAgo?: number,
    createdHoursAgo = 400
  ) => ({
    metadata: { namespace: 'ns', creationTimestamp: hoursAgo(createdHoursAgo) },
    spec: { cluster: { name: cluster } },
    status: {
      phase,
      ...(stoppedHoursAgo === undefined ? {} : { stoppedAt: hoursAgo(stoppedHoursAgo) })
    }
  });
  const backups = [
    backup('pg-ok', 'completed', 5),
    backup('pg-broken', 'completed', 30),
    backup('pg-broken', 'failed', undefined, 6),
    backup('pg-recovered', 'failed', 30),
    backup('pg-recovered', 'completed', 2),
    backup('pg-none', 'running')
  ];
  const gauges = backupFleetGauges(clusters, backups, now);
  const failed = (cluster: string) =>
    gauges.find(
      (g) => g.metric === 'orchard.cnpg.backup_failed' && g.tags.includes(`cnpg_cluster:${cluster}`)
    )?.value;
  assert.equal(failed('pg-ok'), 0);
  assert.equal(failed('pg-broken'), 1);
  assert.equal(failed('pg-recovered'), 0);
  assert.equal(failed('pg-none'), 0);
});

test('backup_failed only counts failures of the current cluster that are newer than its last success', () => {
  const cluster = (name: string, extra: Record<string, unknown> = {}) => ({
    metadata: { name, namespace: 'ns', uid: `uid-${name}`, creationTimestamp: hoursAgo(10) },
    spec: { backup: { barmanObjectStore: {} } },
    status: extra
  });
  const backup = (
    cluster: string,
    phase: string,
    hours: number,
    extra: { createdHoursAgo?: number; owner?: string } = {}
  ) => ({
    metadata: {
      namespace: 'ns',
      creationTimestamp: hoursAgo(extra.createdHoursAgo ?? hours),
      ...(extra.owner ? { ownerReferences: [{ kind: 'Cluster', uid: extra.owner }] } : {})
    },
    spec: { cluster: { name: cluster } },
    status: { phase, stoppedAt: hoursAgo(hours) }
  });
  const clusters = [
    cluster('pg-recreated'),
    cluster('pg-owned'),
    cluster('pg-status-ok', { lastSuccessfulBackup: hoursAgo(1) }),
    cluster('pg-manual'),
    cluster('pg-manual-fresh'),
    cluster('pg-scheduled'),
    cluster('pg-wal'),
    cluster('pg-wal-fixed')
  ];
  const backups = [
    backup('pg-recreated', 'failed', 20, { createdHoursAgo: 20 }),
    backup('pg-owned', 'failed', 2, { owner: 'uid-of-the-old-cluster' }),
    backup('pg-status-ok', 'failed', 3),
    backup('pg-manual', 'failed', 0, { createdHoursAgo: 9 }),
    backup('pg-manual-fresh', 'failed', 2),
    backup('pg-scheduled', 'failed', 0, { createdHoursAgo: 9 }),
    {
      metadata: { namespace: 'ns', creationTimestamp: hoursAgo(9) },
      spec: { cluster: { name: 'pg-wal' } },
      status: { phase: 'walArchivingFailing' }
    },
    {
      metadata: { namespace: 'ns', creationTimestamp: hoursAgo(5) },
      spec: { cluster: { name: 'pg-wal-fixed' } },
      status: { phase: 'walArchivingFailing' }
    },
    backup('pg-wal-fixed', 'completed', 1)
  ];
  const schedules = [
    { metadata: { namespace: 'ns' }, spec: { cluster: { name: 'pg-scheduled' } } },
    { metadata: { namespace: 'ns' }, spec: { cluster: { name: 'pg-manual' }, suspend: true } }
  ];
  const later = now + 30 * 3_600_000;
  const at = (moment: number) => {
    const gauges = backupFleetGauges(clusters, backups, moment, schedules);
    return (name: string) =>
      gauges.find(
        (g) => g.metric === 'orchard.cnpg.backup_failed' && g.tags.includes(`cnpg_cluster:${name}`)
      )?.value;
  };
  const failed = at(now);
  assert.equal(failed('pg-recreated'), 0, 'a failure from before the cluster was recreated');
  assert.equal(failed('pg-owned'), 0, 'a failure owned by another cluster uid');
  assert.equal(failed('pg-status-ok'), 0, 'the cluster status records a newer success');
  assert.equal(failed('pg-manual'), 1);
  assert.equal(failed('pg-manual-fresh'), 1);
  assert.equal(failed('pg-scheduled'), 1);
  assert.equal(failed('pg-wal'), 1, 'walArchivingFailing is a failure');
  assert.equal(failed('pg-wal-fixed'), 0);

  const dayLater = at(later);
  assert.equal(
    dayLater('pg-manual'),
    0,
    'nothing will retry a manual backup, so it stops alerting'
  );
  assert.equal(dayLater('pg-scheduled'), 1, 'the next scheduled run decides');
  assert.equal(dayLater('pg-wal'), 1, 'a backup stuck on WAL archiving is still failing');
});

test('a backup stuck on WAL archiving is not counted as waiting', () => {
  const clusters = [
    {
      metadata: { name: 'pg', namespace: 'ns', creationTimestamp: hoursAgo(10) },
      spec: { backup: { barmanObjectStore: {} } },
      status: {}
    }
  ];
  const backups = [
    {
      metadata: { namespace: 'ns', creationTimestamp: hoursAgo(1) },
      spec: { cluster: { name: 'pg' } },
      status: { phase: 'walArchivingFailing' }
    }
  ];
  const gauges = backupFleetGauges(clusters, backups, now);
  const get = (metric: string) => gauges.find((g) => g.metric === metric)?.value;
  assert.equal(get('orchard.cnpg.backups_waiting'), 0);
  assert.equal(get('orchard.cnpg.backup_failed'), 1);
});
