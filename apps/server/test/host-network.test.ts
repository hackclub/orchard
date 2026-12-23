import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hostNetworkAllowed,
  hostNetworkNamespaceLabels,
  hostNetworkPodSpec,
  hostNetworkPodSpecPatch
} from '../src/kubernetes/host-network';
import { blueGreenBlocker } from '../src/kubernetes/rollout-strategy';
import { K8sNamespaceService } from '../src/kubernetes/k8s-namespace.service';
import { K8sWorkloadService } from '../src/kubernetes/k8s-workload.service';
import { DeploymentsService } from '../src/projects/deployments.service';
import { transferBlockers } from '../src/projects/org-boundary';
import { podSecurityCheck } from '../src/doctor/doctor.checks';
import { homeRegistry } from './support/home-registry';

const ENFORCE = 'pod-security.kubernetes.io/enforce';
const LABEL = 'orchard.my/host-network';
const ON = { hostNetwork: true, dnsPolicy: 'ClusterFirstWithHostNet' };

function withAllowed(value: string | undefined, fn: () => Promise<void> | void) {
  return async () => {
    const previous = process.env.TENANT_ALLOW_HOST_NETWORK;
    if (value === undefined) delete process.env.TENANT_ALLOW_HOST_NETWORK;
    else process.env.TENANT_ALLOW_HOST_NETWORK = value;
    try {
      await fn();
    } finally {
      if (previous === undefined) delete process.env.TENANT_ALLOW_HOST_NETWORK;
      else process.env.TENANT_ALLOW_HOST_NETWORK = previous;
    }
  };
}

test('host networking is off unless the instance says true', () => {
  assert.equal(hostNetworkAllowed({}), false);
  assert.equal(hostNetworkAllowed({ TENANT_ALLOW_HOST_NETWORK: '1' }), false);
  assert.equal(hostNetworkAllowed({ TENANT_ALLOW_HOST_NETWORK: ' True ' }), true);
});

test('the pod keeps cluster DNS on the host network, and gets its old DNS back after', () => {
  assert.deepEqual(hostNetworkPodSpec(true), ON);
  assert.deepEqual(hostNetworkPodSpec(false), {});
  assert.deepEqual(hostNetworkPodSpecPatch(true), ON);
  assert.deepEqual(hostNetworkPodSpecPatch(false, { containers: [], hostNetwork: true }), {
    hostNetwork: null,
    dnsPolicy: 'ClusterFirst'
  });
  assert.deepEqual(hostNetworkPodSpecPatch(false, { containers: [], dnsPolicy: 'None' }), {});
});

test('only a namespace Orchard marked goes back to baseline', () => {
  assert.deepEqual(hostNetworkNamespaceLabels({ [ENFORCE]: 'baseline' }, true), {
    [LABEL]: 'true',
    [ENFORCE]: 'privileged'
  });
  const marked = { [ENFORCE]: 'privileged', [LABEL]: 'true' };
  assert.equal(hostNetworkNamespaceLabels(marked, true), null);
  assert.deepEqual(hostNetworkNamespaceLabels(marked, false), {
    [LABEL]: null,
    [ENFORCE]: 'baseline'
  });
  assert.equal(hostNetworkNamespaceLabels({ [ENFORCE]: 'restricted' }, false), null);
});

function namespaceService(labels: Record<string, string>, apps: number) {
  const patches: any[] = [];
  const service = Object.create(K8sNamespaceService.prototype) as any;
  service.registry = homeRegistry({
    kc: {
      makeApiClient: () => ({
        readNamespace: async () => ({ body: { metadata: { labels } } }),
        patchNamespace: async (_ns: string, patch: any) => {
          patches.push(patch.metadata.labels);
        }
      })
    } as any
  });
  service.prisma = { deployment: { count: async () => apps } };
  return { service, patches };
}

test(
  'a namespace stays open while any app in it needs the host network',
  withAllowed('true', async () => {
    const marked = { [LABEL]: 'true', [ENFORCE]: 'privileged' };
    const shared = namespaceService(marked, 1);
    await shared.service.syncHostNetworkNamespace('project');
    assert.deepEqual(shared.patches, []);
    const last = namespaceService(marked, 0);
    await last.service.syncHostNetworkNamespace('project');
    assert.deepEqual(last.patches, [{ [LABEL]: null, [ENFORCE]: 'baseline' }]);
  })
);

test(
  'switching the instance setting off tightens the namespace again',
  withAllowed(undefined, async () => {
    const { service, patches } = namespaceService({ [LABEL]: 'true' }, 1);
    await service.syncHostNetworkNamespace('project');
    assert.equal(patches[0][ENFORCE], 'baseline');
  })
);

