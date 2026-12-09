import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groupLines } from '../src/observability/observability.service';

test('pino line keeps its fields in the shown text', () => {
  const [entry] = groupLines([
    '{"level":50,"time":1,"pid":7,"hostname":"web-1","msg":"boom","err":{"type":"Error","message":"db down"}}'
  ]);
  assert.equal(entry.level, 'ERROR');
  assert.equal(entry.message, 'boom');
  assert.equal(entry.raw, 'boom {"err":{"type":"Error","message":"db down"}}');
  assert.deepEqual(entry.lines, [entry.raw]);
  assert.deepEqual(entry.metadata, {
    pid: 7,
    hostname: 'web-1',
    err: { type: 'Error', message: 'db down' }
  });
});

test('line with only a message stays as the message', () => {
  const [entry] = groupLines(['{"level":30,"msg":"ready","pid":1,"hostname":"h"}']);
  assert.equal(entry.level, 'INFO');
  assert.equal(entry.raw, 'ready');
});

test('line without a message is not repeated', () => {
  const [entry] = groupLines(['{"event":"tick","n":3}']);
  assert.equal(entry.message, '{"event":"tick","n":3}');
  assert.equal(entry.raw, '{"event":"tick","n":3}');
});

test('non-string message is serialised', () => {
  const [entry] = groupLines(['{"message":{"code":7}}']);
  assert.equal(entry.message, '{"code":7}');
});

test('numeric levels map and prototype keys do not', () => {
  const levels = ['10', '20', '30', '40', '50', '60', 'constructor', 'toString', 'warning'].map(
    (level) => groupLines([JSON.stringify({ level, msg: 'x' })])[0].level
  );
  assert.deepEqual(levels, [
    'TRACE',
    'DEBUG',
    'INFO',
    'WARN',
    'ERROR',
    'FATAL',
    'CONSTRUCTOR',
    'TOSTRING',
    'WARN'
  ]);
});
