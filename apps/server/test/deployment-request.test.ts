import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import http from 'node:http';
import net, { type AddressInfo } from 'node:net';
import { PassThrough } from 'node:stream';
import test from 'node:test';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException
} from '@nestjs/common';
import { requestCommand } from '../src/kubernetes/request-pod';
import { encodeBody } from '../src/kubernetes/relayed-request';
import {
  DeploymentRequestService,
  parseAppRequest,
  requestTarget,
  type RequestClusterPort
} from '../src/projects/deployment-request.service';
import { resolveClusterSetting } from '../src/kubernetes/cluster-settings';

const NS = 'tenant-a';
const MOVED_NS = 'tenant-b';
const PROJECT_OF: Record<string, string> = { [NS]: 'p1', [MOVED_NS]: 'p2' };

interface HarnessOptions {
  port?: number;
  canView?: boolean;
  canEdit?: boolean;
  scopeProject?: string;
  stopped?: boolean;
  services?: any[];
  clusterId?: string;
}

function harness(opts: HarnessOptions = {}) {
  const pods = new Map<string, any>();
  const created: any[] = [];
  const deleted: string[] = [];
  const commands: string[][] = [];
  const audits: any[] = [];
  const row = {
    projectId: 'p1',
    name: 'web',
    namespace: NS,
    stopped: opts.stopped ?? false,
    services: opts.services ?? [{ name: 'web', port: opts.port ?? 80, protocol: 'TCP', ports: [] }]
  };
  const cluster: RequestClusterPort = {
    async listPods() {
      return [...pods.values()];
    },
    async createPod(namespace, pod) {
      assert.equal(namespace, row.namespace);
      created.push(pod);
      pods.set(pod.metadata!.name!, {
        ...pod,
        metadata: { ...pod.metadata, creationTimestamp: new Date() },
        status: { phase: 'Running', containerStatuses: [{ state: { running: {} } }] }
      });
    },
    async readPod(_namespace, name) {
      return pods.get(name);
    },
    async deletePod(_namespace, name) {
      deleted.push(name);
      pods.delete(name);
    },
    async open(_namespace, _pod, command) {
      commands.push(command);
      const local = command.map((part) =>
        part.endsWith('.svc.cluster.local') ? '127.0.0.1' : part
      );
      const child = spawn(local[0], local.slice(1));
      let errors = '';
      child.stderr.on('data', (chunk) => (errors += chunk));
      const stdout = new PassThrough();
      child.stdout.on('data', (chunk) => stdout.write(chunk));
      child.on('close', () => stdout.end());
      return {
        stdin: child.stdin,
        stdout,
        stderr: () => errors,
        close: () => child.kill('SIGKILL')
      };
    }
  };
  const hooks: { authorized?: () => void } = {};
  const access: any = {
    async assertDeploymentView(id: string) {
      if (id !== 'd1' || opts.canView === false) {
        throw new NotFoundException(`Deployment ${id} not found`);
      }
      return {
        user: { id: 'u1', email: 'a@b.c' },
        deployment: { id: 'd1', projectId: row.projectId, project: { organizationId: 'o1' } }
      };
    },
    async assertProjectEditAccess() {
      if (opts.canEdit === false) throw new ForbiddenException('viewer');
      hooks.authorized?.();
    }
  };
  const prisma: any = {
    deployment: {
      findUnique: async () => ({ ...row })
    },
    project: {
      findFirst: async ({ where }: any) => ({
        id: opts.scopeProject ?? PROJECT_OF[where.namespace],
        organizationId: 'o1'
      })
    },
    environment: { findUnique: async () => null }
  };
  const service = new (class extends DeploymentRequestService {
    protected async cluster() {
      return cluster;
    }
  })(
    prisma,
    access,
    {
      settingFor: async (_namespace: string, key: any) =>
        resolveClusterSetting(opts.clusterId ?? 'home', {}, key)
    } as any,
    {
      log: async (entry: any) => {
        audits.push(entry);
      }
    } as any
  );
  return { service, pods, created, deleted, commands, audits, row, hooks };
}

