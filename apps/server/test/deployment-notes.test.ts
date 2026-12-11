import assert from 'node:assert/strict';
import test from 'node:test';
import { DeploymentsService, DEPLOYMENT_NOTES_MAX } from '../src/projects/deployments.service';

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
  await assert.rejects(
    service.updateDeploymentNotes('d1', 'x'.repeat(DEPLOYMENT_NOTES_MAX + 1), 'clerk')
  );
  await assert.rejects(service.updateDeploymentNotes('d1', 42, 'clerk'));
  assert.deepEqual(writes, []);
});

test('a caller who cannot edit the project writes nothing', async () => {
  const { service, writes } = harness(false);
  await assert.rejects(service.updateDeploymentNotes('d1', 'hi', 'clerk'));
  assert.deepEqual(writes, []);
});
