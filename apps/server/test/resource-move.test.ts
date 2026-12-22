import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { ResourceMoveService } from '../src/projects/resource-move.service';
import {
  DatabaseOperationsService,
  findStaleDatabaseEnvDeployments
} from '../src/projects/database-operations.service';
import { SecretCryptoService } from '../src/crypto/secret-crypto.service';
import { podResourcesFor } from '../src/kubernetes/presets';

function makeCrypto() {
  const svc = new SecretCryptoService();
  return svc;
}

function makeMoveHarness(overrides: Record<string, any> = {}) {
  const callLog: string[] = [];
  const srcProject = {
    id: 'proj-src',
    name: 'Source App',
    slug: 'source-app',
    namespace: 'orchard-org-source',
    organizationId: 'org-1',
    ownerId: 'user-1',
    organization: { id: 'org-1', name: 'Hack Club', slug: 'hack-club' }
  };
  const destProject = {
    id: 'proj-dest',
    name: 'The Game',
    slug: 'the-game',
    namespace: 'orchard-org-the-game',
    organizationId: 'org-1',
    ownerId: 'user-1',
    organization: { id: 'org-1', name: 'Hack Club', slug: 'hack-club' }
  };
  const otherOrgProject = {
    id: 'proj-other-org',
    name: 'Other Org',
    slug: 'other-org',
    namespace: 'orchard-other-org',
    organizationId: 'org-2',
    ownerId: 'user-2',
    organization: { id: 'org-2', name: 'Other', slug: 'other' }
  };
  const srcEnv = {
    id: 'env-src',
    name: 'production',
    slug: 'production',
    namespace: 'orchard-org-source',
    clusterId: 'home'
  };
  const destEnv = {
    id: 'env-dest',
    name: 'production',
    slug: 'production',
    namespace: 'orchard-org-the-game',
    clusterId: 'home'
  };

  const baseDeployment: any = {
    id: 'dep-1',
    name: 'web',
    displayName: 'Web',
    projectId: srcProject.id,
    environmentId: srcEnv.id,
    namespace: srcEnv.namespace,
    image: 'registry.orchard.test/orchard/orchard-org-source-web:abc123',
    githubRepo: 'hackclub/theplatform',
    githubBranch: 'main',
    autoDeployEnabled: true,
    autoDeployBranch: 'main',
    healthCheckEnabled: true,
    healthCheckType: 'http',
    healthCheckPath: '/up',
    healthCheckPort: 3000,
    replicas: 2,
    stopped: false,
    buildStatus: 'ready',
    composeStackId: null,
    deployStrategy: 'rollingUpdate',
    imagePullPolicy: 'always',
    pdbMinAvailable: null,
    devices: null,
    nodePoolId: null,
    placementOverride: null,
    cpuRequestMilli: 500,
    memoryRequestBytes: BigInt(1024 * 1024 * 1024),
    tailscaleExposed: false,
    tailscaleExposedBy: null,
    project: srcProject,
    environment: srcEnv,
    services: [
      {
        id: 'svc-1',
        name: 'web',
        port: 3000,
        targetPort: 3000,
        protocol: 'TCP',
        type: 'internal',
        ports: [
          {
            id: 'p-1',
            name: 'http',
            port: 3000,
            targetPort: 3000,
            protocol: 'TCP',
            publicEnabled: false,
            publicPort: null,
            preserveClientIp: false
          }
        ]
      }
    ],
    ingresses: [
      {
        id: 'ing-1',
        projectId: srcProject.id,
        environmentId: srcEnv.id,
        deploymentId: 'dep-1',
        serviceId: 'svc-1',
        name: 'web-ing',
        namespace: srcEnv.namespace,
        host: 'platform.hackclub.com',
        path: '/',
        pathType: 'Prefix',
        tlsSecretName: 'web-tls',
        tlsHosts: ['platform.hackclub.com'],
        ingressClass: 'traefik',
        entrypoints: ['websecure'],
        annotations: {},
        protectionMode: 'none',
        redirectTarget: null,
        servicePort: 3000
      }
    ],
    volumes: [],
    envVars: [
      { key: 'RAILS_ENV', value: 'production', secret: false },
      { key: 'SECRET_KEY_BASE', value: 'super-secret-value', secret: true }
    ],
    resourceBindings: [],
    imageHistory: [{ image: 'registry.orchard.test/orchard/orchard-org-source-web:abc123' }]
  };

  const createdCreds: any[] = [];
  const createdDeployments: any[] = [];
  const allowedRepos: any[] = [];
  const emittedEvents: any[] = [];

  const prisma: any = {
    project: {
      findUnique: async ({ where }: any) => {
        if (where.id === destProject.id) return destProject;
        if (where.id === srcProject.id) return srcProject;
        if (where.id === otherOrgProject.id) return otherOrgProject;
        return null;
      }
    },
    environment: {
      findUnique: async ({ where }: any) => {
        if (where.namespace === srcEnv.namespace) return srcEnv;
        if (where.namespace === destEnv.namespace) return destEnv;
        return null;
      }
    },
    deployment: {
      findUnique: async ({ where }: any) => {
        if (where.id === baseDeployment.id)
          return { ...baseDeployment, ...(overrides.deployment ?? {}) };
        if (overrides.extraDeployments?.[where.id]) return overrides.extraDeployments[where.id];
        return null;
      },
      findFirst: async () => overrides.deploymentClash ?? null,
      findMany: async () => overrides.orgDeployments ?? [],
      update: async (args: any) => {
        callLog.push(`prisma.deployment.update:${args.data.namespace}`);
        return args.data;
      }
    },
    service: {
      findFirst: async () => overrides.serviceClash ?? null,
      update: async (args: any) => {
        callLog.push(`prisma.service.update:${args.data.name}`);
        return args.data;
      }
    },
    ingress: {
      findUnique: async ({ where }: any) => {
        if (overrides.ingress && where.id === overrides.ingress.id) return overrides.ingress;
        if (where.id === 'ing-1') {
          return {
            ...baseDeployment.ingresses[0],
            project: srcProject,
            environment: srcEnv,
            deployment: { id: 'dep-1', name: 'web', displayName: 'Web' },
            service: baseDeployment.services[0]
          };
        }
        return null;
      },
      findFirst: async () => overrides.ingressClash ?? null,
      findMany: async () => overrides.siblingIngresses ?? [],
      update: async (args: any) => {
        callLog.push(`prisma.ingress.update:${args.data.namespace}/${args.data.name}`);
        return {
          ...baseDeployment.ingresses[0],
          ...args.data
        };
      }
    },
    buildRun: {
      findFirst: async () => overrides.activeBuildRun ?? null
    },
    database: {
      findUnique: async ({ where }: any) =>
        overrides.database?.id === where.id ? overrides.database : null,
      findFirst: async () => overrides.databaseClash ?? null,
      findMany: async () => [],
      update: async (args: any) => {
        callLog.push(`prisma.database.update:${args.data.projectId}`);
        return { ...(overrides.database ?? {}), ...args.data };
      }
    },
    databaseOperation: {
      findFirst: async () => overrides.activeDbOp ?? null,
      create: async ({ data }: any) => {
        callLog.push(`prisma.databaseOperation.create:${data.kind}`);
        return { id: 'op-shared-1', ...data };
      }
    },
    databaseBackup: {
      findMany: async () => overrides.databaseBackups ?? []
    },
    resourceBinding: {
      findMany: async () => overrides.inboundBindings ?? []
    },
    environmentSharedVar: {
      findMany: async () => overrides.destSharedVars ?? []
    },
    job: {
      findUnique: async ({ where }: any) => (overrides.job?.id === where.id ? overrides.job : null),
      findFirst: async () => overrides.jobClash ?? null,
      update: async (args: any) => {
        callLog.push(`prisma.job.update:${args.data.projectId}`);
        return args.data;
      }
    },
    jobStep: {
      findMany: async () => overrides.referencingJobs ?? []
    },
    jobRun: {
      findFirst: async () => overrides.activeJobRun ?? null
    },
    composeStack: {
      findUnique: async ({ where }: any) =>
        overrides.composeStack?.id === where.id ? overrides.composeStack : null,
      findFirst: async () => overrides.composeStackClash ?? null,
      update: async (args: any) => {
        callLog.push(`prisma.composeStack.update:${args.data.projectId}`);
        return args.data;
      }
    },
    registryCredential: {
      findMany: async ({ where }: any) => {
        if (where.projectId === srcProject.id) return overrides.srcRegistryCreds ?? [];
        if (where.projectId === destProject.id) return overrides.destRegistryCreds ?? [];
        return [];
      },
      createMany: async ({ data }: any) => {
        callLog.push('prisma.registryCredential.createMany');
        createdCreds.push(...data);
        return { count: data.length };
      }
    },
    pod: { deleteMany: async () => ({ count: 0 }) },
    k8sWorkload: { deleteMany: async () => ({ count: 0 }) },
    deploymentCrashState: { deleteMany: async () => ({ count: 0 }) },
    k8sObject: { deleteMany: async () => ({ count: 0 }) },
    $transaction: async (fn: any) => {
      callLog.push('prisma.$transaction.start');
      const res = await fn(prisma);
      callLog.push('prisma.$transaction.end');
      return res;
    }
  };

  const canEdit = overrides.canEdit ?? true;
  const destCanEdit = overrides.destCanEdit ?? true;
  const projectAccess: any = {
    assertDeploymentView: async () => ({
      user: { id: 'user-1', email: 'echo@hackclub.com' },
      access: { canEdit }
    }),
    assertDatabaseView: async () => ({
      user: { id: 'user-1', email: 'echo@hackclub.com' },
      access: { canEdit }
    }),
    assertProjectView: async (projectId: string) => ({
      user: { id: 'user-1', email: 'echo@hackclub.com' },
      access: { canEdit: projectId === destProject.id ? destCanEdit : canEdit }
    })
  };

  const environments: any = {
    resolveEnvironment: async (projectId: string) => {
      if (overrides.destEnv) return overrides.destEnv;
      return projectId === destProject.id ? destEnv : srcEnv;
    }
  };

  const deployments: any = {
    resolvePlacementForProject: async () => ({ allowedNodes: [], deniedNodes: [] }),
    loadHealthCheckOptions: async () => ({
      enabled: true,
      type: 'http',
      path: '/up',
      port: 3000
    }),
    loadStartArgs: async () => undefined,
    reapplyEnvForResource: async () => []
  };

  const databases: any = {
    hasBackupStorage: () => false
  };

  const dbOperations: any = {
    sourceFromDatabase: async (id: string) => ({
      databaseId: id,
      organizationId: 'org-1',
      projectId: srcProject.id,
      namespace: srcEnv.namespace,
      clusterName: 'db-1',
      serverName: 'db-1',
      dbName: 'app',
      dbUser: 'app',
      dbPassword: 'pw',
      storageSize: '10Gi',
      replicas: 1,
      pgMajor: 17,
      pgParameters: null,
      sharedPreloadLibs: null,
      cpuRequestMilli: null,
      memoryRequestBytes: null,
      nodePoolId: null,
      placementOverride: null
    }),
    enqueue: async (input: any) => {
      callLog.push(`dbOperations.enqueue:${input.kind}`);
      return { id: 'op-cnpg-1', status: 'pending', phase: 'queued', ...input };
    }
  };

  const ingress: any = {
    recreateIngressesInNamespace: async (fromNs: string, toNs: string, list: any[]) => {
      callLog.push(`ingress.recreate:${fromNs}->${toNs}:${list.map((i) => i.newName).join(',')}`);
      if (overrides.failIngressRecreate) {
        throw new Error('ingress webhook rejected');
      }
    }
  };

  const resourceBindings: any = {
    valuesFor: async () => ({})
  };

  const registryCredentials: any = {
    syncProject: async (pid: string) => {
      callLog.push(`registryCredentials.syncProject:${pid}`);
    },
    syncNamespace: async (_pid: string, ns: string) => {
      callLog.push(`registryCredentials.syncNamespace:${ns}`);
    },
    pullSecretsFor: async () => [{ name: 'orchard-registry-credentials' }]
  };

  const quotas: any = {
    resolvePodResources: async () => ({ cpuMilli: 500, memoryBytes: 1024 * 1024 * 1024 }),
    podSizing: async () => ({ cpuMilli: 500, memoryBytes: 1024 * 1024 * 1024 }),
    enforceProjectCapForNewPod: async () => {},
    enforceMemberAllowanceForNewPod: async () => {},
    applyProjectQuota: async () => {}
  };

  const nodes: any = {
    resolvePool: async () => null,
    toPlacementOverride: () => null
  };

  const tailscale: any = {
    cleanupDeployment: async () => {},
    exposeDeployment: async () => {}
  };

  const audit: any = { log: async () => {} };
  const orgEvents: any = { emit: (e: any) => emittedEvents.push(e) };
  const crypto = makeCrypto();

  const k8sWorkload: any = {
    createDeployment: async (spec: any) => {
      callLog.push(`k8sWorkload.createDeployment:${spec.namespace}/${spec.name}`);
      createdDeployments.push(spec);
    },
    deleteDeployment: async (name: string, ns: string) => {
      callLog.push(`k8sWorkload.deleteDeployment:${ns}/${name}`);
    }
  };

  const k8sNetwork: any = {
    createDeploymentService: async () => {},
    deleteService: async (ns: string, name: string) => {
      callLog.push(`k8sNetwork.deleteService:${ns}/${name}`);
    },
    copySecretIfExists: async (fromNs: string, name: string, toNs: string) => {
      callLog.push(`k8sNetwork.copySecret:${fromNs}->${toNs}/${name}`);
    },
    deleteIngress: async (ns: string, name: string) => {
      callLog.push(`k8sNetwork.deleteIngress:${ns}/${name}`);
    },
    unexposeAllDeploymentPortsPublic: async () => {},
    deletePublicDeploymentNetworkPolicy: async () => {}
  };

  const registry: any = {
    clusterOf: async () => 'home',
    name: (id: string) => id,
    setting: (_clusterId: string, key: string) => (key === 'registryProject' ? 'orchard' : '')
  };

  const registryImagePolicy: any = {
    allowReposInNamespace: async (ns: string, repos: string[]) => {
      callLog.push(`registryImagePolicy.allow:${ns}`);
      allowedRepos.push({ ns, repos });
    },
    reconcile: async () => {}
  };

  const svc = new ResourceMoveService(
    prisma,
    projectAccess,
    environments,
    deployments,
    databases,
    dbOperations,
    ingress,
    resourceBindings,
    registryCredentials,
    quotas,
    nodes,
    tailscale,
    audit,
    orgEvents,
    crypto,
    k8sWorkload,
    k8sNetwork,
    registry,
    registryImagePolicy
  );

  return {
    svc,
    callLog,
    createdCreds,
    createdDeployments,
    allowedRepos,
    emittedEvents,
    srcProject,
    destProject,
    otherOrgProject,
    srcEnv,
    destEnv,
    baseDeployment
  };
}

