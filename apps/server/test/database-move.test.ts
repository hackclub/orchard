import 'reflect-metadata';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BadRequestException } from '@nestjs/common';
import { DatabaseOperationsService } from '../src/projects/database-operations.service';
import { WRITE_GUARD_ANNOTATION } from '../src/kubernetes/cnpg-status';
import { SecretCryptoService } from '../src/crypto/secret-crypto.service';

const HIBERNATION = 'cnpg.io/hibernation';

function world(opts: { orgOfDestination?: string; guarded?: string } = {}) {
  const calls: string[] = [];
  const clusters: Record<string, any> = {
    'ns-src/db-old': {
      metadata: {
        annotations: opts.guarded ? { [WRITE_GUARD_ANNOTATION]: opts.guarded } : {}
      },
      spec: { instances: 1, postgresql: { synchronous: { method: 'any', number: 1 } } },
      status: {
        phase: 'Cluster in healthy state',
        readyInstances: 1,
        instances: 1,
        currentPrimary: 'db-old-1',
        targetPrimary: 'db-old-1',
        conditions: [{ type: 'Ready', status: 'True' }]
      }
    },
    'ns-dest/db-new': { metadata: {}, spec: {}, status: {} }
  };
  const live = { readOnly: false, mark: '3:100', patchFails: false };
  const state: any = {
    db: {
      id: 'db-1',
      name: 'appdb',
      projectId: 'p-src',
      environmentId: 'env-src',
      namespace: 'ns-src',
      clusterName: 'db-old',
      host: 'db-old-rw.ns-src.svc.cluster.local',
      status: 'restoring',
      poolerEnabled: false,
      r2ProxyAccessKey: null
    },
    op: {
      id: 'op-1',
      kind: 'move',
      mode: 'in_place',
      status: 'running',
      phase: 'freezing',
      attempts: 0,
      deadlineAt: null,
      databaseId: 'db-1',
      targetNamespace: 'ns-dest',
      targetClusterName: 'db-new',
      storageAccessKey: null,
      target: { type: 'now' },
      source: {
        databaseId: 'db-1',
        organizationId: 'org-1',
        projectId: 'p-src',
        environmentId: 'env-src',
        name: 'appdb',
        namespace: 'ns-src',
        clusterName: 'db-old',
        dbName: 'app'
      },
      request: {
        projectId: 'p-dest',
        environmentId: 'env-dest',
        name: 'appdb',
        previousStatus: 'ready'
      },
      result: {}
    }
  };
  const prisma: any = {
    $queryRaw: async () => [],
    $transaction: async (fn: any) => fn(prisma),
    project: {
      findUnique: async ({ where }: any) => ({
        organizationId: where.id === 'p-dest' ? (opts.orgOfDestination ?? 'org-1') : 'org-1'
      })
    },
    database: {
      findUnique: async () => state.db,
      findUniqueOrThrow: async () => state.db,
      findFirst: async ({ where }: any) =>
        state.db.namespace === where.namespace &&
        state.db.clusterName === where.clusterName &&
        !where.status?.notIn?.includes(state.db.status)
          ? { id: state.db.id }
          : null,
      update: async ({ data }: any) => {
        calls.push(`db -> ${data.namespace}/${data.clusterName}`);
        state.db = { ...state.db, ...data };
        return state.db;
      },
      updateMany: async ({ where, data }: any) => {
        if (state.db.status !== where.status) return { count: 0 };
        state.db = { ...state.db, ...data };
        return { count: 1 };
      }
    },
    databaseOperation: {
      findMany: async ({ where }: any) => {
        const wanted = where.status?.in ?? [where.status];
        return wanted.includes(state.op.status) ? [state.op] : [];
      },
      findUnique: async () => state.op,
      update: async ({ data }: any) => {
        state.op = { ...state.op, ...data };
        return state.op;
      }
    },
    databasePod: { deleteMany: async () => ({ count: 0 }) },
    k8sObject: { deleteMany: async () => ({ count: 0 }) },
    resourceBinding: { findMany: async () => [] },
    deployment: { findMany: async () => [] },
    storageAccessKey: {
      findUnique: async () => null,
      deleteMany: async () => ({ count: 0 })
    }
  };
  const k8sCnpg: any = {
    usePluginForNewClusters: async () => false,
    readCluster: async (ns: string, name: string) => clusters[`${ns}/${name}`] ?? null,
    setCnpgWriteGuard: async (ns: string, name: string, on: boolean, reason = 'storage') => {
      if (live.patchFails) throw new Error('apiserver down');
      calls.push(`guard ${ns}/${name} ${on ? reason : 'off'}`);
      live.readOnly = on;
    },
    runPsqlInCnpg: async (_ns: string, _name: string, _db: string, sql: string) => {
      if (sql.startsWith('SHOW')) {
        return { success: true, stdout: live.readOnly ? 'on\n' : 'off\n', stderr: '' };
      }
      if (sql.includes('pg_terminate_backend')) {
        calls.push('disconnect');
        return { success: true, stdout: '2\n', stderr: '' };
      }
      return { success: true, stdout: `${live.mark}\n`, stderr: '' };
    },
    deleteCnpgCluster: async (ns: string, name: string) => {
      calls.push(`delete ${ns}/${name}`);
    },
    setCnpgHibernation: async (ns: string, name: string, on: boolean) => {
      calls.push(`${on ? 'stop' : 'start'} ${ns}/${name}`);
    },
    patchCluster: async (ns: string, name: string) => {
      calls.push(`patch ${ns}/${name}`);
    },
    deletePooler: async () => {},
    deleteObjectStore: async () => {},
    deleteSecret: async () => {},
    upsertScheduledBackup: async () => {},
    deleteScheduledBackup: async () => {}
  };
  const moduleRef: any = {
    get: (token: any) =>
      ({
        DatabasesService: {
          movePublicExposure: async () => {},
          followCredentialChange: async () => []
        },
        K8sNetworkService: { deleteDatabaseMoveNetworkPolicy: async () => {} },
        DeploymentsService: { reapplyEnv: async () => {} }
      })[token.name as string] ?? null
  };
  const svc = new DatabaseOperationsService(
    prisma,
    k8sCnpg,
    { applyProjectDatabaseIngress: async () => {} } as any,
    { isLeader: () => true } as any,
    new SecretCryptoService(),
    { applyProjectQuota: async () => {} } as any,
    {} as any,
    moduleRef,
    {} as any
  ) as any;
  return { svc, calls, live, state, clusters };
}

