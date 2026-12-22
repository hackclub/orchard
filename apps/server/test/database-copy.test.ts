import 'reflect-metadata';
import assert from 'node:assert/strict';
import test from 'node:test';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { isExecableAppPod } from '../src/kubernetes/pod-exec-policy';
import { COPY_LABEL, parseCopyLog } from '../src/kubernetes/database-copy';
import { matchExcludedTables, type CopyTable } from '../src/kubernetes/database-copy-sql';
import { DatabaseCopyService } from '../src/projects/database-copy.service';
import { DatabaseOperationsService } from '../src/projects/database-operations.service';

const SOURCE_PASSWORD = 'fake-source-password';
const TARGET_PASSWORD = 'fake-target-password';

function info(over: Record<string, unknown> = {}) {
  return {
    version: 170004,
    sizeBytes: 8_000_000,
    relations: 0,
    extensions: [],
    eventTriggers: [],
    tables: [],
    ...over
  };
}

function table(schema: string, name: string, over: Partial<CopyTable> = {}): CopyTable {
  return { id: `${schema}.${name}`, schema, name, bytes: 1000, parent: null, ...over };
}

function database(id: string, over: Record<string, unknown> = {}) {
  return {
    id,
    name: id,
    mode: 'cnpg',
    status: 'ready',
    namespace: `ns-${id}`,
    clusterName: `pg-${id}`,
    dbName: `db_${id}`,
    dbUser: `u_${id}`,
    storageSize: '10Gi',
    deletionProtection: false,
    project: { id: `p-${id}`, organizationId: `o-${id}` },
    ...over
  };
}

interface Options {
  source?: Record<string, unknown>;
  target?: Record<string, unknown>;
  sourceDb?: Record<string, unknown>;
  targetDb?: Record<string, unknown>;
  clusters?: Record<string, string>;
  denied?: Record<string, Error>;
  available?: string[];
  secretError?: Error;
  checkpoint?: { id: string; status: string } | null;
  backups?: boolean;
}

