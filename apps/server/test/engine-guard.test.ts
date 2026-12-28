import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FULL_VERIFY_INTERVAL_MS,
  GuardConsumer,
  GUARD_AUDIT_ACTION,
  GUARD_REASON,
  ROLLOUT_DEFER_ALERT_MS
} from '../src/engine/consumers/guard.consumer';
import { GuardManifest, specDrift } from '../src/engine/guard/compare';
import { policyConfigFingerprint } from '../src/engine/guard/fingerprint';
import { GuardCluster, GuardKey, LiveRead } from '../src/engine/guard/cluster';
import { PrismaGuardDesired } from '../src/engine/guard/desired';
import { RestoreLimiter } from '../src/engine/guard/restore-limiter';
import { buildEngineShards } from '../src/engine/shards';
import {
  CILIUM_DENY_POLICY,
  CNPG_POSTGRES_PORT,
  DATABASE_CLIENT_LABEL,
  DATABASE_PLATFORM_POLICY,
  TENANT_DENY_POLICY,
  basicAuthEnvoyConfig,
  ciliumDenyPolicy,
  databasePlatformPolicy,
  publicDeploymentPolicy,
  tenantDenyPolicy
} from '../src/kubernetes/security-policies';

const SCOPE = { projectId: 'p1', organizationId: 'o1' };

class FakeCluster implements GuardCluster {
  objects = new Map<string, GuardManifest>();

  writes: { op: 'create' | 'replace'; key: GuardKey; manifest: GuardManifest }[] = [];

  terminating = new Set<string>();

  secrets = new Map<string, string>();

  normalise: (m: GuardManifest) => GuardManifest = (m) => m;

  private id(key: GuardKey) {
    return `${key.kind}/${key.namespace}/${key.name}`;
  }

  put(key: GuardKey, manifest: GuardManifest) {
    this.objects.set(this.id(key), structuredClone(manifest));
  }

  async read(key: GuardKey): Promise<LiveRead> {
    const obj = this.objects.get(this.id(key));
    return obj ? { state: 'present', obj: structuredClone(obj) } : { state: 'absent' };
  }

  async namespaceActive(namespace: string) {
    return !this.terminating.has(namespace);
  }

  async create(key: GuardKey, manifest: GuardManifest) {
    this.writes.push({ op: 'create', key, manifest });
    const stored = this.normalise(structuredClone(manifest));
    this.put(key, stored);
    return structuredClone(stored);
  }

  async replace(key: GuardKey, manifest: GuardManifest) {
    this.writes.push({ op: 'replace', key, manifest });
    const stored = this.normalise(structuredClone(manifest));
    this.put(key, stored);
    return structuredClone(stored);
  }

  async deploymentLabels() {
    return null;
  }

  async secretValue(namespace: string, name: string) {
    return this.secrets.get(`${namespace}/${name}`) ?? null;
  }
}

function build(want: (key: GuardKey) => GuardManifest | null, expected: GuardKey[] = []) {
  const audits: any[] = [];
  const cluster = new FakeCluster();
  const consumer = new GuardConsumer(
    {} as any,
    {} as any,
    {
      log: async (entry: any) => {
        audits.push(entry);
      }
    } as any
  );
  let clock = 1_000_000;
  const c = consumer as any;
  c.cluster = cluster;
  c.desired = {
    desired: async (key: GuardKey) => {
      const manifest = want(key);
      return manifest ? { manifest, scope: SCOPE } : null;
    },
    expected: async () => expected
  };
  c.now = () => clock;
  c.limiter = new RestoreLimiter(undefined, () => clock);
  return {
    consumer,
    cluster,
    audits,
    advance: (ms: number) => {
      clock += ms;
    }
  };
}

const DENY: GuardKey = { kind: 'NetworkPolicy', namespace: 'acme', name: 'default-deny-all' };
const deny = () => tenantDenyPolicy('acme', { ingressNamespaces: ['network', 'orchard'] });
const wantDeny = (key: GuardKey) => (key.name === 'default-deny-all' ? deny() : null);

function opened(): GuardManifest {
  const obj = deny() as GuardManifest;
  obj.spec.ingress = [{}];
  obj.metadata!.resourceVersion = '42';
  return obj;
}

test('a deleted default-deny is restored at once and audited', async () => {
  const { consumer, cluster, audits } = build(wantDeny);
  await consumer.onEvent('NetworkPolicy', 'delete', deny() as any);
  assert.equal(cluster.writes.length, 1);
  assert.equal(cluster.writes[0].op, 'create');
  assert.equal(audits.length, 1);
  assert.equal(audits[0].action, GUARD_AUDIT_ACTION);
  assert.equal(audits[0].actorUserId, undefined);
  assert.equal(audits[0].organizationId, 'o1');
  assert.equal(audits[0].metadata.change, 'deleted');
  assert.equal(audits[0].metadata.reason, GUARD_REASON);
  assert.equal(audits[0].metadata.kind, 'NetworkPolicy');
  consumer.onModuleDestroy();
});

test('an edited policy is put back with optimistic concurrency', async () => {
  const { consumer, cluster, audits, advance } = build(wantDeny);
  cluster.put(DENY, opened());
  await assert.rejects(consumer.onEvent('NetworkPolicy', 'update', opened() as any));
  advance(11_000);
  await consumer.onEvent('NetworkPolicy', 'update', opened() as any);
  assert.equal(cluster.writes.length, 1);
  assert.equal(cluster.writes[0].op, 'replace');
  assert.equal(cluster.writes[0].manifest.metadata?.resourceVersion, '42');
  assert.deepEqual(audits[0].metadata.changed, ['spec.ingress']);
  assert.equal(audits[0].metadata.change, 'modified');
  consumer.onModuleDestroy();
});

