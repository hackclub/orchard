import 'reflect-metadata';
import test from 'node:test';
import assert from 'node:assert/strict';
import { ForbiddenException } from '@nestjs/common';
import { WorkloadConsumer } from '../src/engine/consumers/workload.consumer';
import { OrganizationsService } from '../src/organizations/organizations.service';
import { DeploymentsService } from '../src/projects/deployments.service';
import { healthCheckForCreate } from '../src/projects/health-check-resolve';
import { newAppResources } from '../src/projects/new-app-resources';

const MiB = 1024 * 1024;
const GiB = 1024 * MiB;

const noDefaults = {
  defaultPodCpuMilli: null,
  defaultPodMemoryBytes: null,
  newAppCpuMilli: null,
  newAppMemoryBytes: null
};

function creator(organization: Record<string, unknown> = noDefaults, overrides: any = {}) {
  const seen: any = { rows: [], live: [], sized: [], capped: [], webhooks: [], builds: [] };
  const service = Object.create(DeploymentsService.prototype) as any;
  const project = {
    id: 'p',
    namespace: 'ns',
    organizationId: 'o',
    ownerId: 'u',
    organization: { id: 'o', ...organization }
  };
  const createRow = async ({ data }: any) => {
    seen.rows.push(data);
    return { id: 'd', ...data };
  };
  const tables: any = {
    project: { findUnique: async () => project },
    deployment: {
      findFirst: async () => null,
      findUnique: async () => ({ id: 'd', name: 'web', project }),
      create: createRow,
      count: async () => 0
    },
    service: { create: async () => ({ id: 's' }) },
    servicePort: { createMany: async () => ({}) },
    deploymentEnvVar: { createMany: async () => ({}) },
    deploymentVolume: { createMany: async () => ({}) }
  };
  const fallback = {
    findMany: async () => [],
    findFirst: async () => null,
    findUnique: async () => null,
    count: async () => 0
  };
  const prisma: any = new Proxy(tables, {
    get: (target, key) =>
      key === '$transaction' ? async (fn: any) => fn(prisma) : (target[key] ?? fallback)
  });
  Object.assign(service, {
    prisma,
    logger: { log: () => undefined, warn: () => undefined },
    usersService: { findOrCreateByClerkId: async () => ({ id: 'u' }) },
    authz: {
      requireProjectEdit: async () => undefined,
      isUnrestrictedSuperAdmin: async () => true
    },
    environments: { resolveEnvironment: async () => ({ id: 'e', namespace: 'ns' }) },
    quotasService: {
      podSizing: async (_project: string, size: any) => {
        seen.sized.push(size);
        return { cpuMilli: size.cpuRequestMilli ?? 100, memoryBytes: size.memoryRequestBytes ?? 1 };
      },
      enforceOrgCapForNewPod: async (_org: string, size: any) => seen.capped.push(size),
      enforceProjectCapForNewPod: async () => undefined,
      enforceMemberAllowanceForNewPod: async () => undefined,
      applyProjectQuota: async () => undefined
    },
    nodesService: {
      assertPoolAssignable: async () => undefined,
      resolvePool: async () => null,
      toPlacementOverride: () => null
    },
    registryCredentials: { pullSecretsFor: async () => [] },
    k8sWorkload: {
      createDeployment: async (options: any) => {
        seen.live.push(options);
        return { ports: options.ports };
      }
    },
    audit: { log: async () => undefined },
    gitConnections: {
      forDeploy: async () => ({ id: 'g', name: 'work', baseUrl: 'https://gitlab.com' }),
      registerWebhook: async (...args: any[]) => seen.webhooks.push(args)
    },
    githubService: {
      parseRepoUrl: () => ({ owner: 'o', repo: 'r' }),
      verifyUserCanAccessRepo: async () => true,
      userMaintainsRepo: async () => true,
      findInstallationForRepo: async () => ({ installationId: 7n }),
      autoDeployUnavailableMessage: () => 'the App is not installed'
    },
    dockerService: { imagePathFor: async () => 'registry/web:1' },
    score: { applyForDeployment: async () => undefined },
    buildQueue: { recordActiveBuild: async () => undefined },
    loadSharedVarsForDeployment: async () => [],
    resolveOrReject: () => ({ resolved: [] }),
    assertVolumesUnclaimed: async () => undefined,
    resolvePlacementForProject: async () => ({ allowedNodes: null, deniedNodes: [] }),
    addInternalUrlsToDeployment: async (row: any) => row,
    githubCloneToken: async () => null,
    buildAndDeployAsync: async (...args: any[]) => seen.builds.push(args),
    ...overrides
  });
  return { service, seen };
}

