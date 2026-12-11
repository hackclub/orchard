import 'reflect-metadata';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DIGEST_FILL_WINDOW_MS,
  changeImage,
  fillActiveDigests,
  planImageHistory
} from '../src/projects/image-history';
import { DeploymentsService } from '../src/projects/deployments.service';
import { pickPreviousImage, rollbackImageFor } from '../src/projects/rollback-target';

const OLD = `sha256:${'a'.repeat(64)}`;
const NEW = `sha256:${'b'.repeat(64)}`;

type Row = {
  id: string;
  name: string;
  namespace: string;
  projectId: string;
  image: string | null;
  imageCheckedRef: string | null;
  imageRunningDigest: string | null;
  imagePullPolicy: string | null;
  deployStrategy: string | null;
  githubRepo: string | null;
  buildContextKey: string | null;
  gitConnectionId: string | null;
  stopped: boolean;
  composeStackId: string | null;
};

type History = {
  id: string;
  deploymentId: string;
  image: string;
  tag: string;
  digest: string | null;
  isActive: boolean;
  triggerType: string | null;
  triggeredById: string | null;
  createdAt: Date;
};

type Pods = { digests: string[]; rollingOut?: boolean; image?: string };

function deployment(overrides: Partial<Row> = {}): Row {
  return {
    id: 'd1',
    name: 'web',
    namespace: 'ns',
    projectId: 'p1',
    image: 'nginx:1.27.3',
    imageCheckedRef: null,
    imageRunningDigest: null,
    imagePullPolicy: null,
    deployStrategy: 'rollingUpdate',
    githubRepo: null,
    buildContextKey: null,
    gitConnectionId: null,
    stopped: false,
    composeStackId: null,
    ...overrides
  };
}

function matches(value: Record<string, any>, where: Record<string, any> = {}): boolean {
  return Object.entries(where).every(([key, cond]) => {
    const field = value[key];
    if (cond === null || typeof cond !== 'object') return field === cond;
    if ('not' in cond && field === cond.not) return false;
    if ('in' in cond && !cond.in.includes(field)) return false;
    if ('gte' in cond && !(field >= cond.gte)) return false;
    return true;
  });
}

function manifests(row: Row, pods: Pods) {
  const generation = pods.rollingOut ? 2 : 1;
  return [
    {
      kind: 'Deployment',
      name: row.name,
      manifest: {
        metadata: { name: row.name, generation },
        spec: { replicas: 1, strategy: { type: 'Recreate' } },
        status: {
          observedGeneration: 1,
          replicas: 1,
          updatedReplicas: 1,
          availableReplicas: 1,
          conditions: [{ type: 'Progressing', status: 'True', reason: 'NewReplicaSetAvailable' }]
        }
      }
    },
    ...pods.digests.map((digest, i) => ({
      kind: 'Pod',
      name: `${row.name}-${i}`,
      manifest: {
        metadata: { name: `${row.name}-${i}` },
        spec: { containers: [{ name: row.name, image: pods.image ?? row.image }] },
        status: { containerStatuses: [{ name: row.name, imageID: `docker.io/x@${digest}` }] }
      }
    }))
  ];
}

