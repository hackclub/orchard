import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ERROR_LEVELS, groupLines, isErrorEntry } from '../src/observability/observability.service';
import {
  ERROR_LEVELS as SHOWN_AS_ERRORS,
  levelOf
} from '../../frontend/src/lib/components/deployment/observe/log-levels';

test('the dashboard colours exactly the levels the server counts as errors', () => {
  assert.deepEqual([...SHOWN_AS_ERRORS].sort(), [...ERROR_LEVELS].sort());
  for (const level of ERROR_LEVELS) {
    const [entry] = groupLines([JSON.stringify({ level: level.toLowerCase(), msg: 'x' })]);
    assert.equal(entry.level, level);
    assert.equal(isErrorEntry(entry), true, level);
    assert.equal(levelOf(entry.level), 'error', level);
  }
  for (const level of ['WARN', 'INFO', 'DEBUG', 'TRACE', 'NOTICE']) {
    assert.equal(isErrorEntry({ level, raw: 'x', structuredLevel: true }), false, level);
    assert.notEqual(levelOf(level), 'error', level);
  }
});
