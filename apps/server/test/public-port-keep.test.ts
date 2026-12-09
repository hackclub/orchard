import test from 'node:test';
import assert from 'node:assert/strict';
import { Logger } from '@nestjs/common';
import { DeploymentsService } from '../src/projects/deployments.service';
import {
  InstanceSettingsService,
  PUBLIC_PORT_CHOICE_ENV,
  PUBLIC_PORT_CLIENT_IP_ENV,
  PUBLIC_PORT_KEEP_ENV,
  PUBLIC_PORT_RANGE_ENV,
  parsePortRange
} from '../src/instance-settings/instance-settings.service';
import { isPortCollision } from '../src/kubernetes/public-endpoint';

interface PortRow {
  id: string;
  publicEnabled: boolean;
  publicPort: number | null;
  reservedPublicPort: number | null;
  targetPort: number;
  protocol: string;
  preserveClientIp: boolean;
}

interface Setup {
  settings?: Record<string, string>;
  port?: Partial<PortRow>;
  others?: Partial<PortRow>[];
  databasePorts?: number[];
  live?: number[];
  collision?: boolean;
}

const IP = '203.0.113.10';

function portRow(id: string, partial: Partial<PortRow> = {}): PortRow {
  return {
    id,
    publicEnabled: false,
    publicPort: null,
    reservedPublicPort: null,
    targetPort: 8080,
    protocol: 'TCP',
    preserveClientIp: false,
    ...partial
  };
}

function matches(row: PortRow, where: any): boolean {
  if (!where) return true;
  if (where.service) return false;
  if (where.publicEnabled !== undefined && row.publicEnabled !== where.publicEnabled) return false;
  if (where.publicPort?.not === null && row.publicPort === null) return false;
  if (where.reservedPublicPort?.not === null && row.reservedPublicPort === null) return false;
  if (where.id?.not !== undefined && row.id === where.id.not) return false;
  return true;
}

function harness(setup: Setup = {}) {
  const stored = new Map(Object.entries(setup.settings ?? {}));
  const settings = new InstanceSettingsService({
    instanceSetting: {
      findUnique: async ({ where }: any) =>
        stored.has(where.key) ? { key: where.key, value: stored.get(where.key) } : null,
      upsert: async ({ where, update }: any) => {
        stored.set(where.key, update.value);
      }
    }
  } as any);

  const port = portRow('p1', setup.port);
  const rows = [port, ...(setup.others ?? []).map((o, i) => portRow(`other-${i}`, o))];
  const exposed: number[] = [];
  const policies: boolean[] = [];
  const unexposed: number[] = [];
  const statusReads: string[] = [];

  const service = Object.create(DeploymentsService.prototype) as any;
  service.instanceSettings = settings;
  service.access = {
    assertServicePortEditor: async () => ({
      user: { id: 'u1', email: 'seb@example.com' },
      port,
      deployment: {
        id: 'd1',
        name: 'game',
        namespace: 'acme-production',
        projectId: 'proj1',
        project: { organizationId: 'org1' }
      }
    })
  };
  service.prisma = {
    organization: { findUnique: async () => ({ databasePublicIp: IP }) },
    database: {
      findMany: async () => (setup.databasePorts ?? []).map((publicPort) => ({ publicPort })),
      count: async () => 0
    },
    service: { count: async () => 0 },
    servicePort: {
      count: async () => 0,
      findMany: async ({ where }: any) => rows.filter((r) => matches(r, where)),
      update: async ({ where, data }: any) => {
        const row = rows.find((r) => r.id === where.id)!;
        Object.assign(row, data);
        return row;
      }
    }
  };
  service.instanceConfig = { defaultPublicIp: () => '' };
  service.audit = { log: async () => undefined };
  service.k8sNetwork = {
    listInUsePortsOnIp: async () => setup.live ?? [],
    exposeDeploymentPortPublic: async (args: any) => {
      exposed.push(args.publicPort);
      policies.push(args.preserveClientIp === true);
    },
    unexposeDeploymentPortPublic: async (args: any) => {
      unexposed.push(args.publicPort);
    },
    upsertPublicDeploymentNetworkPolicy: async () => undefined,
    publicDeploymentBaseDomain: () => 'tcp.example.com',
    publicDeploymentServiceName: (name: string, p: number, protocol: string) =>
      `${name}-public-${p}-${protocol.toLowerCase()}`,
    publicEndpointStatuses: async (_ns: string, names: string[]) => {
      statusReads.push(...names);
      return new Map(
        names.map((n) => [
          n,
          setup.collision
            ? {
                state: 'failed',
                addresses: [],
                reason:
                  'Port 31000 is already in use on the server, so the load balancer cannot listen on it.'
              }
            : { state: 'ready', addresses: [IP], reason: null }
        ])
      );
    }
  };

  const enable = (body: { port?: unknown; preserveClientIp?: boolean } = {}) =>
    service.enableServicePortPublic('d1', 's1', 'p1', 'clerk', undefined, body);
  const disable = () => service.disableServicePortPublic('d1', 's1', 'p1', 'clerk');
  return {
    service,
    settings,
    port,
    rows,
    exposed,
    policies,
    unexposed,
    statusReads,
    enable,
    disable,
    stored
  };
}

