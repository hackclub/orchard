import 'reflect-metadata';
import assert from 'node:assert/strict';
import test from 'node:test';
import { DeploymentsController } from '../src/projects/projects.controller';
import { DeploymentsService } from '../src/projects/deployments.service';

const web = { name: 'web', port: 80, targetPort: 3000, protocol: 'TCP', nodePort: null };
const dns = { name: 'dns', port: 53, targetPort: 5353, protocol: 'UDP', nodePort: null };

function harness(ports: any[]) {
  const applied: any[] = [];
  const serviceWrites: any[] = [];
  const service = Object.create(DeploymentsService.prototype) as any;
  const record = {
    id: 's1',
    type: 'internal',
    externalIp: null,
    domain: 'app.example.com',
    ...ports[0],
    ports,
    deployment: {
      id: 'd1',
      name: 'app',
      namespace: 'ns',
      project: { id: 'p1', organizationId: 'o1' }
    }
  };
  Object.assign(service, {
    usersService: { findOrCreateByClerkId: async () => ({ id: 'u1' }) },
    authz: { requireProjectEdit: async () => undefined },
    syncIngressesForService: async () => undefined,
    reapplyEnvForResource: async () => undefined,
    addInternalUrlsToDeployment: async (r: unknown) => r,
    prisma: {
      $transaction: (fn: (tx: any) => Promise<unknown>) => fn(service.prisma),
      deployment: { findUnique: async () => ({ id: 'd1' }) },
      service: {
        findFirst: async () => record,
        update: async ({ data }: any) => {
          serviceWrites.push(data);
        }
      },
      servicePort: { deleteMany: async () => undefined, createMany: async () => undefined }
    },
    k8sNetwork: {
      updateServicePorts: async (options: any) => {
        applied.push(...options.ports);
        return { type: 'ClusterIP', externalIp: null, ports: options.ports };
      }
    }
  });
  const controller = Object.create(DeploymentsController.prototype) as any;
  controller.deployments = service;
  const put = (body: unknown) =>
    controller.updateServiceConfiguration('d1', 's1', body, { user: { sub: 'clerk' } });
  const summary = () => applied.map((p) => [p.name, p.servicePort, p.containerPort, p.protocol]);
  const domainWrites = () => serviceWrites.filter((d) => 'domain' in d).map((d) => d.domain);
  return { put, summary, domainWrites };
}

test('different service and container ports are stored as sent and the domain stays', async () => {
  const h = harness([web]);
  await h.put({ ports: [{ servicePort: 8080, containerPort: 4000 }] });
  assert.deepEqual(h.summary(), [[undefined, 8080, 4000, 'TCP']]);
  assert.deepEqual(h.domainWrites(), []);
});

test('an omitted service or container port keeps its stored value', async () => {
  const target = harness([web]);
  await target.put({ ports: [{ containerPort: 4000 }] });
  assert.deepEqual(target.summary(), [['web', 80, 4000, 'TCP']]);

  const front = harness([dns]);
  await front.put({ ports: [{ servicePort: 5300 }] });
  assert.deepEqual(front.summary(), [['dns', 5300, 5353, 'UDP']]);
});

test('with several ports an omitted field is taken from the port named in the entry', async () => {
  const h = harness([web, dns]);
  await h.put({ ports: [{ servicePort: 80 }, { name: 'dns', containerPort: 5400 }] });
  assert.deepEqual(h.summary(), [
    ['web', 80, 3000, 'TCP'],
    ['dns', 53, 5400, 'UDP']
  ]);
});

test('the domain clears only when the caller sends null', async () => {
  const h = harness([web]);
  await h.put({ domain: null });
  assert.deepEqual(h.domainWrites(), [null]);
  await assert.rejects(h.put({}), /No changes to save/);
});
