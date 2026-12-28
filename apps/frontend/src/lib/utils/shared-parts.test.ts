import test from 'node:test';
import assert from 'node:assert/strict';
import { partKey, whenReady } from './shared-parts';

test('a card and the page it opens share one key', () => {
	assert.equal(partKey('icon', '/acme/deployments/a1?tab=deploys'), 'icon:/acme/deployments/a1');
	assert.equal(partKey('icon', '/acme/deployments/a1/'), partKey('icon', '/acme/deployments/a1'));
	assert.notEqual(partKey('icon', '/acme/databases/a1'), partKey('name', '/acme/databases/a1'));
	assert.notEqual(partKey('name', '/acme/databases/a1'), partKey('name', '/acme/deployments/a1'));
});

test('the hand-off waits for the header and gives up when it is late', async () => {
	let shown = false;
	let stopped = 0;
	const watch = (after: number) => (check: () => void) => {
		const timer = setTimeout(() => {
			shown = true;
			check();
		}, after);
		return () => {
			stopped++;
			clearTimeout(timer);
		};
	};
	assert.equal(await whenReady(() => shown, watch(5), 500), true);
	assert.equal(await whenReady(() => true, watch(5), 500), true);
	shown = false;
	assert.equal(await whenReady(() => shown, watch(500), 10), false);
	assert.equal(stopped, 2);
});