test('a policy that matches, in any order, is left alone', async () => {
  const { consumer, cluster, audits } = build(wantDeny);
  const live = deny() as GuardManifest;
  live.spec.egress = [...live.spec.egress].reverse();
  live.spec.egress[0].ports = [{ port: 9000 }];
  await consumer.onEvent('NetworkPolicy', 'update', live as any);
  assert.equal(cluster.writes.length, 0);
  assert.equal(audits.length, 0);
});

test('nothing is restored once orchard no longer wants the object', async () => {
  const { consumer, cluster, audits, advance } = build(() => null);
  await consumer.onEvent('NetworkPolicy', 'delete', deny() as any);
  advance(60_000);
  await consumer.onEvent('NetworkPolicy', 'delete', deny() as any);
  assert.equal(cluster.writes.length, 0);
  assert.equal(audits.length, 0);
});

test('a namespace being torn down is not refilled', async () => {
  const { consumer, cluster, advance } = build(wantDeny);
  cluster.terminating.add('acme');
  await consumer.onEvent('NetworkPolicy', 'delete', deny() as any);
  advance(60_000);
  await consumer.onEvent('NetworkPolicy', 'delete', deny() as any);
  assert.equal(cluster.writes.length, 0);
});

test('an object fixed during the settle window is not rewritten', async () => {
  const { consumer, cluster, audits, advance } = build(wantDeny);
  cluster.put(DENY, opened());
  await assert.rejects(consumer.onEvent('NetworkPolicy', 'update', opened() as any));
  cluster.put(DENY, deny());
  advance(11_000);
  await consumer.onEvent('NetworkPolicy', 'delete', deny() as any);
  assert.equal(cluster.writes.length, 0);
  assert.equal(audits.length, 0);
  consumer.onModuleDestroy();
});

test('a missing label is put back quietly', async () => {
  const { consumer, cluster, audits, advance } = build(wantDeny);
  const live = deny() as GuardManifest;
  live.metadata!.labels = { 'orchard.my/managed': 'true' };
  cluster.put(DENY, live);
  await assert.rejects(consumer.onEvent('NetworkPolicy', 'update', live as any));
  advance(11_000);
  await consumer.onEvent('NetworkPolicy', 'update', live as any);
  assert.equal(cluster.writes.length, 1);
  assert.equal(audits.length, 0);
  consumer.onModuleDestroy();
});

test('a fight with another writer backs off instead of hot-looping', async () => {
  const { consumer, cluster, audits, advance } = build(wantDeny);
  let restores = 0;
  for (let i = 0; i < 12; i++) {
    cluster.put(DENY, opened());
    advance(11_000);
    const before = cluster.writes.length;
    await consumer.onEvent('NetworkPolicy', 'update', opened() as any).catch(() => {});
    if (cluster.writes.length > before) restores += 1;
  }
  assert.ok(restores >= 3, `restored ${restores} times`);
  assert.ok(restores <= 5, `restored ${restores} times in 132s`);
  assert.equal(audits.length, restores);
  consumer.onModuleDestroy();
});

test('an apiserver that stores the spec in its own shape is accepted after one restore', async () => {
  const { consumer, cluster, audits, advance } = build(wantDeny);
  cluster.normalise = (m) => {
    m.spec.extraDefault = true;
    return m;
  };
  await consumer.onEvent('NetworkPolicy', 'delete', deny() as any);
  assert.equal(cluster.writes.length, 1);
  const stored = (await cluster.read(DENY)) as any;
  advance(60_000);
  await consumer.onEvent('NetworkPolicy', 'update', stored.obj);
  assert.equal(cluster.writes.length, 1);
  assert.equal(audits.length, 1);
  consumer.onModuleDestroy();
});

test('the sweep restores an expected policy the watch never saw', async () => {
  const { consumer, cluster, advance } = build(wantDeny, [DENY]);
  await consumer.sweep('NetworkPolicy', []);
  advance(11_000);
  await consumer.sweep('NetworkPolicy', []);
  assert.equal(cluster.writes.length, 1);
  await consumer.sweep('NetworkPolicy', [
    { namespace: 'acme', name: 'default-deny-all', refs: {} }
  ]);
  assert.equal(cluster.writes.length, 1);
  consumer.onModuleDestroy();
});

test('a policy left in the shape an older server wrote is updated on the first check', async () => {
  const key: GuardKey = {
    kind: 'NetworkPolicy',
    namespace: 'acme',
    name: DATABASE_PLATFORM_POLICY
  };
  const apiserver = {
    ips: ['10.43.0.1', '203.0.113.10'],
    ports: [443, 6443],
    backendPorts: [6443]
  };
  const current = () =>
    databasePlatformPolicy('acme', {
      storage: null,
      apiserver,
      operatorNamespace: 'cnpg-system'
    }) as GuardManifest;
  const { consumer, cluster } = build(
    (k) => (k.name === DATABASE_PLATFORM_POLICY ? current() : null),
    [key]
  );
  (consumer as any).clusterAddresses = async () => ['203.0.113.10/32'];
  const older = databasePlatformPolicy('acme', { storage: null }) as GuardManifest;
  older.metadata!.resourceVersion = '7';
  cluster.put(key, older);

  await consumer.checkTenantPolicies();

  assert.equal(cluster.writes.length, 1);
  assert.equal(cluster.writes[0].op, 'replace');
  const live = (await cluster.read(key)) as { state: 'present'; obj: GuardManifest };
  assert.deepEqual(live.obj.spec.policyTypes, ['Ingress', 'Egress']);
  const toApiserver = live.obj.spec.egress.find((rule: any) =>
    rule.to?.some((peer: any) => peer.ipBlock?.cidr === '203.0.113.10/32')
  );
  assert.ok(toApiserver, 'the database pods can reach the API server again');
  assert.ok(toApiserver.ports.some((p: any) => p.port === 6443));

  await consumer.checkTenantPolicies();
  assert.equal(cluster.writes.length, 1);
  consumer.onModuleDestroy();
});

