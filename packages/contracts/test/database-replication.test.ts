import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registry } from '../src/registry';

const routes = registry.filter((route) => route.path === '/databases/:id/replication');

test('replication accepts mode, pod anti-affinity and failover quorum together or independently', () => {
  const request = routes.find((route) => route.method === 'PATCH')?.request;
  assert.ok(request);
  for (const body of [
    { mode: 'async' },
    { podAntiAffinityType: 'required' },
    { failoverQuorum: false },
    { failoverQuorum: true },
    { mode: 'required', podAntiAffinityType: 'preferred', failoverQuorum: true },
    { mode: 'preferred', failoverQuorum: false }
  ]) {
    assert.deepEqual(request.parse(body), body);
  }
  assert.equal(request.safeParse({}).success, false);
  assert.equal(request.safeParse({ mode: null, podAntiAffinityType: 'required' }).success, false);
  assert.equal(request.safeParse({ mode: 'required', failoverQuorum: 'false' }).success, false);
  assert.equal(request.safeParse({ mode: 'async', failoverQuorum: true }).success, false);
  assert.equal(
    request.safeParse({ mode: 'async', podAntiAffinityType: 'disabled' }).success,
    false
  );
});

for (const method of ['GET', 'PATCH']) {
  test(`${method} replication returns affinity and quorum or null for a missing cluster`, () => {
    const response = routes.find((route) => route.method === method)?.response;
    assert.ok(response);
    const affinity = {
      enablePodAntiAffinity: false,
      podAntiAffinityType: 'required',
      topologyKey: 'topology.kubernetes.io/zone'
    };
    const present = {
      mode: 'required',
      instances: 3,
      syncStandbys: ['pg-app-2'],
      affinity,
      failoverQuorum: true
    };
    const absent = {
      mode: 'async',
      instances: 3,
      syncStandbys: null,
      affinity: null,
      failoverQuorum: null
    };
    assert.deepEqual(response.parse(present), present);
    assert.deepEqual(response.parse(absent), absent);
    assert.equal(response.safeParse({ ...present, failoverQuorum: 'true' }).success, false);
  });
}
