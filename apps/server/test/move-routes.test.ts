import 'reflect-metadata';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { IngressService } from '../src/projects/ingress.service';
import { K8sNetworkService } from '../src/kubernetes/k8s-network.service';
import { K8sWorkloadService } from '../src/kubernetes/k8s-workload.service';
import { COPIED_SECRET_LABEL, moveCopyAnnotations } from '../src/kubernetes/move-copy';

const row = (over: Record<string, any> = {}) => ({
  id: 'ing-1',
  name: 'web',
  newName: 'web',
  host: 'app.example.com',
  path: '/',
  pathType: 'Prefix',
  tlsSecretName: null,
  tlsHosts: [],
  ingressClass: null,
  entrypoints: [],
  annotations: {},
  protectionMode: 'none' as const,
  redirectTarget: null,
  servicePort: 3000,
  serviceName: 'web',
  ...over
});

function routes(opts: { protection?: string; createFails?: boolean } = {}) {
  const calls: string[] = [];
  const written: any[] = [];
  const svc = Object.create(IngressService.prototype) as any;
  Object.assign(svc, {
    logger: { warn() {}, error() {} },
    profileFor: async () => ({ ingressClass: 'traefik', wildcards: [] }),
    k8sNetwork: {
      createIngress: async (o: any) => {
        if (opts.createFails) throw new Error('already exists');
        calls.push(`create ${o.name}`);
        written.push(o);
      },
      updateIngress: async (o: any) => {
        calls.push(`update ${o.name}`);
        written.push(o);
      },
      enableProtectionProxy: async (_ns: string, name: string) => {
        calls.push(`protect ${name}`);
        return opts.protection ?? 'applied';
      },
      deleteIngress: async (_ns: string, name: string) => {
        calls.push(`delete ${name}`);
      }
    }
  });
  return { svc, calls, written };
}

test('a protected path never points at the app, not even while the ingress is created', async () => {
  const { svc, calls, written } = routes();
  await svc.recreateIngressesInNamespace('a', 'b', [
    row({ protectionMode: 'basic' }),
    row({ id: 'ing-2', path: '/open' })
  ]);
  const paths = Object.fromEntries(written[0].paths.map((p: any) => [p.path, p.serviceName]));
  assert.deepEqual(paths, { '/': 'orchard-protection-proxy', '/open': 'web' });
  assert.deepEqual(calls, ['create web', 'protect web']);
});

for (const outcome of ['failed', 'ingress-missing']) {
  test(`a domain whose protection is ${outcome} is taken down again and the move stops`, async () => {
    const { svc, calls } = routes({ protection: outcome });
    await assert.rejects(
      () => svc.recreateIngressesInNamespace('a', 'b', [row({ protectionMode: 'basic' })]),
      /access protection/
    );
    assert.deepEqual(calls, ['create web', 'protect web', 'delete web']);
  });
}

test('an ingress that was already there is not deleted when creating one fails', async () => {
  const { svc, calls } = routes({ createFails: true });
  await assert.rejects(() => svc.recreateIngressesInNamespace('a', 'b', [row()]));
  assert.deepEqual(calls, []);
});

test('a known ingress is updated in place', async () => {
  const { svc, calls } = routes();
  await svc.recreateIngressesInNamespace('a', 'a', [row()], new Set(['web']));
  assert.deepEqual(calls, ['update web']);
});

const notFound = () => Object.assign(new Error('not found'), { response: { statusCode: 404 } });
const conflict = () => Object.assign(new Error('conflict'), { response: { statusCode: 409 } });

function secrets(source: any, existing?: any, clusters: Record<string, string> = {}) {
  const writes: any[] = [];
  const core = {
    readNamespacedSecret: async (_name: string, ns: string) => {
      const body = ns === 'src' ? source : existing;
      if (!body) throw notFound();
      return { body };
    },
    createNamespacedSecret: async (_ns: string, body: any) => {
      if (existing) throw conflict();
      writes.push(['create', body]);
    },
    replaceNamespacedSecret: async (_name: string, _ns: string, body: any) => {
      writes.push(['replace', body]);
    }
  };
  const svc = Object.create(K8sNetworkService.prototype) as any;
  svc.kcFor = async () => ({ makeApiClient: () => core });
  svc.registry = { clusterOf: async (ns: string) => clusters[ns] ?? 'home' };
  return { svc, writes };
}