test('the restore limiter allows a burst, then doubles the wait up to the cap', () => {
  let now = 0;
  const limiter = new RestoreLimiter(
    { minIntervalMs: 30_000, burst: 3, windowMs: 3_600_000, maxBackoffMs: 120_000 },
    () => now
  );
  assert.equal(limiter.check('k').allowed, true);
  limiter.record('k');
  assert.equal(limiter.check('k').allowed, false);
  now += 30_000;
  limiter.record('k');
  now += 30_000;
  const third = limiter.record('k');
  assert.equal(third.backingOff, true);
  assert.equal(third.nextAllowedAt - now, 60_000);
  now += 60_000;
  assert.equal(limiter.check('k').allowed, true);
  limiter.record('k');
  now += 119_000;
  assert.equal(limiter.check('k').allowed, false);
  now += 1_000;
  assert.equal(limiter.check('k').allowed, true);
  limiter.record('k');
  now += 120_000;
  assert.equal(limiter.check('k').allowed, true);
  now += 4_000_000;
  const fresh = limiter.record('k');
  assert.equal(fresh.backingOff, false);
});

function fakePrisma(opts: {
  ingresses?: any[];
  ports?: { deploymentId: string; targetPort: number; protocol: string }[];
  deployments?: { id: string; name: string; namespace: string }[];
  protectedCount?: number;
}) {
  return {
    project: {
      findFirst: async ({ where }: any) =>
        where.namespace === 'acme' ? { id: 'p1', organizationId: 'o1' } : null,
      findUnique: async () => ({ namespace: 'acme', environments: [{ namespace: 'acme' }] }),
      findMany: async () => [{ namespace: 'acme', environments: [{ namespace: 'acme' }] }]
    },
    environment: { findUnique: async () => null },
    ingress: {
      count: async () => opts.protectedCount ?? 0,
      findMany: async ({ where }: any) =>
        (opts.ingresses ?? []).filter(
          (r) => r.namespace === where.namespace && r.name === where.name
        )
    },
    deployment: {
      findMany: async ({ where }: any) =>
        (opts.deployments ?? []).filter((d) => d.namespace === where.namespace)
    },
    database: { findMany: async () => [], count: async () => 0 },
    servicePort: {
      findMany: async ({ where }: any) =>
        (opts.ports ?? []).filter((p) => p.deploymentId === where.service?.deploymentId)
    }
  } as any;
}

test('desired: default-deny opens to the protection proxy only while the namespace has protected hosts', async () => {
  const previous = process.env.TENANT_INGRESS_NAMESPACES;
  process.env.TENANT_INGRESS_NAMESPACES = 'network';
  try {
    const cluster = new FakeCluster();
    const plain = new PrismaGuardDesired(fakePrisma({}), async () => true, cluster);
    const guarded = new PrismaGuardDesired(
      fakePrisma({ protectedCount: 1 }),
      async () => true,
      cluster
    );
    const a = await plain.desired(DENY, null);
    const b = await guarded.desired(DENY, null);
    const peers = (m: any) =>
      m.spec.ingress[0].from.map(
        (p: any) => p.namespaceSelector.matchLabels['kubernetes.io/metadata.name']
      );
    assert.deepEqual(peers(a!.manifest), ['acme', 'network']);
    assert.deepEqual(peers(b!.manifest), ['acme', 'network', 'orchard']);
    assert.equal(a!.manifest.metadata?.labels?.['app.kubernetes.io/managed-by'], 'orchard');
  } finally {
    if (previous === undefined) delete process.env.TENANT_INGRESS_NAMESPACES;
    else process.env.TENANT_INGRESS_NAMESPACES = previous;
  }
});

test('desired: the database platform policy only opens up without Cilium, and a failed read rewrites nothing', async () => {
  const key: GuardKey = {
    kind: 'NetworkPolicy',
    namespace: 'acme',
    name: 'allow-database-platform'
  };
  const prisma = fakePrisma({});
  prisma.database.count = async () => 1;
  const endpoints = async () => ({ ips: ['10.43.0.1'], ports: [443], backendPorts: [6443] });
  const cluster = new FakeCluster();

  const cilium = await new PrismaGuardDesired(prisma, async () => true, cluster, endpoints).desired(
    key,
    null
  );
  assert.equal(cilium!.manifest.spec.ingress.length, 1);

  const flannel = await new PrismaGuardDesired(
    prisma,
    async () => false,
    cluster,
    endpoints
  ).desired(key, null);
  assert.equal(flannel!.manifest.spec.ingress.length, 2);
  assert.ok(flannel!.manifest.spec.policyTypes.includes('Egress'));

  await assert.rejects(
    new PrismaGuardDesired(
      prisma,
      async () => false,
      cluster,
      async () => {
        throw new Error('apiserver unreachable');
      }
    ).desired(key, null),
    /apiserver unreachable/
  );
});

