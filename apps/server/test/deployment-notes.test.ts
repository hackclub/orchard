import test from 'node:test';
import assert from 'node:assert/strict';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { DeploymentsService } from '../src/projects/deployments.service';

function build(row: Record<string, unknown> | null) {
  const updates: any[] = [];
  const edits: any[] = [];
  const service = Object.create(DeploymentsService.prototype) as any;
  service.prisma = {
    deployment: {
      findUnique: async () => row,
      update: async (args: any) => {
        updates.push(args.data);
        return { ...row, ...args.data };
      }
    }
  };
  service.authz = {
    requireProjectEdit: async (...args: any[]) => {
      edits.push(args);
    }
  };
  service.getDeployment = async () => ({ id: 'd1', notes: updates.at(-1)?.notes ?? null });
  return { service, updates, edits };
}

const ROW = { id: 'd1', name: 'web', projectId: 'p1', notes: null };

test('notes are saved verbatim after a project-edit check', async () => {
  const { service, updates, edits } = build(ROW);
  const text = 'Deployed from main.\n  Rollback from Activity.';
  const result = await service.updateDeploymentNotes('d1', text, 'u1');
  assert.deepEqual(updates, [{ notes: text }]);
  assert.deepEqual(edits[0].slice(0, 2), ['p1', 'u1']);
  assert.equal(result.notes, text);
});

test('empty or blank notes clear the field', async () => {
  for (const value of ['', '   \n', null, undefined]) {
    const { service, updates } = build({ ...ROW, notes: 'old' });
    await service.updateDeploymentNotes('d1', value, 'u1');
    assert.deepEqual(updates, [{ notes: null }]);
  }
});

test('notes must be text and stay under the limit', async () => {
  const { service, updates } = build(ROW);
  await assert.rejects(service.updateDeploymentNotes('d1', 42, 'u1'), BadRequestException);
  await assert.rejects(service.updateDeploymentNotes('d1', { a: 1 }, 'u1'), BadRequestException);
  await assert.rejects(
    service.updateDeploymentNotes('d1', 'x'.repeat(10_001), 'u1'),
    BadRequestException
  );
  await service.updateDeploymentNotes('d1', 'x'.repeat(10_000), 'u1');
  assert.equal(updates.length, 1);
});

test('a missing deployment is a 404 and nothing is written', async () => {
  const { service, updates } = build(null);
  await assert.rejects(service.updateDeploymentNotes('nope', 'hi', 'u1'), NotFoundException);
  assert.equal(updates.length, 0);
});

test('a caller without edit access cannot write notes', async () => {
  const { service, updates } = build(ROW);
  service.authz.requireProjectEdit = async () => {
    throw new NotFoundException('Project not found');
  };
  await assert.rejects(service.updateDeploymentNotes('d1', 'hi', 'u1'), NotFoundException);
  assert.equal(updates.length, 0);
});
