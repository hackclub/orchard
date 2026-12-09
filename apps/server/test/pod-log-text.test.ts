import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { CoreV1Api } from '@kubernetes/client-node';
import { podLogText, readPodLog } from '../src/kubernetes/pod-log-text';

test('plain text pod logs pass through unchanged', () => {
  assert.equal(podLogText('hello\n'), 'hello\n');
  assert.equal(podLogText(''), '');
});

test('a log the client JSON-parsed comes back as its JSON text, not [object Object]', () => {
  const parsed = { returnsSeen: ['a', 'b'], dryRun: true };
  assert.equal(podLogText(parsed), '{"returnsSeen":["a","b"],"dryRun":true}');
  assert.equal(podLogText([1, 2]), '[1,2]');
});

test('buffers and byte arrays are decoded as utf8', () => {
  assert.equal(podLogText(Buffer.from('buffer log\n')), 'buffer log\n');
  assert.equal(podLogText(new TextEncoder().encode('bytes log\n')), 'bytes log\n');
});

test('missing bodies are empty and unserialisable ones do not throw', () => {
  assert.equal(podLogText(undefined), '');
  assert.equal(podLogText(null), '');
  const circular: { self?: unknown } = {};
  circular.self = circular;
  assert.equal(typeof podLogText(circular), 'string');
});

async function withLogServer(
  respond: (url: string) => { status: number; body: string },
  run: (api: CoreV1Api) => Promise<void>
) {
  const server = createServer((req, res) => {
    const { status, body } = respond(req.url ?? '');
    res.writeHead(status, { 'content-type': status === 200 ? 'text/plain' : 'application/json' });
    res.end(body);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  try {
    await run(new CoreV1Api(`http://127.0.0.1:${port}`));
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('a pod log that is one JSON value comes back byte for byte', async () => {
  const logs = [
    '{"id":12345678901234567890,"price":1.50,"a":1,"a":2}\n',
    '"just a string"\n',
    '[1, 2,   3]',
    'plain text\nsecond line\n',
    ''
  ];
  for (const log of logs) {
    await withLogServer(
      () => ({ status: 200, body: log }),
      async (api) => {
        const { body } = await readPodLog(api, 'web-1', 'ns', 'app');
        assert.equal(body, log);
      }
    );
  }
});

test('raw log reads leave other calls on the same client parsing JSON', async () => {
  await withLogServer(
    (url) =>
      url.includes('/log')
        ? { status: 200, body: '{"n":1}' }
        : { status: 200, body: '{"kind":"Pod","metadata":{"name":"web-1"}}' },
    async (api) => {
      await readPodLog(api, 'web-1', 'ns');
      await readPodLog(api, 'web-1', 'ns');
      const pod = await api.readNamespacedPod('web-1', 'ns');
      assert.equal(pod.body.metadata?.name, 'web-1');
    }
  );
});

test('log read errors keep the parsed status body', async () => {
  await withLogServer(
    () => ({
      status: 400,
      body: '{"kind":"Status","message":"container \\"app\\" is waiting to start"}'
    }),
    async (api) => {
      await assert.rejects(readPodLog(api, 'web-1', 'ns', 'app'), (err: any) => {
        assert.equal(err.statusCode, 400);
        assert.match(err.response.body.message, /is waiting to start/);
        assert.match(err.body.message, /is waiting to start/);
        return true;
      });
    }
  );
});
