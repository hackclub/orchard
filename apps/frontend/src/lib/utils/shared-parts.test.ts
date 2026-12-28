import test from 'node:test';
import assert from 'node:assert/strict';
import { partKey } from './shared-parts';

test('a card and the page it opens share one key', () => {
	assert.equal(partKey('icon', '/acme/deployments/a1?tab=deploys'), 'icon:/acme/deployments/a1');
	assert.equal(partKey('icon', '/acme/deployments/a1/'), partKey('icon', '/acme/deployments/a1'));
	assert.notEqual(partKey('icon', '/acme/databases/a1'), partKey('name', '/acme/databases/a1'));
	assert.notEqual(partKey('name', '/acme/databases/a1'), partKey('name', '/acme/deployments/a1'));
});