async function frozen(w: ReturnType<typeof world>) {
  await w.svc.freezeSource(w.state.op);
  await w.svc.freezeSource(w.state.op);
  w.state.op.phase = 'cutting_over';
}

test('the source stops taking writes and drops its clients before the copy starts', async () => {
  const w = world();
  await w.svc.freezeSource(w.state.op);
  assert.deepEqual(w.calls, ['guard ns-src/db-old move', 'disconnect']);
  assert.equal(w.state.op.phase, 'freezing');
  await w.svc.freezeSource(w.state.op);
  assert.equal(w.state.op.phase, 'provisioning');
  assert.equal(w.state.op.result.freeze.mark, '3:100');
});

test('a quiet database switches over and the old copy is stopped, not deleted', async () => {
  const w = world();
  await frozen(w);
  await w.svc.cutOver(w.state.op);
  assert.equal(w.state.db.clusterName, 'db-new');
  assert.equal(w.state.db.projectId, 'p-dest');
  assert.ok(w.calls.includes('stop ns-src/db-old'));
  assert.ok(!w.calls.some((c) => c.startsWith('delete')));
  assert.equal(w.state.op.result.retired.clusterName, 'db-old');
});

test('a write during the move stops the switch and opens the source again', async () => {
  const w = world();
  await frozen(w);
  w.live.mark = '3:101';
  await w.svc.cutOver(w.state.op);
  assert.equal(w.state.db.clusterName, 'db-old');
  assert.equal(w.state.db.status, 'ready');
  assert.equal(w.live.readOnly, false);
  assert.equal(w.state.op.status, 'failed');
  assert.ok(w.calls.includes('delete ns-dest/db-new'));
  assert.ok(!w.calls.includes('delete ns-src/db-old'));
});