function workload(stored: boolean, live: { hostNetwork?: boolean; strategy?: string } = {}) {
  const calls: { method: string; args: any[] }[] = [];
  const synced: string[] = [];
  const api = new Proxy(
    {},
    {
      get:
        (_t, method: string) =>
        async (...args: any[]) => {
          calls.push({ method, args });
          return {
            body: {
              spec: {
                ports: [],
                strategy: { type: live.strategy ?? 'RollingUpdate' },
                template: { spec: { hostNetwork: live.hostNetwork, containers: [] } }
              }
            }
          };
        }
    }
  );
  const service = Object.create(K8sWorkloadService.prototype) as any;
  const kc = { makeApiClient: () => api };
  service.clusters = homeRegistry({ kc } as any);
  service.kubernetes = { kc, ensureKubeConfig: () => undefined };
  service.logger = { warn: () => undefined };
  service.upsertEnvSecret = async () => undefined;
  service.namespaces = { syncHostNetworkNamespace: async (ns: string) => synced.push(ns) };
  service.prisma = {
    project: { findFirst: async () => null },
    deployment: { findFirst: async () => ({ hostNetwork: stored }) }
  };
  const specOf = (method: string) =>
    calls.find((c) => c.method === method)!.args.find((a) => a?.spec)!.spec;
  return { service, synced, specOf };
}

const app = {
  namespace: 'project',
  name: 'upsnap',
  image: 'upsnap:5',
  ports: [{ name: 'http', containerPort: 8090, servicePort: 80, protocol: 'TCP' }],
  hostNetwork: true
};

test(
  'a new app starts on the host network with Recreate',
  withAllowed('true', async () => {
    const { service, synced, specOf } = workload(true);
    await service.createDeployment({ ...app, deployStrategy: 'rollingUpdate' });
    const spec = specOf('createNamespacedDeployment');
    assert.equal(spec.template.spec.hostNetwork, true);
    assert.equal(spec.template.spec.dnsPolicy, 'ClusterFirstWithHostNet');
    assert.deepEqual(spec.strategy, { type: 'Recreate' });
    assert.deepEqual(synced, ['project']);
  })
);

test(
  'a redeploy keeps the host network and Recreate, and leaves every other app alone',
  withAllowed('true', async () => {
    const on = workload(true);
    await on.service.updateDeploymentImage('upsnap', 'project', 'upsnap:6');
    const spec = on.specOf('patchNamespacedDeployment');
    assert.equal(spec.template.spec.hostNetwork, true);
    assert.equal(spec.strategy.type, 'Recreate');
    assert.deepEqual(on.synced, ['project']);
    const off = workload(false);
    await off.service.updateDeploymentImage('web', 'project', 'nginx:1');
    const other = off.specOf('patchNamespacedDeployment');
    assert.ok(!('hostNetwork' in other.template.spec));
    assert.ok(!('dnsPolicy' in other.template.spec));
    assert.equal(other.strategy.type, 'RollingUpdate');
    assert.deepEqual(off.synced, []);
  })
);

test(
  'a stored flag has no effect once the instance setting is off',
  withAllowed(undefined, async () => {
    const { service, specOf, synced } = workload(true, { hostNetwork: true });
    await service.updateDeploymentImage('upsnap', 'project', 'upsnap:6');
    assert.equal(specOf('patchNamespacedDeployment').template.spec.hostNetwork, null);
    await service.createDeployment(app);
    assert.ok(!('hostNetwork' in specOf('createNamespacedDeployment').template.spec));
    assert.deepEqual(synced, []);
  })
);

test('the toggle patches the network, DNS and strategy together', async () => {
  const on = workload(true);
  await on.service.updateDeploymentHostNetwork('upsnap', 'project', true);
  assert.deepEqual(on.specOf('patchNamespacedDeployment'), {
    strategy: { type: 'Recreate', rollingUpdate: null },
    template: { spec: ON }
  });
  const off = workload(false, { hostNetwork: true, strategy: 'Recreate' });
  await off.service.updateDeploymentHostNetwork('upsnap', 'project', false);
  assert.deepEqual(off.specOf('patchNamespacedDeployment'), {
    template: { spec: { hostNetwork: null, dnsPolicy: 'ClusterFirst' } }
  });
});

test('blue/green refuses an app on the host network', () => {
  const blue = (hostNetwork?: boolean) =>
    ({ spec: { selector: {}, template: { spec: { hostNetwork, containers: [] } } } }) as any;
  assert.match(blueGreenBlocker(blue(true))!, /host network/);
  assert.equal(blueGreenBlocker(blue()), null);
});