test('guard restores drift on allow-database-platform when DATABASE_CLIENT_NAMESPACES is set', async () => {
  const previous = process.env.DATABASE_CLIENT_NAMESPACES;
  process.env.DATABASE_CLIENT_NAMESPACES = 'analytics,db-gateway';
  try {
    const key: GuardKey = {
      kind: 'NetworkPolicy',
      namespace: 'acme',
      name: DATABASE_PLATFORM_POLICY
    };
    const prisma = fakePrisma({});
    prisma.database.count = async () => 1;
    const desired = new PrismaGuardDesired(prisma, async () => true, new FakeCluster());
    const expected = await desired.desired(key, null);
    assert.ok(expected);
    const clientRule = expected.manifest.spec.ingress.find((r: any) =>
      r.ports?.some((p: any) => p.port === CNPG_POSTGRES_PORT)
    );
    assert.deepEqual(clientRule, {
      from: [
        {
          namespaceSelector: {
            matchLabels: { 'kubernetes.io/metadata.name': 'analytics' },
            matchExpressions: [
              { key: 'orchard.my/managed', operator: 'DoesNotExist' },
              { key: 'orchard.dev/managed', operator: 'DoesNotExist' }
            ]
          },
          podSelector: { matchLabels: { [DATABASE_CLIENT_LABEL]: 'true' } }
        },
        {
          namespaceSelector: {
            matchLabels: { 'kubernetes.io/metadata.name': 'db-gateway' },
            matchExpressions: [
              { key: 'orchard.my/managed', operator: 'DoesNotExist' },
              { key: 'orchard.dev/managed', operator: 'DoesNotExist' }
            ]
          },
          podSelector: { matchLabels: { [DATABASE_CLIENT_LABEL]: 'true' } }
        }
      ],
      ports: [{ protocol: 'TCP', port: CNPG_POSTGRES_PORT }]
    });

    const { consumer, cluster, audits, advance } = build(
      (k) => (k.name === DATABASE_PLATFORM_POLICY ? expected.manifest : null),
      [key]
    );
    const drifted = databasePlatformPolicy('acme', {
      storage: null,
      clientNamespaces: []
    }) as GuardManifest;
    drifted.metadata!.resourceVersion = '19';
    cluster.put(key, drifted);

    await assert.rejects(consumer.onEvent('NetworkPolicy', 'update', drifted as any));
    advance(11_000);
    await consumer.onEvent('NetworkPolicy', 'update', drifted as any);

    assert.equal(cluster.writes.length, 1);
    assert.equal(cluster.writes[0].op, 'replace');
    assert.equal(cluster.writes[0].manifest.metadata?.resourceVersion, '19');
    assert.deepEqual(audits[0].metadata.changed, ['spec.ingress']);
    const live = (await cluster.read(key)) as { state: 'present'; obj: GuardManifest };
    assert.ok(
      live.obj.spec.ingress.some((r: any) =>
        r.ports?.some((p: any) => p.port === CNPG_POSTGRES_PORT)
      )
    );
    consumer.onModuleDestroy();
  } finally {
    if (previous === undefined) delete process.env.DATABASE_CLIENT_NAMESPACES;
    else process.env.DATABASE_CLIENT_NAMESPACES = previous;
  }
});

test('desired: nothing for a namespace orchard does not own', async () => {
  const desired = new PrismaGuardDesired(fakePrisma({}), async () => true, new FakeCluster());
  assert.equal(await desired.desired({ ...DENY, namespace: 'kube-system' }, null), null);
});

test('desired: a public policy exists only while a port is public', async () => {
  const key: GuardKey = { kind: 'NetworkPolicy', namespace: 'acme', name: 'web-allow-public' };
  const deployments = [{ id: 'd1', name: 'web', namespace: 'acme' }];
  const closed = new PrismaGuardDesired(
    fakePrisma({ deployments }),
    async () => true,
    new FakeCluster()
  );
  assert.equal(await closed.desired(key, null), null);
  const open = new PrismaGuardDesired(
    fakePrisma({
      deployments,
      ports: [{ deploymentId: 'd1', targetPort: 25565, protocol: 'tcp' }]
    }),
    async () => true,
    new FakeCluster()
  );
  const got = await open.desired(key, null);
  assert.deepEqual(
    specDrift(
      'NetworkPolicy',
      got!.manifest.spec,
      publicDeploymentPolicy('acme', 'web', [{ port: 25565, protocol: 'TCP' }]).spec
    ),
    []
  );
});

