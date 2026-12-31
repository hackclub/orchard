import test from 'node:test';
import assert from 'node:assert/strict';
import { visitOrder, type VisitOrder } from './visit-order';

const follow = (id: string, states: (boolean | undefined)[]) => {
	let held: VisitOrder | null = null;
	return states.map((failing) => {
		held = visitOrder(held, id, failing);
		return held?.failing ?? null;
	});
};

test('a database that restarts while the page is open keeps its order', () => {
	const ready = [true, false, true];
	assert.deepEqual(
		follow(
			'db-1',
			ready.map((state) => !state)
		),
		[false, false, false]
	);
});

test('a database that opens unhealthy keeps the console first after it recovers', () => {
	assert.deepEqual(follow('db-1', [true, false, true]), [true, true, true]);
});

test('nothing is decided before the first status of this visit', () => {
	assert.deepEqual(follow('db-1', [undefined, undefined, true, false]), [null, null, true, true]);
	assert.equal(visitOrder(null, undefined, true), null);
});

test('another database decides its own order', () => {
	const first = visitOrder(null, 'db-1', true);
	assert.deepEqual(visitOrder(first, 'db-2', false), { id: 'db-2', failing: false });
});
