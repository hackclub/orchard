import assert from 'node:assert/strict';
import test from 'node:test';
import {
	conflicted,
	isDirty,
	keepMine,
	loadLatest,
	newDraft,
	previousFor,
	receive,
	saved
} from './notes-draft';

test('a clean unfocused draft follows the server', () => {
	const d = receive(newDraft('old'), 'new', false);
	assert.equal(d.value, 'new');
	assert.equal(d.changed, false);
});

test('a refetch does not clobber unsaved text', () => {
	const typing = { ...newDraft('old'), value: 'old plus my edits' };
	const d = receive(typing, 'changed elsewhere', false);
	assert.equal(d.value, 'old plus my edits');
	assert.equal(d.changed, true);
	assert.equal(d.remote, 'changed elsewhere');
});

test('a focused clean draft keeps its text too', () => {
	const d = receive(newDraft('old'), 'new', true);
	assert.equal(d.value, 'old');
	assert.equal(d.changed, true);
});

test('a refetch of the same text raises no conflict', () => {
	const typing = { ...newDraft('old'), value: 'mine' };
	assert.equal(receive(typing, 'old', false).changed, false);
});

test('a rejected save keeps the draft and flags the change', () => {
	const typing = { ...newDraft('old'), value: 'mine' };
	const d = conflicted(typing, 'theirs');
	assert.equal(d.value, 'mine');
	assert.equal(d.changed, true);
	assert.equal(loadLatest(d).value, 'theirs');
	const kept = keepMine(d);
	assert.equal(kept.value, 'mine');
	assert.equal(previousFor(kept), 'theirs');
	assert.equal(isDirty(kept), true);
});

test('saving makes the stored text the new baseline', () => {
	const typing = { ...newDraft(null), value: ' hello ' };
	assert.equal(previousFor(typing), null);
	const d = saved(typing, ' hello ', 'hello');
	assert.equal(d.value, 'hello');
	assert.equal(isDirty(d), false);
	assert.equal(previousFor(d), 'hello');
});
