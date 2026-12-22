import 'reflect-metadata';
import assert from 'node:assert/strict';
import test from 'node:test';
import { DeploymentsService } from '../src/projects/deployments.service';
import { EnvironmentsService } from '../src/projects/environments.service';
import { parseStorageClasses } from '../src/kubernetes/storage-classes';

const settings: Record<string, Record<string, string>> = {
  home: { storageClass: 'ssd', storageClasses: 'hdd,nvme' },
  fra: {}
};
const clusters = {
  clusterOf: async (namespace: string) => (namespace === 'far' ? 'fra' : 'home'),
  setting: (id: string, key: string) => settings[id][key]
};

function harness(existing: any[], namespace = 'near') {
  const written: any[] = [];
  const deployment = {
    id: 'dep',
    name: 'web',
    namespace,
    projectId: 'project',
    deployStrategy: 'recreate',
    project: { id: 'project', organizationId: 'org' }
  };
  const tx = {
    deployment: { findUnique: async () => deployment, update: async () => deployment },
    deploymentVolume: {
      deleteMany: async () => ({}),
      createMany: async ({ data }: any) => written.push(...data)
    }
  };
  const service = Object.create(DeploymentsService.prototype) as any;
  service.prisma = {
    deployment: { findUnique: async () => deployment },
    deploymentVolume: {
      findMany: async ({ where }: any) => (where.deploymentId ? existing : [])
    },
    $transaction: async (run: any) => run(tx)
  };
  service.usersService = { findOrCreateByClerkId: async () => ({ id: 'user' }) };
  service.authz = { requireProjectEdit: async () => ({}) };
  service.audit = { log: async () => undefined };
  service.applyQueue = { enqueue: async () => undefined };
  service.applyPipelineEnabled = () => true;
  service.addInternalUrlsToDeployment = (d: any) => d;
  service.clusters = clusters;
  const save = (volumes: any[]) => service.updateDeploymentVolumes('dep', volumes, 'user');
  return { save, written };
}

const volume = (name: string, extra: object = {}) => ({
  name,
  type: 'pvc',
  mountPath: `/${name}`,
  pvcName: name,
  storageSize: '1Gi',
  ...extra
});

test('a new volume takes an offered class, the default class, or none', async () => {
  const { save, written } = harness([]);
  await save([
    volume('a', { storageClass: 'hdd' }),
    volume('b', { storageClass: 'ssd' }),
    volume('c', { storageClass: '' }),
    volume('d')
  ]);
  assert.deepEqual(
    written.map((v) => v.storageClass ?? null),
    ['hdd', 'ssd', null, null]
  );
});

test('a class the cluster does not offer is refused', async () => {
  await assert.rejects(
    harness([]).save([volume('a', { storageClass: 'secret' })]),
    /isn't available here\. Pick one of: hdd, nvme/
  );
  await assert.rejects(
    harness([], 'far').save([volume('a', { storageClass: 'hdd' })]),
    /Leave it empty to use the default/
  );
  await assert.rejects(harness([]).save([volume('a', { storageClass: 5 })]), /must be a string/);
});

test('an existing volume keeps its class, even one no longer offered', async () => {
  const existing = [volume('a', { storageClass: 'retired' }), volume('b', { storageClass: null })];
  const { save, written } = harness(existing);
  await save([volume('a'), volume('b', { storageClass: null })]);
  assert.deepEqual(
    written.map((v) => v.storageClass),
    ['retired', null]
  );
  await assert.rejects(save([volume('a', { storageClass: 'hdd' })]), /can't change/);
  await assert.rejects(save([volume('a', { storageClass: null })]), /can't change/);
  await assert.rejects(save([volume('b', { storageClass: 'hdd' })]), /can't change/);
});

test('environments list the classes of their own cluster', async () => {
  const service = Object.create(EnvironmentsService.prototype) as any;
  service.registry = clusters;
  service.prisma = {
    environment: {
      findMany: async () => [
        { id: '1', clusterId: 'home' },
        { id: '2', clusterId: 'fra' }
      ]
    }
  };
  const list = await service.listEnvironments('project');
  assert.deepEqual(
    list.map((e: any) => e.storageClasses),
    [['hdd', 'nvme'], []]
  );
});

test('the class list ignores blanks, duplicates and invalid names', () => {
  assert.deepEqual(parseStorageClasses(' hdd, ,hdd,Bad_Name,csi.fast '), ['hdd', 'csi.fast']);
  assert.deepEqual(parseStorageClasses(undefined), []);
});
