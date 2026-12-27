import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EdgeMoveService, hostnameRecords, moveDue } from '../src/edge/edge-move.service';
import { EdgeService } from '../src/edge/edge.service';
import { EDGE } from '../src/instance-config/instance-config.sections';
import { serves, type DomainFacts } from '../src/edge/policy';
import type { ProbeResult } from '../src/edge/detect';
import type { EdgeProvider } from '../src/edge/edge.types';
import {
  MOVE_ISSUES,
  drainMs,
  needsMove,
  nextMoveStep,
  sharesZoneCert,
  testIssue
} from '../src/edge/move';

const ORIGIN = '46.225.195.181';
const CF_IP = '104.18.28.137';
const VERCEL_IP = '76.76.21.21';
const DEEP = 'api.lapse.hackclub.com';

function facts(overrides: Partial<DomainFacts> = {}): DomainFacts {
  return {
    path: 'direct',
    origin: 'orchard',
    seenCloudflare: false,
    seenVercel: false,
    kind: 'zone',
    ...overrides
  };
}

function probe(overrides: Partial<ProbeResult> = {}): ProbeResult {
  return {
    reached: true,
    status: 200,
    cloudflare: false,
    vercel: false,
    via: 'direct',
    ip: null,
    ms: 5,
    error: null,
    authorized: true,
    ...overrides
  };
}

const proxied = facts({ path: 'cloudflare', seenCloudflare: true });

test('a switch is only needed while DNS still points at the old provider', () => {
  assert.equal(needsMove('direct', proxied), true);
  assert.equal(needsMove('direct', facts()), false);
  assert.equal(needsMove('direct', facts({ path: 'elsewhere', origin: 'other' })), false);
  assert.equal(needsMove('direct', facts({ path: 'unknown', origin: 'unknown' })), true);
  assert.equal(needsMove('cloudflare', proxied), false);
  assert.equal(needsMove('cloudflare', facts()), true);
  assert.equal(needsMove('vercel', proxied), true);
  assert.equal(
    needsMove('vercel', facts({ path: 'vercel', origin: 'vercel', seenVercel: true })),
    false
  );
});

test('the wait covers the old record lifetime plus a margin', () => {
  assert.equal(drainMs(0), 0);
  assert.equal(drainMs(600), 900_000);
  assert.equal(drainMs(null), 3_900_000);
});

test('only the zone and names one level below it share the zone certificate', () => {
  assert.equal(sharesZoneCert('hackclub.com', 'hackclub.com'), true);
  assert.equal(sharesZoneCert('lapse.hackclub.com', 'hackclub.com'), true);
  assert.equal(sharesZoneCert(DEEP, 'hackclub.com'), false);
});

test('a path only passes with a trusted certificate and the right route', () => {
  assert.equal(testIssue('direct', probe()), null);
  assert.match(testIssue('direct', probe({ authorized: false })) ?? '', /certificate/);
  assert.match(testIssue('vercel', probe({ status: null, error: 'x' })) ?? '', /certificate/);
  assert.match(testIssue('cloudflare', probe({ via: 'direct' })) ?? '', /through Cloudflare/);
  assert.equal(testIssue('cloudflare', probe({ via: 'cloudflare' })), null);
});

test('a switch never finishes early', () => {
  const now = new Date('2026-12-27T12:00:00Z');
  const base = {
    phase: 'draining' as const,
    to: 'vercel' as const,
    applied: true,
    definitive: true,
    facts: facts({ path: 'vercel', origin: 'vercel', seenVercel: true }),
    tested: true,
    ttl: 300,
    drainUntil: new Date(now.getTime() - 1),
    probeOk: true,
    now
  };
  assert.deepEqual(nextMoveStep(base), { kind: 'done' });
  assert.equal(nextMoveStep({ ...base, drainUntil: new Date(now.getTime() + 1) }), null);
  assert.equal(nextMoveStep({ ...base, probeOk: false }), null);
  assert.deepEqual(nextMoveStep({ ...base, probeOk: false, challenged: true }), { kind: 'done' });
  assert.equal(nextMoveStep({ ...base, definitive: false }), null);
  assert.equal(nextMoveStep({ ...base, applied: false }), null);
  assert.deepEqual(nextMoveStep({ ...base, facts: proxied }), { kind: 'undrain' });
  assert.equal(nextMoveStep({ ...base, phase: 'preparing', facts: proxied, tested: false }), null);
});