function harness(opts: Options = {}) {
  const databases: Record<string, any> = {
    source: database('source', opts.sourceDb),
    target: database('target', opts.targetDb)
  };
  const ops: any[] = [];
  const pods = new Map<string, any>();
  const secrets = new Map<string, any>();
  const policies = new Map<string, any>();
  const psql: { cluster: string; sql: string }[] = [];
  const audits: any[] = [];
  const logs = { text: '' };

  const matches = (op: any, where: any): boolean =>
    Object.entries(where).every(([key, want]: [string, any]) => {
      if (key === 'OR') return want.some((w: any) => matches(op, w));
      if (key === 'request') return op.request?.source?.databaseId === want.equals;
      return want && typeof want === 'object' ? want.in.includes(op[key]) : op[key] === want;
    });
  const databaseOperation = {
    findFirst: async ({ where }: any) => ops.find((o) => matches(o, where)) ?? null,
    findMany: async ({ where }: any) => ops.filter((o) => matches(o, where)),
    findUnique: async ({ where }: any) => ops.find((o) => o.id === where.id) ?? null,
    create: async ({ data }: any) => {
      const op = {
        id: `op-${ops.length + 1}`,
        status: 'pending',
        phase: 'queued',
        createdAt: new Date(),
        ...structuredClone(data)
      };
      ops.push(op);
      return op;
    },
    update: async ({ where, data }: any) =>
      Object.assign(
        ops.find((o) => o.id === where.id),
        structuredClone(data)
      ),
    updateMany: async ({ where, data }: any) => {
      const hit = ops.filter((o) => matches(o, where));
      for (const op of hit) Object.assign(op, structuredClone(data));
      return { count: hit.length };
    }
  };
  const prisma: any = {
    databaseOperation,
    $transaction: async (fn: any) => fn({ databaseOperation, $executeRaw: async () => 1 }),
    database: { findUnique: async ({ where }: any) => databases[where.id] ?? null },
    project: {
      findFirst: async ({ where }: any) => {
        const db = Object.values(databases).find((d) => d.namespace === where.namespace);
        return db ? { id: db.project.id, organizationId: db.project.organizationId } : null;
      }
    },
    environment: { findUnique: async () => null }
  };
  const access: any = {
    assertDatabaseEditor: async (id: string) => {
      if (opts.denied?.[id]) throw opts.denied[id];
      if (!databases[id]) throw new NotFoundException('Database not found');
      return { user: { id: 'u1', email: 'a@example.com' }, database: databases[id] };
    }
  };
  const connection = (id: string) => ({
    host: `pg-${id}-rw.ns-${id}.svc.cluster.local`,
    port: 5432,
    user: `u_${id}`,
    password: id === 'source' ? SOURCE_PASSWORD : TARGET_PASSWORD,
    database: `db_${id}`
  });
  const dbs: any = {
    databaseConnection: async (id: string) => connection(id),
    postgresImageFor: (major: number) => `postgres:${major}`,
    inspectImportSource: async () => ({
      source: { ...connection('source'), host: 'db.example.com', hostAddr: '203.0.113.7' },
      probe: info(opts.source)
    })
  };
  const k8sCnpg: any = {
    runPsqlInCnpg: async (_ns: string, cluster: string, _db: string, sql: string) => {
      psql.push({ cluster, sql });
      const reply = cluster === 'pg-source' ? info(opts.source) : info(opts.target);
      return { success: true, stdout: JSON.stringify(reply), stderr: '' };
    },
    listCnpgExtensions: async () => (opts.available ?? []).map((name) => ({ name }))
  };
  const network: any = {
    upsertDatabaseSourcePolicy: async (p: any) => policies.set(p.metadata.name, p),
    deleteDatabaseSourcePolicy: async (_ns: string, name: string) => policies.delete(name)
  };
  const clusters: any = {
    clusterOf: async (ns: string) => opts.clusters?.[ns] ?? 'home',
    settingFor: async () => undefined
  };
  const port: any = {
    createPod: async (_ns: string, pod: any) => {
      const created = {
        ...pod,
        metadata: { ...pod.metadata, uid: 'uid-1' },
        status: { phase: 'Running' }
      };
      pods.set(pod.metadata.name, created);
      return created;
    },
    createSecret: async (_ns: string, secret: any) => {
      if (opts.secretError) throw opts.secretError;
      secrets.set(secret.metadata.name, secret);
    },
    readPod: async (_ns: string, name: string) => pods.get(name) ?? null,
    readLog: async () => logs.text,
    deletePod: async (_ns: string, name: string) => {
      pods.delete(name);
    },
    deleteSecret: async (_ns: string, name: string) => {
      secrets.delete(name);
    },
    listPods: async () => [...pods.values()],
    listPolicies: async () => [...policies.values()]
  };
  let copies: DatabaseCopyService;
  const operations = new DatabaseOperationsService(
    prisma,
    k8sCnpg,
    {} as any,
    { isLeader: () => true } as any,
    {} as any,
    {} as any,
    {} as any,
    { get: () => copies } as any,
    clusters
  );
  (operations as any).logger = { warn: () => undefined };
  const checkpointed: string[] = [];
  const detached: Promise<void>[] = [];
  copies = new (class extends DatabaseCopyService {
    protected async cluster() {
      return port;
    }
    protected sweepTargets() {
      return [{ clusterId: 'home', port }];
    }
    protected detach(work: Promise<void>) {
      detached.push(work);
    }
    async start(...args: Parameters<DatabaseCopyService['start']>) {
      const op = await super.start(...args);
      await Promise.all(detached);
      return op;
    }
    async reset(...args: Parameters<DatabaseCopyService['reset']>) {
      const op = await super.reset(...args);
      await Promise.all(detached);
      return op;
    }
  })(
    prisma,
    access,
    dbs,
    operations,
    {
      before: async (id: string) => {
        checkpointed.push(id);
        return opts.checkpoint === undefined ? { id: 'cp-1', status: 'pending' } : opts.checkpoint;
      },
      backupRouteFor: async () => opts.backups ?? true
    } as any,
    k8sCnpg,
    network,
    clusters,
    {
      log: async (entry: any) => {
        audits.push(entry);
      }
    } as any,
    { isLeader: () => true } as any
  );
  const only = <T>(m: Map<string, T>): T => [...m.values()][0];
  return {
    copies,
    operations,
    ops,
    pods,
    secrets,
    policies,
    psql,
    audits,
    logs,
    checkpointed,
    only,
    finish: async (phase: string, text: string) => {
      only(pods).status.phase = phase;
      logs.text = text;
      await copies.advance(ops[ops.length - 1]);
    }
  };
}