async function withApp(
  handler: http.RequestListener,
  run: (port: number) => Promise<void>
): Promise<void> {
  const app = http.createServer(handler);
  await new Promise<void>((resolve) => app.listen(0, '127.0.0.1', resolve));
  try {
    await run((app.address() as AddressInfo).port);
  } finally {
    app.closeAllConnections();
    app.close();
  }
}

test('the request reaches the service with the chosen method, path and host', async () => {
  let seen: http.IncomingMessage | undefined;
  await withApp(
    (req, res) => {
      seen = req;
      res.setHeader('Set-Cookie', ['a=1', 'b=2']);
      res.statusCode = 418;
      res.end('héllo');
    },
    async (port) => {
      const h = harness({ port });
      const res = await h.service.send(
        'd1',
        { path: '/up?token=fake-value', method: 'post', host: 'app.example.com' },
        'clerk'
      );
      assert.equal(res.status, 418);
      assert.equal(res.statusText, "I'm a Teapot");
      assert.equal(res.body, 'héllo');
      assert.equal(res.bodyEncoding, 'utf8');
      assert.equal(res.truncated, false);
      assert.deepEqual(res.headers['set-cookie'], ['a=1', 'b=2']);
      assert.equal(res.url, `http://web.${NS}.svc.cluster.local:${port}/up?token=fake-value`);
      assert.equal(seen?.method, 'POST');
      assert.equal(seen?.url, '/up?token=fake-value');
      assert.deepEqual(Object.keys(seen!.headers).sort(), [
        'accept',
        'connection',
        'content-length',
        'host',
        'user-agent'
      ]);
      assert.equal(seen?.headers.host, 'app.example.com');
      assert.deepEqual(h.deleted, [h.created[0].metadata.name]);
      assert.equal(h.audits[0].action, 'deployment.request.sent');
      assert.deepEqual(h.audits[0].metadata, {
        method: 'POST',
        path: '/up',
        host: 'app.example.com',
        status: 418
      });
      assert.ok(!JSON.stringify(h.commands).includes('fake-value'));
      assert.ok(!JSON.stringify(h.created).includes('fake-value'));
    }
  );
});

test('the host option and an authority-shaped path never change the target', async () => {
  let other = 0;
  await withApp(
    () => (other += 1),
    async (elsewhere) => {
      const urls: string[] = [];
      await withApp(
        (req, res) => {
          urls.push(req.url!);
          res.end();
        },
        async (port) => {
          const h = harness({ port });
          await h.service.send(
            'd1',
            { path: `//127.0.0.1:${elsewhere}/x`, host: `127.0.0.1:${elsewhere}` },
            'clerk'
          );
          assert.deepEqual(h.commands[0].slice(-3, -1), [
            `web.${NS}.svc.cluster.local`,
            String(port)
          ]);
          assert.deepEqual(urls, [`//127.0.0.1:${elsewhere}/x`]);
        }
      );
    }
  );
  assert.equal(other, 0);
});

test('redirects are returned, not followed', async () => {
  let hits = 0;
  await withApp(
    (_req, res) => {
      hits += 1;
      res.writeHead(302, { Location: '/next' }).end();
    },
    async (port) => {
      const res = await harness({ port }).service.send('d1', { path: '/' }, 'clerk');
      assert.equal(res.status, 302);
      assert.deepEqual(res.headers.location, ['/next']);
      assert.equal(hits, 1);
    }
  );
});

test('HEAD finishes without a body and binary bodies come back as base64', async () => {
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0xff, 0x00]);
  await withApp(
    (_req, res) => res.setHeader('Content-Length', png.length).end(png),
    async (port) => {
      const h = harness({ port });
      const head = await h.service.send('d1', { path: '/', method: 'HEAD' }, 'clerk');
      assert.equal(head.body, '');
      assert.deepEqual(head.headers['content-length'], ['6']);
      const get = await h.service.send('d1', { path: '/' }, 'clerk');
      assert.equal(get.bodyEncoding, 'base64');
      assert.deepEqual(Buffer.from(get.body, 'base64'), png);
    }
  );
});