const tls = {
  type: 'kubernetes.io/tls',
  metadata: {
    labels: { 'app.kubernetes.io/instance': 'theirs' },
    annotations: { 'cert-manager.io/issuer-name': 'le', 'other.io/note': 'x' }
  },
  data: { 'tls.crt': 'Y3J0', 'tls.key': 'a2V5', extra: 'eA==' }
};

test('a copied certificate carries only the certificate', async () => {
  const { svc, writes } = secrets(tls);
  assert.equal(await svc.copySecretIfExists('src', 'web-tls', 'dst'), true);
  const [[verb, body]] = writes;
  assert.equal(verb, 'create');
  assert.deepEqual(body.data, { 'tls.crt': 'Y3J0', 'tls.key': 'a2V5' });
  assert.deepEqual(body.metadata.annotations, { 'cert-manager.io/issuer-name': 'le' });
  assert.equal(body.metadata.labels['app.kubernetes.io/instance'], undefined);
});

test('a secret that is not a certificate is never copied to another project', async () => {
  const { svc, writes } = secrets({ ...tls, type: 'Opaque' });
  assert.equal(await svc.copySecretIfExists('src', 'web-env', 'dst'), false);
  assert.deepEqual(writes, []);
});

test('a certificate the destination already has is left alone, an earlier copy is refreshed', async () => {
  const own = secrets(tls, { metadata: { labels: {} } });
  assert.equal(await own.svc.copySecretIfExists('src', 'web-tls', 'dst'), true);
  assert.deepEqual(own.writes, []);

  const copied = secrets(tls, { metadata: { labels: { [COPIED_SECRET_LABEL]: 'true' } } });
  await copied.svc.copySecretIfExists('src', 'web-tls', 'dst');
  assert.equal(copied.writes[0][0], 'replace');
});

test('a certificate is not copied between clusters', async () => {
  const { svc, writes } = secrets(tls, undefined, { dst: 'member-1' });
  await assert.rejects(() => svc.copySecretIfExists('src', 'web-tls', 'dst'), /different clusters/);
  assert.deepEqual(writes, []);
});

test('the app left in the old namespace is tagged so a transfer can find it', async () => {
  const patches: any[] = [];
  let failure: any;
  const svc = Object.create(K8sWorkloadService.prototype) as any;
  svc.kcFor = async () => ({
    makeApiClient: () => ({
      patchNamespacedDeployment: async (name: string, ns: string, body: any) => {
        if (failure) throw failure;
        patches.push({ name, ns, annotations: body.metadata.annotations });
      }
    })
  });
  await svc.markMoving('src', 'web', 'dep-1');
  assert.equal(patches.length, 1);
  assert.equal(patches[0].ns, 'src');
  assert.equal(patches[0].name, 'web');
  assert.equal(patches[0].annotations['orchard.my/move-of'], 'dep-1');
  failure = { response: { statusCode: 404 } };
  await svc.markMoving('src', 'web', 'dep-1');
  failure = { response: { statusCode: 500 } };
  await assert.rejects(() => svc.markMoving('src', 'web', 'dep-1'));
});

test('a copy made by a move is stopped when the app is, and can be told apart later', async () => {
  let created: any;
  const api = {
    createNamespacedDeployment: async (_ns: string, body: any) => {
      created = body;
    },
    createNamespacedService: async () => ({ body: {} }),
    readNamespacedService: async () => ({ body: { spec: { ports: [] } } }),
    listNamespacedDeployment: async () => ({
      body: { items: [created, { metadata: { name: 'ordinary' } }] }
    })
  };
  const svc = Object.create(K8sWorkloadService.prototype) as any;
  svc.kcFor = async () => ({ makeApiClient: () => api });
  svc.clusters = { setting: () => '', settingFor: async () => '', clusterOf: async () => 'home' };
  svc.tenantRuntimeClass = async () => undefined;
  svc.applyPodDisruptionBudget = async () => {};
  svc.prisma = { project: { findFirst: async () => null } };
  await svc.createDeployment({
    namespace: 'dst',
    name: 'web',
    image: 'registry.example.com/org/app:1',
    replicas: 0,
    annotations: moveCopyAnnotations('dep-1', 1234),
    ports: [{ name: 'http', containerPort: 8080, servicePort: 80, protocol: 'TCP' }]
  });
  assert.equal(created.spec.replicas, 0);
  assert.deepEqual(await svc.moveCopiesIn('dst'), [
    { name: 'web', deploymentId: 'dep-1', startedAt: 1234 }
  ]);
});