test('an image app starts with its health check already on the pod and in the row', async () => {
  const { service, seen } = creator();
  await service.createDeployment(
    'p',
    { name: 'web', image: 'nginx:1', port: 3000, healthCheckPath: '/up' },
    'u'
  );
  const live = seen.live[0].healthCheck;
  assert.deepEqual(
    [live.enabled, live.type, live.path, live.port],
    [true, 'http', '/up', 3000],
    'the probe follows the app port instead of the probe default of 80'
  );
  assert.deepEqual(
    [live.livenessEnabled, live.readinessEnabled, live.startupEnabled],
    [true, true, false]
  );
  const row = seen.rows[0];
  assert.equal(row.healthCheckEnabled, true);
  assert.equal(row.healthCheckPath, '/up');
  assert.equal(row.healthCheckPort, 3000);
  assert.equal(row.healthCheckOverride, true);
});

test('a repository app stores the health check and auto-deploy with the row', async () => {
  const { service, seen } = creator();
  await service.createDeploymentFromGitHub(
    'p',
    {
      name: 'web',
      githubRepo: 'o/r',
      buildType: 'railpack',
      port: 3000,
      healthCheckPath: '/up',
      healthCheckPort: 9090,
      autoDeployEnabled: false
    },
    'u'
  );
  const row = seen.rows[0];
  assert.equal(row.healthCheckEnabled, true);
  assert.equal(row.healthCheckPort, 9090);
  assert.equal(row.autoDeployEnabled, false);
  assert.equal(seen.webhooks.length, 0);
});

test('auto-deploy that cannot work creates nothing', async () => {
  const { service, seen } = creator();
  service.githubService.findInstallationForRepo = async () => null;
  await assert.rejects(
    service.createDeploymentFromGitHub(
      'p',
      { name: 'web', githubRepo: 'o/r', buildType: 'railpack', autoDeployEnabled: true },
      'u'
    ),
    /not installed/
  );
  assert.equal(seen.rows.length, 0);
});

test('auto-deploy on another git provider installs its webhook', async () => {
  const { service, seen } = creator();
  await service.createDeploymentFromGitHub(
    'p',
    {
      name: 'web',
      gitConnectionId: 'g',
      repoUrl: 'https://gitlab.com/o/r',
      buildType: 'railpack',
      autoDeployEnabled: true
    },
    'u'
  );
  assert.equal(seen.rows[0].autoDeployEnabled, true);
  assert.deepEqual(seen.webhooks, [['g', 'https://gitlab.com/o/r']]);
});

test('a bad health check is refused before anything is created', async () => {
  for (const input of [
    { healthCheckPath: 'up' },
    { healthCheckPath: '' },
    { healthCheckPath: '/a b' },
    { healthCheckPath: '/up', healthCheckPort: 0 },
    { healthCheckPath: '/up', healthCheckPort: 70000 },
    { healthCheckPort: 3000 }
  ]) {
    const { service, seen } = creator();
    await assert.rejects(
      service.createDeployment('p', { name: 'web', image: 'nginx:1', ...input }, 'u'),
      /healthCheckP/,
      JSON.stringify(input)
    );
    assert.equal(seen.live.length, 0);
    assert.equal(seen.rows.length, 0);
  }
  assert.equal(healthCheckForCreate({}, 80), null);
});

