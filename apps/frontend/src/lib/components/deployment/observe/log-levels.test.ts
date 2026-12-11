import { test } from 'node:test';
import assert from 'node:assert/strict';
import { levelOf } from './log-levels';

test('every error-class level renders as an error', () => {
	for (const level of ['error', 'FATAL', 'Critical', 'alert', 'EMERGENCY', 'panic', 'dpanic']) {
		assert.equal(levelOf(level), 'error', level);
	}
});

test('the other levels map to their class and junk to nothing', () => {
	assert.equal(levelOf('warning'), 'warn');
	assert.equal(levelOf(' WARN '), 'warn');
	assert.equal(levelOf('info'), 'info');
	assert.equal(levelOf('TRACE'), 'debug');
	assert.equal(levelOf('debug'), 'debug');
	for (const junk of [undefined, null, '', 'verbose', '__proto__', 'constructor', 'toString']) {
		assert.equal(levelOf(junk), undefined, String(junk));
	}
});
