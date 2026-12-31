import test from 'node:test';
import assert from 'node:assert/strict';
import { oncePerResource } from './once-per-resource';

const app = (name: string, reason: string) => ({
	label: name,
	href: `/ysws/deployments/${name}`,
	reason,
	kind: 'deployment' as const
});

test('two problems on one app list it once, with the first reason', () => {
	const listed = oncePerResource([
		app('worker', 'Build failed'),
		app('worker', 'Has no ready replicas'),
		app('api', 'Has a change Kubernetes refused')
	]);
	assert.deepEqual(
		listed.map(({ label, reason }) => [label, reason]),
		[
			['worker', 'Build failed'],
			['api', 'Has a change Kubernetes refused']
		]
	);
	const ids = listed.map(({ href }) => href);
	assert.equal(new Set(ids).size, ids.length);
});

test('one app with several problems still counts as a single failing app', () => {
	const listed = oncePerResource([app('worker', 'Build failed'), app('worker', 'Rolled back')]);
	assert.equal(listed.length, 1);
});