test('abandoned switches are checked less often', () => {
  const now = new Date();
  const ago = (ms: number) => new Date(now.getTime() - ms);
  const old = {
    movePhase: 'ready' as const,
    moveStartedAt: ago(7_200_000),
    checkedAt: ago(30_000)
  };
  assert.equal(moveDue(old, now), false);
  assert.equal(moveDue({ ...old, checkedAt: ago(180_000) }, now), true);
  assert.equal(moveDue({ ...old, movePhase: 'draining' }, now), true);
  assert.equal(moveDue({ ...old, moveStartedAt: ago(60_000) }, now), true);
});

test('a custom hostname asks for its ownership and certificate records', () => {
  assert.deepEqual(
    hostnameRecords({
      id: '1',
      hostname: 'shop.example.com',
      status: 'pending',
      ownership_verification: {
        type: 'txt',
        name: '_cf-custom-hostname.shop.example.com',
        value: 'a'
      },
      ssl: {
        status: 'pending_validation',
        validation_records: [{ txt_name: '_acme-challenge.shop.example.com', txt_value: 'b' }]
      }
    }).map((r) => r.value),
    ['a', 'b']
  );
  assert.deepEqual(
    hostnameRecords({ id: '1', hostname: 'x', status: 'active', ssl: { status: 'active' } }),
    []
  );
});

interface World {
  record: { type: string; content: string; proxied: boolean; ttl: number };
  txt: Record<string, string[][]>;
  vercelCert: boolean;
  packs: Map<string, string>;
  otherCert: boolean;
  orders: number;
  finishes: number;
  originCert: boolean;
  challenged: boolean;
}

function noent(): Error {
  return Object.assign(new Error('ENOTFOUND'), { code: 'ENOTFOUND' });
}

