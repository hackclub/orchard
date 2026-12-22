import { test } from 'node:test';
import assert from 'node:assert/strict';
import type * as k8s from '@kubernetes/client-node';
import { NotFoundException } from '@nestjs/common';
import { DeploymentsService } from '../src/projects/deployments.service';

const APP = 'web';

function pod(
  name: string,
  env: k8s.V1EnvVar[],
  over: { state?: k8s.V1ContainerState; envFrom?: k8s.V1EnvFromSource[]; phase?: string } = {}
): k8s.V1Pod {
  return {
    metadata: { name, labels: { 'pod-template-hash': 'abc' } },
    spec: {
      containers: [
        { name: 'helper', env: [{ name: 'HELPER_ONLY', value: 'x' }] },
        { name: APP, env, envFrom: over.envFrom }
      ]
    },
    status: {
      phase: over.phase ?? 'Running',
      containerStatuses: [
        { name: APP, state: over.state ?? { running: {} } } as k8s.V1ContainerStatus
      ]
    }
  };
}

const platform: k8s.V1EnvVar[] = [
  { name: 'HOST', value: '0.0.0.0' },
  { name: 'FORCE_COLOR', value: '1' }
];
const plain: k8s.V1EnvVar = { name: 'LOG_LEVEL', value: 'fake-plain-value' };
const secret: k8s.V1EnvVar = {
  name: 'SESSION_SECRET',
  valueFrom: { secretKeyRef: { name: 'web-env', key: 'SESSION_SECRET' } }
};

function service(
  keys: string[],
  mirrored: k8s.V1Pod[],
  opts: { live?: k8s.V1Pod[]; canView?: boolean } = {}
) {
  const selects: unknown[] = [];
  const svc = Object.create(DeploymentsService.prototype) as any;
  Object.assign(svc, {
    prisma: {
      deployment: {
        findUnique: async () => ({ name: APP, namespace: 'team-app', projectId: 'p' })
      },
      deploymentEnvVar: {
        findMany: async ({ select }: any) => {
          selects.push(select);
          return keys.map((key) => ({ key, secret: false }));
        }
      },
      k8sObject: { findMany: async () => mirrored.map((manifest) => ({ manifest })) }
    },
    authz: {
      requireProjectView: async () => {
        if (opts.canView === false) throw new NotFoundException('not found');
      }
    },
    k8sWorkload: {
      listAppPods: async () => {
        if (!opts.live) throw new Error('the cluster was read without being asked');
        return opts.live;
      }
    }
  });
  const check = (live = false) => svc.checkDeploymentEnv('d', 'u', live);
  return { check, selects };
}

test('platform variables are reported apart and do not count as a difference', async () => {
  const { check } = service(
    ['LOG_LEVEL', 'SESSION_SECRET'],
    [pod('web-1', [...platform, plain, secret])]
  );
  const result = await check();
  assert.equal(result.state, 'match');
  assert.equal(result.live, false);
  assert.deepEqual(result.injected, ['FORCE_COLOR', 'HOST']);
  assert.deepEqual(result.unexpected, []);
});

test('no value leaves the server, and stored values are never read', async () => {
  const { check, selects } = service(['LOG_LEVEL'], [pod('web-1', [...platform, plain])]);
  assert.doesNotMatch(JSON.stringify(await check()), /fake-plain-value|0\.0\.0\.0/);
  assert.deepEqual(selects, [{ key: true, secret: true }]);
});

test('a pod that lacks a configured name and carries a removed one differs', async () => {
  const { check } = service(['SESSION_SECRET'], [pod('web-1', [plain]), pod('web-2', [secret])]);
  const result = await check();
  assert.equal(result.state, 'differs');
  assert.deepEqual(result.missing, ['SESSION_SECRET']);
  assert.deepEqual(result.unexpected, ['LOG_LEVEL']);
  assert.deepEqual(
    result.pods.map((p: any) => [p.name, p.missing, p.unexpected]),
    [
      ['web-1', ['SESSION_SECRET'], ['LOG_LEVEL']],
      ['web-2', [], []]
    ]
  );
});

test('a configured name that shadows a platform one is still required', async () => {
  const { check } = service(['HOST'], [pod('web-1', [])]);
  assert.deepEqual((await check()).missing, ['HOST']);
});

test('build-time registry credentials are not expected in the pod', async () => {
  const { check } = service(['DHI_TOKEN'], [pod('web-1', platform)]);
  const result = await check();
  assert.equal(result.state, 'match');
  assert.deepEqual(result.buildOnly, ['DHI_TOKEN']);
});

test('a crashed container counts as run, one that never started does not', async () => {
  const waiting = { waiting: { reason: 'CreateContainerConfigError' } };
  const never = pod('web-1', [secret], { state: waiting });
  const gone = pod('web-2', [secret], { phase: 'Failed' });
  const result = await service(['SESSION_SECRET'], [never, gone]).check();
  assert.equal(result.state, 'not_running');
  assert.deepEqual(result.notStarted, [{ name: 'web-1', reason: 'CreateContainerConfigError' }]);

  const crashing = pod('web-3', [secret], { state: { waiting: { reason: 'CrashLoopBackOff' } } });
  crashing.status!.containerStatuses![0].lastState = { terminated: { exitCode: 1 } };
  assert.equal((await service(['SESSION_SECRET'], [crashing]).check()).state, 'match');
});

test('a whole Secret loaded by hand is named as a source Orchard cannot list', async () => {
  const from = pod('web-1', platform, { envFrom: [{ secretRef: { name: 'by-hand' } }] });
  assert.deepEqual((await service([], [from]).check()).otherSources, ['Secret/by-hand']);
});

test('the cluster is only read when asked', async () => {
  const { check } = service(['LOG_LEVEL'], [pod('web-1', [])], { live: [pod('web-1', [plain])] });
  assert.equal((await check()).state, 'differs');
  const live = await check(true);
  assert.equal(live.state, 'match');
  assert.equal(live.live, true);
});

test('a caller without access gets 404 before anything is read', async () => {
  const { check, selects } = service(['LOG_LEVEL'], [], { canView: false });
  await assert.rejects(check(), NotFoundException);
  assert.deepEqual(selects, []);
});