describe('ResourceMoveService — deployment move', () => {
  it('returns 404 when destination project is in a different organization', async () => {
    const { svc, otherOrgProject } = makeMoveHarness();
    await assert.rejects(
      () =>
        svc.previewDeploymentMove('dep-1', { destinationProjectId: otherOrgProject.id }, 'clerk-1'),
      NotFoundException
    );
  });

  it('returns 403 when caller lacks edit permission on source or destination project', async () => {
    const h1 = makeMoveHarness({ canEdit: false });
    await assert.rejects(
      () =>
        h1.svc.previewDeploymentMove(
          'dep-1',
          { destinationProjectId: h1.destProject.id },
          'clerk-1'
        ),
      ForbiddenException
    );

    const h2 = makeMoveHarness({ destCanEdit: false });
    await assert.rejects(
      () =>
        h2.svc.previewDeploymentMove(
          'dep-1',
          { destinationProjectId: h2.destProject.id },
          'clerk-1'
        ),
      ForbiddenException
    );
  });

  it('blocks apps with PVC volumes, active builds, compose children, and cross-cluster destinations', async () => {
    const h = makeMoveHarness({
      deployment: {
        composeStackId: 'stack-1',
        buildStatus: 'building',
        volumes: [{ name: 'data', type: 'pvc', mountPath: '/data', readOnly: false }]
      },
      destEnv: {
        id: 'env-member',
        name: 'production',
        slug: 'production',
        namespace: 'orchard-org-the-game',
        clusterId: 'member-1'
      }
    });

    const preview = await h.svc.previewDeploymentMove(
      'dep-1',
      { destinationProjectId: h.destProject.id },
      'clerk-1'
    );
    assert.equal(preview.blockers.length, 4);
    assert.ok(preview.blockers.some((b) => b.includes('persistent volume')));
    assert.ok(preview.blockers.some((b) => b.includes('compose stack')));
    assert.ok(preview.blockers.some((b) => b.includes('build is currently running')));
    assert.ok(preview.blockers.some((b) => b.includes('Moving between clusters')));

    await assert.rejects(
      () => h.svc.moveDeployment('dep-1', { destinationProjectId: h.destProject.id }, 'clerk-1'),
      BadRequestException
    );
  });

  it('previews everything that will move including secrets, domains, build source, and registry credentials', async () => {
    const h = makeMoveHarness({
      srcRegistryCreds: [
        { registry: 'dhi.io', username: 'hackclub', password: 'sealed-dhi-password' },
        { registry: 'ghcr.io', username: 'old-user', password: 'sealed-ghcr-password' }
      ],
      destRegistryCreds: [{ registry: 'ghcr.io', username: 'dest-user' }]
    });

    const preview = await h.svc.previewDeploymentMove(
      'dep-1',
      { destinationProjectId: h.destProject.id },
      'clerk-1'
    );

    assert.equal(preview.blockers.length, 0);
    assert.deepEqual(preview.registryCredentialsToCopy, [
      { registry: 'dhi.io', username: 'hackclub' }
    ]);
    assert.ok(preview.warnings.some((w) => w.code === 'registry_credential_exists'));
    const kinds = new Set((preview.items ?? []).map((i) => i.kind));
    assert.ok(kinds.has('build_source'));
    assert.ok(kinds.has('env'));
    assert.ok(kinds.has('resources'));
    assert.ok(kinds.has('health_check'));
    assert.ok(kinds.has('auto_deploy'));
    assert.ok(kinds.has('domain'));
    assert.ok(kinds.has('registry_credential'));
  });

  it('copies missing registry credentials, keeps secrets/health checks, and creates destination ingress before deleting source ingress', async () => {
    const prevPull = process.env.DOCKER_REGISTRY_PULL;
    process.env.DOCKER_REGISTRY_PULL = 'registry.orchard.test';
    try {
      const h = makeMoveHarness({
        srcRegistryCreds: [
          { registry: 'dhi.io', username: 'hackclub', password: 'sealed-dhi-password' }
        ],
        destRegistryCreds: []
      });

      const res = await h.svc.moveDeployment(
        'dep-1',
        { destinationProjectId: h.destProject.id },
        'clerk-1'
      );

      assert.equal(res.projectId, h.destProject.id);
      assert.deepEqual(res.copiedRegistryCredentials, ['dhi.io']);
      assert.equal(h.createdCreds.length, 1);
      assert.equal(h.createdCreds[0].registry, 'dhi.io');
      assert.equal(h.createdCreds[0].password, 'sealed-dhi-password');

      assert.equal(h.createdDeployments.length, 1);
      const envMap = new Map(h.createdDeployments[0].env.map((e: any) => [e.key, e.value]));
      assert.equal(envMap.get('SECRET_KEY_BASE'), 'super-secret-value');
      assert.equal(envMap.get('RAILS_ENV'), 'production');
      assert.equal(h.createdDeployments[0].healthCheck.path, '/up');
      assert.equal(h.allowedRepos.length, 1);
      assert.deepEqual(h.allowedRepos[0].repos, [
        'orchard-org-source-web',
        'orchard-org-source-web'
      ]);

      const createDepIdx = h.callLog.findIndex((c) =>
        c.startsWith('k8sWorkload.createDeployment:')
      );
      const recreateIngIdx = h.callLog.findIndex((c) => c.startsWith('ingress.recreate:'));
      const txStartIdx = h.callLog.findIndex((c) => c === 'prisma.$transaction.start');
      const deleteOldIngIdx = h.callLog.findIndex((c) => c.startsWith('k8sNetwork.deleteIngress:'));
      const deleteOldDepIdx = h.callLog.findIndex((c) =>
        c.startsWith('k8sWorkload.deleteDeployment:')
      );

      assert.ok(createDepIdx >= 0 && recreateIngIdx > createDepIdx);
      assert.ok(txStartIdx > recreateIngIdx, 'new ingress must be created before updating DB');
      assert.ok(
        deleteOldIngIdx > txStartIdx,
        'old ingress must be deleted after new ingress is live'
      );
      assert.ok(
        deleteOldDepIdx > txStartIdx,
        'old deployment must be deleted after DB namespace update'
      );
    } finally {
      if (prevPull === undefined) delete process.env.DOCKER_REGISTRY_PULL;
      else process.env.DOCKER_REGISTRY_PULL = prevPull;
    }
  });

  it('keeps the size of the app instead of taking the organization size for new apps', async () => {
    const GiB = 1024 * 1024 * 1024;
    const organization = {
      defaultPodCpuMilli: null,
      defaultPodMemoryBytes: null,
      newAppCpuMilli: 4000,
      newAppMemoryBytes: BigInt(8 * GiB)
    };
    for (const [deployment, expected] of [
      [{}, { cpuMilli: 500, memoryBytes: GiB }],
      [
        { cpuRequestMilli: null, memoryRequestBytes: null },
        { cpuMilli: 100, memoryBytes: GiB / 8 }
      ],
      [
        { image: 'redis:7', cpuRequestMilli: null, memoryRequestBytes: null },
        { cpuMilli: 500, memoryBytes: GiB }
      ]
    ] as const) {
      const h = makeMoveHarness({ deployment });
      Object.assign(h.destProject.organization, organization);
      (h.svc as any).quotas.podSizing = async (_project: string, size: any, image: any) =>
        podResourcesFor(image, organization, size);
      const update = (h.svc as any).prisma.deployment.update;
      const rows: any[] = [];
      (h.svc as any).prisma.deployment.update = async (args: any) => {
        rows.push(args.data);
        return update(args);
      };
      await h.svc.moveDeployment('dep-1', { destinationProjectId: h.destProject.id }, 'clerk-1');
      assert.deepEqual(h.createdDeployments[0].resources, expected);
      assert.equal(rows.length, 1);
      assert.equal('cpuRequestMilli' in rows[0] || 'memoryRequestBytes' in rows[0], false);
    }
  });

  it('rolls back destination deployment when destination ingress creation fails', async () => {
    const h = makeMoveHarness({ failIngressRecreate: true });

    await assert.rejects(
      () => h.svc.moveDeployment('dep-1', { destinationProjectId: h.destProject.id }, 'clerk-1'),
      /ingress webhook rejected/
    );

    assert.ok(h.callLog.includes('k8sWorkload.deleteDeployment:orchard-org-the-game/web'));
    assert.ok(!h.callLog.includes('prisma.$transaction.start'));
  });
});

