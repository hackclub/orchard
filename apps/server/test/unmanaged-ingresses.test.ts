import { test, before, after, afterEach, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { ConflictException } from '@nestjs/common';
import { testPrismaClient } from './support/test-database';
import { EngineInformer } from '../src/engine/core/informer';
import { PrismaEngineStore } from '../src/engine/prisma-store';
import { buildEngineShards } from '../src/engine/shards';
import { keepIngressHosts } from '../src/instance-network/unmanaged-ingresses';
import { ProjectAccessService } from '../src/projects/project-access.service';
import { VanityDomainService } from '../src/sso/vanity-domain.service';
import { StatusPagesService } from '../src/status-pages/status-pages.service';

const prisma = testPrismaClient();
const SLUG = 'test-unmanaged-hosts';
const NS = 'test-unmanaged-hosts-app';
const PLATFORM_NS = 'test-unmanaged-platform';
const MEMBER = 'testmember';
const savedBase = process.env.BASE_DOMAIN;

let organizationId = '';
let projectId = '';

function ingress(name: string, host: string, extra: Record<string, unknown> = {}) {
  return {
    metadata: {
      uid: `${SLUG}-${name}`,
      name,
      namespace: PLATFORM_NS,
      resourceVersion: '1',
      annotations: { note: 'private' },
      ...extra
    },
    spec: {
      tls: [{ secretName: 'private-tls' }],
      rules: [{ host, http: { paths: [{ path: '/', backend: { service: { name: 'svc' } } }] } }]
    }
  };
}

let cluster: any[] = [];

async function sync(clusterId = 'home') {
  const shard = buildEngineShards(
    {
      cilium: { networkPolicies: false, envoyConfigs: false },
      binding: { bind: async () => ({}) }
    } as any,
    clusterId
  ).find((s) => s.name.endsWith('hosts'))!;
  const informer = new EngineInformer(
    {} as any,
    new PrismaEngineStore(prisma as any, clusterId),
    shard.name,
    {
      ...shard.resources[0],
      list: async () => ({ items: structuredClone(cluster), resourceVersion: '1' })
    },
    { onListed() {}, onWatchEvent() {}, onHealthChange() {} }
  );
  (informer as any).stopped = false;
  await (informer as any).listAndSync(false);
  await informer.stop();
}

function access(): ProjectAccessService {
  const svc = Object.create(ProjectAccessService.prototype) as any;
  svc.prisma = prisma;
  svc.instanceSettings = { isCustomDomainVerificationRequired: async () => false };
  return svc;
}

function named(prototype: object): any {
  const svc = Object.create(prototype) as any;
  svc.prisma = prisma;
  svc.baseDomain = 'example.test';
  svc.platformNamespace = 'default';
  svc.logger = { log() {}, error() {}, warn() {} };
  svc.k8sNetwork = { createIngress: async () => {}, updateIngress: async () => {} };
  return svc;
}

async function wipe() {
  await prisma.k8sObject.deleteMany({ where: { uid: { startsWith: SLUG } } });
}

before(async () => {
  await wipe();
  await prisma.cluster.deleteMany({ where: { id: MEMBER } });
  await prisma.organization.deleteMany({ where: { slug: SLUG } });
  const org = await prisma.organization.create({ data: { name: SLUG, slug: SLUG } });
  organizationId = org.id;
  const project = await prisma.project.create({
    data: { name: SLUG, slug: SLUG, namespace: NS, organizationId }
  });
  projectId = project.id;
  await prisma.cluster.create({ data: { id: MEMBER, name: MEMBER } });
});

beforeEach(async () => {
  cluster = [];
  await wipe();
});

afterEach(() => {
  if (savedBase === undefined) delete process.env.BASE_DOMAIN;
  else process.env.BASE_DOMAIN = savedBase;
});

after(async () => {
  await wipe();
  await prisma.cluster.deleteMany({ where: { id: MEMBER } });
  await prisma.organization.deleteMany({ where: { slug: SLUG } });
  await prisma.$disconnect();
});

test('a hostname on an ingress orchard did not create cannot be claimed', async () => {
  cluster = [ingress('flux', 'flux.example.test'), ingress('mcp', 'mcp.example.test')];
  await sync();
  await assert.rejects(
    access().assertHostnameUnclaimed('FLUX.example.test.', projectId),
    ConflictException
  );
  await assert.rejects(
    access().assertHostnameUnclaimed('mcp.example.test', projectId),
    ConflictException
  );
  await access().assertHostnameUnclaimed('shop.example.test', projectId);
  await access().assertHostnameUnclaimed('example.test', projectId);
});

test('only the hostnames are stored', async () => {
  cluster = [ingress('flux', 'flux.example.test')];
  await sync();
  const row = await prisma.k8sObject.findUniqueOrThrow({ where: { uid: `${SLUG}-flux` } });
  assert.deepEqual((row.manifest as any).spec, { rules: [{ host: 'flux.example.test' }] });
  assert.ok(!JSON.stringify(row.manifest).includes('private'));
});

test('removing the ingress frees the hostname', async () => {
  cluster = [ingress('flux', 'flux.example.test'), ingress('mcp', 'mcp.example.test')];
  await sync();
  cluster = [cluster[1]];
  await sync();
  await access().assertHostnameUnclaimed('flux.example.test', projectId);
  await assert.rejects(
    access().assertHostnameUnclaimed('mcp.example.test', projectId),
    ConflictException
  );
});

test('a project is not blocked by an ingress in its own namespace', async () => {
  cluster = [ingress('own', 'own.example.test', { namespace: NS })];
  await sync();
  await access().assertHostnameUnclaimed('own.example.test', projectId);
});

test('a member cluster only holds hostnames for projects that run on it', async () => {
  cluster = [ingress('member', 'member.example.test')];
  await sync(MEMBER);
  await access().assertHostnameUnclaimed('member.example.test', projectId);
  await prisma.organization.update({ where: { id: organizationId }, data: { clusterId: MEMBER } });
  try {
    await assert.rejects(
      access().assertHostnameUnclaimed('member.example.test', projectId),
      ConflictException
    );
  } finally {
    await prisma.organization.update({
      where: { id: organizationId },
      data: { clusterId: 'home' }
    });
  }
});

test('vanity and status page addresses check the same hostnames', async () => {
  cluster = [ingress('tool', 'internal-tool.example.test')];
  await sync();
  await assert.rejects(
    named(VanityDomainService.prototype).setSubdomain(organizationId, 'internal-tool'),
    ConflictException
  );
  await assert.rejects(
    named(StatusPagesService.prototype).withClaimedSubdomain('internal-tool', null, async () => 1),
    ConflictException
  );
  assert.equal(
    await named(StatusPagesService.prototype).withClaimedSubdomain(
      'free-tool',
      null,
      async () => 1
    ),
    1
  );
});

test('an ingress without hostnames is kept without rules', () => {
  assert.deepEqual(keepIngressHosts({ metadata: { name: 'x' }, spec: {} }).spec, { rules: [] });
  assert.deepEqual(keepIngressHosts({ spec: { rules: [{}, { host: 'A.test' }] } }).spec, {
    rules: [{ host: 'a.test' }]
  });
});