function harness(host: string, start: { provider: EdgeProvider; lockMode?: string }, w: World) {
  const ingress = {
    id: 'ing',
    host,
    isAutoGenerated: false,
    projectId: 'p',
    deploymentId: 'd',
    createdAt: new Date(),
    service: null,
    project: { organizationId: 'o' }
  };
  const row: Record<string, any> = {
    id: 'row',
    ingressId: 'ing',
    host,
    kind: 'zone',
    provider: start.provider,
    appliedProvider: start.provider,
    lockMode: start.lockMode ?? 'off',
    detectedPath: null,
    status: 'checked',
    vercelRecords: null,
    moveFrom: null,
    movePhase: null,
    moveLock: 'off',
    moveTtl: null,
    moveIssue: null,
    moveRecords: null,
    moveCertId: null,
    moveDrainUntil: null,
    customHostnameId: null
  };
  const clean = (data: Record<string, any>) =>
    Object.fromEntries(
      Object.entries(data)
        .filter(([, v]) => v !== undefined)
        .map(([k, v]) => [k, v && v.constructor?.name === 'JsonNull' ? null : v])
    );
  const full = () => ({ ...row, ingress });
  const prisma = {
    edgeHostname: {
      findUnique: async () => full(),
      findMany: async ({ where }: any) => {
        if (where?.moveFrom?.not === null) return row.moveFrom ? [full()] : [];
        if (where?.moveFrom === null) return !row.moveFrom && row.moveCertId ? [full()] : [];
        return [full()];
      },
      upsert: async ({ update }: any) => Object.assign(row, clean(update)),
      updateMany: async ({ where, data }: any) => {
        const hit = Object.entries(where).every(([k, v]) => row[k] === v);
        if (hit) Object.assign(row, clean(data));
        return { count: hit ? 1 : 0 };
      }
    },
    ingress: { findMany: async () => [{ ...ingress, edgeHostname: { ...row } }] },
    deployment: {
      findUnique: async () => ({ id: 'd', projectId: 'p', project: { organizationId: 'o' } })
    },
    edgeSettings: { findUnique: async () => null },
    edgeVercelProject: { findUnique: async () => null },
    edgeState: {
      findUnique: async () => ({
        gateData: { 'vercel-hosts': `${host}\n` },
        gateAppliedAt: new Date(Date.now() - 60_000)
      })
    }
  };
  const values = new Map<string, string>([
    [`${EDGE.key}.directTarget`, 'a.ingress.test'],
    [`${EDGE.key}.gateAdapter`, 'haproxy']
  ]);
  const config = {
    fresh: async () => undefined,
    value: (section: any, key: string) => values.get(`${section.key}.${key}`) ?? '',
    flag: (_: any, key: string) => key === 'enabled' || key === 'autoProtect',
    defaultPublicIp: () => ORIGIN
  };
  const cloudflare = {
    isConfigured: () => true,
    snapshot: async () => ({
      zone: { id: 'z', name: 'hackclub.com', plan: '' },
      quota: null,
      fallbackOrigin: { host: 'fallback.hackclub.com', status: 'active' },
      failed: { zone: false, quota: false, fallbackOrigin: false },
      errors: [],
      fetchedAt: 0
    })
  };
  const cf = {
    hasAccount: () => true,
    zoneRecord: async () => ({ ...w.record }),
    orderCertPack: async () => {
      w.packs.set('pack', 'pending');
      return { id: 'pack', status: 'pending' };
    },
    certPack: async (id: string) => ({ id, status: w.packs.get(id) ?? 'deleted' }),
    hasOtherCert: async () => w.otherCert,
    deleteCertPack: async (id: string) => {
      w.packs.delete(id);
    }
  };
  const sync = {
    kicks: 0,
    kick: async () => {
      sync.kicks += 1;
    }
  };
  const converge = () => {
    if (row.provider === 'vercel') {
      row.appliedProvider = 'vercel';
      row.vercelRecords = [{ type: 'CNAME', name: host, value: 'cname.vercel-dns.com' }];
    } else row.appliedProvider = row.provider;
  };
  const probes = {
    onLockFailing: () => undefined,
    runFor: async () => {
      row.probeOk = !w.challenged;
      row.probeVia = w.challenged ? null : row.provider;
      row.probeError = w.challenged ? MOVE_ISSUES.vercelChallenge : null;
    }
  };
  const vercel = {
    startCertOrder: async () => {
      w.orders += 1;
      return { challengesToResolve: [{ status: 'pending', domain: host, value: 'token' }] };
    },
    finishCertOrder: async () => {
      w.finishes += 1;
      w.vercelCert = true;
    }
  };
  const dns = {
    resolve4: async (name: string) => {
      const table: Record<string, string[]> = {
        'a.ingress.test': [ORIGIN],
        'fallback.hackclub.com': [CF_IP],
        'cname.vercel-dns.com': [VERCEL_IP]
      };
      if (name === host) return w.record.proxied ? [CF_IP] : (table[w.record.content] ?? []);
      if (table[name]) return table[name];
      throw noent();
    },
    resolve6: async () => {
      throw noent();
    },
    resolveCname: async (name: string) => {
      if (name === host && !w.record.proxied) return [w.record.content];
      throw noent();
    },
    resolveTxt: async (name: string) => {
      if (w.txt[name]) return w.txt[name];
      throw noent();
    }
  };
  const httpProbe = async (_: string, address: string) => {
    if (address === ORIGIN) return probe({ authorized: w.originCert });
    if (address === CF_IP) return probe({ cloudflare: true, via: 'cloudflare' });
    if (w.vercelCert && w.challenged) {
      return probe({ vercel: true, status: 429, reached: false, via: null, challenged: true });
    }
    return w.vercelCert
      ? probe({ vercel: true, via: 'vercel' })
      : probe({ status: null, reached: false, via: null, authorized: false, error: 'tls' });
  };
  const events = { emit: () => undefined, emitEdge: () => undefined };
  const audits: string[] = [];
  const audit = {
    log: async (e: any) => {
      audits.push(e.action);
    }
  };
  const edge = new EdgeService(
    prisma as any,
    config as any,
    cloudflare as any,
    cf as any,
    sync as any,
    probes as any,
    { isConfigured: () => true, originFor: async () => 'gen.orchard.test' } as any,
    { requireProjectEdit: async () => undefined } as any,
    { findOrCreateByClerkId: async () => ({ id: 'u', email: null }) } as any,
    events as any,
    audit as any
  );
  edge.useResolvers(dns as any, httpProbe as any);
  const moves = new EdgeMoveService(
    prisma as any,
    { isLeader: () => true } as any,
    edge,
    sync as any,
    probes as any,
    cf as any,
    vercel as any,
    events as any,
    audit as any
  );
  const nextCert = (moves as any).certNext as Map<string, number>;
  const step = async () => {
    nextCert.clear();
    await moves.run();
  };
  const choose = async (body: object) =>
    (await edge.updateDomain('d', 'ing', body, 'clerk')).domains[0];
  return { row, step, choose, converge, audits, sync };
}