describe('ResourceMoveService — database move', () => {
  it('previews storage, extensions, bound apps, and hardcoded stale DATABASE_URL references', async () => {
    const db = {
      id: 'db-1',
      name: 'main-db',
      projectId: 'proj-src',
      environmentId: 'env-src',
      namespace: 'orchard-org-source',
      clusterName: 'db-main',
      host: 'db-main-rw.orchard-org-source.svc.cluster.local',
      port: 5432,
      mode: 'cnpg',
      status: 'ready',
      pgMajor: 17,
      storageSize: '20Gi',
      replicas: 1,
      poolerEnabled: true,
      publicEnabled: false,
      publicPort: null,
      backupScheduleCron: '0 3 * * *',
      backupScheduleDisabled: false,
      installedExtensions: ['pgvector', 'pg_trgm'],
      cpuRequestMilli: 500,
      memoryRequestBytes: BigInt(512 * 1024 * 1024),
      project: {
        id: 'proj-src',
        name: 'Source App',
        slug: 'source-app',
        namespace: 'orchard-org-source',
        organizationId: 'org-1',
        ownerId: 'user-1',
        organization: { id: 'org-1', name: 'Hack Club', slug: 'hack-club' }
      },
      environment: {
        id: 'env-src',
        name: 'production',
        slug: 'production',
        namespace: 'orchard-org-source',
        clusterId: 'home'
      }
    };

    const h = makeMoveHarness({
      database: db,
      inboundBindings: [
        { deployment: { id: 'dep-bound', name: 'api', displayName: 'API', projectId: 'proj-dest' } }
      ],
      orgDeployments: [
        {
          id: 'dep-manual',
          name: 'worker',
          displayName: 'Worker',
          namespace: 'orchard-org-source',
          projectId: 'proj-src',
          project: { name: 'Source App' },
          envVars: [
            {
              key: 'DATABASE_URL',
              value: 'postgresql://app:pw@db-main-rw.orchard-org-source.svc.cluster.local:5432/app',
              secret: true
            }
          ]
        }
      ]
    });

    const preview = await h.svc.previewDatabaseMove(
      'db-1',
      { destinationProjectId: h.destProject.id },
      'clerk-1'
    );

    assert.equal(preview.blockers.length, 0);
    assert.equal(preview.staleDeployments?.length, 1);
    assert.equal(preview.staleDeployments?.[0].name, 'Worker');
    assert.deepEqual(preview.staleDeployments?.[0].envKeys, ['DATABASE_URL']);
    assert.ok(preview.warnings.some((w) => w.code === 'stale_env_references'));
    assert.ok(
      preview.items?.some((i) => i.kind === 'extensions' && i.detail?.includes('pgvector'))
    );
    assert.ok(preview.items?.some((i) => i.kind === 'bound_apps' && i.detail?.includes('API')));

    const op = await h.svc.moveDatabase(
      'db-1',
      { destinationProjectId: h.destProject.id },
      'clerk-1'
    );
    assert.equal(op.kind, 'move');
    assert.ok(h.callLog.includes('dbOperations.enqueue:move'));
  });

  it('findStaleDatabaseEnvDeployments never leaks secret values and catches both FQDN and same-namespace short hosts', async () => {
    const prisma: any = {
      deployment: {
        findMany: async () => [
          {
            id: 'd1',
            name: 'api',
            displayName: null,
            namespace: 'ns-old',
            projectId: 'p1',
            project: { name: 'Old' },
            envVars: [
              {
                key: 'DATABASE_URL',
                value: 'postgres://u:secret123@db1-rw:5432/app',
                secret: true
              },
              { key: 'OTHER', value: 'unrelated', secret: false }
            ]
          },
          {
            id: 'd2',
            name: 'other',
            displayName: null,
            namespace: 'ns-dest',
            projectId: 'p2',
            project: { name: 'Dest' },
            envVars: [
              { key: 'DATABASE_URL', value: 'postgres://u:secret@db1-rw:5432/app', secret: true }
            ]
          }
        ]
      }
    };
    const stale = await findStaleDatabaseEnvDeployments(prisma, makeCrypto(), {
      organizationId: 'org-1',
      oldHost: 'db1-rw.ns-old.svc.cluster.local',
      oldCluster: 'db1',
      oldNamespace: 'ns-old'
    });
    assert.equal(stale.length, 1);
    assert.equal(stale[0].id, 'd1');
    assert.deepEqual(stale[0].envKeys, ['DATABASE_URL']);
    assert.ok(!JSON.stringify(stale).includes('secret123'));
  });

  it('DatabaseOperationsService cutOver records updated bound apps and stale hardcoded apps', async () => {
    const reapplied: string[] = [];
    let savedResult: any = null;
    const prisma: any = {
      database: {
        findUnique: async () => ({
          id: 'db-1',
          name: 'appdb',
          projectId: 'proj-src',
          environmentId: 'env-src',
          namespace: 'ns-src',
          clusterName: 'db-old',
          host: 'db-old-rw.ns-src.svc.cluster.local',
          poolerEnabled: false,
          r2ProxyAccessKey: null
        }),
        update: async ({ data }: any) => ({
          id: 'db-1',
          name: data.name,
          projectId: data.projectId,
          environmentId: data.environmentId,
          namespace: data.namespace,
          clusterName: data.clusterName,
          host: data.host,
          poolerEnabled: false,
          r2ProxyAccessKey: null
        })
      },
      databasePod: { deleteMany: async () => ({ count: 0 }) },
      k8sObject: { deleteMany: async () => ({ count: 0 }) },
      resourceBinding: {
        findMany: async () => [
          {
            deployment: {
              id: 'dep-bound',
              name: 'web',
              displayName: 'Web',
              projectId: 'proj-dest',
              project: { name: 'Dest' }
            }
          }
        ]
      },
      deployment: {
        findMany: async () => [
          {
            id: 'dep-hardcoded',
            name: 'cron',
            displayName: 'Cron',
            namespace: 'ns-src',
            projectId: 'proj-src',
            project: { name: 'Src' },
            envVars: [
              {
                key: 'DATABASE_URL',
                value: 'postgresql://app:pw@db-old-rw.ns-src.svc.cluster.local:5432/app',
                secret: true
              }
            ]
          }
        ]
      },
      databaseOperation: {
        update: async ({ data }: any) => {
          savedResult = data.result;
          return data;
        }
      }
    };

    const k8sCnpg: any = {
      usePluginForNewClusters: async () => false,
      readCluster: async () => null,
      upsertScheduledBackup: async () => {},
      deleteScheduledBackup: async () => {}
    };
    const k8sNamespace: any = { applyProjectDatabaseIngress: async () => {} };
    const leader: any = { isLeader: () => true };
    const quotas: any = { applyProjectQuota: async () => {} };
    const environments: any = {};
    const registry: any = {};
    const fakeDbs = {
      movePublicExposure: async () => {},
      followCredentialChange: async () => [],
      removeClusterResources: async () => {}
    };
    const fakeNet = { deleteDatabaseMoveNetworkPolicy: async () => {} };
    const fakeDeployments = {
      reapplyEnv: async (id: string) => {
        reapplied.push(id);
      }
    };
    const moduleRef: any = {
      get: (token: any) => {
        if (token.name === 'DatabasesService') return fakeDbs;
        if (token.name === 'K8sNetworkService') return fakeNet;
        if (token.name === 'DeploymentsService') return fakeDeployments;
        return null;
      }
    };

    const ops = new DatabaseOperationsService(
      prisma,
      k8sCnpg,
      k8sNamespace,
      leader,
      makeCrypto(),
      quotas,
      environments,
      moduleRef,
      registry
    );

    await (ops as any).cutOver({
      id: 'op-1',
      kind: 'move',
      mode: 'in_place',
      targetNamespace: 'ns-dest',
      targetClusterName: 'db-new',
      storageAccessKey: null,
      source: {
        databaseId: 'db-1',
        organizationId: 'org-1',
        projectId: 'proj-src',
        namespace: 'ns-src',
        clusterName: 'db-old'
      },
      request: { projectId: 'proj-dest', environmentId: 'env-dest', name: 'appdb' },
      result: {}
    });

    assert.deepEqual(reapplied, ['dep-bound']);
    assert.equal(savedResult.host, 'db-new-rw.ns-dest.svc.cluster.local');
    assert.equal(savedResult.updatedDeployments.length, 1);
    assert.equal(savedResult.updatedDeployments[0].id, 'dep-bound');
    assert.equal(savedResult.staleDeployments.length, 1);
    assert.equal(savedResult.staleDeployments[0].id, 'dep-hardcoded');
    assert.deepEqual(savedResult.staleDeployments[0].envKeys, ['DATABASE_URL']);
  });
});

