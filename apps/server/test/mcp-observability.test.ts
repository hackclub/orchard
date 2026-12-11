import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerObservabilityTools } from '../src/mcp/tools/observability';
import { registerQueryTools } from '../src/mcp/tools/query';
import { OUTPUT_CAP, capJson, capLines, capList, fitLogPage } from '../src/mcp/tools/reply';

type Handler = (input: any) => Promise<{ content: { text: string }[] }>;

function harness(respond: (route: string) => unknown) {
  const handlers = new Map<string, Handler>();
  const calls: string[] = [];
  const server = {
    registerTool: (name: string, _config: unknown, handler: Handler) => handlers.set(name, handler)
  };
  const client = {
    get: async (route: string) => {
      calls.push(route);
      return respond(route);
    }
  };
  registerObservabilityTools(server as any, client as any);
  registerQueryTools(server as any, client as any);
  return { handlers, calls };
}

const entry = (i: number) => ({
  timestamp: new Date(Date.UTC(2026, 9, 28, 12, 0, 0) - i * 1000).toISOString(),
  level: 'INFO',
  raw: `GET /api/things/${i} 200 ${'x'.repeat(200)}`,
  metadata: { pod: 'api-1' }
});

test('log lines are capped near 40 KB without inventing a cursor', () => {
  const entries = Array.from({ length: 1000 }, (_, i) => entry(i));
  const capped = capLines(entries);
  assert.equal(capped.truncated, true);
  assert.ok(capped.lines.join('\n').length <= OUTPUT_CAP);
  assert.deepEqual(Object.keys(capped).sort(), ['lines', 'truncated']);
  assert.equal(capLines([entry(0)]).truncated, false);
});

function pager(total: number, make: (i: number) => any = entry) {
  const rows = Array.from({ length: total }, (_, i) => make(i));
  const asked: { limit: number; from: number }[] = [];
  const fetch = (from: number) => async (limit: number) => {
    asked.push({ limit, from });
    const slice = rows.slice(from, from + limit);
    const next = from + slice.length;
    return {
      source: 'store',
      entries: slice,
      cursor: next < rows.length ? String(next) : null,
      truncated: next < rows.length
    };
  };
  return { rows, asked, fetch };
}

test('a page too big for the cap is asked for again with fewer rows, keeping the server cursor', async () => {
  const { rows, asked, fetch } = pager(1000);
  const seen: string[] = [];
  let from = 0;
  let calls = 0;
  for (;;) {
    const out = await fitLogPage(fetch(from), 500);
    assert.ok(out.lines.join('\n').length <= OUTPUT_CAP);
    seen.push(...out.lines);
    calls++;
    if (!out.cursor) break;
    assert.equal(out.truncated, true);
    from = Number(out.cursor);
  }
  assert.equal(seen.length, rows.length);
  assert.equal(new Set(seen).size, rows.length);
  assert.ok(calls > 2);
  assert.equal(asked[0].limit, 500);
  assert.ok(asked[1].limit < 500 && asked[1].from === 0);
});

test('lines that share one millisecond all come through across capped pages', async () => {
  const same = '2026-10-28T12:00:00.123Z';
  const { rows, fetch } = pager(900, (i) => ({ ...entry(i), timestamp: same }));
  const seen: string[] = [];
  let from = 0;
  for (let guard = 0; guard < 50; guard++) {
    const out = await fitLogPage(fetch(from), 500);
    seen.push(...out.lines);
    if (!out.cursor) break;
    from = Number(out.cursor);
  }
  assert.equal(seen.length, rows.length);
  assert.deepEqual(
    seen.map((l) => Number(/things\/(\d+)/.exec(l)![1])),
    rows.map((_, i) => i)
  );
});

test('a grouped entry counts every row it folded when the page shrinks', async () => {
  const grouped = (i: number) => ({ ...entry(i), lines: ['a', 'b', 'c'] });
  const { asked, fetch } = pager(400, grouped);
  await fitLogPage(fetch(0), 400);
  const kept = Math.floor(OUTPUT_CAP / (entry(0).raw.length + 40));
  assert.ok(asked[1].limit > kept, `${asked[1].limit} rows for about ${kept} entries`);
});

test('a live page is cut without a cursor since it cannot be continued', async () => {
  let calls = 0;
  const out = await fitLogPage(async () => {
    calls++;
    return {
      source: 'live',
      entries: Array.from({ length: 600 }, (_, i) => entry(i)),
      cursor: null
    };
  }, 500);
  assert.equal(calls, 1);
  assert.equal(out.truncated, true);
  assert.equal(out.cursor, null);
  assert.ok(out.lines.length < 600);
});

test('a small page passes the server cursor through untouched', async () => {
  const out = await fitLogPage(
    async () => ({ source: 'store', entries: [entry(0)], cursor: 'abc', truncated: true }),
    1
  );
  assert.deepEqual(out, {
    source: 'store',
    lines: [`${entry(0).timestamp} api-1 INFO ${entry(0).raw}`],
    truncated: true,
    cursor: 'abc'
  });
  const last = await fitLogPage(async () => ({ source: 'store', entries: [entry(0)] }), 5);
  assert.equal(last.truncated, false);
  assert.equal(last.cursor, null);
});

