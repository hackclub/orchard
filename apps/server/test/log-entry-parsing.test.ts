import 'reflect-metadata';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ObservabilityService,
  groupLines,
  isErrorEntry,
  normalizeLogTimestamp
} from '../src/observability/observability.service';
import { rowsToEntries } from '../src/logs/entries';

const ISO = '2026-12-08T10:00:00.123Z';
const MS = Date.parse(ISO);

test('numeric timestamps become ISO strings whatever their unit', () => {
  assert.equal(normalizeLogTimestamp(MS), ISO);
  assert.equal(normalizeLogTimestamp(MS / 1000), ISO);
  assert.equal(normalizeLogTimestamp(Math.floor(MS / 1000)), '2026-12-08T10:00:00.000Z');
  assert.equal(normalizeLogTimestamp(MS * 1000), ISO);
  assert.equal(normalizeLogTimestamp(String(MS * 1e6)), ISO);
  assert.equal(normalizeLogTimestamp(String(MS)), ISO);
  assert.equal(normalizeLogTimestamp(` ${MS / 1000} `), ISO);
  assert.equal(normalizeLogTimestamp(ISO), ISO);
  assert.equal(normalizeLogTimestamp('2026-12-08T10:00:00+01:00'), '2026-12-08T10:00:00+01:00');
  for (const bad of ['soon', '', -5, 0, Number.NaN, {}, null, true]) {
    assert.equal(normalizeLogTimestamp(bad), undefined);
  }
});

test('pino, zap and bunyan lines get a usable timestamp', () => {
  const header = '2026-12-08T10:00:05.000Z';
  const [pino] = groupLines([`${header} {"level":50,"time":${MS},"msg":"boom"}`]);
  assert.equal(pino.timestamp, ISO);
  const [zap] = groupLines([`${header} {"level":"error","ts":${MS / 1000},"msg":"boom"}`]);
  assert.equal(zap.timestamp, ISO);
  const [nanos] = groupLines([`${header} {"level":"info","time":"${MS}000000","msg":"x"}`]);
  assert.equal(nanos.timestamp, ISO);
  const [iso] = groupLines([`${header} {"level":"info","time":"${ISO}","msg":"x"}`]);
  assert.equal(iso.timestamp, ISO);
});

test('an unparsable JSON time falls back to the line time and stays visible', () => {
  const header = '2026-12-08T10:00:05.000Z';
  const [entry] = groupLines([`${header} {"msg":"x","time":"teatime"}`]);
  assert.equal(entry.timestamp, header);
  assert.equal(entry.raw, 'x {"time":"teatime"}');
  const [later] = groupLines([`${header} {"msg":"x","timestamp":"nope","ts":${MS}}`]);
  assert.equal(later.timestamp, ISO);
  assert.equal(later.raw, 'x {"timestamp":"nope"}');
});

test('pino error lines are grouped as errors', async () => {
  const now = Date.now();
  const service = Object.create(ObservabilityService.prototype) as ObservabilityService;
  const stored = groupLines([
    `{"level":50,"time":${now},"msg":"TypeError: db down"}`,
    `{"level":30,"time":${now},"msg":"fine"}`
  ]);
  const { errors } = await service.getErrors('d1', 60, stored);
  assert.equal(errors.length, 1);
  assert.equal(errors[0].type, 'TypeError');
});

test('stored pino rows sort by their real time', () => {
  const rows = [
    { _time: '2026-12-08T10:00:01Z', _msg: `{"level":30,"time":${MS},"msg":"old"}`, pod: 'a' },
    {
      _time: '2026-12-08T10:00:02Z',
      _msg: `{"level":30,"time":${MS + 5000},"msg":"new"}`,
      pod: 'a'
    }
  ];
  const entries = rowsToEntries(rows as any);
  assert.deepEqual(
    entries.map((e) => e.message),
    ['new', 'old']
  );
});

test('a structured level decides whether a JSON line is an error', () => {
  const trace = 'Traceback (most recent call last):\\n  File \\"x.py\\"';
  const [warn] = groupLines([`{"level":"warning","msg":"retrying","exc_info":"${trace}"}`]);
  assert.equal(warn.level, 'WARN');
  assert.equal(isErrorEntry(warn), false);
  const [critical] = groupLines([`{"level":"critical","msg":"down"}`]);
  assert.equal(isErrorEntry(critical), true);
  const [bare] = groupLines([`{"msg":"crashed","exc_info":"${trace}"}`]);
  assert.equal(isErrorEntry(bare), true);
  const plain = groupLines(['INFO worker', 'Traceback (most recent call last):']);
  assert.equal(
    plain.some((e) => isErrorEntry(e)),
    true
  );
});

test('server-owned keys stay out of metadata but stay in the shown line', () => {
  const [entry] = groupLines([
    '{"msg":"hi","pod":"p","container":"c","namespace":"n","deployment":"d","node":"x","source":"s","user":"u"}'
  ]);
  assert.deepEqual(entry.metadata, { user: 'u' });
  assert.equal(
    entry.raw,
    'hi {"pod":"p","container":"c","namespace":"n","deployment":"d","node":"x","source":"s","user":"u"}'
  );
  const [stored] = rowsToEntries([
    { _time: '2026-01-01T00:00:00Z', _msg: '{"msg":"hi","pod":"evil"}', pod: 'real-abc' } as any
  ]);
  assert.equal(stored.metadata?.pod, 'real-abc');
  assert.equal(stored.raw, 'hi {"pod":"evil"}');
});

test('losing alias keys stay in the fields', () => {
  const [entry] = groupLines([
    '{"level":"info","severity":"INFO","msg":"short","message":"long form","text":"t"}'
  ]);
  assert.equal(entry.level, 'INFO');
  assert.equal(entry.message, 'short');
  assert.equal(entry.raw, 'short {"severity":"INFO","message":"long form","text":"t"}');
  assert.deepEqual(entry.metadata, { severity: 'INFO', message: 'long form', text: 't' });
});

test('an empty message does not leave a leading space', () => {
  const [entry] = groupLines(['{"msg":"","a":1}']);
  assert.equal(entry.message, '');
  assert.equal(entry.raw, '{"a":1}');
  const [empty] = groupLines(['{"msg":""}']);
  assert.equal(empty.raw, '');
});

test('only string and number levels are used', () => {
  const [object] = groupLines(['{"level":{"name":"error"},"msg":"x"}']);
  assert.equal(object.level, undefined);
  assert.equal(object.raw, 'x {"level":{"name":"error"}}');
  assert.equal(object.metadata, undefined);
  const [fallback] = groupLines(['{"level":["x"],"severity":"ERROR","msg":"x"}']);
  assert.equal(fallback.level, 'ERROR');
  assert.equal(fallback.raw, 'x {"level":["x"]}');
});

test('a __proto__ key is kept as data, not as a prototype', () => {
  const [entry] = groupLines(['{"msg":"x","__proto__":{"polluted":true}}']);
  assert.equal((entry.metadata as any).polluted, undefined);
  assert.equal(entry.raw, 'x {"__proto__":{"polluted":true}}');
});
