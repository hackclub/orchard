import test from 'node:test';
import assert from 'node:assert/strict';
import {
  appSecurityContext,
  appSecurityContextPatch,
  privilegedAllowed,
  privilegedNamespaceLabels
} from '../src/kubernetes/privileged';
import { hardenedSecurityContext } from '../src/kubernetes/trusted-images';
import { buildGreenDeployment } from '../src/kubernetes/rollout-strategy';
import { K8sNamespaceService } from '../src/kubernetes/k8s-namespace.service';
import { K8sWorkloadService } from '../src/kubernetes/k8s-workload.service';
import { DeploymentsService } from '../src/projects/deployments.service';
import { transferBlockers } from '../src/projects/org-boundary';
import { podSecurityCheck } from '../src/doctor/doctor.checks';
import { homeRegistry } from './support/home-registry';

const ENFORCE = 'pod-security.kubernetes.io/enforce';
const LABEL = 'orchard.my/privileged';

function withAllowed(value: string | undefined, fn: () => Promise<void> | void) {
  return async () => {
    const previous = process.env.TENANT_ALLOW_PRIVILEGED;
    if (value === undefined) delete process.env.TENANT_ALLOW_PRIVILEGED;
    else process.env.TENANT_ALLOW_PRIVILEGED = value;
    try {
      await fn();
    } finally {
      if (previous === undefined) delete process.env.TENANT_ALLOW_PRIVILEGED;
      else process.env.TENANT_ALLOW_PRIVILEGED = previous;
    }
  };
}

test('privileged containers are off unless the instance says true', () => {
  assert.equal(privilegedAllowed({}), false);
  assert.equal(privilegedAllowed({ TENANT_ALLOW_PRIVILEGED: '1' }), false);
  assert.equal(privilegedAllowed({ TENANT_ALLOW_PRIVILEGED: ' True ' }), true);
});

test('the patch clears every hardened field Kubernetes would merge or refuse', () => {
  assert.deepEqual(appSecurityContext(true), { privileged: true });
  assert.deepEqual(appSecurityContext(false), hardenedSecurityContext());
  const on = appSecurityContextPatch(true) as Record<string, unknown>;
  for (const key of Object.keys(hardenedSecurityContext())) assert.equal(on[key], null);
  assert.deepEqual(appSecurityContextPatch(false), {
    ...hardenedSecurityContext(),
    privileged: null
  });
});

test('only a namespace Orchard marked goes back to baseline', () => {
  assert.deepEqual(privilegedNamespaceLabels({ [ENFORCE]: 'baseline' }, true), {
    [LABEL]: 'true',
    [ENFORCE]: 'privileged'
  });
  assert.equal(privilegedNamespaceLabels({ [ENFORCE]: 'privileged', [LABEL]: 'true' }, true), null);
  assert.deepEqual(privilegedNamespaceLabels({ [ENFORCE]: 'privileged', [LABEL]: 'true' }, false), {
    [LABEL]: null,
    [ENFORCE]: 'baseline'
  });
  assert.equal(privilegedNamespaceLabels({ [ENFORCE]: 'restricted' }, false), null);
});

function namespaceService(labels: Record<string, string>, privilegedApps: number) {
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
  service.prisma = { deployment: { count: async () => privilegedApps } };
  return { service, patches };
}

test(
  'a namespace stays privileged while any app in it needs it',
  withAllowed('true', async () => {
    const marked = { [LABEL]: 'true', [ENFORCE]: 'privileged' };
    const shared = namespaceService(marked, 1);
    await shared.service.syncPrivilegedNamespace('project');
    assert.deepEqual(shared.patches, []);
    const last = namespaceService(marked, 0);
    await last.service.syncPrivilegedNamespace('project');
    assert.deepEqual(last.patches, [{ [LABEL]: null, [ENFORCE]: 'baseline' }]);
  })
);

test(
  'switching the instance setting off tightens the namespace again',
  withAllowed(undefined, async () => {
    const { service, patches } = namespaceService({ [LABEL]: 'true' }, 1);
    await service.syncPrivilegedNamespace('project');
    assert.equal(patches[0][ENFORCE], 'baseline');
  })
);

function workload(stored: boolean) {
  const calls: { method: string; args: any[] }[] = [];
  const synced: string[] = [];
  const api = new Proxy(
    {},
    {
      get:
        (_t, method: string) =>
        async (...args: any[]) => {
          calls.push({ method, args });
          return { body: { spec: { ports: [] } } };
        }
    }
  );
  const service = Object.create(K8sWorkloadService.prototype) as any;
  const kc = { makeApiClient: () => api };
  service.clusters = homeRegistry({ kc } as any);
  service.kubernetes = { kc, ensureKubeConfig: () => undefined };
  service.logger = { warn: () => undefined };
  service.upsertEnvSecret = async () => undefined;
  service.namespaces = { syncPrivilegedNamespace: async (ns: string) => synced.push(ns) };
  service.prisma = {
    project: { findFirst: async () => null },
    deployment: { findFirst: async () => ({ privileged: stored }) }
  };
  const contextOf = (method: string) =>
    calls.find((c) => c.method === method)!.args.find((a) => a?.spec)!.spec.template.spec
      .containers[0].securityContext;
  return { service, synced, contextOf };
}