const fromSource = { sourceDatabaseId: 'source' };

test('an internal copy opens one narrow path and keeps passwords in the secret only', async () => {
  const h = harness({ source: { tables: [table('public', 'users')] } });
  const op: any = await h.copies.start('target', fromSource, 'sub');
  assert.equal(op.phase, 'copying');

  const pod = h.only(h.pods);
  const name = pod.metadata.name;
  assert.equal(pod.metadata.namespace, 'ns-target');
  assert.equal(isExecableAppPod(pod.metadata.labels), false);
  assert.equal(pod.spec.automountServiceAccountToken, false);

  const policy = h.only(h.policies);
  assert.equal(policy.metadata.namespace, 'ns-source');
  assert.deepEqual(policy.spec.podSelector, { matchLabels: { 'cnpg.io/cluster': 'pg-source' } });
  assert.deepEqual(policy.spec.ingress, [
    {
      from: [
        {
          namespaceSelector: { matchLabels: { 'kubernetes.io/metadata.name': 'ns-target' } },
          podSelector: { matchLabels: { [COPY_LABEL]: name } }
        }
      ],
      ports: [{ protocol: 'TCP', port: 5432 }]
    }
  ]);

  const secret = h.only(h.secrets);
  assert.equal(secret.stringData.SOURCE_PASSWORD, SOURCE_PASSWORD);
  assert.equal(secret.stringData.SOURCE_HOST, 'pg-source-rw.ns-source.svc.cluster.local');
  assert.equal(secret.metadata.ownerReferences[0].uid, 'uid-1');
  const visible = JSON.stringify([op, h.ops, pod, policy, h.audits, h.psql]);
  assert.doesNotMatch(visible, /fake-(source|target)-password/);
  assert.deepEqual(h.checkpointed, []);
});

test('no policy is needed inside one namespace or for a URL, and a URL stays pinned', async () => {
  const same = harness({
    sourceDb: { namespace: 'ns-target', project: database('target').project }
  });
  await same.copies.start('target', fromSource, 'sub');
  assert.equal(same.policies.size, 0);

  const url = harness();
  const sourceUrl = `postgres://u:${SOURCE_PASSWORD}@db.example.com/app`;
  await url.copies.start('target', { sourceUrl }, 'sub');
  assert.equal(url.policies.size, 0);
  assert.equal(url.only(url.secrets).stringData.SOURCE_HOSTADDR, '203.0.113.7');
  assert.doesNotMatch(JSON.stringify([url.ops, url.audits]), /fake-source-password/);
});