describe('ResourceMoveService — atomic domain move', () => {
  it('moves a domain across namespaces with zero downtime (creates destination ingress before deleting source)', async () => {
    const destDep = {
      id: 'dep-dest',
      name: 'new-web',
      displayName: 'New Web',
      projectId: 'proj-dest',
      environmentId: 'env-dest',
      namespace: 'orchard-org-the-game',
      project: {
        id: 'proj-dest',
        name: 'The Game',
        slug: 'the-game',
        namespace: 'orchard-org-the-game',
        organizationId: 'org-1',
        organization: { id: 'org-1', name: 'Hack Club', slug: 'hack-club' }
      },
      environment: {
        id: 'env-dest',
        name: 'production',
        slug: 'production',
        namespace: 'orchard-org-the-game',
        clusterId: 'home'
      },
      services: [{ id: 'svc-dest', name: 'new-web', port: 4000, ports: [{ port: 4000 }] }],
      ingresses: []
    };

    const h = makeMoveHarness({
      extraDeployments: { 'dep-dest': destDep }
    });

    const preview = await h.svc.previewIngressMove(
      'ing-1',
      { destinationDeploymentId: 'dep-dest' },
      'clerk-1'
    );
    assert.equal(preview.blockers.length, 0);
    assert.equal(preview.destinationDeployment?.servicePort, 4000);

    const moved = await h.svc.moveIngress(
      'ing-1',
      { destinationDeploymentId: 'dep-dest' },
      'clerk-1'
    );
    assert.equal(moved.deploymentId, 'dep-dest');
    assert.equal(moved.projectId, 'proj-dest');
    assert.equal(moved.servicePort, 4000);
    assert.equal(new URL(moved.url).hostname, 'platform.hackclub.com');

    const recreateIdx = h.callLog.findIndex((c) => c.startsWith('ingress.recreate:'));
    const updateIdx = h.callLog.findIndex((c) => c.startsWith('prisma.ingress.update:'));
    const deleteIdx = h.callLog.findIndex((c) => c.startsWith('k8sNetwork.deleteIngress:'));
    assert.ok(recreateIdx >= 0 && updateIdx > recreateIdx && deleteIdx > updateIdx);
  });

  it('re-applies remaining sibling paths instead of deleting a shared ingress', async () => {
    const destDep = {
      id: 'dep-dest',
      name: 'new-web',
      displayName: 'New Web',
      projectId: 'proj-dest',
      environmentId: 'env-dest',
      namespace: 'orchard-org-the-game',
      project: {
        id: 'proj-dest',
        name: 'The Game',
        slug: 'the-game',
        namespace: 'orchard-org-the-game',
        organizationId: 'org-1',
        organization: { id: 'org-1', name: 'Hack Club', slug: 'hack-club' }
      },
      environment: {
        id: 'env-dest',
        name: 'production',
        slug: 'production',
        namespace: 'orchard-org-the-game',
        clusterId: 'home'
      },
      services: [{ id: 'svc-dest', name: 'new-web', port: 4000, ports: [{ port: 4000 }] }],
      ingresses: []
    };

    const h = makeMoveHarness({
      extraDeployments: { 'dep-dest': destDep },
      siblingIngresses: [
        {
          id: 'ing-sibling',
          name: 'web-ing',
          host: 'platform.hackclub.com',
          path: '/api',
          pathType: 'Prefix',
          tlsSecretName: 'web-tls',
          tlsHosts: ['platform.hackclub.com'],
          ingressClass: 'traefik',
          entrypoints: ['websecure'],
          annotations: {},
          protectionMode: 'none',
          redirectTarget: null,
          servicePort: 3001,
          service: { name: 'api', port: 3001 }
        }
      ]
    });

    await h.svc.moveIngress('ing-1', { destinationDeploymentId: 'dep-dest' }, 'clerk-1');

    assert.ok(!h.callLog.some((c) => c.startsWith('k8sNetwork.deleteIngress:')));
    assert.ok(
      h.callLog.some((c) =>
        c.startsWith('ingress.recreate:orchard-org-source->orchard-org-source:web-ing')
      )
    );
  });
});

