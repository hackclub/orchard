import 'reflect-metadata';
import assert from 'node:assert/strict';
import test from 'node:test';
import * as k8s from '@kubernetes/client-node';
import { GuardConsumer } from '../src/engine/consumers/guard.consumer';
import { K8sNamespaceService } from '../src/kubernetes/k8s-namespace.service';
import { K8sWorkloadService } from '../src/kubernetes/k8s-workload.service';
import { KubernetesService } from '../src/kubernetes/kubernetes.service';
import {
  CILIUM_DENY_POLICY,
  allowsEveryPort,
  ciliumDenyPolicy,
  tailscaleApiserverPolicy
} from '../src/kubernetes/security-policies';
import { legacyTailscaleNames, tailscaleNames } from '../src/kubernetes/tailscale-names';
import { homeRegistry } from './support/home-registry';

const NS = 'acme';
const APP = 'agent-pod';
const CURRENT = tailscaleNames(APP);
const LEGACY = legacyTailscaleNames(APP);
const OWNER = {
  'app.kubernetes.io/managed-by': 'orchard',
  'orchard.my/tailscale': 'true',
  'orchard.my/target-deployment': APP
};

function httpError(statusCode: number) {
  return Object.assign(new Error(`http ${statusCode}`), { response: { statusCode } });
}

class Cluster {
  policies = new Map<string, any>();

  proxies = new Map<string, Record<string, string>>();

  endpoints: (() => any) | null = () => ({
    subsets: [{ addresses: [{ ip: '192.0.2.10' }], ports: [{ port: 6444 }] }]
  });

  writes: { op: string; name: string }[] = [];

  failReplace: number | null = null;

  beforeReplace: (() => void) | null = null;

  private version = 1;

  put(policy: any) {
    this.version += 1;
    this.policies.set(policy.metadata.name, {
      ...structuredClone(policy),
      metadata: { ...policy.metadata, resourceVersion: String(this.version) }
    });
  }

  get(name: string) {
    return this.policies.get(name);
  }

  kc(): any {
    const custom = {
      createNamespacedCustomObject: async (_g: any, _v: any, _n: any, _p: any, body: any) => {
        if (this.policies.has(body.metadata.name)) throw httpError(409);
        this.writes.push({ op: 'create', name: body.metadata.name });
        this.put(body);
        return { body: this.get(body.metadata.name) };
      },
      getNamespacedCustomObject: async (_g: any, _v: any, _n: any, _p: any, name: string) => {
        if (!this.policies.has(name)) throw httpError(404);
        return { body: structuredClone(this.get(name)) };
      },
      replaceNamespacedCustomObject: async (
        _g: any,
        _v: any,
        _n: any,
        _p: any,
        name: string,
        body: any
      ) => {
        this.beforeReplace?.();
        this.beforeReplace = null;
        if (this.failReplace) throw httpError(this.failReplace);
        const live = this.get(name);
        if (!live) throw httpError(404);
        if (!body.metadata.resourceVersion) throw httpError(422);
        if (body.metadata.resourceVersion !== live.metadata.resourceVersion) throw httpError(409);
        this.writes.push({ op: 'replace', name });
        this.put(body);
        return { body: this.get(name) };
      }
    };
    const apps = {
      readNamespacedDeployment: async (name: string) => {
        const labels = this.proxies.get(name);
        if (!labels) throw httpError(404);
        return { body: { metadata: { name, labels } } };
      }
    };
    const core = {
      listNamespace: async () => ({ body: { items: [{ metadata: { name: NS } }] } }),
      readNamespace: async () => ({ body: { metadata: { name: NS }, status: {} } }),
      readNamespacedService: async () => ({
        body: { spec: { clusterIP: '10.43.0.1', ports: [{ port: 443 }] } }
      }),
      readNamespacedEndpoints: async () => {
        if (!this.endpoints) throw httpError(500);
        return { body: this.endpoints() };
      }
    };
    const rest = (known: object) =>
      new Proxy(known, {
        get: (target: any, method: string) =>
          target[method] ?? (async () => ({ body: { items: [], metadata: {}, spec: {} } }))
      });
    return {
      getCurrentCluster: () => ({ server: 'https://x' }),
      makeApiClient: (api: any) =>
        rest(
          api === k8s.CustomObjectsApi
            ? custom
            : api === k8s.AppsV1Api
              ? apps
              : api === k8s.CoreV1Api
                ? core
                : {}
        )
    };
  }
}