test('desired: a basic-auth envoy config only while its secret and ingress row exist', async () => {
  const key: GuardKey = { kind: 'CiliumEnvoyConfig', namespace: 'acme', name: 'site-auth' };
  const ingresses = [
    { namespace: 'acme', name: 'site', servicePort: 80, service: { name: 'web', port: 80 } },
    { namespace: 'acme', name: 'site', servicePort: 8080, service: { name: 'api', port: 8080 } }
  ];
  const cluster = new FakeCluster();
  const desired = new PrismaGuardDesired(fakePrisma({ ingresses }), async () => true, cluster);
  assert.equal(await desired.desired(key, null), null);

  cluster.secrets.set('acme/site-basic-auth', 'bob:{SHA}abc=');
  const first = await desired.desired(key, null);
  assert.deepEqual(
    first!.manifest,
    basicAuthEnvoyConfig('acme', 'site', 'bob:{SHA}abc=', 'web', 80)
  );

  const hinted = await desired.desired(key, {
    spec: { services: [{ name: 'api', ports: [8080] }] }
  });
  assert.equal(hinted!.manifest.spec.services[0].name, 'api');

  const elsewhere = await desired.desired(key, {
    spec: { services: [{ name: 'evil', ports: [1] }] }
  });
  assert.equal(elsewhere!.manifest.spec.services[0].name, 'web');

  const noCilium = new PrismaGuardDesired(fakePrisma({ ingresses }), async () => false, cluster);
  assert.equal(await noCilium.desired(key, null), null);
});

test('the guard shard watches cilium kinds only when they can be watched', () => {
  const deps = (cilium: { networkPolicies: boolean; envoyConfigs: boolean }) =>
    ({
      certManager: false,
      cilium,
      guard: {},
      namespaceRefs: async () => ({})
    }) as any;
  const off = buildEngineShards(deps({ networkPolicies: false, envoyConfigs: false })).find(
    (s) => s.name === 'guard'
  )!;
  assert.equal(off.lease, 'orchard-mirror-guard');
  assert.deepEqual(
    off.resources.map((r) => r.kind),
    ['NetworkPolicy']
  );
  assert.equal(off.resources[0].labelSelector, 'app.kubernetes.io/managed-by=orchard');
  const on = buildEngineShards(deps({ networkPolicies: true, envoyConfigs: true })).find(
    (s) => s.name === 'guard'
  )!;
  assert.deepEqual(
    on.resources.map((r) => r.kind),
    ['NetworkPolicy', 'CiliumNetworkPolicy', 'CiliumEnvoyConfig']
  );
  assert.equal(on.resources[2].labelSelector, 'orchard.my/type=basic-auth');
});

test('mixed-config rollout defers full verification until replicas converge while still restoring missing default-deny', async () => {
  const platformKey: GuardKey = {
    kind: 'NetworkPolicy',
    namespace: 'acme',
    name: DATABASE_PLATFORM_POLICY
  };
  const missingDenyKey: GuardKey = {
    kind: 'NetworkPolicy',
    namespace: 'beta',
    name: TENANT_DENY_POLICY
  };
  const desiredPlatform = () =>
    databasePlatformPolicy('acme', {
      storage: null,
      clientNamespaces: ['analytics']
    }) as GuardManifest;
  const oldPlatform = databasePlatformPolicy('acme', {
    storage: null,
    clientNamespaces: []
  }) as GuardManifest;
  oldPlatform.metadata!.resourceVersion = '11';

  const { consumer, cluster, audits } = build(
    (k) => {
      if (k.name === DATABASE_PLATFORM_POLICY && k.namespace === 'acme') return desiredPlatform();
      if (k.name === TENANT_DENY_POLICY && k.namespace === 'acme') return deny();
      if (k.name === TENANT_DENY_POLICY && k.namespace === 'beta') {
        return tenantDenyPolicy('beta', { ingressNamespaces: ['network', 'orchard'] });
      }
      return null;
    },
    [DENY, platformKey, missingDenyKey]
  );
  (consumer as any).clusterAddresses = async () => ['203.0.113.10/32'];
  (cluster as any).namespacesWithPolicy = async () => new Set(['acme']);
  cluster.put(DENY, deny());
  cluster.put(platformKey, oldPlatform);

  await consumer.checkTenantPolicies({ rollForwardReady: false });

  assert.equal(cluster.writes.length, 1);
  assert.equal(cluster.writes[0].key.namespace, 'beta');
  assert.equal(cluster.writes[0].key.name, TENANT_DENY_POLICY);
  assert.equal(cluster.writes[0].op, 'create');
  assert.equal(audits.length, 1);
  const stillOld = (await cluster.read(platformKey)) as { state: 'present'; obj: GuardManifest };
  assert.equal(stillOld.obj.spec.ingress.length, 1);

  (cluster as any).namespacesWithPolicy = async () => new Set(['acme', 'beta']);
  await consumer.checkTenantPolicies({ rollForwardReady: false });
  assert.equal(cluster.writes.length, 1);

  await consumer.checkTenantPolicies({ rollForwardReady: true });

  assert.equal(cluster.writes.length, 2);
  assert.equal(cluster.writes[1].key.name, DATABASE_PLATFORM_POLICY);
  assert.equal(cluster.writes[1].op, 'replace');
  assert.equal(audits.length, 1);
  const updated = (await cluster.read(platformKey)) as { state: 'present'; obj: GuardManifest };
  assert.ok(
    updated.obj.spec.ingress.some((r: any) =>
      r.ports?.some((p: any) => p.port === CNPG_POSTGRES_PORT)
    )
  );

  await consumer.checkTenantPolicies({ rollForwardReady: true });
  assert.equal(cluster.writes.length, 2);
  consumer.onModuleDestroy();
});

