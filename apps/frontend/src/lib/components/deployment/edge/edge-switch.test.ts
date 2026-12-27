import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { EdgeDomain, EdgeMove } from './edge-api.ts';
import {
	finishTime,
	switchNeedsYou,
	switchRecords,
	switchStage,
	switchSteps,
	switchTitle,
	switchWhere
} from './edge-switch.ts';

const TXT = { type: 'TXT', name: '_acme-challenge.a.dev', value: 'x', proxied: null };
const CNAME = { type: 'CNAME', name: 'a.dev', value: 'cname.vercel-dns.com', proxied: null };

function move(over: Partial<EdgeMove> = {}): EdgeMove {
	return {
		from: 'cloudflare',
		phase: 'preparing',
		issue: null,
		canSkip: false,
		setupRecords: [],
		records: [CNAME],
		where: 'your-dns',
		drainUntil: null,
		unlocked: false,
		...over
	};
}

function domain(provider: EdgeDomain['provider'], m: EdgeMove | null, applyError?: string) {
	return { provider, move: m, applyError: applyError ?? null } as EdgeDomain;
}

const statuses = (d: EdgeDomain) =>
	switchSteps(d, 'vercel', switchStage(d, 'vercel')).map((s) => s.status);

test('stages follow the server phases', () => {
	assert.equal(switchStage(domain('cloudflare', null), 'vercel'), 'confirm');
	assert.equal(switchStage(domain('vercel', move()), 'vercel'), 'setup');
	assert.equal(switchStage(domain('vercel', move({ setupRecords: [TXT] })), 'vercel'), 'records');
	assert.equal(switchStage(domain('vercel', move({ phase: 'ready' })), 'vercel'), 'dns');
	assert.equal(switchStage(domain('vercel', move({ phase: 'draining' })), 'vercel'), 'wait');
	assert.equal(switchStage(domain('vercel', null), 'vercel'), 'done');
});

test('the target record stays hidden until it is safe to change', () => {
	const setup = domain('vercel', move({ setupRecords: [TXT] }));
	assert.deepEqual(switchRecords(setup, switchStage(setup, 'vercel')), [TXT]);
	const waiting = domain('vercel', move());
	assert.deepEqual(switchRecords(waiting, switchStage(waiting, 'vercel')), []);
	const ready = domain('vercel', move({ phase: 'ready' }));
	assert.deepEqual(switchRecords(ready, switchStage(ready, 'vercel')), [CNAME]);
});

test('steps move forward and errors land on the current one', () => {
	assert.deepEqual(statuses(domain('vercel', move())), ['running', 'queued', 'queued']);
	assert.deepEqual(statuses(domain('vercel', move({ phase: 'ready' }))), [
		'done',
		'running',
		'queued'
	]);
	const failed = domain('vercel', move({ phase: 'ready' }), 'Vercel said no');
	assert.deepEqual(statuses(failed), ['done', 'failed', 'queued']);
	assert.equal(switchSteps(failed, 'vercel', 'dns')[1].detail, 'Vercel said no');
});

test('the last step says why it is still waiting', () => {
	const last = (m: Partial<EdgeMove>) =>
		switchSteps(domain('vercel', move({ phase: 'draining', ...m })), 'vercel', 'wait')[2].detail;
	assert.equal(last({}), 'Making a last check');
	assert.equal(last({ issue: 'Vercel is challenging visitors' }), 'Vercel is challenging visitors');
});

test('only waits on the person when there is DNS to change', () => {
	assert.equal(switchNeedsYou(move()), false);
	assert.equal(switchNeedsYou(move({ setupRecords: [TXT] })), true);
	assert.equal(switchNeedsYou(move({ phase: 'ready' })), true);
	assert.equal(switchNeedsYou(move({ phase: 'draining' })), false);
});

test('copy says where the record lives', () => {
	assert.equal(
		switchWhere(move({ where: 'hackclub-dns' }), 'dns'),
		'Replace the current record in hackclub/dns.'
	);
	assert.equal(switchWhere(move(), 'records'), 'Keep the current record as it is.');
	assert.equal(
		switchWhere(move({ where: 'hackclub-dns' }), 'records'),
		'Add it in hackclub/dns and keep the current record.'
	);
	assert.equal(switchWhere(move(), 'wait'), null);
	assert.equal(switchTitle('done', 'direct', 0), 'Now direct');
	assert.equal(finishTime('2026-01-01T00:00:00.000Z', Date.parse('2026-01-02')), null);
});
