import 'reflect-metadata';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NotFoundException } from '@nestjs/common';
import { buildFailureReason } from '../src/docker/build-log-redaction';
import { deploymentStatusMessage } from '../src/projects/deployment-status-message';
import { DeploymentsService } from '../src/projects/deployments.service';
import { ProjectsService } from '../src/projects/projects.service';

test('every failed status the server computes carries a reason', async () => {
  const service = Object.create(DeploymentsService.prototype) as DeploymentsService;
  const deployment = { id: 'a1', name: 'web', namespace: 'ns', replicas: 1, status: 'pending' };
  for (const pod of [
    { status: 'crashing', restartCount: 4 },
    { status: 'starting', restartCount: 9 },
    {
      status: 'crashing',
      restartCount: 1,
      containers: [
        { reason: 'CrashLoopBackOff', lastTermination: { reason: 'OOMKilled', exitCode: 137 } }
      ]
    }
  ]) {
    const status = await service.computeDeploymentStatus(deployment, { pods: [pod], warnings: [] });
    assert.equal(status, 'failed');
    assert.ok(deploymentStatusMessage(status, [pod]));
  }
});

test('the reason names the container state and never its message', () => {
  const pod = {
    status: 'crashing',
    restartCount: 3,
    containers: [
      {
        reason: 'CrashLoopBackOff',
        message: 'postgres://app:fake-password@db/app',
        lastTermination: { reason: 'Error', exitCode: 1 }
      }
    ]
  };
  assert.equal(
    deploymentStatusMessage('failed', [pod]),
    'A pod keeps failing to start (CrashLoopBackOff, last exit Error, exit code 1, 3 restarts). Check its logs.'
  );
  assert.equal(deploymentStatusMessage('running', [pod]), null);
  assert.ok(deploymentStatusMessage('failed', []));
});

test('a build failure always has a redacted reason', () => {
  for (const error of [new Error(''), new Error('  '), undefined, null, {}]) {
    assert.match(buildFailureReason(error), /Check the build log/);
  }
  const reason = buildFailureReason(
    new Error('clone of https://bot:fake-token@git.example.com/a failed with PASSWORD=fake-value')
  );
  assert.match(reason, /clone of/);
  assert.ok(!reason.includes('fake-token'));
  assert.ok(!reason.includes('fake-value'));
  assert.equal(
    buildFailureReason(new Error('Deploy failed: pods never became ready')),
    'Deploy failed: pods never became ready'
  );
});

function projects(rows: { id: string; organizationId: string; slug: string }[], visible: any) {
  const service = Object.create(ProjectsService.prototype) as any;
  service.usersService = { findOrCreateByClerkId: async () => ({ id: 'u1' }) };
  service.access = { buildProjectAccessFilter: async () => visible };
  service.authz = {
    requireProjectView: async () => ({ canEdit: true })
  };
  service.resolveProjectIconFallback = async () => null;
  service.resolveProjectBannerFallback = async () => null;
  const orgs = visible?.organizationId?.in ?? [];
  service.prisma = {
    project: {
      findMany: async ({ where }: any) =>
        rows.filter((r) => r.slug === where.AND[1].slug && orgs.includes(r.organizationId)),
      findUnique: async ({ where }: any) => {
        const key = where.organizationId_slug;
        const row = rows.find(
          (r) => r.organizationId === key.organizationId && r.slug === key.slug
        );
        return row ? { ...row, deployments: [] } : null;
      }
    }
  };
  return service;
}

test('a slug resolves without an organization id as soon as the project exists', async () => {
  const rows = [
    { id: 'p1', organizationId: 'o1', slug: 'web' },
    { id: 'p2', organizationId: 'hidden', slug: 'web' }
  ];
  const service = projects(rows, { organizationId: { in: ['o1'] } });
  assert.equal((await service.getProjectBySlug(undefined, 'web', 'u1')).id, 'p1');
  rows.push({ id: 'p3', organizationId: 'o1', slug: 'fresh' });
  assert.equal((await service.getProjectBySlug(undefined, 'fresh', 'u1')).id, 'p3');
});

test('an ambiguous, unknown or invisible slug stays a 404', async () => {
  const rows = [
    { id: 'p1', organizationId: 'o1', slug: 'web' },
    { id: 'p2', organizationId: 'o2', slug: 'web' },
    { id: 'p3', organizationId: 'hidden', slug: 'secret' }
  ];
  const service = projects(rows, { organizationId: { in: ['o1', 'o2'] } });
  for (const slug of ['web', 'nope', 'secret']) {
    await assert.rejects(service.getProjectBySlug(undefined, slug, 'u1'), NotFoundException);
  }
  await assert.rejects(
    projects(rows, null).getProjectBySlug(undefined, 'web', 'u1'),
    NotFoundException
  );
});
