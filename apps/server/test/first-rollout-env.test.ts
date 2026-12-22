import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DeploymentsService } from '../src/projects/deployments.service';

const ID = '11111111-1111-4111-8111-111111111111';

type Entry = { key: string; value: string; secret: boolean };
type Applied = { key: string; value: string; secret?: boolean }[];

function harness(opts: { live?: Applied | null; stored?: Entry[] } = {}) {
  const state = {
    stored: opts.stored ?? ([] as Entry[]),
    live: opts.live ?? null,
    editedInCluster: false,
    created: [] as Applied[],
    calls: [] as string[],
    enqueued: [] as string[]
  };
  const row: Record<string, any> = {
    id: ID,
    name: 'web',
    namespace: 'team-app',
    projectId: 'p',
    environmentId: 'e',
    image: 'registry.example/web:1',
    githubRepo: 'https://github.com/team/app',
    replicas: 1,
    stopped: false,
    buildStatus: 'building',
    services: [{ id: 's', ports: [] }],
    ingresses: [],
    project: { id: 'p', organizationId: 'o', ownerId: 'u', organization: {} }
  };
  const hooks = {
    duringBuild: async () => {},
    duringCreate: async () => {},
    applyEnv: async () => {}
  };
  const prisma: any = {
    $executeRaw: async () => 0,
    $transaction: async (fn: (tx: unknown) => unknown) => fn(prisma),
    deployment: {
      findUnique: async () => ({ ...row }),
      update: async ({ data }: any) => Object.assign(row, data)
    },
    deploymentEnvVar: {
      findMany: async () => state.stored.map((v) => ({ ...v })),
      deleteMany: async () => {
        state.stored = [];
      },
      createMany: async ({ data }: any) => {
        state.stored = data.map(({ key, value, secret }: Entry) => ({ key, value, secret }));
      }
    },
    environmentSharedVar: { findMany: async () => [] },
    imageHistory: {
      updateMany: async () => ({}),
      create: async () => ({}),
      findMany: async () => [],
      findFirst: async () => null
    },
    gitHubDeployment: { findFirst: async () => null },
    service: { update: async () => ({}) }
  };
  const svc = Object.create(DeploymentsService.prototype) as any;
  Object.assign(svc, {
    logger: { warn() {}, log() {} },
    prisma,
    crypto: { maybeDecrypt: (v: Entry) => v, encryptIfSecret: (v: string) => v },
    audit: { log: async () => {} },
    usersService: { findOrCreateByClerkId: async () => ({ id: 'u', email: 'u@example.com' }) },
    authz: { requireProjectEdit: async () => {} },
    resourceBindings: { valuesFor: async () => ({}), pruneUnreferenced: async () => {} },
    applyPipelineEnabled: () => false,
    applyQueue: {
      enqueue: async (op: { opType: string; deploymentId: string }) => {
        state.enqueued.push(`${op.opType}:${op.deploymentId}`);
      }
    },
    quotasService: {
      prepareRollout: async () => undefined,
      resolvePodResources: async () => ({ cpuMilli: 100, memoryBytes: 1 }),
      enforceOrgCapForNewPod: async () => {},
      enforceProjectCapForNewPod: async () => {},
      enforceMemberAllowanceForNewPod: async () => {},
      applyProjectQuota: async () => {}
    },
    nodesService: { resolvePool: async () => null, toPlacementOverride: () => null },
    releases: { record: async () => {} },
    notifications: { notifyDeploy: async () => {} },
    buildQueue: { currentBuilder: async () => null, onBuildFinished: async () => {} },
    dockerService: {
      cancelBuildJobsByDeploymentId: async () => {},
      buildAndPushFromGitHub: async () => {
        await hooks.duringBuild();
        return 'registry.example/web:2';
      }
    },
    detectDockerfileHealthCheck: async () => {},
    resolvePlacementForProject: async () => ({ allowedNodes: null, deniedNodes: [] }),
    currentVolumes: async () => [],
    checkpointBoundDatabases: async () => {},
    loadHealthCheckOptions: async () => undefined,
    resolveStoredHealthCheck: async () => undefined,
    loadStartArgs: async () => null,
    emitPipelineMetrics: async () => {},
    addInternalUrlsToDeployment: async (d: unknown) => d,
    k8sWorkload: {
      getKubernetesDeployment: async () =>
        state.live ? { name: 'web', namespace: 'team-app', status: { replicas: 1 } } : null,
      envIsAsOrchardWroteIt: async () => !state.editedInCluster,
      createDeployment: async ({ env }: { env: Applied }) => {
        state.calls.push('create');
        state.created.push(env);
        await hooks.duringCreate();
        state.live = env;
        return { ports: [], externalIp: null };
      },
      updateDeploymentImage: async () => {
        state.calls.push('image');
      },
      updateDeploymentEnv: async ({ env }: { env: Applied }) => {
        await hooks.applyEnv();
        state.calls.push('env');
        state.live = env;
      },
      restartDeployment: async () => {
        state.calls.push('restart');
        return { success: true };
      }
    }
  });
  const build = (isRebuild = false) =>
    svc.buildAndDeployAsync(
      ID,
      {
        repoUrl: row.githubRepo,
        branch: 'main',
        buildType: 'dockerfile',
        imageName: 'web',
        tag: '2',
        namespace: row.namespace,
        name: row.name,
        replicas: 1,
        rawPorts: [],
        exposePublic: false,
        isRebuild
      },
      'token'
    );
  const setEnv = (entries: { key: string; value: string; secret?: boolean }[]) =>
    svc.updateDeploymentEnvVars(ID, entries, 'clerk');
  const liveKeys = () => (state.live ?? []).map((v) => v.key).sort();
  return { svc, state, row, hooks, build, setEnv, liveKeys };
}