function setup(cluster: Cluster) {
  const kube: any = new KubernetesService({} as any);
  kube.kc = cluster.kc();
  kube.ensureKubeConfig = () => {};
  kube.isCiliumAvailable = async () => true;
  kube.tenantExceptCidrs = async () => [];
  const registry = homeRegistry(kube);
  const prisma: any = {
    ingress: { count: async () => 0 },
    environment: { findUnique: async () => null, findMany: async () => [] },
    project: {
      findFirst: async () => ({ id: 'p1', organizationId: 'o1' }),
      findUnique: async () => ({ namespace: NS, environments: [] }),
      findMany: async () => [{ namespace: NS, environments: [] }]
    },
    servicePort: { findMany: async () => [] },
    database: { findMany: async () => [], count: async () => 0 },
    deployment: {
      findMany: async ({ where }: any) =>
        where.tailscaleExposed ? [{ id: 'd1', name: APP, namespace: NS }] : []
    }
  };
  const namespaces: any = new K8sNamespaceService(
    prisma,
    kube,
    { canCoordinate: true } as any,
    registry
  );
  namespaces.applyAbuseGuards = async () => {};
  const workload: any = new (K8sWorkloadService as any)({}, kube, {}, {}, registry);
  const guard: any = new GuardConsumer(prisma, kube, { log: async () => {} } as any);
  guard.cluster.namespacesWithPolicy = async () => new Set([NS]);
  return {
    boot: () => namespaces.reconcileClusterNetworkPolicies('home'),
    createPolicies: () => namespaces.createNetworkPolicy(NS, 'home'),
    expose: () =>
      workload.addTailscaleSidecar(NS, APP, 'key', 'host', [
        { port: 80, targetPort: 8080, protocol: 'TCP' }
      ]),
    verify: () => guard.checkTenantPolicies({ rollForwardReady: true }),
    guard
  };
}

function unlimitedAllow(names: typeof CURRENT) {
  return {
    apiVersion: 'cilium.io/v2',
    kind: 'CiliumNetworkPolicy',
    metadata: { name: names.ciliumPolicy, namespace: NS, labels: OWNER },
    spec: {
      endpointSelector: {
        matchLabels: { 'app.kubernetes.io/name': names.proxy, 'orchard.my/tailscale': 'true' }
      },
      egress: [{ toEntities: ['kube-apiserver'] }]
    }
  };
}

function oldDeny() {
  return ciliumDenyPolicy(NS, { includeProxies: true });
}

function upgraded(...proxies: (typeof CURRENT)[]) {
  const cluster = new Cluster();
  cluster.put(oldDeny());
  for (const names of proxies) {
    cluster.proxies.set(names.proxy, OWNER);
    cluster.put(unlimitedAllow(names));
  }
  return cluster;
}

const limited = (ports: number[]) => [
  {
    toEntities: ['kube-apiserver'],
    toPorts: [{ ports: ports.map((port) => ({ port: String(port), protocol: 'TCP' })) }]
  }
];

test('the proxy allow carries only the API server ports and is never built without one', () => {
  const policy = tailscaleApiserverPolicy(NS, APP, [6443, 7443]);
  assert.deepEqual(policy.spec.egress, limited([6443, 7443]));
  assert.equal(allowsEveryPort(policy), false);
  assert.equal(allowsEveryPort(unlimitedAllow(CURRENT)), true);
  assert.throws(() => tailscaleApiserverPolicy(NS, APP, []), /no API server ports/);
});

test('exposing an app writes the backend port and replaces an unlimited allow', async () => {
  const fresh = new Cluster();
  await setup(fresh).expose();
  assert.deepEqual(fresh.get(CURRENT.ciliumPolicy).spec.egress, limited([6444]));

  const again = upgraded(CURRENT);
  await setup(again).expose();
  assert.deepEqual(again.get(CURRENT.ciliumPolicy).spec.egress, limited([6444]));
});

test('exposing an app without an endpoint answer never opens every port or guesses over a limit', async () => {
  const unlimited = upgraded(CURRENT);
  unlimited.endpoints = null;
  await setup(unlimited).expose();
  assert.deepEqual(unlimited.get(CURRENT.ciliumPolicy).spec.egress, limited([6443]));

  const working = new Cluster();
  working.endpoints = null;
  working.put(tailscaleApiserverPolicy(NS, APP, [7443]));
  await setup(working).expose();
  assert.deepEqual(working.get(CURRENT.ciliumPolicy).spec.egress, limited([7443]));
});