test('new apps take the organization size for what they leave out, and quotas count it', async () => {
  const organization = {
    ...noDefaults,
    newAppCpuMilli: 500,
    newAppMemoryBytes: BigInt(GiB)
  };
  const image = creator(organization);
  await image.service.createDeployment(
    'p',
    { name: 'web', image: 'nginx:1', replicas: 2, cpuRequestMilli: null },
    'u'
  );
  assert.equal(image.seen.rows[0].cpuRequestMilli, 500);
  assert.equal(image.seen.rows[0].memoryRequestBytes, BigInt(GiB));
  assert.deepEqual(image.seen.capped[0], { cpuMilli: 1000, memoryBytes: 2 * GiB });

  const repo = creator(organization);
  await repo.service.createDeploymentFromGitHub(
    'p',
    { name: 'web', githubRepo: 'o/r', buildType: 'railpack', cpuRequestMilli: 250 },
    'u'
  );
  assert.equal(repo.seen.rows[0].cpuRequestMilli, 250);
  assert.equal(repo.seen.rows[0].memoryRequestBytes, BigInt(GiB));
});

test('compose services and unlimited apps do not take the organization size', () => {
  const organization = { newAppCpuMilli: 500, newAppMemoryBytes: BigInt(GiB) };
  assert.deepEqual(newAppResources({ composeStackId: 'c' }, organization), {
    cpuRequestMilli: null,
    memoryRequestBytes: null
  });
  assert.deepEqual(newAppResources({ cpuRequestMilli: 0 }, organization), {
    cpuRequestMilli: 0,
    memoryRequestBytes: null
  });
});

function organizations(allowed = true) {
  const updates: any[] = [];
  const audits: any[] = [];
  const service = Object.create(OrganizationsService.prototype) as any;
  Object.assign(service, {
    usersService: { findOrCreateByClerkId: async () => ({ id: 'u' }) },
    authz: {
      requireOrgAdmin: async () => {
        if (!allowed) throw new ForbiddenException('admins only');
      }
    },
    audit: { log: async (event: any) => audits.push(event) },
    prisma: {
      organizationMember: { findUnique: async () => null },
      organization: {
        findUnique: async () => ({
          newAppCpuMilli: null,
          newAppMemoryBytes: BigInt(256 * MiB),
          cpuLimitMilli: 2000,
          memoryLimitBytes: BigInt(4 * GiB)
        }),
        update: async ({ data }: any) => {
          updates.push(data);
          return { id: 'o', name: 'Org', ...data };
        }
      }
    }
  });
  return { service, updates, audits };
}

test('organization admins set and clear the size new apps start with', async () => {
  const { service, updates, audits } = organizations();
  await service.updateOrganization('o', 'u', { newAppCpuMilli: 500, newAppMemoryBytes: GiB });
  await service.updateOrganization('o', 'u', { newAppCpuMilli: null });
  assert.deepEqual(updates, [
    { newAppCpuMilli: 500, newAppMemoryBytes: GiB },
    { newAppCpuMilli: null }
  ]);
  assert.match(JSON.stringify(audits[0]), new RegExp(`${256 * MiB},${GiB}`));
});

test('the size for new apps is checked against the organization limits', async () => {
  for (const body of [
    { newAppCpuMilli: 0 },
    { newAppCpuMilli: 1.5 },
    { newAppCpuMilli: '500' },
    { newAppCpuMilli: 2001 },
    { newAppMemoryBytes: -1 },
    { newAppMemoryBytes: 5 * GiB }
  ]) {
    const { service, updates } = organizations();
    await assert.rejects(
      service.updateOrganization('o', 'u', body),
      /for new apps/,
      JSON.stringify(body)
    );
    assert.equal(updates.length, 0);
  }
});

test('someone who is not an admin is refused before the size is looked at', async () => {
  const { service } = organizations(false);
  await assert.rejects(service.updateOrganization('o', 'u', { newAppCpuMilli: 0 }), /admins only/);
});

function relinker(over: Record<string, unknown> = {}, maintains = false) {
  const updates: any[] = [];
  const service = Object.create(DeploymentsService.prototype) as any;
  Object.assign(service, {
    usersService: { findOrCreateByClerkId: async () => ({ id: 'u' }) },
    authz: { requireProjectEdit: async () => undefined },
    audit: { log: async () => undefined },
    getDeployment: async () => ({ id: 'd' }),
    githubService: {
      parseRepoUrl: () => ({ owner: 'o', repo: 'r' }),
      verifyUserCanAccessRepo: async () => true,
      userMaintainsRepo: async () => maintains,
      findInstallationForRepo: async () => ({ installationId: 8n })
    },
    prisma: {
      deployment: {
        findUnique: async () => ({
          id: 'd',
          name: 'web',
          projectId: 'p',
          project: { id: 'p', organizationId: 'o' },
          githubRepo: 'https://github.com/o/r.git',
          githubBranch: 'main',
          githubInstallationId: 7n,
          gitConnectionId: null,
          buildType: 'dockerfile',
          dockerfilePath: 'apps/web/Dockerfile',
          autoDeployEnabled: true,
          autoDeployBranch: null,
          ...over
        }),
        update: async ({ data }: any) => updates.push(data)
      }
    }
  });
  return { service, updates };
}