function fakeDb(rows: Row[]) {
  const byId = new Map(rows.map((r) => [r.id, r]));
  const history: History[] = [];
  const pods = new Map<string, Pods>();
  const releases: any[] = [];
  let seq = 0;
  let clock = Date.parse('2026-12-01T00:00:00Z');
  let locked: Promise<void> = Promise.resolve();
  let failHistoryCreate = false;
  const sorted = (list: History[]) =>
    [...list].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  const client: any = {
    history,
    pods,
    releases,
    failHistory: (on: boolean) => {
      failHistoryCreate = on;
    },
    deployment: {
      findUnique: async ({ where }: any) => {
        const r = byId.get(where.id);
        return r ? { ...r } : null;
      },
      findUniqueOrThrow: async ({ where }: any) => ({ ...byId.get(where.id)! }),
      update: async ({ where, data }: any) => Object.assign(byId.get(where.id)!, data)
    },
    project: {
      findUniqueOrThrow: async () => ({ id: 'p1', namespace: 'proj' })
    },
    k8sObject: {
      findMany: async ({ where }: any) => {
        const id = where.OR.find((c: any) => c.kind === 'Pod').deploymentId;
        const row = byId.get(id);
        const state = row && pods.get(id);
        return row && state ? manifests(row, state) : [];
      }
    },
    imageHistory: {
      findFirst: async ({ where }: any) =>
        sorted(history.filter((h) => matches(h, where)))[0] ?? null,
      findMany: async ({ where, select, take }: any) => {
        const { deployment: rel, ...own } = where;
        const found = sorted(
          history.filter(
            (h) => matches(h, own) && (!rel || matches(byId.get(h.deploymentId) ?? {}, rel))
          )
        ).slice(0, take ?? Infinity);
        return select?.deployment
          ? found.map((h) => ({ image: h.image, deployment: { ...byId.get(h.deploymentId)! } }))
          : found.map((h) => ({ ...h }));
      },
      create: async ({ data }: any) => {
        if (failHistoryCreate) throw new Error('database went away');
        const entry: History = {
          id: `h${++seq}`,
          digest: null,
          triggerType: null,
          triggeredById: null,
          isActive: false,
          createdAt: new Date(clock++),
          ...data
        };
        history.push(entry);
        return { ...entry };
      },
      update: async ({ where, data }: any) => {
        const entry = history.find((h) => h.id === where.id)!;
        return Object.assign(entry, data);
      },
      updateMany: async ({ where, data }: any) => {
        const hit = history.filter((h) => matches(h, where));
        for (const h of hit) Object.assign(h, data);
        return { count: hit.length };
      },
      deleteMany: async ({ where }: any) => {
        const drop = new Set(where.id.in);
        history.splice(0, history.length, ...history.filter((h) => !drop.has(h.id)));
        return { count: drop.size };
      }
    }
  };
  client.$transaction = async (fn: (tx: any) => Promise<unknown>) => {
    let release = () => undefined as void;
    const tx = {
      ...client,
      $executeRaw: async () => {
        const previous = locked;
        locked = new Promise<void>((resolve) => {
          release = resolve;
        });
        await previous;
        return 1;
      }
    };
    try {
      return await fn(tx);
    } finally {
      release();
    }
  };
  const releasesService = {
    record: async (deploymentId: string, input: any) => {
      releases.push({ deploymentId, ...input });
      return null;
    }
  };
  return { db: client, releases: releasesService, history, pods, releaseLog: releases };
}

function setImage(db: any, id: string, image: string) {
  return async () => {
    await db.deployment.update({ where: { id }, data: { image } });
  };
}

const active = (history: History[]) => history.filter((h) => h.isActive);

test('a manual change records the replaced image with the digest its pods ran', async () => {
  const row = deployment();
  const { db, releases, history, pods, releaseLog } = fakeDb([row]);
  pods.set('d1', { digests: [OLD] });
  const outcome = await changeImage(
    db,
    releases,
    {
      deploymentId: 'd1',
      image: 'nginx:1.27.4',
      triggerType: 'manual',
      triggeredById: 'u1',
      reason: 'image change'
    },
    setImage(db, 'd1', 'nginx:1.27.4')
  );
  assert.equal(outcome.changed, true);
  assert.deepEqual(outcome.previous, { image: 'nginx:1.27.3', digest: OLD });
  assert.equal(history.length, 2);
  const [current] = active(history);
  assert.equal(current.image, 'nginx:1.27.4');
  assert.equal(current.digest, null);
  assert.equal(current.triggerType, 'manual');
  assert.equal(current.triggeredById, 'u1');
  assert.equal(releaseLog.length, 1);
  assert.equal(releaseLog[0].imageHistoryId, current.id);
  assert.equal(releaseLog[0].reason, 'image change');
  const target = pickPreviousImage(history, row.image);
  assert.equal(rollbackImageFor(target!), `nginx:1.27.3@${OLD}`);
});

test('an active entry that never learned its digest is filled instead of duplicated', async () => {
  const row = deployment();
  const { db, releases, history, pods } = fakeDb([row]);
  await db.imageHistory.create({
    data: { deploymentId: 'd1', image: 'nginx:1.27.3', tag: '1.27.3', isActive: true }
  });
  pods.set('d1', { digests: [OLD] });
  await changeImage(
    db,
    releases,
    {
      deploymentId: 'd1',
      image: 'nginx:1.28',
      triggerType: 'manual',
      triggeredById: null,
      reason: 'x'
    },
    setImage(db, 'd1', 'nginx:1.28')
  );
  assert.equal(history.length, 2);
  assert.deepEqual(
    history.map((h) => [h.image, h.digest, h.isActive]),
    [
      ['nginx:1.27.3', OLD, false],
      ['nginx:1.28', null, true]
    ]
  );
});