function world(overrides: Partial<World> = {}): World {
  return {
    record: { type: 'CNAME', content: 'a.ingress.test', proxied: true, ttl: 1 },
    txt: {},
    vercelCert: false,
    packs: new Map(),
    otherCert: false,
    orders: 0,
    finishes: 0,
    originCert: true,
    challenged: false,
    ...overrides
  };
}

test('cloudflare to vercel: both work until the old DNS has expired', async () => {
  const w = world();
  const h = harness(DEEP, { provider: 'cloudflare', lockMode: 'enforce' }, w);

  const started = await h.choose({ provider: 'vercel' });
  assert.equal(started.move?.phase, 'preparing');
  assert.equal(started.move?.unlocked, true);
  assert.equal(h.row.lockMode, 'off');
  assert.equal(serves(h.row as any, 'cloudflare'), true);
  assert.equal(serves(h.row as any, 'vercel'), true);

  await h.step();
  assert.equal(h.row.movePhase, 'preparing');
  assert.equal(h.row.moveTtl, 300);
  assert.equal(h.row.moveCertId, 'pack', 'holds a certificate for a two-level name');

  h.converge();
  await h.step();
  assert.deepEqual(h.row.moveRecords, [
    { type: 'TXT', name: `_acme-challenge.${DEEP}`, value: 'token' }
  ]);
  await h.step();
  assert.equal(w.finishes, 0, 'waits for the TXT record before asking for the certificate');
  assert.match(h.row.moveIssue, /TXT record/);

  w.txt[`_acme-challenge.${DEEP}`] = [['token']];
  await h.step();
  assert.equal(w.finishes, 1);
  assert.deepEqual(h.row.moveRecords, [], 'stops asking for a record that is already there');
  assert.equal(w.orders, 1);
  await h.step();
  assert.equal(h.row.movePhase, 'preparing', 'the Cloudflare certificate is not active yet');
  w.packs.set('pack', 'active');
  await h.step();
  assert.equal(h.row.movePhase, 'ready');

  w.record = { type: 'CNAME', content: 'cname.vercel-dns.com', proxied: false, ttl: 600 };
  await h.step();
  assert.equal(h.row.movePhase, 'draining');
  assert.ok(h.row.moveDrainUntil.getTime() > Date.now() + 9 * 60_000);
  await h.step();
  assert.equal(h.row.moveFrom, 'cloudflare');
  assert.equal(w.packs.size, 1);

  h.row.moveDrainUntil = new Date(Date.now() - 1);
  await h.step();
  assert.deepEqual([h.row.moveFrom, h.row.movePhase], [null, null]);
  assert.equal(h.row.lockMode, 'enforce', 'the lock comes back on the new provider');
  assert.equal(w.packs.size, 0);
  assert.ok(h.audits.includes('edge.domain_switched'));
});

test('a bot challenge at vercel is named instead of hidden behind the certificate', async () => {
  const w = world({
    record: { type: 'CNAME', content: 'a.ingress.test', proxied: false, ttl: 600 },
    challenged: true
  });
  const h = harness(DEEP, { provider: 'direct' }, w);
  await h.choose({ provider: 'vercel' });
  h.converge();
  await h.step();
  w.txt[`_acme-challenge.${DEEP}`] = [['token']];
  await h.step();
  await h.step();
  assert.equal(h.row.movePhase, 'preparing');
  assert.equal(h.row.moveIssue, MOVE_ISSUES.vercelChallenge);
  assert.deepEqual([w.orders, w.finishes], [1, 1], 'a working certificate is not ordered again');

  const skipped = await h.choose({ skipChecks: true });
  assert.equal(skipped.move?.phase, 'ready');
  w.record = { type: 'CNAME', content: 'cname.vercel-dns.com', proxied: false, ttl: 600 };
  await h.step();
  assert.equal(h.row.movePhase, 'draining');
  h.row.moveDrainUntil = new Date(0);
  h.row.moveLock = 'observe';
  await h.step();
  assert.equal(h.row.movePhase, 'draining', 'a lock never comes back without a passing check');
  assert.equal(h.row.moveIssue, MOVE_ISSUES.vercelChallenge);
  h.row.moveLock = 'off';
  await h.step();
  assert.equal(h.row.moveFrom, null);
});

