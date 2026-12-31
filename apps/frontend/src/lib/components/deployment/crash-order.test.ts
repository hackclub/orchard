import test from 'node:test';
import assert from 'node:assert/strict';
import { crashOrder, type CrashOrder } from './deployment-helpers';

const pods = (reason: string | null) => [{ containers: [{ reason }] }];

test('the order is decided by the first pods and survives every restart', () => {
	let held: CrashOrder | null = null;
	const seen: boolean[] = [];
	for (const reason of ['CrashLoopBackOff', 'Running', 'CrashLoopBackOff']) {
		held = crashOrder(held, 'app-1', pods(reason));
		seen.push(held!.crashing);
	}
	assert.deepEqual(seen, [true, true, true]);
});

test('a crash that starts while the page is open moves nothing', () => {
	let held: CrashOrder | null = null;
	const seen: boolean[] = [];
	for (const reason of [null, 'CrashLoopBackOff', null]) {
		held = crashOrder(held, 'app-1', pods(reason));
		seen.push(held!.crashing);
	}
	assert.deepEqual(seen, [false, false, false]);
});

test('nothing is decided before the first pods arrive', () => {
	assert.equal(crashOrder(null, 'app-1', undefined), null);
	assert.equal(crashOrder(null, undefined, pods('CrashLoopBackOff')), null);
});

test('another app decides its own order', () => {
	const first = crashOrder(null, 'app-1', pods('CrashLoopBackOff'));
	const next = crashOrder(first, 'app-2', pods(null));
	assert.deepEqual(next, { id: 'app-2', crashing: false });
});

test('an app that opens with no pods keeps the calm order when its first pods crash', () => {
	let held: CrashOrder | null = null;
	const seen: boolean[] = [];
	for (const list of [[], pods('CrashLoopBackOff'), pods(null), pods('CrashLoopBackOff')]) {
		held = crashOrder(held, 'app-1', list);
		seen.push(held!.crashing);
	}
	assert.deepEqual(seen, [false, false, false, false]);
});