test('the replaced image is still recorded when its digest is unknown', async () => {
  const row = deployment();
  const { db, releases, history } = fakeDb([row]);
  await changeImage(
    db,
    releases,
    {
      deploymentId: 'd1',
      image: 'nginx:1.28',
      triggerType: 'manual',
      triggeredById: null,
      reason: 'x'
    },
    setImage(db, 'd1', 'nginx:1.28')
  );
  const target = pickPreviousImage(history, 'nginx:1.28');
  assert.equal(target?.image, 'nginx:1.27.3');
  assert.equal(target?.digest, null);
});

test('a rollout in progress is not trusted for the replaced digest', async () => {
  const row = deployment();
  const { db, releases, history, pods } = fakeDb([row]);
  pods.set('d1', { digests: [OLD, NEW], rollingOut: true });
  await changeImage(
    db,
    releases,
    {
      deploymentId: 'd1',
      image: 'nginx:1.28',
      triggerType: 'manual',
      triggeredById: null,
      reason: 'x'
    },
    setImage(db, 'd1', 'nginx:1.28')
  );
  assert.equal(history.find((h) => !h.isActive)?.digest, null);
});

test('changing to the same image adds no history and no release', async () => {
  const row = deployment();
  const { db, releases, history, pods, releaseLog } = fakeDb([row]);
  await db.imageHistory.create({
    data: { deploymentId: 'd1', image: 'nginx:1.27.3', tag: '1.27.3', isActive: true }
  });
  pods.set('d1', { digests: [OLD] });
  let applied = 0;
  const outcome = await changeImage(
    db,
    releases,
    {
      deploymentId: 'd1',
      image: 'nginx:1.27.3',
      triggerType: 'manual',
      triggeredById: null,
      reason: 'x'
    },
    async () => {
      applied++;
    }
  );
  assert.equal(applied, 1);
  assert.equal(outcome.changed, false);
  assert.equal(outcome.historyId, history[0].id);
  assert.equal(history.length, 1);
  assert.equal(history[0].digest, OLD);
  assert.equal(releaseLog.length, 0);
});

test('the same image on an app with no history becomes its active entry', async () => {
  const row = deployment();
  const { db, releases, history, releaseLog } = fakeDb([row]);
  await changeImage(
    db,
    releases,
    {
      deploymentId: 'd1',
      image: 'nginx:1.27.3',
      triggerType: 'manual',
      triggeredById: null,
      reason: 'x'
    },
    async () => undefined
  );
  assert.deepEqual(
    history.map((h) => [h.image, h.isActive]),
    [['nginx:1.27.3', true]]
  );
  assert.equal(releaseLog.length, 0);
});

test('an image pinned by digest records that digest straight away', async () => {
  const row = deployment();
  const { db, releases, history } = fakeDb([row]);
  const pinned = `nginx:1.28@${NEW}`;
  await changeImage(
    db,
    releases,
    { deploymentId: 'd1', image: pinned, triggerType: 'manual', triggeredById: null, reason: 'x' },
    setImage(db, 'd1', pinned)
  );
  const [current] = active(history);
  assert.equal(current.image, pinned);
  assert.equal(current.digest, NEW);
  assert.equal(current.tag, '1.28');
  await changeImage(
    db,
    releases,
    {
      deploymentId: 'd1',
      image: 'nginx:1.29',
      triggerType: 'manual',
      triggeredById: null,
      reason: 'x'
    },
    setImage(db, 'd1', 'nginx:1.29')
  );
  assert.equal(history.length, 3);
  assert.equal(rollbackImageFor(pickPreviousImage(history, 'nginx:1.29')!), pinned);
});

