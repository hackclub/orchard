import 'reflect-metadata';
import test from 'node:test';
import assert from 'node:assert/strict';

process.env.SECRETS_ENCRYPTION_KEY = 'env-transfer-test-key';

import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { AuthorizationService } from '../src/auth/authorization.service';
import { SecretCryptoService } from '../src/crypto/secret-crypto.service';
import { DeploymentsService } from '../src/projects/deployments.service';
import { EnvTransferService } from '../src/projects/env-transfer.service';
import { ProjectAccessService } from '../src/projects/project-access.service';

const crypto = new SecretCryptoService();

type OrgRole = 'owner' | 'admin' | 'member' | 'guest';
type Env = [key: string, value: string, secret?: boolean][];

interface World {
  orgRole?: OrgRole;
  extraRoles?: string[];
  projectRoles?: Record<string, string>;
  source?: Env;
  target?: Env;
  shared?: Record<string, Env>;
  bindings?: Record<string, { fields: Record<string, string>; secretFields?: string[] }>;
}

const DEPLOYMENTS = [
  { id: 'source', name: 'old-web', projectId: 'p1', environmentId: 'e1', org: 'org' },
  { id: 'target', name: 'web', projectId: 'p2', environmentId: 'e2', org: 'org' },
  { id: 'foreign', name: 'theirs', projectId: 'p3', environmentId: 'e3', org: 'other' }
];

function world(opts: World = {}) {
  const env = new Map<string, { key: string; value: string; secret: boolean }[]>();
  const store = (id: string, vars: Env = []) =>
    env.set(
      id,
      vars.map(([key, value, secret = false]) => ({
        key,
        value: crypto.encryptIfSecret(value, secret),
        secret
      }))
    );
  store('source', opts.source ?? [['TOKEN', 'fake-token', true]]);
  store('target', opts.target);
  store('foreign', [['TOKEN', 'fake-foreign', true]]);

  const audits: any[] = [];
  const queued: any[] = [];
  const row = (id: string) => {
    const d = DEPLOYMENTS.find((entry) => entry.id === id);
    return d ? { ...d, project: { id: d.projectId, organizationId: d.org } } : null;
  };
  const deploymentEnvVar = {
    findMany: async ({ where }: any) => env.get(where.deploymentId) ?? [],
    deleteMany: async ({ where }: any) => env.set(where.deploymentId, []),
    createMany: async ({ data }: any) =>
      env.set(
        data[0].deploymentId,
        data.map(({ key, value, secret }: any) => ({ key, value, secret }))
      )
  };
  const deployment = { findUnique: async ({ where }: any) => row(where.id) };
  const prisma: any = {
    user: { findUnique: async () => ({ isSuperAdmin: false }) },
    organizationMember: {
      findFirst: async ({ where }: any) =>
        where.organizationId === 'org'
          ? {
              role: opts.orgRole ?? 'owner',
              extraRoles: (opts.extraRoles ?? []).map((role) => ({ role }))
            }
          : null
    },
    projectMember: {
      findFirst: async ({ where }: any) => {
        const name = opts.projectRoles?.[where.projectId];
        return name ? { role: { name } } : null;
      }
    },
    orgSsoSettings: { findFirst: async () => null },
    environmentSharedVar: {
      findMany: async ({ where }: any) =>
        (opts.shared?.[where.environmentId] ?? []).map(([key, value, secret = false]) => ({
          key,
          value: crypto.encryptIfSecret(value, secret),
          secret
        }))
    },
    deployment,
    deploymentEnvVar,
    $transaction: async (fn: any) => fn({ deployment, deploymentEnvVar })
  };
  const audit: any = { log: async (entry: unknown) => audits.push(entry) };
  const bindings: any = {
    valuesFor: async () => opts.bindings ?? {},
    pruneUnreferenced: async () => []
  };
  const access = Object.create(ProjectAccessService.prototype);
  Object.assign(access, {
    prisma,
    usersService: { findOrCreateByClerkId: async () => ({ id: 'u1', email: 'u@example.com' }) },
    authz: new AuthorizationService(prisma, {} as any)
  });
  const deployments = Object.create(DeploymentsService.prototype);
  Object.assign(deployments, {
    prisma,
    crypto,
    audit,
    resourceBindings: bindings,
    applyPipelineEnabled: () => true,
    applyQueue: { enqueue: async (op: unknown) => queued.push(op) },
    addInternalUrlsToDeployment: async (d: unknown) => d
  });
  return {
    transfer: new EnvTransferService(prisma, access, deployments, bindings, audit),
    audits,
    queued,
    raw: (id: string) => env.get(id)!,
    plain: (id: string) =>
      Object.fromEntries(env.get(id)!.map((v) => [v.key, crypto.maybeDecrypt(v).value])),
    secrets: (id: string) =>
      env
        .get(id)!
        .filter((v) => v.secret)
        .map((v) => v.key)
        .sort()
  };
}