test('lists and objects are capped too', () => {
  const big = Array.from({ length: 5000 }, (_, i) => ({ i, pad: 'y'.repeat(50) }));
  const list = capList(big);
  assert.equal(list.truncated, true);
  assert.ok(JSON.stringify(list.items).length <= OUTPUT_CAP);
  assert.equal(list.nextCursor, String(list.items.length));
  assert.equal((capJson({ huge: 'z'.repeat(OUTPUT_CAP) }) as any).truncated, true);
  assert.deepEqual(capJson({ ok: 1 }), { ok: 1 });
});

test('search_logs sends typed filters and answers in text lines', async () => {
  const { handlers, calls } = harness((route) => {
    const limit = Number(new URL(route, 'http://x').searchParams.get('limit'));
    return {
      source: 'store',
      entries: Array.from({ length: limit }, (_, i) => entry(i)),
      cursor: `after-${limit}`
    };
  });
  const out = await handlers.get('search_logs')!({
    deploymentId: '00000000-0000-4000-8000-000000000000',
    q: 'timeout "upstream reset"',
    levels: ['error', 'warn'],
    limit: 500,
    cursor: 'prev'
  });
  const body = JSON.parse(out.content[0].text);
  assert.equal(body.source, 'store');
  assert.equal(body.truncated, true);
  assert.ok(out.content[0].text.length < OUTPUT_CAP + 2000);
  assert.match(calls[0], /\/logs\/search\?/);
  assert.match(calls[0], /levels=error%2Cwarn/);
  assert.match(calls[0], /limit=500/);
  assert.ok(calls.length >= 2);
  assert.ok(calls.every((c) => c.includes('cursor=prev')));
  const kept = Number(/limit=(\d+)/.exec(calls.at(-1)!)![1]);
  assert.equal(body.lines.length, kept);
  assert.equal(body.cursor, `after-${kept}`);
});

test('get_deployment_logs delegates to the store search instead of the triple shape', async () => {
  const { handlers, calls } = harness(() => ({
    source: 'live',
    entries: [entry(1)],
    cursor: null
  }));
  const out = await handlers.get('get_deployment_logs')!({
    deploymentId: '00000000-0000-4000-8000-000000000000',
    level: 'ERROR',
    tailLines: 5000
  });
  const body = JSON.parse(out.content[0].text);
  assert.deepEqual(Object.keys(body).sort(), ['cursor', 'lines', 'source', 'truncated']);
  assert.match(calls[0], /\/logs\/search\?/);
  assert.match(calls[0], /levels=error/);
  assert.match(calls[0], /limit=500/);
});

test('diagnose_deployment reads the diagnosis endpoint with the zone', async () => {
  const { handlers, calls } = harness(() => ({ health: { app: 'down' } }));
  await handlers.get('diagnose_deployment')!({
    deploymentId: '00000000-0000-4000-8000-000000000000',
    timezone: 'Europe/London'
  });
  assert.equal(
    calls[0],
    '/deployments/00000000-0000-4000-8000-000000000000/diagnosis?tz=Europe%2FLondon'
  );
});

test('a line keeps one timestamp even when the raw text starts with its own', () => {
  const line = capLines([
    {
      timestamp: '2026-10-29T07:47:21.635760109Z',
      level: 'INFO',
      raw: '2026-10-29T07:47:21.635760109Z Completed 200 OK',
      metadata: { pod: 'attend-1' }
    }
  ]).lines[0];
  assert.equal(line, '2026-10-29T07:47:21.635760109Z attend-1 INFO Completed 200 OK');
});

test('one oversized log line is cut down so paging still moves on', async () => {
  const huge = { ...entry(0), raw: 'z'.repeat(OUTPUT_CAP * 2) };
  const alone = capLines([huge, entry(1)]);
  assert.equal(alone.lines.length, 1);
  assert.ok(alone.lines[0].length + 1 <= OUTPUT_CAP);
  assert.match(alone.lines[0], /\[line truncated, \d+ chars\]$/);
  assert.equal(alone.truncated, true);

  const { fetch, asked } = pager(3, (i) =>
    i === 1 ? { ...huge, timestamp: entry(1).timestamp } : entry(i)
  );
  const first = await fitLogPage(fetch(0), 3);
  assert.equal(first.lines.length, 1);
  assert.equal(first.cursor, '1');
  const second = await fitLogPage(fetch(Number(first.cursor)), 3);
  assert.equal(second.lines.length, 1);
  assert.match(second.lines[0], /\[line truncated, \d+ chars\]$/);
  assert.equal(second.cursor, '2');
  const third = await fitLogPage(fetch(Number(second.cursor)), 3);
  assert.equal(third.lines.length, 1);
  assert.equal(third.cursor, null);
  assert.equal(third.truncated, false);
  assert.ok(asked.length <= 6);
});