test(
  'a redeploy keeps a privileged app privileged, and hardens every other app',
  withAllowed('true', async () => {
    const on = workload(true);
    await on.service.updateDeploymentImage('dind', 'project', 'docker:dind');
    assert.equal(on.contextOf('patchNamespacedDeployment').privileged, true);
    assert.deepEqual(on.synced, ['project']);
    const off = workload(false);
    await off.service.updateDeploymentImage('web', 'project', 'nginx:1');
    assert.equal(off.contextOf('patchNamespacedDeployment').privileged, null);
    assert.equal(off.contextOf('patchNamespacedDeployment').allowPrivilegeEscalation, false);
    assert.deepEqual(off.synced, []);
  })
);

test(
  'a stored flag has no effect once the instance setting is off',
  withAllowed(undefined, async () => {
    const { service, contextOf, synced } = workload(true);
    await service.updateDeploymentImage('dind', 'project', 'docker:dind');
    assert.equal(contextOf('patchNamespacedDeployment').privileged, null);
    await service.createDeployment({
      namespace: 'project',
      name: 'dind',
      image: 'docker:dind',
      ports: [{ name: 'http', containerPort: 2375, servicePort: 2375, protocol: 'TCP' }],
      privileged: true
    });
    assert.deepEqual(contextOf('createNamespacedDeployment'), hardenedSecurityContext());
    assert.deepEqual(synced, []);
  })
);

test('a blue/green clone runs with the privilege it is given, not the live one', () => {
  const blue = {
    metadata: { name: 'dind' },
    spec: {
      selector: {},
      template: {
        spec: {
          containers: [{ name: 'dind', image: 'a', securityContext: { privileged: true } }]
        }
      }
    }
  };
  const contextOf = (privileged?: boolean) =>
    buildGreenDeployment(blue, { image: 'b', tenantRuntimeClass: undefined, privileged }).spec!
      .template.spec!.containers[0].securityContext;
  assert.deepEqual(contextOf(true), { privileged: true });
  assert.deepEqual(contextOf(), hardenedSecurityContext());
});

function deployments(over: { superAdmin?: boolean; row?: object; fail?: string } = {}) {
  const row = { id: 'd1', name: 'dind', namespace: 'project', projectId: 'p1', privileged: false };
  const steps: string[] = [];
  const service = Object.create(DeploymentsService.prototype) as any;
  service.authz = { isUnrestrictedSuperAdmin: async () => over.superAdmin ?? true };
  service.audit = { log: async () => undefined };
  service.prisma = {
    project: { findUnique: async () => null },
    deployment: {
      findUnique: async () => ({ ...row, ...over.row }),
      update: async ({ data }: any) => {
        steps.push(`store ${data.privileged}`);
        return { ...row, ...data };
      }
    }
  };
  service.k8sWorkload = {
    getKubernetesDeployment: async () => ({}),
    syncPrivilegedNamespace: async () => {
      steps.push('sync');
    },
    updateDeploymentPrivileged: async (_n: string, _ns: string, value: boolean) => {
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
    await on.service.updateDeploymentPrivileged('d1', true, 'u1');
    assert.deepEqual(on.steps, ['store true', 'sync', 'patch true']);
    const off = deployments({ row: { privileged: true } });
    await off.service.updateDeploymentPrivileged('d1', false, 'u1');
    assert.deepEqual(off.steps, ['store false', 'patch false', 'sync']);
  })
);

test(
  'a failed change is rolled back and reported',
  withAllowed('true', async () => {
    const { service, steps } = deployments({ fail: 'apiserver said no' });
    await assert.rejects(service.updateDeploymentPrivileged('d1', true, 'u1'), (e: any) =>
      /apiserver said no/.test(JSON.stringify(e.getResponse()))
    );
    assert.deepEqual(steps, ['store true', 'sync', 'store false', 'sync']);
  })
);

test(
  'only a superadmin can change it, with a boolean, on an app no compose file owns',
  withAllowed('true', async () => {
    const change = (over: Parameters<typeof deployments>[0], value: unknown) => {
      const { service, steps } = deployments(over);
      return service
        .updateDeploymentPrivileged('d1', value, 'u1')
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
    const { service, steps } = deployments({ row: { privileged: true } });
    await assert.rejects(
      service.updateDeploymentPrivileged('d1', true, 'u1'),
      /tenant\.allowPrivileged/
    );
    await service.updateDeploymentPrivileged('d1', false, 'u1');
    assert.equal(steps[0], 'store false');
  })
);

test('a project with a privileged app cannot change organization', async () => {
  const none = { findMany: async () => [] };
  const db = {
    deployment: {
      findMany: async ({ where }: any) =>
        typeof where.projectId === 'string'
          ? [{ id: 'd1', name: 'dind', displayName: null, image: null, privileged: true }]
          : []
    },
    database: none,
    resourceBinding: none,
    jobStep: none,
    databaseOperation: none
  } as any;
  const project = { id: 'p1', name: 'Shop', namespace: 'acme-shop', organizationId: 'o1' };
  const blockers = await transferBlockers(db, project, null);
  assert.equal(blockers.length, 1);
  assert.match(blockers[0], /dind runs privileged/);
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
  assert.equal(check({ TENANT_ALLOW_PRIVILEGED: 'true' }), 'warn');
  assert.equal(check({}), 'fail');
});
