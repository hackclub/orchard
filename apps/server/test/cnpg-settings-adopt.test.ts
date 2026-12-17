import test from 'node:test';
import assert from 'node:assert/strict';
import {
  APPLIED_SHARED_BUFFERS_ANNOTATION,
  planCompressionAdoption,
  planParameterAdoption,
  sharedBuffersStamp
} from '../src/kubernetes/cnpg-spec-sync';

const cluster = (opts: {
  parameters?: Record<string, string>;
  stamp?: string;
  memory?: string;
  compression?: 'gzip' | null;
  backup?: boolean;
}) => ({
  metadata: {
    annotations: opts.stamp ? { [APPLIED_SHARED_BUFFERS_ANNOTATION]: opts.stamp } : {}
  },
  spec: {
    resources: { limits: { memory: opts.memory ?? '1Gi' } },
    postgresql: { parameters: { max_connections: '100', ...(opts.parameters ?? {}) } },
    ...(opts.backup === false
      ? {}
      : {
          backup: {
            barmanObjectStore: opts.compression ? { data: { compression: opts.compression } } : {}
          }
        })
  }
});

test('settings changed with kubectl become the stored settings', () => {
  const parameters = { work_mem: '16MB', lock_timeout: '5000' };
  const plan = planParameterAdoption(cluster({ parameters }), {});
  assert.deepEqual(plan?.changed, ['work_mem', 'lock_timeout']);
  assert.deepEqual(plan?.parameters, parameters);
});

test('orchard defaults are not mistaken for user settings', () => {
  assert.equal(planParameterAdoption(cluster({}), {}), null);
});

test('a setting removed with kubectl is removed from the row', () => {
  const plan = planParameterAdoption(cluster({}), { statement_timeout: '30000' });
  assert.deepEqual(plan?.changed, ['statement_timeout']);
  assert.equal('statement_timeout' in (plan?.parameters ?? {}), false);
});

test('out-of-range values are refused, never stored', () => {
  const plan = planParameterAdoption(cluster({ parameters: { max_connections: '9000' } }), {});
  assert.deepEqual(plan?.changed, []);
  assert.deepEqual(plan?.refused, ['max_connections']);
});

test('shared_buffers orchard wrote itself is never adopted, even when stale', () => {
  const stale = cluster({ parameters: { shared_buffers: '64MB' }, stamp: '64MB' });
  assert.equal(planParameterAdoption(stale, {}), null);
  const unstamped = cluster({ parameters: { shared_buffers: '200MB' } });
  assert.equal(planParameterAdoption(unstamped, {}), null);
});

test('shared_buffers edited by hand is adopted up to 40% of memory, refused above', () => {
  const edited = planParameterAdoption(
    cluster({ parameters: { shared_buffers: '384MB' }, stamp: '256MB', memory: '1Gi' }),
    {}
  );
  assert.equal(edited?.parameters.shared_buffers, '384MB');
  const unsafe = planParameterAdoption(
    cluster({ parameters: { shared_buffers: '900MB' }, stamp: '256MB', memory: '1Gi' }),
    {}
  );
  assert.deepEqual(unsafe?.refused, ['shared_buffers']);
  assert.equal(unsafe?.parameters.shared_buffers, undefined);
});

test('the reconcile stamps clusters that predate the annotation, once', () => {
  const old = { spec: { postgresql: { parameters: { shared_buffers: '256MB' } } } };
  assert.deepEqual(sharedBuffersStamp(old, null), {
    [APPLIED_SHARED_BUFFERS_ANNOTATION]: '256MB'
  });
  const stamped = {
    ...old,
    metadata: { annotations: { [APPLIED_SHARED_BUFFERS_ANNOTATION]: 'x' } }
  };
  assert.equal(sharedBuffersStamp(stamped, null), undefined);
  assert.deepEqual(
    sharedBuffersStamp(stamped, { postgresql: { parameters: { shared_buffers: '128MB' } } }),
    { [APPLIED_SHARED_BUFFERS_ANNOTATION]: '128MB' }
  );
});

test('compression edited in k8s is adopted, but never gzip where it can OOM', () => {
  assert.equal(
    planCompressionAdoption(cluster({ memory: '1Gi', compression: 'gzip' }), null),
    null
  );
  assert.equal(
    planCompressionAdoption(cluster({ memory: '1Gi', compression: null }), null),
    'none'
  );
  assert.equal(
    planCompressionAdoption(cluster({ memory: '1Gi', compression: 'gzip' }), 'none'),
    'gzip'
  );
  assert.equal(
    planCompressionAdoption(cluster({ memory: '256Mi', compression: 'gzip' }), null),
    null
  );
  assert.equal(planCompressionAdoption(cluster({ backup: false }), null), null);
});