test('leaving vercel keeps it serving until DNS has moved', async () => {
  const w = world({
    record: { type: 'CNAME', content: 'cname.vercel-dns.com', proxied: false, ttl: 600 },
    vercelCert: true
  });
  const h = harness('lapse.hackclub.com', { provider: 'vercel' }, w);
  await h.choose({ provider: 'direct' });
  await h.step();
  assert.equal(h.row.movePhase, 'ready');
  for (let i = 0; i < 3; i++) await h.step();
  assert.equal(serves(h.row as any, 'vercel'), true);

  w.record = { type: 'CNAME', content: 'a.ingress.test', proxied: false, ttl: 600 };
  await h.step();
  assert.equal(h.row.movePhase, 'draining');
  assert.equal(serves(h.row as any, 'vercel'), true);
  h.row.moveDrainUntil = new Date(0);
  await h.step();
  assert.equal(serves(h.row as any, 'vercel'), false);
});

test('going direct waits for a trusted certificate, and can be skipped once stuck', async () => {
  const w = world({ originCert: false });
  const h = harness('app.hackclub.com', { provider: 'cloudflare' }, w);
  await h.choose({ provider: 'direct' });
  await h.step();
  assert.equal(h.row.movePhase, 'preparing');
  assert.match(h.row.moveIssue, /certificate/);
  h.row.moveStartedAt = new Date(Date.now() - 6 * 60_000);
  const skipped = await h.choose({ skipChecks: true });
  assert.equal(skipped.move?.phase, 'ready');
  await assert.rejects(h.choose({ skipChecks: true }));
});

test('a direct choice is not undone while DNS is still proxied', async () => {
  const h = harness('app.hackclub.com', { provider: 'cloudflare' }, world());
  await h.choose({ provider: 'direct' });
  for (let i = 0; i < 3; i++) await h.step();
  assert.deepEqual([h.row.provider, h.row.movePhase], ['direct', 'ready']);
});

test('cancelling before DNS changes puts the lock back', async () => {
  const h = harness('app.hackclub.com', { provider: 'cloudflare', lockMode: 'enforce' }, world());
  await h.choose({ provider: 'vercel' });
  const back = await h.choose({ provider: 'cloudflare' });
  assert.equal(back.move, null);
  assert.deepEqual(
    [h.row.provider, h.row.appliedProvider, h.row.lockMode, h.row.moveFrom],
    ['cloudflare', 'cloudflare', 'enforce', null]
  );
});

test('cancelling after DNS changed switches back without dropping either side', async () => {
  const w = world({ vercelCert: true });
  const h = harness('app.hackclub.com', { provider: 'cloudflare', lockMode: 'enforce' }, w);
  await h.choose({ provider: 'vercel' });
  h.converge();
  await h.step();
  assert.equal(h.row.movePhase, 'ready');
  w.record = { type: 'CNAME', content: 'cname.vercel-dns.com', proxied: false, ttl: 600 };
  const back = await h.choose({ provider: 'cloudflare' });
  assert.equal(back.move?.from, 'vercel');
  assert.equal(h.row.lockMode, 'off');
  assert.equal(h.row.moveLock, 'enforce');
  assert.equal(serves(h.row as any, 'vercel'), true);
  assert.equal(serves(h.row as any, 'cloudflare'), true);
});

test('locks and other providers are refused during a switch', async () => {
  const h = harness('app.hackclub.com', { provider: 'cloudflare' }, world());
  await h.choose({ provider: 'direct' });
  await assert.rejects(h.choose({ lock: 'enforce' }));
  await assert.rejects(h.choose({ provider: 'vercel' }));
});

test('no switch is needed when DNS already points at the choice', async () => {
  const h = harness('app.hackclub.com', { provider: 'direct' }, world());
  const domain = await h.choose({ provider: 'cloudflare' });
  assert.equal(domain.move, null);
  assert.equal(domain.provider, 'cloudflare');
});