test('periodic full re-verification self-heals a silently reverted database platform policy', async () => {
  const platformKey: GuardKey = {
    kind: 'NetworkPolicy',
    namespace: 'acme',
    name: DATABASE_PLATFORM_POLICY
  };
  const desiredPlatform = () =>
    databasePlatformPolicy('acme', {
      storage: null,
      clientNamespaces: ['analytics']
    }) as GuardManifest;
  const revertedPlatform = () => {
    const obj = databasePlatformPolicy('acme', {
      storage: null,
      clientNamespaces: []
    }) as GuardManifest;
    obj.metadata!.resourceVersion = '25';
    return obj;
  };

  const { consumer, cluster, audits, advance } = build(
    (k) => (k.name === DATABASE_PLATFORM_POLICY ? desiredPlatform() : null),
    [platformKey]
  );
  (consumer as any).clusterAddresses = async () => ['203.0.113.10/32'];
  cluster.put(platformKey, desiredPlatform());

  await consumer.checkTenantPolicies();
  assert.equal(cluster.writes.length, 0);

  cluster.put(platformKey, revertedPlatform());
  advance(10 * 60 * 1000);
  await consumer.checkTenantPolicies();
  assert.equal(cluster.writes.length, 0);

  advance(FULL_VERIFY_INTERVAL_MS);
  await consumer.checkTenantPolicies();

  assert.equal(cluster.writes.length, 1);
  assert.equal(cluster.writes[0].op, 'replace');
  assert.equal(cluster.writes[0].key.name, DATABASE_PLATFORM_POLICY);
  assert.equal(audits.length, 0);

  await consumer.checkTenantPolicies();
  assert.equal(cluster.writes.length, 1);
  consumer.onModuleDestroy();
});

test('acquiring leadership resets verification state so the next check re-verifies all policies', async () => {
  const platformKey: GuardKey = {
    kind: 'NetworkPolicy',
    namespace: 'acme',
    name: DATABASE_PLATFORM_POLICY
  };
  const desiredPlatform = () =>
    databasePlatformPolicy('acme', {
      storage: null,
      clientNamespaces: ['analytics']
    }) as GuardManifest;

  const { consumer, cluster, audits } = build(
    (k) => (k.name === DATABASE_PLATFORM_POLICY ? desiredPlatform() : null),
    [platformKey]
  );
  (consumer as any).clusterAddresses = async () => ['203.0.113.10/32'];
  cluster.put(platformKey, desiredPlatform());

  await consumer.checkTenantPolicies();
  assert.equal(cluster.writes.length, 0);

  const reverted = databasePlatformPolicy('acme', {
    storage: null,
    clientNamespaces: []
  }) as GuardManifest;
  reverted.metadata!.resourceVersion = '31';
  cluster.put(platformKey, reverted);

  await consumer.checkTenantPolicies();
  assert.equal(cluster.writes.length, 0);

  consumer.onLeaderAcquired();
  await consumer.checkTenantPolicies();

  assert.equal(cluster.writes.length, 1);
  assert.equal(cluster.writes[0].op, 'replace');
  assert.equal(audits.length, 0);
  consumer.onModuleDestroy();
});

test('a partial failure during full verification retries on the next check until it converges', async () => {
  const platformKey: GuardKey = {
    kind: 'NetworkPolicy',
    namespace: 'acme',
    name: DATABASE_PLATFORM_POLICY
  };
  const desiredPlatform = () =>
    databasePlatformPolicy('acme', {
      storage: null,
      clientNamespaces: ['analytics']
    }) as GuardManifest;
  const oldPlatform = databasePlatformPolicy('acme', {
    storage: null,
    clientNamespaces: []
  }) as GuardManifest;
  oldPlatform.metadata!.resourceVersion = '4';

  const { consumer, cluster } = build(
    (k) => (k.name === DATABASE_PLATFORM_POLICY ? desiredPlatform() : null),
    [platformKey]
  );
  (consumer as any).clusterAddresses = async () => ['203.0.113.10/32'];
  cluster.put(platformKey, oldPlatform);

  const realReplace = cluster.replace.bind(cluster);
  let failOnce = true;
  cluster.replace = async (key, manifest) => {
    if (failOnce) {
      failOnce = false;
      throw new Error('temporary apiserver error');
    }
    return realReplace(key, manifest);
  };

  await consumer.checkTenantPolicies();
  assert.equal(cluster.writes.length, 0);

  await consumer.checkTenantPolicies();
  assert.equal(cluster.writes.length, 1);
  assert.equal(cluster.writes[0].op, 'replace');

  await consumer.checkTenantPolicies();
  assert.equal(cluster.writes.length, 1);
  consumer.onModuleDestroy();
});

test('address-bound roll-forward is deferred during mixed rollouts and runs once replicas converge', async () => {
  let cidrs = ['203.0.113.10/32'];
  const currentDeny = () =>
    tenantDenyPolicy('acme', {
      ingressNamespaces: ['network', 'orchard'],
      clusterExcepts: cidrs
    }) as GuardManifest;
  const { consumer, cluster } = build(
    (k) => (k.name === TENANT_DENY_POLICY ? currentDeny() : null),
    [DENY]
  );
  (consumer as any).clusterAddresses = async () => cidrs;
  (cluster as any).namespacesWithPolicy = async () => new Set(['acme']);
  cluster.put(DENY, currentDeny());

  await consumer.checkTenantPolicies({ rollForwardReady: true });
  assert.equal(cluster.writes.length, 0);

  cidrs = ['203.0.113.10/32', '203.0.113.11/32'];
  await consumer.checkTenantPolicies({ rollForwardReady: false });
  assert.equal(cluster.writes.length, 0);

  await consumer.checkTenantPolicies({ rollForwardReady: true });
  assert.equal(cluster.writes.length, 1);
  assert.equal(cluster.writes[0].op, 'replace');
  consumer.onModuleDestroy();
});