async function settingsHarness(stored: Record<string, string> = {}) {
  const { DatabasesService } = await import('../src/projects/databases.service');
  const calls: unknown[] = [];
  const service = Object.create(DatabasesService.prototype);
  service.access = {
    assertDatabaseEditor: async () => ({
      database: {
        id: 'd1',
        mode: 'cnpg',
        namespace: 'acme',
        clusterName: 'pg-db',
        projectId: 'p1',
        cpuRequestMilli: null,
        memoryRequestBytes: null,
        backupCompression: null,
        sharedPreloadLibs: [],
        pgParameters: stored
      }
    })
  };
  service.quotasService = { resolvePodResources: async () => ({ memoryBytes: 1024 ** 3 }) };
  service.moduleRef = { get: () => ({ before: async () => calls.push('checkpoint') }) };
  service.k8sCnpg = {
    updateCnpgParameters: async (_ns: string, _name: string, params: any) =>
      calls.push({ patch: params }),
    applyCnpgDerivedTuning: async () => calls.push('tuning')
  };
  service.prisma = { database: { update: async ({ data }: any) => calls.push({ update: data }) } };
  const save = (data: unknown) => service.updateDatabaseSettings('d1', data, 'clerk');
  return { service, save, calls };
}

test('clearing a setting in orchard removes it from the cluster too', async () => {
  const h = await settingsHarness({
    work_mem: '16MB',
    statement_timeout: '30000',
    idle_in_transaction_session_timeout: '15000',
    shared_buffers: '128MB'
  });
  await h.save({ parameters: { work_mem: '32MB', statement_timeout: '' } });
  assert.deepEqual(h.calls, [
    'checkpoint',
    {
      patch: {
        work_mem: '32MB',
        statement_timeout: null,
        idle_in_transaction_session_timeout: null,
        shared_buffers: '256MB'
      }
    },
    { update: { pgParameters: { work_mem: '32MB' }, backupCompression: null } }
  ]);
});

test('timeouts must be whole milliseconds', async () => {
  const h = await settingsHarness();
  for (const value of ['15s', '15ms', '15junk', '1.5', true, [15], {}]) {
    await assert.rejects(
      h.save({ parameters: { work_mem: '32MB', idle_in_transaction_session_timeout: value } }),
      /idle_in_transaction_session_timeout must be an integer/
    );
  }
  assert.deepEqual(h.calls, []);
});

test('invalid settings fail before any checkpoint or write', async () => {
  const h = await settingsHarness({ statement_timeout: '30000' });
  for (const parameters of [undefined, null, [], 'invalid', false, new Map()]) {
    await assert.rejects(h.save({ parameters }), /parameters must be an object/);
  }
  for (const [key, value] of [
    ['lock_timout', '5000'],
    ['toString', ''],
    ['lock_timeout', '3600001'],
    ['max_connections', '501'],
    ['work_mem', '128mb'],
    ['synchronous_commit', 'invalid']
  ]) {
    await assert.rejects(h.save({ parameters: { [key]: value } }), new RegExp(key));
  }
  await assert.rejects(h.save({ parameters: {}, backupCompression: 'zstd' }), /backupCompression/);
  assert.deepEqual(h.calls, []);
});

for (const lock_timeout of ['5000', '0']) {
  test(`lock_timeout ${lock_timeout} is applied and stored with the other timeouts`, async () => {
    const h = await settingsHarness();
    const result = await h.save({
      parameters: { lock_timeout, idle_in_transaction_session_timeout: 15000 }
    });
    const parameters = { lock_timeout, idle_in_transaction_session_timeout: '15000' };
    assert.deepEqual(result.parameters, parameters);
    assert.deepEqual(h.calls, [
      'checkpoint',
      { patch: { ...parameters, shared_buffers: '256MB' } },
      { update: { pgParameters: parameters, backupCompression: null } }
    ]);
  });
}

test('backup compression retains its existing string coercion', async () => {
  const h = await settingsHarness();
  const result = await h.save({ parameters: {}, backupCompression: ['gzip'] });
  assert.equal(result.backupCompression, 'gzip');
  assert.deepEqual(h.calls.at(-1), { update: { pgParameters: {}, backupCompression: 'gzip' } });
});

test('settings authorization precedes validation of an invalid map', async () => {
  const h = await settingsHarness();
  h.service.access.assertDatabaseEditor = async () => {
    throw new Error('denied');
  };
  await assert.rejects(h.save({ parameters: null }), /denied/);
  assert.deepEqual(h.calls, []);
});

test('every stored setting vanishing at once is held, not adopted as removals', () => {
  const plan = planParameterAdoption(cluster({}), { work_mem: '16MB', statement_timeout: '30000' });
  assert.deepEqual(plan?.changed, []);
  assert.deepEqual(plan?.refused.sort(), ['statement_timeout', 'work_mem']);
});