test('a change after a rollback treats the pinned rollback ref as the active entry', () => {
  const plan = planImageHistory(
    { id: 'h1', image: 'nginx:latest', digest: OLD },
    { image: `nginx:latest@${OLD}`, digest: null },
    { image: 'nginx:1.28', digest: null }
  );
  assert.deepEqual(plan, {
    changed: true,
    fill: null,
    baseline: null,
    entry: { image: 'nginx:1.28', digest: null }
  });
});

test('unpinning a rolled back digest is a change, not the same image', () => {
  const plan = planImageHistory(
    { id: 'h1', image: 'nginx:latest', digest: OLD },
    { image: `nginx:latest@${OLD}`, digest: null },
    { image: 'nginx:latest', digest: null }
  );
  assert.equal(plan.changed, true);
  assert.deepEqual(plan.entry, { image: 'nginx:latest', digest: null });
});

test('a same-tag update with no known running digest skips a baseline it could not roll back to', () => {
  const plan = planImageHistory(
    null,
    { image: 'n8nio/n8n:latest', digest: null },
    { image: 'n8nio/n8n:latest', digest: NEW }
  );
  assert.equal(plan.changed, false);
  assert.equal(plan.baseline, null);
  assert.deepEqual(plan.entry, { image: 'n8nio/n8n:latest', digest: NEW });
});

test('concurrent changes run one at a time and the last one stays active', async () => {
  const row = deployment();
  const { db, releases, history } = fakeDb([row]);
  const seen: (string | null)[] = [];
  let unblock!: () => void;
  const gate = new Promise<void>((resolve) => {
    unblock = resolve;
  });
  const first = changeImage(
    db,
    releases,
    {
      deploymentId: 'd1',
      image: 'nginx:b',
      triggerType: 'manual',
      triggeredById: null,
      reason: 'x'
    },
    async (previous) => {
      seen.push(previous.image);
      await gate;
      await setImage(db, 'd1', 'nginx:b')();
    }
  );
  const second = changeImage(
    db,
    releases,
    {
      deploymentId: 'd1',
      image: 'nginx:c',
      triggerType: 'manual',
      triggeredById: null,
      reason: 'x'
    },
    async (previous) => {
      seen.push(previous.image);
      await setImage(db, 'd1', 'nginx:c')();
    }
  );
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(seen, ['nginx:1.27.3']);
  unblock();
  await Promise.all([first, second]);
  assert.deepEqual(seen, ['nginx:1.27.3', 'nginx:b']);
  assert.equal(row.image, 'nginx:c');
  assert.deepEqual(
    active(history).map((h) => h.image),
    ['nginx:c']
  );
  assert.deepEqual(
    history.map((h) => h.image),
    ['nginx:1.27.3', 'nginx:b', 'nginx:c']
  );
});

test('a change that fails to apply records nothing', async () => {
  const row = deployment();
  const { db, releases, history, releaseLog } = fakeDb([row]);
  await assert.rejects(
    changeImage(
      db,
      releases,
      {
        deploymentId: 'd1',
        image: 'nginx:b',
        triggerType: 'manual',
        triggeredById: null,
        reason: 'x'
      },
      async () => {
        throw new Error('apiserver said no');
      }
    ),
    /apiserver said no/
  );
  assert.equal(history.length, 0);
  assert.equal(releaseLog.length, 0);
});

test('a change that applied still succeeds when its history cannot be written', async () => {
  const row = deployment();
  const { db, releases, releaseLog } = fakeDb([row]);
  db.failHistory(true);
  const outcome = await changeImage(
    db,
    releases,
    {
      deploymentId: 'd1',
      image: 'nginx:b',
      triggerType: 'manual',
      triggeredById: null,
      reason: 'x'
    },
    setImage(db, 'd1', 'nginx:b')
  );
  assert.equal(outcome.changed, true);
  assert.equal(outcome.historyId, null);
  assert.equal(row.image, 'nginx:b');
  assert.equal(releaseLog.length, 1);
  assert.equal(releaseLog[0].imageHistoryId, null);
});

