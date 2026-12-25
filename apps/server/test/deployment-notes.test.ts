import assert from 'node:assert/strict';
import test from 'node:test';
import { DeploymentsService } from '../src/projects/deployments.service';
import { DatabasesService } from '../src/projects/databases.service';
import { JobsService } from '../src/jobs/jobs.service';
import { NOTES_MAX, normalizeNotes } from '../src/projects/notes';

function harness(canEdit = true) {
  const writes: unknown[] = [];
  const service = Object.create(DeploymentsService.prototype) as any;
  service.usersService = { findOrCreateByClerkId: async () => ({ id: 'user', email: 'a@b.c' }) };
  service.authz = {
    requireProjectEdit: async () => {
      if (!canEdit) throw new Error('not found');
    }
  };
  service.prisma = {
    deployment: {
      findUnique: async () => ({
        id: 'd1',
        name: 'web',
        displayName: null,
        projectId: 'p1',
        project: { organizationId: 'org' }
      }),
      update: async (args: { data: unknown }) => {
        writes.push(args.data);
        return {};
      }
    }
  };
  service.audit = { log: async () => undefined };
  service.getDeployment = async () => ({ id: 'd1' });
  return { service, writes };
}

test('notes are trimmed and saved', async () => {
  const { service, writes } = harness();
  await service.updateDeploymentNotes('d1', '  runs behind cloudflare\n', 'clerk');
  assert.deepEqual(writes, [{ notes: 'runs behind cloudflare' }]);
});

test('empty notes clear the field', async () => {
  const { service, writes } = harness();
  await service.updateDeploymentNotes('d1', '   ', 'clerk');
  await service.updateDeploymentNotes('d1', null, 'clerk');
  assert.deepEqual(writes, [{ notes: null }, { notes: null }]);
});

test('notes over the limit or of the wrong type are rejected', async () => {
  const { service, writes } = harness();
  await assert.rejects(service.updateDeploymentNotes('d1', 'x'.repeat(NOTES_MAX + 1), 'clerk'));
  await assert.rejects(service.updateDeploymentNotes('d1', 42, 'clerk'));
  assert.deepEqual(writes, []);
});

test('a caller who cannot edit the project writes nothing', async () => {
  const { service, writes } = harness(false);
  await assert.rejects(service.updateDeploymentNotes('d1', 'hi', 'clerk'));
  assert.deepEqual(writes, []);
});

test('normalizeNotes trims, clears and bounds', () => {
  assert.equal(normalizeNotes('  a  '), 'a');
  assert.equal(normalizeNotes(''), null);
  assert.equal(normalizeNotes(undefined), null);
  assert.throws(() => normalizeNotes('x'.repeat(NOTES_MAX + 1)));
  assert.throws(() => normalizeNotes({}));
});

test('database notes are saved for editors only', async () => {
  const writes: unknown[] = [];
  const make = (canEdit: boolean) => {
    const service = Object.create(DatabasesService.prototype) as any;
    service.usersService = { findOrCreateByClerkId: async () => ({ id: 'u', email: 'a@b.c' }) };
    service.authz = {
      requireProjectEdit: async () => {
        if (!canEdit) throw new Error('not found');
      }
    };
    service.prisma = {
      database: {
        findUnique: async () => ({
          id: 'db1',
          name: 'pg',
          projectId: 'p1',
          project: { organizationId: 'o' }
        }),
        update: async (args: { data: unknown }) => {
          writes.push(args.data);
          return { id: 'db1', name: 'pg', dbPassword: 'x', notes: (args.data as any).notes };
        }
      }
    };
    service.audit = { log: async () => undefined };
    return service;
  };
  const out = await make(true).updateDatabaseNotes('db1', ' primary for web ', 'clerk');
  assert.equal(out.notes, 'primary for web');
  await assert.rejects(make(false).updateDatabaseNotes('db1', 'hi', 'clerk'));
  assert.deepEqual(writes, [{ notes: 'primary for web' }]);
});