const CILIUM_DENY: GuardKey = {
  kind: 'CiliumNetworkPolicy',
  namespace: 'acme',
  name: CILIUM_DENY_POLICY
};

test('the first check replaces a cilium deny written before proxies were exempt', async () => {
  const { consumer, cluster } = build(() => ciliumDenyPolicy('acme'), [CILIUM_DENY]);
  (consumer as any).clusterAddresses = async () => [];
  (cluster as any).namespacesWithPolicy = async () => new Set(['acme']);
  const before = ciliumDenyPolicy('acme');
  before.spec.endpointSelector = {
    matchExpressions: [{ key: 'cnpg.io/cluster', operator: 'DoesNotExist' }]
  };
  cluster.put(CILIUM_DENY, before);

  await consumer.checkTenantPolicies({ rollForwardReady: true });
  assert.deepEqual(
    cluster.writes.map((w) => [w.op, w.manifest.spec]),
    [['replace', ciliumDenyPolicy('acme').spec]]
  );

  await consumer.checkTenantPolicies({ rollForwardReady: true });
  assert.equal(cluster.writes.length, 1);
  consumer.onModuleDestroy();
});

test('the guard restores the port deny for proxies when it is edited or removed', async () => {
  const want = () => ciliumDenyPolicy('acme', { blockedPorts: [25] });
  for (const specs of [undefined, ciliumDenyPolicy('acme', { blockedPorts: [26] }).specs]) {
    const { consumer, cluster } = build(want, [CILIUM_DENY]);
    cluster.put(CILIUM_DENY, { ...want(), specs });
    assert.equal(await consumer.enforce(CILIUM_DENY, null, true), 'ok');
    assert.deepEqual(cluster.writes[0]?.manifest.specs, want().specs);
    await consumer.enforce(CILIUM_DENY, null, true);
    assert.equal(cluster.writes.length, 1);
    consumer.onModuleDestroy();
  }
});