const from = (sourceDeploymentId: string, overwrite?: boolean) => ({
  sourceDeploymentId,
  overwrite
});

test('a copy carries values and the secret flag, and answers with key names only', async () => {
  const w = world({
    source: [
      ['API_TOKEN', 'fake-token', true],
      ['LOG_LEVEL', 'debug']
    ],
    target: [['PORT', '3000']]
  });
  const out = await w.transfer.copy('target', from('source'), 'clerk');
  assert.deepEqual(out, {
    sourceDeploymentId: 'source',
    targetDeploymentId: 'target',
    added: ['API_TOKEN', 'LOG_LEVEL'],
    overwritten: [],
    skippedExisting: [],
    skippedUnconnected: [],
    missingShared: []
  });
  assert.deepEqual(w.plain('target'), {
    PORT: '3000',
    API_TOKEN: 'fake-token',
    LOG_LEVEL: 'debug'
  });
  assert.deepEqual(w.secrets('target'), ['API_TOKEN']);
  assert.ok(!JSON.stringify(w.raw('target')).includes('fake-token'), 'stored encrypted');
  assert.equal(w.queued.length, 1);
  assert.ok(!JSON.stringify(w.audits).includes('fake-token'));
  assert.deepEqual(
    w.audits.map((a) => [a.action, a.targetId]),
    [
      ['deployment.env.updated', 'target'],
      ['deployment.env.copied', 'source']
    ]
  );
  assert.deepEqual(w.audits[1].metadata, { copiedTo: 'target', keys: 'API_TOKEN,LOG_LEVEL' });
});

test('keys the target already has are left alone unless overwrite is set', async () => {
  const vars: World = {
    source: [
      ['PLAIN', 'from-source'],
      ['EMPTY', '', true],
      ['TOKEN', 'fake-new', true]
    ],
    target: [
      ['PLAIN', 'fake-sealed', true],
      ['EMPTY', 'fake-old', true],
      ['TOKEN', 'visible']
    ]
  };
  const kept = world(vars);
  const skipped = await kept.transfer.copy('target', from('source'), 'clerk');
  assert.deepEqual(skipped.skippedExisting, ['EMPTY', 'PLAIN', 'TOKEN']);
  assert.deepEqual(kept.plain('target'), {
    PLAIN: 'fake-sealed',
    EMPTY: 'fake-old',
    TOKEN: 'visible'
  });
  assert.equal(kept.queued.length, 0, 'nothing changed, so nothing restarts');
  assert.deepEqual(kept.audits, []);

  const replaced = world(vars);
  const out = await replaced.transfer.copy('target', from('source', true), 'clerk');
  assert.deepEqual(out.overwritten, ['EMPTY', 'PLAIN', 'TOKEN']);
  assert.deepEqual(replaced.plain('target'), {
    PLAIN: 'from-source',
    EMPTY: '',
    TOKEN: 'fake-new'
  });
  assert.deepEqual(replaced.secrets('target'), ['EMPTY', 'PLAIN', 'TOKEN'], 'sealed stays sealed');
});

test('references are copied as references, and ones the target cannot resolve are reported', async () => {
  const source: Env = [
    ['DATABASE_URL', '${{resource.db.connection_string}}'],
    ['CACHE_URL', '${{resource.cache.url}}'],
    ['REGION', '${{shared.REGION}}'],
    ['BUCKET', '${{shared.BUCKET}}']
  ];
  const w = world({
    source,
    shared: { e1: [['BUCKET', 'b']], e2: [['REGION', 'r']] },
    bindings: { db: { fields: { connection_string: 'postgresql://fake' } } }
  });
  const out = await w.transfer.copy('target', from('source'), 'clerk');
  assert.deepEqual(out.added, ['BUCKET', 'DATABASE_URL', 'REGION']);
  assert.deepEqual(out.skippedUnconnected, ['CACHE_URL']);
  assert.deepEqual(out.missingShared, ['BUCKET']);
  assert.equal(w.plain('target').DATABASE_URL, '${{resource.db.connection_string}}');
});

