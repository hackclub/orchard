import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stripLeadingTime } from './log-text';

test('only the leading line timestamp is stripped', () => {
	assert.equal(
		stripLeadingTime('2026-12-08T10:00:01.5Z job done {"startedAt":"2026-12-08T10:00:00.000Z"}'),
		'job done {"startedAt":"2026-12-08T10:00:00.000Z"}'
	);
	assert.equal(
		stripLeadingTime('job done {"startedAt":"2026-12-08T10:00:00.000Z"}'),
		'job done {"startedAt":"2026-12-08T10:00:00.000Z"}'
	);
});

test('every line of a grouped entry loses its own prefix and keeps its newline', () => {
	assert.equal(
		stripLeadingTime(
			'2026-12-08T10:00:01Z Error: boom\n2026-12-08T10:00:01Z \n2026-12-08T10:00:01Z     at f (a.js:1) 2026-12-08T09:00:00Z'
		),
		'Error: boom\n\n    at f (a.js:1) 2026-12-08T09:00:00Z'
	);
});

test('an app timestamp right after the line timestamp still goes, as does a clock prefix', () => {
	assert.equal(stripLeadingTime('2026-12-08T10:00:01Z 2026-12-08T10:00:01.002Z ready'), 'ready');
	assert.equal(stripLeadingTime('2026-12-08T10:00:01Z 10:00:01.002 ready'), 'ready');
});