test('changing only the branch keeps the repository, installation and build settings', async () => {
  const { service, updates } = relinker();
  await service.updateDeploymentGitHubRepo('d', { repoUrl: '', branch: 'production' }, 'u');
  assert.deepEqual(updates, [
    {
      githubRepo: 'https://github.com/o/r.git',
      githubBranch: 'production',
      dockerfilePath: 'apps/web/Dockerfile',
      githubInstallationId: 7n,
      autoDeployEnabled: true,
      autoDeployBranch: null,
      repoLinkedBy: 'u'
    }
  ]);
});

test('moving to a repository the user does not maintain still drops the installation', async () => {
  const { service, updates } = relinker();
  await service.updateDeploymentGitHubRepo('d', { repoUrl: 'o/other', branch: 'main' }, 'u');
  assert.equal(updates[0].githubRepo, 'https://github.com/o/other');
  assert.equal(updates[0].githubInstallationId, null);
  assert.equal(updates[0].autoDeployEnabled, false);
});

function adopt(row: Record<string, unknown>, limits: Record<string, string>) {
  const updates: any[] = [];
  const consumer = Object.create(WorkloadConsumer.prototype) as any;
  consumer.logger = { log: () => undefined, warn: () => undefined };
  consumer.prisma = {
    deployment: {
      findUnique: async () => ({
        replicas: 1,
        stopped: false,
        image: 'example/app:v1',
        cpuRequestMilli: null,
        memoryRequestBytes: null,
        deployStrategy: 'rollingUpdate',
        imagePullPolicy: 'IfNotPresent',
        buildStatus: 'succeeded',
        project: { organization: noDefaults },
        ...row
      }),
      update: async ({ data }: any) => updates.push(data)
    },
    k8sApplyItem: { count: async () => 0 }
  };
  const live = {
    metadata: {},
    spec: {
      replicas: 1,
      template: {
        spec: {
          containers: [
            {
              image: 'example/app:v1',
              imagePullPolicy: 'IfNotPresent',
              resources: { requests: limits, limits }
            }
          ]
        }
      }
    }
  };
  return consumer.adoptWorkloadSpec('d', live).then(() => updates);
}

test('a size Orchard filled in is not read back as one the user chose', async () => {
  assert.deepEqual(await adopt({}, { cpu: '100m', memory: '128Mi' }), []);
  assert.deepEqual(
    await adopt({ memoryRequestBytes: BigInt(GiB) }, { cpu: '100m', memory: '1Gi' }),
    []
  );
});

test('a size changed with kubectl is still adopted', async () => {
  assert.deepEqual(await adopt({}, { cpu: '100m', memory: '2Gi' }), [
    { memoryRequestBytes: BigInt(2 * GiB) }
  ]);
});

test('a deployment reports the size it runs with, whether or not it chose one', async () => {
  const service = Object.create(DeploymentsService.prototype) as any;
  let off = false;
  service.quotasService = { limitsOff: async () => off };
  const row = {
    image: 'example/app:v1',
    cpuRequestMilli: null as number | null,
    memoryRequestBytes: BigInt(GiB) as bigint | null,
    project: { organization: noDefaults }
  };
  assert.deepEqual(await service.effectiveResources(row), {
    effectiveCpuRequestMilli: 100,
    effectiveMemoryRequestBytes: GiB
  });
  const unlimited = { effectiveCpuRequestMilli: null, effectiveMemoryRequestBytes: null };
  assert.deepEqual(
    await service.effectiveResources({ ...row, cpuRequestMilli: 0, memoryRequestBytes: null }),
    unlimited
  );
  off = true;
  assert.deepEqual(await service.effectiveResources(row), unlimited);
});