function deployments(over: { superAdmin?: boolean; row?: object; fail?: string } = {}) {
  const row = {
    id: 'd1',
    name: 'upsnap',
    namespace: 'project',
    projectId: 'p1',
    hostNetwork: false,
    deployStrategy: 'rollingUpdate',
    volumes: [],
    devices: {},
    ...over.row
  };
  const steps: string[] = [];
  const service = Object.create(DeploymentsService.prototype) as any;
  service.authz = { isUnrestrictedSuperAdmin: async () => over.superAdmin ?? true };
  service.audit = { log: async () => undefined };
  service.prisma = {
    project: { findUnique: async () => null },
    deployment: {
      findUnique: async () => row,
      update: async ({ data }: any) => {
        steps.push(`store ${data.hostNetwork} ${data.deployStrategy ?? 'same'}`);
        return { ...row, ...data };
      }
    }
  };
  service.k8sWorkload = {
    getKubernetesDeployment: async () => ({}),
    syncHostNetworkNamespace: async () => {
      steps.push('sync');
    },
    updateDeploymentHostNetwork: async (_n: string, _ns: string, value: boolean) => {
      if (over.fail) throw new Error(over.fail);
      steps.push(`patch ${value}`);
    }
  };
  return { service, steps };
}

test(
  'the namespace opens before the pod needs it and closes after',
  withAllowed('true', async () => {
    const on = deployments();
    await on.service.updateDeploymentHostNetwork('d1', true, 'u1');
    assert.deepEqual(on.steps, ['store true recreate', 'sync', 'patch true']);
    const off = deployments({ row: { hostNetwork: true, deployStrategy: 'recreate' } });
    await off.service.updateDeploymentHostNetwork('d1', false, 'u1');
    assert.deepEqual(off.steps, ['store false same', 'patch false', 'sync']);
  })
);

test(
  'a failed change is rolled back with its strategy and reported',
  withAllowed('true', async () => {
    const { service, steps } = deployments({ fail: 'apiserver said no' });
    await assert.rejects(service.updateDeploymentHostNetwork('d1', true, 'u1'), (e: any) =>
      /apiserver said no/.test(JSON.stringify(e.getResponse()))
    );
    assert.deepEqual(steps, ['store true recreate', 'sync', 'store false rollingUpdate', 'sync']);
  })
);

test(
  'only a superadmin can change it, with a boolean, on an app no compose file owns',
  withAllowed('true', async () => {
    const change = (over: Parameters<typeof deployments>[0], value: unknown) => {
      const { service, steps } = deployments(over);
      return service
        .updateDeploymentHostNetwork('d1', value, 'u1')
        .finally(() => assert.deepEqual(steps, []));
    };
    await assert.rejects(change({ superAdmin: false }, true), /superadmin-only/);
    await assert.rejects(change({}, 'yes'), /true or false/);
    await assert.rejects(change({ row: { composeStackId: 's1' } }, true), /compose/i);
  })
);

test(
  'it cannot be turned on while the instance forbids it, but can be turned off',
  withAllowed(undefined, async () => {
    const { service, steps } = deployments({ row: { hostNetwork: true } });
    await assert.rejects(
      service.updateDeploymentHostNetwork('d1', true, 'u1'),
      /tenant\.allowHostNetwork/
    );
    await service.updateDeploymentHostNetwork('d1', false, 'u1');
    assert.equal(steps[0], 'store false same');
  })
);

test('an app on the host network can only use Recreate', async () => {
  const { service, steps } = deployments({ row: { hostNetwork: true } });
  for (const strategy of ['rollingUpdate', 'blueGreen']) {
    await assert.rejects(service.updateDeploymentStrategy('d1', strategy), /host network/);
  }
  assert.deepEqual(steps, []);
});

test('a project with an app on the host network cannot change organization', async () => {
  const none = { findMany: async () => [] };
  const db = {
    deployment: {
      findMany: async ({ where }: any) =>
        typeof where.projectId === 'string'
          ? [{ id: 'd1', name: 'upsnap', displayName: null, image: null, hostNetwork: true }]
          : []
    },
    database: none,
    resourceBinding: none,
    jobStep: none,
    databaseOperation: none
  } as any;
  const project = { id: 'p1', name: 'Home', namespace: 'acme-home', organizationId: 'o1' };
  const blockers = await transferBlockers(db, project, null);
  assert.equal(blockers.length, 1);
  assert.match(blockers[0], /upsnap uses the host network/);
});

test('the doctor warns about a granted namespace and fails one nobody granted', () => {
  const check = (env: NodeJS.ProcessEnv) =>
    podSecurityCheck({
      env,
      namespaces: {
        ok: true,
        value: [{ name: 'a', labels: { [LABEL]: 'true', [ENFORCE]: 'privileged' } }]
      }
    } as any).status;
  assert.equal(check({ TENANT_ALLOW_HOST_NETWORK: 'true' }), 'warn');
  assert.equal(check({}), 'fail');
});