describe('ResourceMoveService — job and compose stack move', () => {
  it('blocks moving a job when an app step still points at the source project', async () => {
    const h = makeMoveHarness({
      job: {
        id: 'job-1',
        name: 'nightly',
        projectId: 'proj-src',
        environmentId: 'env-src',
        scheduleCron: '0 0 * * *',
        project: {
          id: 'proj-src',
          name: 'Source App',
          slug: 'source-app',
          namespace: 'orchard-org-source',
          organizationId: 'org-1',
          organization: { id: 'org-1', name: 'Hack Club', slug: 'hack-club' }
        },
        environment: {
          id: 'env-src',
          name: 'production',
          slug: 'production',
          namespace: 'orchard-org-source',
          clusterId: 'home'
        },
        steps: [
          {
            name: 'migrate',
            type: 'app',
            image: null,
            envVars: [],
            deployment: { id: 'dep-1', name: 'web', displayName: 'Web', projectId: 'proj-src' }
          }
        ]
      }
    });

    const preview = await h.svc.previewJobMove(
      'job-1',
      { destinationProjectId: h.destProject.id },
      'clerk-1'
    );
    assert.equal(preview.blockers.length, 1);
    assert.ok(preview.blockers[0].includes('Move that app'));
  });

  it('moves a compose stack together with its child deployments', async () => {
    const h = makeMoveHarness({
      deployment: { composeStackId: 'stack-1' },
      composeStack: {
        id: 'stack-1',
        name: 'app-stack',
        projectId: 'proj-src',
        environmentId: 'env-src',
        project: {
          id: 'proj-src',
          name: 'Source App',
          slug: 'source-app',
          namespace: 'orchard-org-source',
          organizationId: 'org-1',
          ownerId: 'user-1',
          organization: { id: 'org-1', name: 'Hack Club', slug: 'hack-club' }
        },
        environment: {
          id: 'env-src',
          name: 'production',
          slug: 'production',
          namespace: 'orchard-org-source',
          clusterId: 'home'
        },
        deployments: [{ id: 'dep-1', name: 'web' }]
      }
    });

    const preview = await h.svc.previewComposeStackMove(
      'stack-1',
      { destinationProjectId: h.destProject.id },
      'clerk-1'
    );
    assert.equal(preview.blockers.length, 0);
    assert.equal(preview.items?.length, 1);

    const moved = await h.svc.moveComposeStack(
      'stack-1',
      { destinationProjectId: h.destProject.id },
      'clerk-1'
    );
    assert.equal(moved.projectId, h.destProject.id);
    assert.equal(moved.movedDeployments, 1);
  });
});
