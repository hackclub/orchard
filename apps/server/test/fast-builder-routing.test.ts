import test from 'node:test';
import assert from 'node:assert/strict';
import { BadRequestException } from '@nestjs/common';
import {
  FAST_BUILDER_ROUTING_KEY,
  InstanceSettingsService
} from '../src/instance-settings/instance-settings.service';
import { InstanceSettingsController } from '../src/instance-settings/instance-settings.controller';

class FakePrisma {
  rows = new Map<string, string>();

  instanceSetting = {
    findUnique: async ({ where }: any) => {
      const value = this.rows.get(where.key);
      return value === undefined ? null : { key: where.key, value };
    },
    upsert: async ({ where, update }: any) => {
      this.rows.set(where.key, update.value);
      return { key: where.key, value: update.value };
    },
    deleteMany: async ({ where }: any) => {
      const had = this.rows.delete(where.key);
      return { count: had ? 1 : 0 };
    }
  };
}

async function withDefault(value: string | undefined, fn: () => Promise<void>) {
  const previous = process.env.FAST_BUILDER_ROUTING_DEFAULT;
  if (value === undefined) delete process.env.FAST_BUILDER_ROUTING_DEFAULT;
  else process.env.FAST_BUILDER_ROUTING_DEFAULT = value;
  try {
    await fn();
  } finally {
    if (previous === undefined) delete process.env.FAST_BUILDER_ROUTING_DEFAULT;
    else process.env.FAST_BUILDER_ROUTING_DEFAULT = previous;
  }
}

function build() {
  const prisma = new FakePrisma();
  const settings = new InstanceSettingsService(prisma as any);
  const controller = new InstanceSettingsController(settings, { configured: false } as any);
  return { prisma, settings, controller };
}

test('an admin choice can be cleared, so the chart default and orchardctl --routing apply again', async () => {
  await withDefault('all', async () => {
    const { prisma, settings } = build();
    await settings.setFastBuilderRouting('off');
    assert.equal((await settings.getFastBuilderRoutingState()).value, 'off');
    await settings.setFastBuilderRouting(null);
    assert.equal(prisma.rows.has(FAST_BUILDER_ROUTING_KEY), false);
    assert.deepEqual(await settings.getFastBuilderRoutingState(), {
      value: 'all',
      dbValue: null,
      fallback: 'all'
    });
  });
  await withDefault('per_app', async () => {
    const { settings } = build();
    await settings.setFastBuilderRouting(null);
    assert.equal((await settings.getFastBuilderRoutingState()).value, 'per_app');
  });
});

test('PATCH with a null value clears the choice, and anything else unknown is refused', async () => {
  await withDefault('all', async () => {
    const { prisma, controller } = build();
    const set = await controller.setFastBuilder({ value: 'per_app' });
    assert.equal(set.value, 'per_app');
    assert.equal(set.dbValue, 'per_app');

    const cleared = await controller.setFastBuilder({ value: null });
    assert.equal(cleared.value, 'all');
    assert.equal(cleared.dbValue, null);
    assert.equal(prisma.rows.has(FAST_BUILDER_ROUTING_KEY), false);

    for (const value of [undefined, 'sometimes', 3, '']) {
      await assert.rejects(controller.setFastBuilder({ value }), BadRequestException);
    }
    await assert.rejects(controller.setFastBuilder(undefined as any), BadRequestException);
    assert.equal(prisma.rows.has(FAST_BUILDER_ROUTING_KEY), false);
  });
});
