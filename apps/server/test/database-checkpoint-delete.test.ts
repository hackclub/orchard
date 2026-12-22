import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DatabaseCheckpointsService } from '../src/projects/database-checkpoints.service';

const DAY = 86_400_000;
const WAL = '000000010000000000000004';
const LSN = '0/5000000';

function backup(over: Record<string, unknown> = {}) {
  const at = new Date(Date.now() - DAY);
  return {
    barmanId: '20261221T000000',
    status: 'completed',
    endLsn: '0/4000000',
    serverName: null,
    startedAt: at,
    createdAt: at,
    completedAt: at,
    ...over
  };
}

function harness(
  opts: {
    backups?: any[];
    archived?: (string | null)[];
    operations?: any[];
    storage?: boolean;
    point?: boolean;
    hang?: boolean;
    waitMs?: number;
  } = {}
) {
  const own = opts.storage ?? true;
  const rows: any[] = [];
  const installs: any[] = [];
  const started: string[] = [];
  const archived = [...(opts.archived ?? [WAL])];
  let pauses = 0;
  const database = {
    id: 'db',
    name: 'main',
    mode: 'cnpg',
    status: 'ready',
    namespace: 'ns',
    clusterName: 'pg',
    dbName: 'app',
    backupServerName: 'pg-abc',
    ddlCheckpoints: true,
    ddlGuardVersion: null,
    project: {
      organization: own
        ? {
            backupR2Endpoint: 'e',
            backupR2Bucket: 'b',
            backupR2AccessKey: 'a',
            backupR2SecretKey: 's'
          }
        : {}
    }
  };
  const backups = opts.backups ?? [backup()];
  const svc = new (class extends DatabaseCheckpointsService {
    protected readonly archiveWaitMs = opts.waitMs ?? 2000;
    protected async pause() {
      pauses += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
    }
  })(
    {
      database: {
        findUnique: async () => database,
        findMany: async () => [database],
        update: async () => database
      },
      databaseBackup: {
        findMany: async () => backups,
        findFirst: async () => backups[0] ?? null
      },
      databaseOperation: { findMany: async () => opts.operations ?? [] },
      databaseCheckpoint: {
        create: async ({ data }: any) => {
          rows.push({ status: 'pending', createdAt: new Date(), ...data });
          return rows.at(-1);
        },
        update: async ({ data }: any) => Object.assign(rows[0], data)
      }
    } as any,
    {
      createCnpgBackup: async (_ns: string, _cluster: string, name: string) => started.push(name),
      runPsqlInCnpg: async (_ns: string, _c: string, _db: string, sql: string, options: any) => {
        const ok = (stdout: string) => ({ success: true, stdout, stderr: '' });
        if (sql.includes('CREATE EVENT TRIGGER')) {
          installs.push(options);
          return ok('');
        }
        if (sql.includes('pg_create_restore_point')) {
          return opts.point === false
            ? { success: false, stdout: '', stderr: 'ERROR: no' }
            : ok(`${LSN}|${WAL}\n`);
        }
        if (sql.includes('pg_stat_archiver')) {
          if (opts.hang) return new Promise(() => {});
          const last = archived.length > 1 ? archived.shift() : archived[0];
          return last === null ? { success: false, stdout: '', stderr: 'gone' } : ok(`${last}\n`);
        }
        throw new Error(`unexpected statement: ${sql}`);
      }
    } as any,
    { isLeader: () => true } as any,
    { isDatabaseToggleOn: async () => true } as any
  );
  return { svc, rows, started, installs, pauses: () => pauses };
}

test('a delete waits until its checkpoint is archived', async () => {
  const h = harness({ archived: ['', null, '000000010000000000000003', WAL] });
  const checkpoint = await h.svc.beforeDelete('db', 'a reset', 'u1');
  assert.equal(checkpoint?.status, 'durable');
  assert.equal(h.pauses(), 3);
});

test('a delete is refused when the checkpoint is never archived', async () => {
  const cases = {
    'nothing new is archived': { archived: ['000000010000000000000003'] },
    'the database failed over to another timeline': { archived: ['00000002000000000000000A'] },
    'the check hangs': { hang: true }
  };
  for (const [name, opts] of Object.entries(cases)) {
    const h = harness({ ...opts, waitMs: 60 });
    await assert.rejects(h.svc.beforeDelete('db', 'a reset'), /backup store in time/, name);
    assert.equal(h.rows[0].status, 'pending');
  }
  const h = harness({ point: false });
  await assert.rejects(h.svc.beforeDelete('db', 'a reset'), /couldn't take a checkpoint/);
});

test('a delete is refused without a base backup the checkpoint can restore from', async () => {
  const finishedAt = new Date(Date.now() - DAY / 2);
  const cases: Record<string, any> = {
    'no backup at all': { backups: [] },
    'it ended after the checkpoint': { backups: [backup({ endLsn: '0/6000000' })] },
    'its position is unknown': { backups: [backup({ endLsn: null })] },
    'it belongs to an older server': { backups: [backup({ serverName: 'pg-old' })] },
    'it predates a restore': {
      operations: [{ kind: 'restore', finishedAt, result: {} }]
    },
    'it predates an undone restore': {
      operations: [
        {
          kind: 'restore',
          finishedAt: new Date(Date.now() - 3 * DAY),
          result: { undone: finishedAt.toISOString() }
        }
      ]
    }
  };
  for (const [name, opts] of Object.entries(cases)) {
    const h = harness(opts);
    await assert.rejects(h.svc.beforeDelete('db', 'a reset'), /orchard db backup create db/, name);
    assert.deepEqual(h.started, [], name);
  }
});

test('the backup an upgrade takes when it finishes counts', async () => {
  const upgradeStartedAt = new Date(Date.now() - 2 * DAY).toISOString();
  const h = harness({
    operations: [{ kind: 'upgrade', finishedAt: new Date(), result: { upgradeStartedAt } }]
  });
  assert.equal((await h.svc.beforeDelete('db', 'a reset'))?.status, 'durable');
});

test('without backup storage there is nothing to wait for', async () => {
  const h = harness({ storage: false, backups: [] });
  assert.equal(await h.svc.beforeDelete('db', 'a reset'), null);
  await h.svc.requireBaseBackup('db');
  assert.equal(h.rows.length, 0);
});

test('other callers still get a pending checkpoint at once', async () => {
  const h = harness({ archived: [''] });
  const checkpoint = await h.svc.before('db', 'a restore');
  assert.equal(checkpoint?.status, 'pending');
  assert.equal(h.pauses(), 0);
});

test('the drop guard is installed with a search_path tenants cannot set', async () => {
  const h = harness();
  await h.svc.ensureGuard('db');
  assert.deepEqual(h.installs, [{ catalogOnly: true }]);
});
