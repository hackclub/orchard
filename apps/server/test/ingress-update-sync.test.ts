import 'reflect-metadata';
import assert from 'node:assert/strict';
import test from 'node:test';
import { ApplyQueueService } from '../src/apply/apply-queue.service';
import { K8sNetworkService } from '../src/kubernetes/k8s-network.service';
import { DeploymentsService } from '../src/projects/deployments.service';
import { IngressService } from '../src/projects/ingress.service';
import { fakeClusterRegistry } from './support/cluster-registry-fake';
import { collection, Tables } from './support/memory-db';

process.env.APPLY_WORKER_DISABLED = 'true';

const sync = 'op:ingress.sync:ns/web-ing';

function harness(liveClass: string | undefined, items: any[] = []) {
  const written: any[] = [];
  const api: any = {
    readNamespacedIngress: async () => ({ body: { spec: { ingressClassName: liveClass } } }),
    replaceNamespacedIngress: async (_name: string, _ns: string, body: any) => {
      written.push(body);
      return { body };
    }
  };
  const network = Object.create(K8sNetworkService.prototype) as any;
  Object.assign(network, {
    kcFor: async () => ({ makeApiClient: () => api }),
    certIssuerFor: async () => undefined,
    deleteHttpsRedirectMiddleware: async () => undefined
  });

  const row = {
    id: 'i1',
    deploymentId: 'd1',
    projectId: 'p1',
    name: 'web-ing',
    namespace: 'ns',
    host: 'app.example.com',
    path: '/',
    serviceId: 's1',
    ingressClass: 'cilium',
    tlsSecretName: null
  };
  const app = {
    id: 'd1',
    applyStatus: 'error',
    applyError: 'ingress ns/web-ing not synced',
    projectId: 'p1',
    project: { id: 'p1', organizationId: 'o1' },
    services: [
      { id: 's1', name: 'web', port: 80, targetPort: 3000, domain: 'app.example.com', ports: [] }
    ],
    ingresses: [row]
  };
  const tables: Tables = { deployment: [app], ingress: [row], k8sApplyItem: items };
  const prisma: any = {
    deployment: collection(tables, 'deployment'),
    k8sApplyItem: collection(tables, 'k8sApplyItem'),
    ingress: {
      ...collection(tables, 'ingress'),
      findFirst: async () => ({ ...row, deployment: app })
    }
  };
  const queue = new ApplyQueueService(prisma, {} as never, {} as never);
  const deployments = Object.create(DeploymentsService.prototype) as any;
  Object.assign(deployments, {
    prisma,
    applyQueue: queue,
    addInternalUrlsToDeployment: async (d: unknown) => d
  });
  const ingress = Object.create(IngressService.prototype) as any;
  Object.assign(ingress, {
    prisma,
    deployments,
    k8sNetwork: network,
    logger: { warn() {}, log() {}, error() {} },
    registry: fakeClusterRegistry(null),
    memberNamespaces: new Map(),
    usersService: { findOrCreateByClerkId: async () => ({ id: 'u1' }) },
    authz: { requireProjectEdit: async () => undefined },
    access: { assertHostnameAvailable: async () => undefined },
    audit: { log: async () => undefined },
    profileFor: async () => ({
      clusterId: 'home',
      ingressClass: 'haproxy',
      issuer: null,
      wildcards: []
    }),
    settleServiceDomains: async () => undefined,
    syncBasicAuthOnUpdate: async () => undefined,
    warmFavicon: () => undefined
  });
  const update = (host = 'app.example.com') =>
    ingress.updateDeploymentIngress('d1', 'i1', { host, servicePort: 80 }, 'clerk');
  return { update, written, app, items, api, ingress, deployments, prisma };
}

const failed = (dedupeKey: string, lastError: string) => ({
  dedupeKey,
  status: 'failed',
  deploymentId: 'd1',
  lastError
});

test('a domain update moves an old ingress to the class the cluster serves', async () => {
  const h = harness('cilium');
  await h.update();
  assert.equal(h.written[0].spec.ingressClassName, 'haproxy');
});