test('pods, secrets and policies are removed on success, failure and cancel', async () => {
  for (const end of [
    (h: ReturnType<typeof harness>) => h.finish('Succeeded', 'orchard-copy done\n'),
    (h: ReturnType<typeof harness>) =>
      h.finish('Failed', 'orchard-copy error target: ERROR: lock timeout\n'),
    (h: ReturnType<typeof harness>) => h.operations.cancel('op-1')
  ]) {
    const h = harness();
    await h.copies.start('target', fromSource, 'sub');
    await end(h);
    assert.notEqual(h.ops[0].status, 'running');
    assert.deepEqual([h.pods.size, h.secrets.size, h.policies.size], [0, 0, 0]);
  }
  const broken = harness({ secretError: new Error('quota exceeded') });
  await broken.copies.start('target', fromSource, 'sub');
  assert.match(broken.ops[0].error, /couldn't start: quota exceeded/);
  assert.equal(broken.ops[0].status, 'failed');
  assert.deepEqual([broken.pods.size, broken.policies.size], [0, 0]);
});

test('a copy that already committed cannot be cancelled', async () => {
  const h = harness();
  await h.copies.start('target', fromSource, 'sub');
  h.logs.text = 'orchard-copy committed\n';
  await assert.rejects(h.operations.cancel('op-1'), /already copied/);
});

test('a source the caller cannot see is 404, one they can only view is 403', async () => {
  for (const [error, type] of [
    [new NotFoundException('Database not found'), NotFoundException],
    [new ForbiddenException('viewer'), ForbiddenException]
  ] as const) {
    const h = harness({ denied: { source: error } });
    await assert.rejects(
      h.copies.start('target', { ...fromSource, excludeTableData: [''] }, 'sub'),
      type
    );
    assert.equal(h.ops.length, 0);
    assert.equal(h.psql.length, 0);
  }
});

test('refusals happen before the target changes', async () => {
  const cases: [Options, Record<string, unknown>, RegExp][] = [
    [{ clusters: { 'ns-source': 'fra' } }, fromSource, /different clusters/],
    [{ target: { relations: 3 } }, fromSource, /already has 3/],
    [{ source: { version: 180001 } }, fromSource, /Postgres 18 and the target runs 17/],
    [
      { source: { extensions: [{ name: 'plperlu', schema: 'public' }] } },
      fromSource,
      /doesn't allow: plperlu/
    ],
    [
      { source: { extensions: [{ name: 'postgis', schema: 'public' }] } },
      fromSource,
      /doesn't include .*postgis/
    ],
    [
      {
        source: { extensions: [{ name: 'citext', schema: 'extensions' }] },
        target: { extensions: [{ name: 'citext', schema: 'public' }] }
      },
      fromSource,
      /citext \(source extensions, target public\)/
    ],
    [
      { source: { tables: [table('public', 'big', { bytes: 20 * 1024 ** 3 })] } },
      fromSource,
      /Expand its storage/
    ],
    [{}, { ...fromSource, excludeTableData: ['typo_*'] }, /No table in the source matches typo_\*/],
    [{ targetDb: { deletionProtection: true } }, { ...fromSource, replace: true }, /protection/],
    [{}, { sourceDatabaseId: 'target' }, /into itself/],
    [{}, {}, /one of sourceDatabaseId or sourceUrl/]
  ];
  for (const [opts, body, message] of cases) {
    const h = harness(opts);
    await assert.rejects(h.copies.start('target', body, 'sub'), message);
    assert.equal(h.ops.length, 0);
    assert.equal(h.pods.size, 0);
    assert.ok(h.psql.every((p) => !/CREATE|DROP/.test(p.sql)));
  }
});

test('excluded junk does not count towards the space a copy needs', async () => {
  const h = harness({
    source: {
      tables: [
        table('public', 'users'),
        table('public', 'solid_queue_jobs', { bytes: 30 * 1024 ** 3 })
      ]
    }
  });
  await h.copies.start('target', { ...fromSource, excludeTableData: ['solid_queue_*'] }, 'sub');
  assert.equal(h.only(h.secrets).stringData.exclude, '"public"."solid_queue_jobs"\n');
});

test('replace takes a checkpoint first', async () => {
  const h = harness({ target: { relations: 3 } });
  const op: any = await h.copies.start('target', { ...fromSource, replace: true }, 'sub');
  assert.deepEqual(h.checkpointed, ['target']);
  assert.equal(op.request.checkpointId, 'cp-1');
});

test('nothing is deleted when a checkpoint is possible but fails', async () => {
  for (const checkpoint of [null, { id: 'cp-1', status: 'failed' }]) {
    const copy = harness({ checkpoint });
    await copy.copies.start('target', { ...fromSource, replace: true }, 'sub');
    assert.equal(copy.ops[0].status, 'failed');
    assert.match(copy.ops[0].error, /couldn't take a checkpoint/);
    assert.equal(copy.pods.size, 0);

    const reset = harness({ checkpoint });
    await reset.copies.reset('target', 'sub');
    assert.equal(reset.ops[0].status, 'failed');
    assert.match(reset.ops[0].error, /couldn't take a checkpoint/);
    assert.equal(reset.psql.length, 0);
  }

  const without = harness({ checkpoint: null, backups: false });
  await without.copies.reset('target', 'sub');
  assert.equal(without.ops[0].status, 'succeeded');
  assert.deepEqual(without.ops[0].result, { checkpointId: null });
});

test('a count mismatch fails the operation and names the tables', async () => {
  const h = harness();
  await h.copies.start('target', { ...fromSource, verifyCounts: true }, 'sub');
  await h.finish(
    'Succeeded',
    [
      'orchard-copy committed',
      'orchard-copy matched 7',
      'orchard-copy source {"schema" : "public", "table" : "users", "rows" : 5}',
      'orchard-copy target {"schema" : "public", "table" : "users", "rows" : 4}',
      'orchard-copy done'
    ].join('\n')
  );
  const [op] = h.ops;
  assert.equal(op.status, 'failed');
  assert.match(op.error, /public\.users \(source 5, target 4\)/);
  assert.equal(op.result.verdict.tablesChecked, 8);
});

test('copy, reset and move exclude each other on either side of a copy', async () => {
  const h = harness();
  const enqueue = (kind: any, databaseId: string) =>
    h.operations.enqueue({
      kind,
      databaseId,
      source: { databaseId } as any,
      target: { type: 'now' }
    });
  await h.copies.start('target', fromSource, 'sub');
  for (const kind of ['move', 'reset', 'restore']) {
    await assert.rejects(enqueue(kind, 'target'), /\(copy\) is already running/);
    await assert.rejects(enqueue(kind, 'source'), /\(copy\) is already running/);
  }
  await assert.rejects(h.copies.reset('target', 'sub'), /already running/);

  for (const busy of ['source', 'target']) {
    const other = harness();
    await other.operations.enqueue({
      kind: 'move',
      databaseId: busy,
      source: { databaseId: busy } as any,
      target: { type: 'now' }
    });
    await assert.rejects(
      other.copies.start('target', fromSource, 'sub'),
      busy === 'source' ? /on the source database/ : /on this database/
    );
    assert.equal(other.pods.size, 0);
  }
});

test('reset checkpoints, wipes as the app role and finishes its operation', async () => {
  const h = harness();
  const op: any = await h.copies.reset('target', 'sub');
  assert.equal(op.status, 'succeeded');
  assert.deepEqual(op.result, { checkpointId: 'cp-1' });
  assert.deepEqual(h.checkpointed, ['target']);
  assert.match(h.psql[0].sql, /^SET SESSION AUTHORIZATION "u_target";/);

  const guarded = harness({ targetDb: { deletionProtection: true } });
  await assert.rejects(guarded.copies.reset('target', 'sub'), /deletion protection/);
  assert.equal(guarded.psql.length, 0);
});

test('the sweep removes leftovers of dead copies and leaves live ones alone', async () => {
  const h = harness();
  await h.copies.start('target', fromSource, 'sub');
  const old = new Date(Date.now() - 3600_000);
  h.only(h.pods).metadata.creationTimestamp = old;
  h.only(h.policies).metadata.creationTimestamp = old;
  assert.equal(await h.copies.sweep(), 0);
  h.ops[0].status = 'failed';
  assert.equal(await h.copies.sweep(), 2);
  assert.deepEqual([h.pods.size, h.policies.size], [0, 0]);
});

test('patterns match like pg_dump and take partitions along', () => {
  const tables = [
    table('public', 'solid_queue_jobs'),
    table('cache', 'entries'),
    table('public', 'Mixed.Case'),
    table('public', 'events'),
    table('public', 'jan', { parent: 'public.events' })
  ];
  const hit = (...patterns: string[]) =>
    matchExcludedTables(tables, patterns).excluded.map((t) => t.id);
  assert.deepEqual(hit('solid_queue_*'), ['public.solid_queue_jobs']);
  assert.deepEqual(hit('cache.*'), ['cache.entries']);
  assert.deepEqual(hit('"Mixed.Case"'), ['public.Mixed.Case']);
  assert.deepEqual(hit('EVENTS'), ['public.events', 'public.jan']);
  assert.deepEqual(hit('?olid*jobs', 'cache.*r*s'), ['public.solid_queue_jobs', 'cache.entries']);
  const slow = [table('public', 'a'.repeat(63))];
  assert.equal(matchExcludedTables(slow, ['*a'.repeat(60) + 'b']).excluded.length, 0);
  assert.deepEqual(matchExcludedTables(tables, ['a.b.c', '"x', 'nope']), {
    excluded: [],
    invalid: ['a.b.c', '"x'],
    unmatched: ['nope']
  });
});

test('the log parser ignores anything the copy did not say itself', () => {
  const log = parseCopyLog('noise\norchard-copy phase Copying data\norchard-copy source {bad\n');
  assert.equal(log.phase, 'Copying data');
  assert.equal(log.done, false);
  assert.deepEqual(log.drift, []);
});
