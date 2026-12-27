import { test } from 'node:test';
import assert from 'node:assert/strict';
import { recognise, type SeenFinding } from './findings';

const MINUTE = 60_000;
const START = Date.UTC(2026, 11, 1, 12);
const p95 = (minutes: number) => {
	const at = START + minutes * MINUTE;
	return { symptomId: `p95:${at}`, kind: 'p95', at };
};
const forecast = (pod: string, minutes: number) => ({
	symptomId: `memory-forecast:${pod}`,
	kind: 'memory-forecast',
	at: START + minutes * MINUTE
});

function watcher() {
	const seen: SeenFinding[] = [];
	return (...found: { symptomId: string; kind: string; at: number }[]) =>
		recognise(seen, found).map((f) => f.symptomId);
}

test('a problem keeps its identity while its start time drifts', () => {
	const ids = watcher();
	const first = ids(p95(0));
	for (const minutes of [0.25, 0.75, 5, 25, 50]) assert.deepEqual(ids(p95(minutes)), first);
});

test('a second problem of the same kind gets its own identity', () => {
	const ids = watcher();
	const [first] = ids(p95(0));
	const [again, second] = ids(p95(0.5), p95(12));
	assert.equal(again, first);
	assert.notEqual(second, first);
	assert.deepEqual(ids(p95(12.5), p95(1)), [second, first]);
});

test('a problem that starts much later is a new one', () => {
	const ids = watcher();
	assert.notDeepEqual(ids(p95(0)), ids(p95(31)));
});

test('other kinds and pods are never mixed up', () => {
	const ids = watcher();
	const throttling = { symptomId: `throttling:${START}`, kind: 'throttling', at: START };
	assert.equal(new Set(ids(p95(0), throttling)).size, 2);
	assert.deepEqual(ids(forecast('web-1', 0)), ['memory-forecast:web-1']);
	assert.deepEqual(ids(forecast('web-1', 90)), ['memory-forecast:web-1']);
	assert.deepEqual(ids(forecast('web-2', 90)), ['memory-forecast:web-2']);
});