function withEnv(vars: Record<string, string | undefined>, fn: () => Promise<void>) {
  return async () => {
    const saved: Record<string, string | undefined> = {};
    for (const [k, v] of Object.entries(vars)) {
      saved[k] = process.env[k];
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    try {
      await fn();
    } finally {
      for (const [k, v] of Object.entries(saved)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    }
  };
}

async function rolling<T>(ports: number[], fn: () => Promise<T>): Promise<T> {
  const random = Math.random;
  let i = 0;
  Math.random = () => {
    const port = ports[Math.min(i++, ports.length - 1)];
    return (port - 30000 + 0.5) / (32767 - 30000 + 1);
  };
  try {
    return await fn();
  } finally {
    Math.random = random;
  }
}

const clean = {
  [PUBLIC_PORT_KEEP_ENV]: undefined,
  [PUBLIC_PORT_CHOICE_ENV]: undefined,
  [PUBLIC_PORT_RANGE_ENV]: undefined,
  [PUBLIC_PORT_CLIENT_IP_ENV]: undefined
};

test(
  'with keep on (the default) a port parks its number on disable and gets it back on enable',
  withEnv(clean, async () => {
    const h = harness({ port: { publicEnabled: true, publicPort: 31000 } });
    const off = await h.disable();
    assert.deepEqual(off, { enabled: false, reservedPort: 31000 });
    assert.equal(h.port.publicEnabled, false);
    assert.equal(h.port.publicPort, null);
    assert.equal(h.port.reservedPublicPort, 31000);
    assert.deepEqual(h.unexposed, [31000]);

    const on = await h.enable();
    assert.equal(on.port, 31000);
    assert.equal(on.previousPortTaken, false);
    assert.equal(on.previousPort, undefined);
    assert.equal(h.port.publicPort, 31000);
    assert.equal(h.port.reservedPublicPort, null);
    assert.deepEqual(h.exposed, [31000]);
  })
);

test(
  'with keep off nothing is parked and an existing reservation is neither reused nor protected',
  withEnv(clean, async () => {
    const h = harness({
      settings: { public_port_keep: 'false' },
      port: { publicEnabled: true, publicPort: 31000 }
    });
    const off = await h.disable();
    assert.deepEqual(off, { enabled: false, reservedPort: null });
    assert.equal(h.port.reservedPublicPort, null);
    assert.deepEqual(h.statusReads, []);

    const stale = harness({
      settings: { public_port_keep: 'false' },
      port: { reservedPublicPort: 31000 },
      others: [{ reservedPublicPort: 31001 }]
    });
    const on = await rolling([31001], () => stale.enable());
    assert.equal(on.port, 31001, 'neither its own nor another reservation steers the picker');
    assert.equal(on.previousPortTaken, false);
    assert.equal(stale.port.reservedPublicPort, null);
  })
);

test(
  'a parked number that got taken gives a new port and says so',
  withEnv(clean, async () => {
    const h = harness({ port: { reservedPublicPort: 31000 }, live: [31000] });
    const on = await h.enable();
    assert.notEqual(on.port, 31000);
    assert.ok(on.port >= 30000 && on.port <= 32767);
    assert.equal(on.previousPortTaken, true);
    assert.equal(on.previousPort, 31000);
    assert.equal(h.port.reservedPublicPort, null);

    const byDb = harness({ port: { reservedPublicPort: 31000 }, databasePorts: [31000] });
    assert.equal((await byDb.enable()).previousPortTaken, true);

    const byApp = harness({
      port: { reservedPublicPort: 31000 },
      others: [{ publicEnabled: true, publicPort: 31000 }]
    });
    assert.equal((await byApp.enable()).previousPortTaken, true);
  })
);

test(
  'the random picker skips other ports reservations when keep is on',
  withEnv(clean, async () => {
    const h = harness({ others: [{ reservedPublicPort: 31001 }] });
    const on = await rolling([31001, 31000], () => h.enable());
    assert.equal(on.port, 31000);
  })
);

test(
  'a port that collided on the server is not parked, so turning it off and on moves it',
  withEnv(clean, async () => {
    const h = harness({ port: { publicEnabled: true, publicPort: 31000 }, collision: true });
    const off = await h.disable();
    assert.equal(off.reservedPort, null);
    assert.equal(h.port.reservedPublicPort, null);
    assert.deepEqual(h.statusReads, ['game-public-31000-tcp']);
  })
);

test(
  'choosing a number is refused while the option is off',
  withEnv(clean, async () => {
    const h = harness();
    await assert.rejects(h.enable({ port: 31000 }), (e: any) => {
      assert.equal(e.getStatus(), 400);
      assert.match(e.message, /Choosing a public port number is turned off/);
      return true;
    });
    assert.deepEqual(h.exposed, []);
  })
);

test(
  'a chosen number must be a whole number inside the allowed range',
  withEnv(clean, async () => {
    const settings = { public_port_choice: 'true', public_port_range: '40000-40010' };
    for (const bad of [39999, 40011, 40000.5, 'abc', true, 0]) {
      const h = harness({ settings });
      await assert.rejects(h.enable({ port: bad }), (e: any) => {
        assert.equal(e.getStatus(), 400);
        assert.equal(e.message, 'Pick a port from 40000 to 40010.');
        return true;
      });
    }
    const ok = harness({ settings });
    assert.equal((await ok.enable({ port: 40005 })).port, 40005);
    const asText = harness({ settings });
    assert.equal((await asText.enable({ port: '40006' })).port, 40006);
  })
);

test(
  'a chosen number that is taken is refused without naming who has it',
  withEnv(clean, async () => {
    const settings = { public_port_choice: 'true' };
    const cases: Setup[] = [
      { live: [31000] },
      { databasePorts: [31000] },
      { others: [{ publicEnabled: true, publicPort: 31000 }] },
      { others: [{ reservedPublicPort: 31000 }] }
    ];
    for (const c of cases) {
      const h = harness({ settings, ...c });
      await assert.rejects(h.enable({ port: 31000 }), (e: any) => {
        assert.equal(e.getStatus(), 409);
        assert.match(e.message, /^That port is already in use on this address/);
        return true;
      });
      assert.deepEqual(h.exposed, []);
    }

    const keepOff = harness({
      settings: { ...settings, public_port_keep: 'false' },
      others: [{ reservedPublicPort: 31000 }]
    });
    assert.equal((await keepOff.enable({ port: 31000 })).port, 31000);
  })
);

test(
  'a chosen number wins over the parked one and clears it',
  withEnv(clean, async () => {
    const h = harness({
      settings: { public_port_choice: 'true' },
      port: { reservedPublicPort: 31000 }
    });
    const on = await h.enable({ port: 32000 });
    assert.equal(on.port, 32000);
    assert.equal(on.previousPortTaken, false);
    assert.equal(h.port.reservedPublicPort, null);
  })
);

test(
  'its own reservation does not count against a port choosing that same number',
  withEnv(clean, async () => {
    const h = harness({
      settings: { public_port_choice: 'true' },
      port: { reservedPublicPort: 31000 }
    });
    assert.equal((await h.enable({ port: 31000 })).port, 31000);
  })
);

test(
  'an already public port answers with its number, and refuses a different chosen one',
  withEnv(clean, async () => {
    const h = harness({
      settings: { public_port_choice: 'true' },
      port: { publicEnabled: true, publicPort: 31000 }
    });
    assert.equal((await h.enable()).port, 31000);
    assert.equal((await h.enable({ port: 31000 })).port, 31000);
    await assert.rejects(h.enable({ port: 31001 }), (e: any) => e.getStatus() === 409);
    assert.deepEqual(h.exposed, []);
  })
);

test('port ranges parse as min-max inside 1-65535', () => {
  assert.deepEqual(parsePortRange('30000-32767'), { min: 30000, max: 32767 });
  assert.deepEqual(parsePortRange(' 1 - 65535 '), { min: 1, max: 65535 });
  assert.deepEqual(parsePortRange({ min: 40000, max: 40000 }), { min: 40000, max: 40000 });
  for (const bad of ['', '30000', '0-100', '100-65536', '200-100', 'a-b', '1-2-3', null, 5]) {
    assert.equal(parsePortRange(bad), null, String(bad));
  }
});

test(
  'a bad stored or env range falls back to the default and logs once',
  withEnv(clean, async () => {
    const logged: string[] = [];
    const warn = Logger.prototype.warn;
    Logger.prototype.warn = function (message: unknown) {
      logged.push(String(message));
    };
    try {
      const h = harness({ settings: { public_port_range: '500-100' } });
      const settings = h.service.instanceSettings as InstanceSettingsService;
      for (let i = 0; i < 3; i++) {
        assert.deepEqual(await settings.getPublicPortRange(), { min: 30000, max: 32767 });
      }
      assert.equal(logged.length, 1);
      assert.match(logged[0], /500-100/);

      process.env[PUBLIC_PORT_RANGE_ENV] = 'nonsense';
      const state = await settings.getPublicPortsState();
      assert.deepEqual(state.range.value, { min: 30000, max: 32767 });
      assert.equal(state.range.pinned, true);
      await settings.getPublicPortsState();
      assert.equal(logged.length, 2);
    } finally {
      Logger.prototype.warn = warn;
    }
  })
);

test(
  'env vars pin the options and refuse writes',
  withEnv(
    { ...clean, [PUBLIC_PORT_KEEP_ENV]: 'false', [PUBLIC_PORT_RANGE_ENV]: '20000-20100' },
    async () => {
      const h = harness();
      const settings = h.service.instanceSettings as InstanceSettingsService;
      const state = await settings.getPublicPortsState();
      assert.equal(state.keep.enabled, false);
      assert.equal(state.keep.envOverride, false);
      assert.equal(state.choice.enabled, false);
      assert.deepEqual(state.range.value, { min: 20000, max: 20100 });
      await assert.rejects(settings.setPublicPorts({ keep: true }), /PUBLIC_PORT_KEEP/);
      await assert.rejects(
        settings.setPublicPorts({ range: { min: 1, max: 2 } }),
        /PUBLIC_PORT_RANGE/
      );
      await settings.setPublicPorts({ choice: true });
      assert.equal(h.stored.get('public_port_choice'), 'true');
    }
  )
);

test('only a port-in-use failure counts as a collision', () => {
  assert.equal(
    isPortCollision({
      state: 'failed',
      addresses: [],
      reason: 'Port 1 is already in use on the server, so the load balancer cannot listen on it.'
    }),
    true
  );
  assert.equal(
    isPortCollision({ state: 'failed', addresses: [], reason: 'No address could be assigned.' }),
    false
  );
  assert.equal(isPortCollision({ state: 'ready', addresses: [], reason: null }), false);
  assert.equal(isPortCollision(undefined), false);
});

test(
  'keeping client addresses is refused while the instance does not allow it',
  withEnv(clean, async () => {
    const h = harness();
    await assert.rejects(h.enable({ preserveClientIp: true }), (e: any) => {
      assert.equal(e.getStatus(), 400);
      assert.match(e.message, /Keeping client addresses is turned off/);
      return true;
    });
    assert.deepEqual(h.exposed, []);

    const offHere = harness({ settings: { public_port_client_ip: 'false' } });
    await assert.rejects(offHere.enable({ preserveClientIp: true }));
    await withEnv({ [PUBLIC_PORT_CLIENT_IP_ENV]: 'false' }, async () => {
      const pinned = harness({ settings: { public_port_client_ip: 'true' } });
      await assert.rejects(pinned.enable({ preserveClientIp: true }));
    })();
  })
);

test(
  'once allowed it applies, and the setting survives making the port private',
  withEnv(clean, async () => {
    const h = harness({ settings: { public_port_client_ip: 'true' } });
    const on = await h.enable({ preserveClientIp: true });
    assert.equal(on.preserveClientIp, true);
    assert.equal(h.port.preserveClientIp, true);
    await h.disable();
    assert.equal(h.port.preserveClientIp, true);
    await h.enable();
    assert.deepEqual(h.policies, [true, true]);
  })
);

test(
  'a port that kept client addresses comes back without them once the instance stops allowing it',
  withEnv(clean, async () => {
    const h = harness({ port: { preserveClientIp: true } });
    const on = await h.enable();
    assert.equal(on.preserveClientIp, false);
    assert.equal(h.port.preserveClientIp, false);
    assert.deepEqual(h.policies, [false]);
  })
);

test(
  'turning it off on a public port works even while the instance does not allow it',
  withEnv(clean, async () => {
    const h = harness({
      port: { publicEnabled: true, publicPort: 31000, preserveClientIp: true }
    });
    const res = await h.enable({ preserveClientIp: false });
    assert.equal(res.preserveClientIp, false);
    assert.equal(h.port.preserveClientIp, false);
    assert.deepEqual(h.policies, [false]);
  })
);

test(
  'it is off until a superadmin or the variable turns it on, and the variable wins',
  withEnv(clean, async () => {
    const h = harness();
    assert.equal(await h.settings.isPublicPortClientIpEnabled(), false);
    await h.settings.setPublicPorts({ clientIp: true });
    assert.equal(await h.settings.isPublicPortClientIpEnabled(), true);
    const state = await h.settings.getPublicPortsState();
    assert.equal(state.clientIp.enabled, true);
    await withEnv({ [PUBLIC_PORT_CLIENT_IP_ENV]: 'true' }, async () => {
      const fresh = harness();
      assert.equal(await fresh.settings.isPublicPortClientIpEnabled(), true);
    })();
    await withEnv({ [PUBLIC_PORT_CLIENT_IP_ENV]: 'false' }, async () => {
      assert.equal(await h.settings.isPublicPortClientIpEnabled(), false);
      await assert.rejects(h.settings.setPublicPorts({ clientIp: true }));
    })();
  })
);