test('a changed host reaches the cluster on the class it serves', async () => {
  const h = harness('cilium');
  const closed: boolean[] = [];
  h.ingress.claimHost = async () => ({
    tx: h.prisma,
    close: async (ok: boolean) => {
      closed.push(ok);
    }
  });
  await h.update('new.example.com');
  assert.equal(h.written[0].spec.rules[0].host, 'new.example.com');
  assert.equal(h.written[0].spec.ingressClassName, 'haproxy');
  assert.equal(h.app.ingresses[0].host, 'new.example.com');
  assert.deepEqual(closed, [true]);
});

test('a redirect given a new host is created on the class the cluster serves', async () => {
  const h = harness('cilium');
  const created: any[] = [];
  h.ingress.claimHost = async () => ({ tx: h.prisma, close: async () => undefined });
  h.ingress.redirectIngressSpec = async () => ({
    ingressName: 'new-ing',
    tlsSecretName: null,
    tlsHosts: [],
    clusterIssuer: null,
    entrypoints: [],
    annotations: {}
  });
  h.ingress.k8sNetwork = {
    createIngress: async (options: any) => {
      created.push(options);
      return {};
    },
    enableProtectionProxy: async () => 'applied',
    deleteIngress: async () => undefined
  };
  await h.ingress.updateProjectRedirectIngress(
    { ...h.app.ingresses[0], redirectTarget: 'https://example.com', redirectStatus: 307 },
    { id: 'p1', namespace: 'ns', deployments: [h.app] },
    { host: 'new.example.com' },
    { id: 'u1' }
  );
  assert.deepEqual([created[0].host, created[0].ingressClassName], ['new.example.com', 'haproxy']);
});

test('an ingress without a class gets the one configured for the cluster', async () => {
  const h = harness(undefined);
  await h.update();
  assert.equal(h.written[0].spec.ingressClassName, 'haproxy');
});

test('a successful domain update clears the error its failed sync left', async () => {
  const h = harness('cilium', [failed(sync, 'ingress ns/web-ing not synced')]);
  await h.update();
  assert.equal(h.items[0].status, 'applied');
  assert.deepEqual([h.app.applyStatus, h.app.applyError], ['synced', null]);
});

test('a different change that is still failing stays visible', async () => {
  const h = harness('cilium', [
    failed(sync, 'ingress ns/web-ing not synced'),
    failed('op:deployment.scale:d1', 'quota exceeded')
  ]);
  await h.update();
  assert.deepEqual([h.app.applyStatus, h.app.applyError], ['error', 'quota exceeded']);
});

test('a service port change that syncs the ingress clears the earlier failure', async () => {
  const h = harness('cilium', [failed(sync, 'ingress ns/web-ing not synced')]);
  h.prisma.ingress.findMany = async () => [{ namespace: 'ns', name: 'web-ing' }];
  h.deployments.k8sNetwork = { syncIngressBackends: async () => 'unchanged' };
  await h.deployments.syncIngressesForService('s1', 'd1');
  assert.deepEqual([h.app.applyStatus, h.app.applyError], ['synced', null]);
});

test('a domain moved to another namespace keeps its ingress class', async () => {
  const h = harness('cilium');
  h.api.createNamespacedIngress = async (_ns: string, body: any) => {
    h.written.push(body);
    return { body };
  };
  await h.ingress.recreateIngressesInNamespace('ns', 'dest', [
    {
      id: 'i1',
      name: 'web-ing',
      newName: 'web-ing',
      host: 'app.example.com',
      path: '/',
      pathType: 'Prefix',
      tlsSecretName: null,
      tlsHosts: [],
      ingressClass: 'cilium',
      entrypoints: ['web'],
      annotations: {},
      protectionMode: 'none',
      redirectTarget: null,
      servicePort: 80,
      serviceName: 'web'
    }
  ]);
  assert.equal(h.written[0].spec.ingressClassName, 'cilium');
});