test('exposing an app reports a refused replace', async () => {
  const cluster = upgraded(CURRENT);
  cluster.failReplace = 403;
  await assert.rejects(setup(cluster).expose(), /http 403/);
});

for (const [path, run] of [
  ['the guard', (s: ReturnType<typeof setup>) => s.verify()],
  ['the boot reconcile', (s: ReturnType<typeof setup>) => s.boot()]
] as const) {
  for (const [kind, names, other] of [
    ['current', CURRENT, LEGACY],
    ['legacy', LEGACY, CURRENT]
  ] as const) {
    test(`${path} limits an existing ${kind} proxy before it lifts the deny`, async () => {
      const cluster = upgraded(names);
      await run(setup(cluster));
      const allow = cluster.get(names.ciliumPolicy);
      assert.deepEqual(allow.spec.egress, limited([6444]));
      assert.equal(allow.spec.endpointSelector.matchLabels['app.kubernetes.io/name'], names.proxy);
      assert.equal(cluster.get(other.ciliumPolicy), undefined);
      assert.deepEqual(cluster.get(CILIUM_DENY_POLICY).spec, ciliumDenyPolicy(NS).spec);
      const order = cluster.writes.map((write) => write.name);
      assert.ok(order.indexOf(names.ciliumPolicy) < order.indexOf(CILIUM_DENY_POLICY));
    });
  }

  test(`${path} keeps the deny on an unlimited proxy until the ports are known`, async () => {
    const cluster = upgraded(CURRENT);
    const answer = cluster.endpoints;
    cluster.endpoints = null;
    const s = setup(cluster);
    await run(s);
    assert.deepEqual(cluster.get(CURRENT.ciliumPolicy).spec, unlimitedAllow(CURRENT).spec);
    assert.deepEqual(cluster.get(CILIUM_DENY_POLICY).spec, oldDeny().spec);

    cluster.endpoints = answer;
    await run(s);
    assert.deepEqual(cluster.get(CURRENT.ciliumPolicy).spec.egress, limited([6444]));
    assert.deepEqual(cluster.get(CILIUM_DENY_POLICY).spec, ciliumDenyPolicy(NS).spec);
  });

  test(`${path} leaves a limited proxy working when the lookup fails`, async () => {
    const cluster = upgraded(CURRENT);
    cluster.put(tailscaleApiserverPolicy(NS, APP, [7443]));
    cluster.endpoints = null;
    await run(setup(cluster));
    assert.deepEqual(cluster.get(CURRENT.ciliumPolicy).spec.egress, limited([7443]));
    assert.deepEqual(cluster.get(CILIUM_DENY_POLICY).spec, ciliumDenyPolicy(NS).spec);
  });
}

test('the guard does not bring back the allow of a proxy that is gone', async () => {
  const cluster = new Cluster();
  cluster.proxies.set(LEGACY.proxy, { 'app.kubernetes.io/managed-by': 'orchard' });
  await setup(cluster).verify();
  assert.equal(cluster.get(CURRENT.ciliumPolicy), undefined);
  assert.equal(cluster.get(LEGACY.ciliumPolicy), undefined);
});

test('the guard puts back a proxy allow opened to every port', async () => {
  const cluster = upgraded(CURRENT);
  const s = setup(cluster);
  await s.verify();
  cluster.put({ ...cluster.get(CURRENT.ciliumPolicy), spec: unlimitedAllow(CURRENT).spec });
  s.guard.settleMs = 0;
  await s.guard.onEvent('CiliumNetworkPolicy', 'update', cluster.get(CURRENT.ciliumPolicy));
  assert.deepEqual(cluster.get(CURRENT.ciliumPolicy).spec.egress, limited([6444]));
  s.guard.onModuleDestroy();
});

test('the boot reconcile retries a concurrent write and reports a refused one', async () => {
  const raced = upgraded(CURRENT);
  raced.beforeReplace = () => {
    for (const policy of [...raced.policies.values()]) raced.put(policy);
  };
  assert.deepEqual(await setup(raced).boot(), { updated: [NS], failed: [] });
  assert.deepEqual(raced.get(CILIUM_DENY_POLICY).spec, ciliumDenyPolicy(NS).spec);

  for (const code of [403, 409]) {
    const refused = upgraded(CURRENT);
    refused.failReplace = code;
    assert.deepEqual(await setup(refused).boot(), { updated: [], failed: [NS] });
    await assert.rejects(setup(refused).createPolicies());
    assert.deepEqual(refused.get(CILIUM_DENY_POLICY).spec, oldDeny().spec);
  }
});