test('a large response is cut at 1 MiB and marked truncated', async () => {
  await withApp(
    (_req, res) => {
      for (let i = 0; i < 40; i++) res.write('x'.repeat(64 * 1024));
      res.end();
    },
    async (port) => {
      const res = await harness({ port }).service.send('d1', { path: '/' }, 'clerk');
      assert.equal(res.body.length, 1024 * 1024);
      assert.equal(res.truncated, true);
    }
  );
});

test('a truncated body that ends inside a character stays text', () => {
  const cut = Buffer.from('aé').subarray(0, 2);
  assert.deepEqual(encodeBody(cut, true), { body: 'a', bodyEncoding: 'utf8' });
  assert.equal(encodeBody(cut, false).bodyEncoding, 'base64');
});

test('a closed port is reported and the pod is removed', async () => {
  const probe = net.createServer();
  await new Promise<void>((resolve) => probe.listen(0, '127.0.0.1', resolve));
  const { port } = probe.address() as AddressInfo;
  await new Promise((resolve) => probe.close(resolve));
  const h = harness({ port });
  await assert.rejects(
    () => h.service.send('d1', { path: '/' }, 'clerk'),
    /Nothing accepted the connection on web\.tenant-a/
  );
  assert.equal(h.pods.size, 0);
});

test('an answer that is not HTTP is reported', async () => {
  const app = net.createServer((socket) => socket.end('SSH-2.0-OpenSSH\r\n'));
  await new Promise<void>((resolve) => app.listen(0, '127.0.0.1', resolve));
  try {
    const h = harness({ port: (app.address() as AddressInfo).port });
    await assert.rejects(
      () => h.service.send('d1', { path: '/' }, 'clerk'),
      /did not send a complete HTTP response/
    );
  } finally {
    app.close();
  }
});

test('callers without access get 404 and viewers 403, before validation', async () => {
  const stranger = harness({ canView: false });
  await assert.rejects(
    () => stranger.service.send('d1', { path: 'bad' }, 'clerk'),
    NotFoundException
  );
  const viewer = harness({ canEdit: false });
  await assert.rejects(
    () => viewer.service.send('d1', { path: 'bad' }, 'clerk'),
    ForbiddenException
  );
  const foreign = harness({ scopeProject: 'p2' });
  await assert.rejects(() => foreign.service.send('d1', { path: '/' }, 'clerk'), NotFoundException);
  for (const h of [stranger, viewer, foreign]) assert.equal(h.created.length, 0);
});

test('bad input is refused', () => {
  for (const path of [
    undefined,
    '',
    'up',
    'http://169.254.169.254/',
    '/a b',
    '/a\r\nX-Injected: 1',
    '/a#b',
    '/é',
    ['/a']
  ]) {
    assert.throws(() => parseAppRequest({ path }), BadRequestException, String(path));
  }
  for (const host of ['', 'a b', 'a\r\nX: 1', 'user@host', 'host/path', 1]) {
    assert.throws(() => parseAppRequest({ path: '/', host }), BadRequestException, String(host));
  }
  for (const method of ['CONNECT', 'TRACE', 'GET /x', 1]) {
    assert.throws(() => parseAppRequest({ path: '/', method }), BadRequestException);
  }
});

test('the target is the first TCP port of the service named after the app', () => {
  const extra = { name: 'admin', port: 9000, protocol: 'TCP', ports: [] };
  const web = { name: 'web', port: 53, protocol: 'UDP', ports: [{ port: 80, protocol: 'TCP' }] };
  assert.deepEqual(requestTarget('web', [extra, web]), { service: 'web', port: 80 });
  assert.equal(requestTarget('web', []), null);
});