test('the sweep teaches a manual entry its digest once the pods settle, even on a pinned tag', async () => {
  const row = deployment({ image: 'nginx:1.28' });
  const source = deployment({ id: 'd2', name: 'api', image: 'reg/api:1', githubRepo: 'a/b' });
  const { db, history, pods } = fakeDb([row, source]);
  await db.imageHistory.create({
    data: { deploymentId: 'd1', image: 'nginx:1.28', tag: '1.28', isActive: true }
  });
  await db.imageHistory.create({
    data: { deploymentId: 'd2', image: 'reg/api:1', tag: '1', isActive: true }
  });
  const now = history[0].createdAt.getTime() + 60_000;
  pods.set('d1', { digests: [NEW], rollingOut: true });
  pods.set('d2', { digests: [NEW] });
  assert.equal(await fillActiveDigests(db, now), 0);
  pods.set('d1', { digests: [NEW] });
  assert.equal(await fillActiveDigests(db, now), 1);
  assert.equal(history[0].digest, NEW);
  assert.equal(history[1].digest, null);
});

test('the sweep leaves entries older than its window alone', async () => {
  const row = deployment({ image: 'nginx:1.28' });
  const { db, history, pods } = fakeDb([row]);
  await db.imageHistory.create({
    data: { deploymentId: 'd1', image: 'nginx:1.28', tag: '1.28', isActive: true }
  });
  pods.set('d1', { digests: [NEW] });
  const later = history[0].createdAt.getTime() + DIGEST_FILL_WINDOW_MS + 1;
  assert.equal(await fillActiveDigests(db, later), 0);
});

function deploymentsService(row: Row) {
  const { db, releases, history, pods, releaseLog } = fakeDb([row]);
  const audits: any[] = [];
  const patches: string[] = [];
  const policies: string[] = [];
  const svc = Object.create(DeploymentsService.prototype) as any;
  Object.assign(svc, {
    prisma: db,
    releases,
    authz: { requireProjectEdit: async () => undefined },
    quotasService: { prepareRollout: async () => undefined },
    registryCredentials: { applyToDeployment: async () => undefined },
    k8sWorkload: {
      updateDeploymentImage: async (_name: string, _ns: string, image: string) => {
        patches.push(image);
        row.image = image;
      },
      updateDeploymentPullPolicy: async (_name: string, _ns: string, policy: string) => {
        policies.push(policy);
      }
    },
    auditDeploymentChange: (_d: unknown, action: string, _u: unknown, meta: unknown) =>
      audits.push({ action, meta })
  });
  return { svc, history, pods, releaseLog, audits, patches, policies };
}

test('the dashboard image change goes through the shared history path', async () => {
  const row = deployment();
  const { svc, history, pods, releaseLog, audits, patches, policies } = deploymentsService(row);
  pods.set('d1', { digests: [OLD] });
  await svc.updateDeploymentImage('d1', ' nginx:latest ', 'u1');
  assert.deepEqual(patches, ['nginx:latest']);
  assert.deepEqual(policies, ['Always']);
  assert.deepEqual(
    history.map((h) => [h.image, h.digest, h.isActive, h.triggerType]),
    [
      ['nginx:1.27.3', OLD, false, null],
      ['nginx:latest', null, true, 'manual']
    ]
  );
  assert.equal(releaseLog.length, 1);
  assert.equal(releaseLog[0].createdById, 'u1');
  assert.deepEqual(audits, [
    { action: 'deployment.image.updated', meta: { image: ['nginx:1.27.3', 'nginx:latest'] } }
  ]);
});

test('a new entry sorts after the one it replaces even when the clock runs behind', async () => {
  const row = deployment();
  const { db, releases, history } = fakeDb([row]);
  await changeImage(
    db,
    releases,
    {
      deploymentId: 'd1',
      image: 'nginx:1.28',
      triggerType: 'manual',
      triggeredById: null,
      reason: 'x'
    },
    setImage(db, 'd1', 'nginx:1.28')
  );
  const skew = 60 * 60 * 1000;
  for (const entry of history) entry.createdAt = new Date(entry.createdAt.getTime() + skew);
  const ahead = Math.max(...history.map((entry) => entry.createdAt.getTime()));
  await changeImage(
    db,
    releases,
    {
      deploymentId: 'd1',
      image: 'nginx:1.29',
      triggerType: 'manual',
      triggeredById: null,
      reason: 'x'
    },
    setImage(db, 'd1', 'nginx:1.29')
  );
  const [current] = active(history);
  assert.equal(current.image, 'nginx:1.29');
  assert.ok(current.createdAt.getTime() > ahead);
  assert.equal(pickPreviousImage(history, 'nginx:1.29')?.image, 'nginx:1.28');
});