test('copying needs an org owner or admin on the source and edit on the target', async () => {
  const both = (role: string) => ({ p1: role, p2: role });
  const cases: [string, World, 'yes' | typeof ForbiddenException | typeof NotFoundException][] = [
    ['owner', { orgRole: 'owner' }, 'yes'],
    ['admin', { orgRole: 'admin' }, 'yes'],
    ['project admin', { orgRole: 'member', projectRoles: both('admin') }, ForbiddenException],
    ['project member', { orgRole: 'member', projectRoles: both('member') }, ForbiddenException],
    ['project viewer', { orgRole: 'member', projectRoles: both('viewer') }, ForbiddenException],
    [
      'security manager',
      { orgRole: 'member', extraRoles: ['security_manager'], projectRoles: { p2: 'admin' } },
      ForbiddenException
    ],
    [
      'editor of the target only',
      { orgRole: 'member', projectRoles: { p2: 'admin' } },
      NotFoundException
    ],
    ['org member', { orgRole: 'member' }, NotFoundException]
  ];
  for (const [who, opts, want] of cases) {
    const w = world(opts);
    const run = w.transfer.copy('target', from('source'), 'clerk');
    if (want === 'yes') {
      await run;
      assert.deepEqual(w.plain('target'), { TOKEN: 'fake-token' }, who);
    } else {
      await assert.rejects(run, want, who);
      assert.deepEqual(w.raw('target'), [], who);
      assert.deepEqual(w.audits, [], who);
    }
  }
});

test("another org's deployment looks like an unknown one, on either side", async () => {
  const w = world();
  for (const id of ['foreign', 'missing']) {
    const denied = { name: 'NotFoundException', message: `Deployment ${id} not found` };
    await assert.rejects(w.transfer.copy('target', from(id), 'clerk'), denied);
    await assert.rejects(w.transfer.copy(id, from('source'), 'clerk'), denied);
    await assert.rejects(w.transfer.copy(id, {}, 'clerk'), denied, 'access before validation');
  }
});

test('a copy onto itself or without a source is refused', async () => {
  const w = world();
  await assert.rejects(w.transfer.copy('source', from('source'), 'clerk'), BadRequestException);
  await assert.rejects(w.transfer.copy('target', {}, 'clerk'), BadRequestException);
});

test('an export returns what the app runs with and is audited by key name', async () => {
  const w = world({
    source: [
      ['TOKEN', 'fake-token', true],
      ['DATABASE_URL', '${{resource.db.connection_string}}'],
      ['LOG_LEVEL', 'debug']
    ],
    bindings: {
      db: {
        fields: { connection_string: 'postgresql://app:fake-pw@db/app' },
        secretFields: ['connection_string']
      }
    }
  });
  assert.deepEqual(await w.transfer.export('source', 'clerk'), {
    deploymentId: 'source',
    env: [
      { key: 'DATABASE_URL', value: 'postgresql://app:fake-pw@db/app', secret: true },
      { key: 'LOG_LEVEL', value: 'debug', secret: false },
      { key: 'TOKEN', value: 'fake-token', secret: true }
    ]
  });
  assert.deepEqual(
    w.audits.map((a) => [a.action, a.targetId, a.actorUserId, a.metadata]),
    [['deployment.env.exported', 'source', 'u1', { keys: 'DATABASE_URL,LOG_LEVEL,TOKEN' }]]
  );
  assert.ok(!JSON.stringify(w.audits).includes('fake-'));
});

test('only an org owner or admin can export', async () => {
  for (const orgRole of ['owner', 'admin'] as const) {
    assert.equal((await world({ orgRole }).transfer.export('source', 'clerk')).env.length, 1);
  }
  for (const role of ['admin', 'member', 'viewer']) {
    const w = world({ orgRole: 'member', projectRoles: { p1: role } });
    await assert.rejects(w.transfer.export('source', 'clerk'), ForbiddenException, role);
    assert.deepEqual(w.audits, [], role);
  }
  await assert.rejects(world().transfer.export('foreign', 'clerk'), {
    name: 'NotFoundException',
    message: 'Deployment foreign not found'
  });
});

test('an export with a broken reference fails by name and is not recorded', async () => {
  const w = world({ source: [['DATABASE_URL', '${{resource.gone.url}}']] });
  await assert.rejects(w.transfer.export('source', 'clerk'), BadRequestException);
  assert.deepEqual(w.audits, []);
});