test('stopped apps and apps without a TCP service are refused', async () => {
  await assert.rejects(
    () => harness({ stopped: true }).service.send('d1', { path: '/' }, 'clerk'),
    ConflictException
  );
  await assert.rejects(
    () => harness({ services: [] }).service.send('d1', { path: '/' }, 'clerk'),
    /no service/
  );
});

test('at most three requests run at once, and leftovers do not count', async () => {
  await withApp(
    (_req, res) => res.end('ok'),
    async (port) => {
      const h = harness({ port });
      for (const name of ['a', 'b', 'c']) {
        h.pods.set(name, {
          metadata: { name, creationTimestamp: new Date() },
          status: { phase: 'Running' }
        });
      }
      await assert.rejects(() => h.service.send('d1', { path: '/' }, 'clerk'), /Too many/);
      h.pods.get('a').status.phase = 'Failed';
      assert.equal((await h.service.send('d1', { path: '/' }, 'clerk')).body, 'ok');
      assert.ok(h.deleted.includes('a'));
    }
  );
});

test('the pod is locked down, uses its cluster runtime class and cannot pass for an app pod', async () => {
  const previous = process.env.TENANT_RUNTIME_CLASS;
  process.env.TENANT_RUNTIME_CLASS = 'gvisor';
  try {
    await withApp(
      (_req, res) => res.end(),
      async (port) => {
        const home = harness({ port });
        await home.service.send('d1', { path: '/' }, 'clerk');
        const { metadata, spec } = home.created[0];
        assert.equal(spec.runtimeClassName, 'gvisor');
        assert.equal(spec.automountServiceAccountToken, false);
        assert.equal(spec.restartPolicy, 'Never');
        assert.ok(spec.activeDeadlineSeconds <= 120);
        const security = spec.containers[0].securityContext;
        assert.deepEqual(security.capabilities, { drop: ['ALL'] });
        assert.equal(security.readOnlyRootFilesystem, true);
        assert.equal(security.runAsNonRoot, true);
        assert.equal(metadata.labels['app.kubernetes.io/name'], undefined);
        const member = harness({ port, clusterId: 'fra' });
        await member.service.send('d1', { path: '/' }, 'clerk');
        assert.equal(member.created[0].spec.runtimeClassName, undefined);
      }
    );
  } finally {
    if (previous === undefined) delete process.env.TENANT_RUNTIME_CLASS;
    else process.env.TENANT_RUNTIME_CLASS = previous;
  }
});

test('target and limits are arguments of the relay script, never part of it', () => {
  const [, , script, ...args] = requestCommand('web.ns.svc.cluster.local', 80, 20);
  assert.ok(!script.includes('web.ns'));
  assert.deepEqual(args, ['orchard-request', 'web.ns.svc.cluster.local', '80', '20']);
});

test('a deployment that moved is reached in its new namespace', async () => {
  await withApp(
    (_req, res) => res.end('ok'),
    async (port) => {
      const h = harness({ port });
      const before = await h.service.send('d1', { path: '/' }, 'clerk');
      assert.match(before.url, /^http:\/\/web\.tenant-a\./);
      Object.assign(h.row, {
        projectId: 'p2',
        namespace: MOVED_NS,
        services: [{ name: 'web-2', port, protocol: 'TCP', ports: [] }]
      });
      const after = await h.service.send('d1', { path: '/' }, 'clerk');
      assert.match(after.url, /^http:\/\/web-2\.tenant-b\./);
      assert.equal(h.created[1].metadata.namespace, MOVED_NS);
      assert.equal(h.audits[1].projectId, 'p2');
    }
  );
});

test('a move between the access check and the request sends nothing', async () => {
  const h = harness();
  h.hooks.authorized = () => Object.assign(h.row, { projectId: 'p2', namespace: MOVED_NS });
  await assert.rejects(() => h.service.send('d1', { path: '/' }, 'clerk'), NotFoundException);
  assert.equal(h.created.length, 0);
});