const SECRET = { key: 'SESSION_SECRET', value: 'fake-secret', secret: true };

test('a secret set while the first build runs is in the first pod', async () => {
  const { state, row, hooks, build, setEnv } = harness();
  hooks.duringBuild = async () => {
    await setEnv([SECRET]);
  };
  await build();
  assert.equal(row.buildStatus, 'succeeded');
  assert.deepEqual(state.created, [[SECRET]]);
});

test('a secret set while a rebuild runs after a failed first build is in the first pod', async () => {
  const { state, hooks, build, setEnv } = harness({
    stored: [{ key: 'LOG_LEVEL', value: 'info', secret: false }]
  });
  hooks.duringBuild = async () => {
    await setEnv([{ key: 'LOG_LEVEL', value: 'info' }, SECRET]);
  };
  await build(true);
  assert.deepEqual(state.created[0].map((v) => v.key).sort(), ['LOG_LEVEL', 'SESSION_SECRET']);
});

test('a variable saved while the first pod is being created still reaches the app', async () => {
  const { hooks, build, setEnv, liveKeys } = harness();
  hooks.duringCreate = async () => {
    await setEnv([SECRET]);
  };
  await build();
  assert.deepEqual(liveKeys(), ['SESSION_SECRET']);
});

test('a save that raced the first release re-checks the cluster after it commits', async () => {
  const { svc, state, setEnv, liveKeys } = harness();
  const read = svc.k8sWorkload.getKubernetesDeployment;
  svc.k8sWorkload.getKubernetesDeployment = async () => {
    const seen = await read();
    state.live ??= [];
    return seen;
  };
  await setEnv([SECRET]);
  assert.deepEqual(liveKeys(), ['SESSION_SECRET']);
});

test('an env write the cluster refuses during a rebuild is queued for retry', async () => {
  const { row, state, hooks, build } = harness({ live: [], stored: [SECRET] });
  hooks.applyEnv = async () => {
    throw new Error('apiserver unavailable');
  };
  await build(true);
  assert.equal(row.buildStatus, 'succeeded');
  assert.deepEqual(state.enqueued, [`deployment.updateEnv:${ID}`]);
});

test('restart hands the pods the stored variables they are missing', async () => {
  const { svc, state, liveKeys } = harness({ live: [], stored: [SECRET] });
  await svc.restartDeployment(ID, 'clerk');
  assert.deepEqual(liveKeys(), ['SESSION_SECRET']);
  assert.deepEqual(state.calls, ['env', 'restart']);
});

test('restart leaves an env edited in the cluster alone', async () => {
  const { svc, state } = harness({ live: [], stored: [SECRET] });
  state.editedInCluster = true;
  await svc.restartDeployment(ID, 'clerk');
  assert.deepEqual(state.calls, ['restart']);
});

test('restart still works when a variable references something that is gone', async () => {
  const { svc, state } = harness({
    live: [],
    stored: [{ key: 'DATABASE_URL', value: '${{resource.gone.url}}', secret: false }]
  });
  await svc.restartDeployment(ID, 'clerk');
  assert.deepEqual(state.calls, ['restart']);
});

test('restart says there is nothing to restart when no release ever landed', async () => {
  const { svc, state } = harness({ stored: [SECRET] });
  await assert.rejects(svc.restartDeployment(ID, 'clerk'), /no release running yet/);
  assert.deepEqual(state.calls, []);
});