test('policyConfigFingerprint tracks policy-shaping env vars and ignores unrelated env vars', () => {
  const keys = [
    'DATABASE_CLIENT_NAMESPACES',
    'TENANT_INGRESS_NAMESPACES',
    'TENANT_EGRESS_NAMESPACES',
    'TENANT_INGRESS_PORTS',
    'TENANT_EGRESS_BLOCK_PORTS',
    'TENANT_DENY_ENTITIES',
    'PLATFORM_METRICS_NAMESPACE',
    'PLATFORM_R2_PROXY_NAMESPACE',
    'PLATFORM_EXTRA_DENY_CIDRS',
    'OBJECT_STORAGE_NAMESPACE',
    'OBJECT_STORAGE_PORT',
    'CNPG_OPERATOR_NAMESPACE',
    'CILIUM_ENABLED',
    'UNRELATED_GUARD_TEST_VAR'
  ];
  const saved: Record<string, string | undefined> = {};
  for (const k of keys) saved[k] = process.env[k];
  try {
    const base = policyConfigFingerprint();
    assert.ok(base.length > 0 && base.length <= 30);

    process.env.UNRELATED_GUARD_TEST_VAR = 'changed-value';
    assert.equal(policyConfigFingerprint(), base);

    process.env.DATABASE_CLIENT_NAMESPACES = 'analytics,db-gateway';
    const withClients = policyConfigFingerprint();
    assert.notEqual(withClients, base);

    process.env.DATABASE_CLIENT_NAMESPACES = ' db-gateway , analytics ';
    assert.equal(policyConfigFingerprint(), withClients);

    process.env.PLATFORM_EXTRA_DENY_CIDRS = '203.0.113.0/24';
    const withExtraCidrs = policyConfigFingerprint();
    assert.notEqual(withExtraCidrs, withClients);

    process.env.TENANT_INGRESS_PORTS = '80,443,9000';
    const withPorts = policyConfigFingerprint();
    assert.notEqual(withPorts, withExtraCidrs);

    process.env.OBJECT_STORAGE_NAMESPACE = 'custom-storage';
    process.env.OBJECT_STORAGE_PORT = '9443';
    assert.notEqual(policyConfigFingerprint(), withPorts);
  } finally {
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
});

test('prolonged roll-forward deferral escalates to error level naming mismatching replicas', async () => {
  const platformKey: GuardKey = {
    kind: 'NetworkPolicy',
    namespace: 'acme',
    name: DATABASE_PLATFORM_POLICY
  };
  const { consumer, cluster, advance } = build(
    (k) =>
      k.name === DATABASE_PLATFORM_POLICY
        ? (databasePlatformPolicy('acme', {
            storage: null,
            clientNamespaces: ['analytics']
          }) as GuardManifest)
        : null,
    [platformKey]
  );
  (consumer as any).clusterAddresses = async () => ['203.0.113.10/32'];
  (cluster as any).namespacesWithPolicy = async () => new Set(['acme']);
  cluster.put(
    platformKey,
    databasePlatformPolicy('acme', { storage: null, clientNamespaces: [] }) as GuardManifest
  );

  const errors: string[] = [];
  const infos: string[] = [];
  (consumer as any).logger = {
    log: (msg: string) => infos.push(msg),
    warn: () => {},
    error: (msg: string) => errors.push(msg)
  };

  await consumer.checkTenantPolicies({
    rollForwardReady: false,
    mismatchedReplicas: ['worker-1=none']
  });
  assert.equal(errors.length, 0);
  assert.ok(infos.some((m) => m.includes('worker-1=none')));

  advance(ROLLOUT_DEFER_ALERT_MS);
  await consumer.checkTenantPolicies({
    rollForwardReady: false,
    mismatchedReplicas: ['worker-1=none']
  });
  assert.equal(errors.length, 1);
  assert.ok(errors[0].includes('worker-1=none'));
  assert.ok(errors[0].includes('20m'));

  await consumer.checkTenantPolicies({ rollForwardReady: true });
  assert.equal(cluster.writes.length, 1);
  consumer.onModuleDestroy();
});

test('a ready check queued behind a not-ready check after leader acquisition is never folded away', async () => {
  const platformKey: GuardKey = {
    kind: 'NetworkPolicy',
    namespace: 'acme',
    name: DATABASE_PLATFORM_POLICY
  };
  const { consumer, cluster } = build(
    (k) =>
      k.name === DATABASE_PLATFORM_POLICY
        ? (databasePlatformPolicy('acme', {
            storage: null,
            clientNamespaces: ['analytics']
          }) as GuardManifest)
        : null,
    [platformKey]
  );
  (cluster as any).namespacesWithPolicy = async () => new Set(['acme']);
  cluster.put(
    platformKey,
    databasePlatformPolicy('acme', { storage: null, clientNamespaces: [] }) as GuardManifest
  );

  let releaseFirst!: () => void;
  let calls = 0;
  (consumer as any).clusterAddresses = async () => {
    calls += 1;
    if (calls === 1) {
      await new Promise<void>((resolve) => {
        releaseFirst = resolve;
      });
    }
    return ['203.0.113.10/32'];
  };

  const first = consumer.checkTenantPolicies({ rollForwardReady: false });
  while (!releaseFirst) await new Promise((r) => setTimeout(r, 1));
  consumer.onLeaderAcquired();
  const secondNotReady = consumer.checkTenantPolicies({ rollForwardReady: false });
  const thirdReady = consumer.checkTenantPolicies({ rollForwardReady: true });
  releaseFirst();
  await Promise.all([first, secondNotReady, thirdReady]);

  assert.equal(cluster.writes.length, 1);
  assert.equal(cluster.writes[0].op, 'replace');
  consumer.onModuleDestroy();
});

test('a 409 conflict during roll-forward does not schedule an audited non-roll-forward retry', async () => {
  const platformKey: GuardKey = {
    kind: 'NetworkPolicy',
    namespace: 'acme',
    name: DATABASE_PLATFORM_POLICY
  };
  const { consumer, cluster, audits } = build(
    (k) =>
      k.name === DATABASE_PLATFORM_POLICY
        ? (databasePlatformPolicy('acme', {
            storage: null,
            clientNamespaces: ['analytics']
          }) as GuardManifest)
        : null,
    [platformKey]
  );
  (consumer as any).clusterAddresses = async () => ['203.0.113.10/32'];
  const old = databasePlatformPolicy('acme', {
    storage: null,
    clientNamespaces: []
  }) as GuardManifest;
  old.metadata!.resourceVersion = '7';
  cluster.put(platformKey, old);

  const realReplace = cluster.replace.bind(cluster);
  let conflictOnce = true;
  cluster.replace = async (key, manifest) => {
    if (conflictOnce) {
      conflictOnce = false;
      const err: any = new Error('conflict');
      err.statusCode = 409;
      throw err;
    }
    return realReplace(key, manifest);
  };

  await consumer.checkTenantPolicies({ rollForwardReady: true });
  assert.equal(cluster.writes.length, 0);
  assert.equal((consumer as any).timers.size, 0);
  assert.equal(audits.length, 0);

  await consumer.checkTenantPolicies({ rollForwardReady: true });
  assert.equal(cluster.writes.length, 1);
  assert.equal(audits.length, 0);
  consumer.onModuleDestroy();
});

test('periodic full verification logs a warning when it reconciles drifted policy specs', async () => {
  const platformKey: GuardKey = {
    kind: 'NetworkPolicy',
    namespace: 'acme',
    name: DATABASE_PLATFORM_POLICY
  };
  const desired = databasePlatformPolicy('acme', {
    storage: null,
    clientNamespaces: ['analytics']
  }) as GuardManifest;
  const drifted = databasePlatformPolicy('acme', {
    storage: null,
    clientNamespaces: []
  }) as GuardManifest;
  const { consumer, cluster, advance } = build(
    (k) => (k.name === DATABASE_PLATFORM_POLICY ? desired : null),
    [platformKey]
  );
  (consumer as any).clusterAddresses = async () => ['203.0.113.10/32'];
  cluster.put(platformKey, desired);

  const warns: string[] = [];
  (consumer as any).logger = {
    log: () => {},
    warn: (msg: string) => warns.push(msg),
    error: () => {}
  };

  await consumer.checkTenantPolicies({ rollForwardReady: true });
  assert.equal(warns.length, 0);

  cluster.put(platformKey, drifted);
  advance(FULL_VERIFY_INTERVAL_MS);
  await consumer.checkTenantPolicies({ rollForwardReady: true });
  assert.equal(cluster.writes.length, 1);
  assert.equal(warns.length, 1);
  assert.ok(warns[0].includes('periodic verification reconciled drifted'));
  assert.ok(warns[0].includes('spec.ingress'));
  consumer.onModuleDestroy();
});