test('job notes are normalized before saving', async () => {
  const writes: unknown[] = [];
  const service = Object.create(JobsService.prototype) as any;
  service.prisma = {
    job: {
      update: async (args: { data: unknown }) => {
        writes.push(args.data);
        return {};
      }
    }
  };
  service.getJobDetail = async () => ({ id: 'j1' });
  service.getJobOrThrow = async () => ({ projectId: 'p1', project: { organizationId: 'o1' } });
  const emitted: unknown[] = [];
  service.emitJobChanged = (...args: unknown[]) => emitted.push(args);
  await service.updateJobNotes('j1', '  nightly cleanup\n');
  await service.updateJobNotes('j1', '');
  await assert.rejects(service.updateJobNotes('j1', 'x'.repeat(NOTES_MAX + 1)));
  assert.deepEqual(writes, [{ notes: 'nightly cleanup' }, { notes: null }]);
  assert.deepEqual(emitted, [
    ['o1', 'j1', 'p1'],
    ['o1', 'j1', 'p1']
  ]);
});

test('a stale previous value is a conflict and writes nothing', async () => {
  const calls: any[] = [];
  const service = Object.create(JobsService.prototype) as any;
  service.prisma = {
    job: {
      updateMany: async (args: any) => {
        calls.push(args);
        return { count: args.where.notes === 'current' ? 1 : 0 };
      },
      findUnique: async () => ({ notes: 'current' })
    }
  };
  service.getJobDetail = async () => ({ id: 'j1' });
  service.getJobOrThrow = async () => ({ projectId: 'p1', project: { organizationId: 'o1' } });
  service.emitJobChanged = () => undefined;
  await service.updateJobNotes('j1', 'new', ' current ');
  await assert.rejects(
    service.updateJobNotes('j1', 'new', 'stale'),
    (e: any) => e.getStatus() === 409 && e.getResponse().notes === 'current'
  );
  await service.updateJobNotes('j1', 'new', null).catch(() => undefined);
  assert.deepEqual(
    calls.map((c) => c.where.notes),
    ['current', 'stale', null]
  );
});

test('job lists leave notes out and job details carry them', async () => {
  const row = {
    id: 'j1',
    name: 'nightly',
    projectId: 'p1',
    notes: 'secret runbook',
    steps: [],
    runs: [],
    project: { id: 'p1', name: 'P', slug: 'p', organizationId: 'o' }
  };
  const service = Object.create(JobsService.prototype) as any;
  service.listRunsInclude = {};
  service.prisma = {
    job: { findMany: async () => [row], findUnique: async () => row }
  };
  const listed = [
    ...(await service.listOrgJobs('o', {})),
    ...(await service.listProjectJobs('p1'))
  ];
  assert.equal(listed.length, 2);
  for (const job of listed) assert.equal('notes' in job, false);
  assert.equal((await service.getJobDetail('j1')).notes, 'secret runbook');
});

test('database and deployment lists omit notes from the query', async () => {
  let dbArgs: any;
  const databases = Object.create(DatabasesService.prototype) as any;
  databases.prisma = {
    database: {
      findMany: async (args: any) => {
        dbArgs = args;
        return [];
      }
    }
  };
  databases.mirroredPodsFor = async () => new Map();
  await databases.getProjectDatabases('p1');
  assert.deepEqual(dbArgs.omit, { notes: true });

  let depArgs: any;
  const deployments = Object.create(DeploymentsService.prototype) as any;
  deployments.usersService = { findOrCreateByClerkId: async () => ({ id: 'u' }) };
  deployments.authz = { requireProjectView: async () => ({ canEdit: true }) };
  deployments.prisma = {
    project: { findUnique: async () => ({ id: 'p1' }) },
    deployment: {
      findMany: async (args: any) => {
        depArgs = args;
        return [];
      }
    }
  };
  deployments.fetchMirroredPods = async () => [];
  await deployments.getProjectDeployments('p1', 'clerk');
  assert.deepEqual(depArgs.omit, { notes: true });
});