test('retrying a switch that was cut short keeps the new database', async () => {
  const w = world();
  await frozen(w);
  const interrupted = structuredClone(w.state.op);
  await w.svc.cutOver(w.state.op);
  w.calls.length = 0;
  w.state.op = interrupted;
  await w.svc.cutOver(w.state.op);
  assert.equal(w.state.db.clusterName, 'db-new');
  assert.ok(w.calls.includes('stop ns-src/db-old'));
  assert.ok(!w.calls.some((c) => c.startsWith('delete') || c.includes('stop ns-dest')));
  assert.equal(w.state.op.status, 'succeeded');
  assert.equal(w.state.op.result.retired.clusterName, 'db-old');
});

test('failing after the switch never removes the database that is now live', async () => {
  const w = world();
  await frozen(w);
  await w.svc.cutOver(w.state.op);
  await w.svc.fail({ ...w.state.op, status: 'running' }, 'gave up');
  assert.ok(!w.calls.some((c) => c.startsWith('delete')));
  assert.ok(!w.calls.includes('guard ns-src/db-old off'));
});

test('a destination that left the organization gets no database', async () => {
  const w = world({ orgOfDestination: 'org-2' });
  await frozen(w);
  await w.svc.cutOver(w.state.op);
  assert.equal(w.state.db.projectId, 'p-src');
  assert.equal(w.state.db.namespace, 'ns-src');
  assert.equal(w.state.op.status, 'failed');
  assert.equal(w.live.readOnly, false);
  assert.ok(w.calls.includes('delete ns-dest/db-new'));
});

test('opening the source again is retried until it works', async () => {
  const w = world();
  await frozen(w);
  w.live.patchFails = true;
  await w.svc.fail(w.state.op, 'the copy failed');
  assert.equal(w.state.op.phase, 'releasing');
  assert.equal(w.state.op.status, 'running');
  await assert.rejects(() => w.svc.cancel('op-1'), BadRequestException);
  w.live.patchFails = false;
  await w.svc.tick();
  assert.equal(w.live.readOnly, false);
  assert.equal(w.state.op.status, 'failed');
  assert.equal(w.state.op.error, 'the copy failed');
});

test('a database that was read-only for a full disk stays that way after a failed move', async () => {
  const w = world({ guarded: 'storage' });
  await frozen(w);
  await w.svc.fail(w.state.op, 'the copy failed');
  assert.equal(w.calls.filter((c) => c.startsWith('guard')).at(-1), 'guard ns-src/db-old storage');
});

test('a stopped database that was started during the move is not switched over', async () => {
  const w = world();
  w.state.op.phase = 'cutting_over';
  await w.svc.cutOver(w.state.op);
  assert.equal(w.state.db.clusterName, 'db-old');
  assert.match(w.state.op.error, /started during the move/);

  const asleep = world();
  asleep.clusters['ns-src/db-old'].metadata.annotations[HIBERNATION] = 'on';
  asleep.state.op.phase = 'cutting_over';
  await asleep.svc.cutOver(asleep.state.op);
  assert.equal(asleep.state.db.clusterName, 'db-new');
});

test('the old copy goes away after a day, and only if nothing runs on it', async () => {
  const w = world();
  await frozen(w);
  await w.svc.cutOver(w.state.op);
  w.state.op.mode = 'in_place';
  const all = w.svc.prisma.databaseOperation;
  all.findMany = async () => [w.state.op];
  await w.svc.retireOldClusters();
  assert.ok(!w.calls.includes('delete ns-src/db-old'));
  w.state.op.result.retired.retireAfter = new Date(0).toISOString();
  await w.svc.retireOldClusters();
  assert.ok(w.calls.includes('delete ns-src/db-old'));
  assert.equal(w.state.op.result.retired.deleted, true);
});

test('a restore cannot be undone after the database moved to another project', async () => {
  const w = world();
  w.state.op = {
    ...w.state.op,
    kind: 'restore',
    status: 'succeeded',
    result: { retired: { namespace: 'ns-src', clusterName: 'db-older' } }
  };
  w.state.db.namespace = 'ns-dest';
  await assert.rejects(() => w.svc.undoRestore('op-1'), /moved to another project/);
  assert.deepEqual(w.calls, []);
});
