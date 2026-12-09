import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  imageTagOf,
  pickPreviousImage,
  pinnedImageRef,
  rollbackImageFor
} from '../src/projects/rollback-target';

const at = (n: number) => new Date(Date.UTC(2026, 9, n));

test('picks the newest older image that differs from the active one', () => {
  const history = [
    { id: 'v3', image: 'app:3', isActive: true, createdAt: at(3) },
    { id: 'v2', image: 'app:2', isActive: false, createdAt: at(2) },
    { id: 'v1', image: 'app:1', isActive: false, createdAt: at(1) }
  ];
  assert.equal(pickPreviousImage(history, 'app:3')?.id, 'v2');
});

test('after a rollback, previous walks further back instead of forward', () => {
  const history = [
    { id: 'v3', image: 'app:3', isActive: false, createdAt: at(3) },
    { id: 'v2', image: 'app:2', isActive: true, createdAt: at(2) },
    { id: 'v1', image: 'app:1', isActive: false, createdAt: at(1) }
  ];
  assert.equal(pickPreviousImage(history, 'app:2')?.id, 'v1');
});

test('skips rebuilds of the same image', () => {
  const history = [
    { id: 'b', image: 'app:2', isActive: true, createdAt: at(3) },
    { id: 'a', image: 'app:2', isActive: false, createdAt: at(2) },
    { id: 'v1', image: 'app:1', isActive: false, createdAt: at(1) }
  ];
  assert.equal(pickPreviousImage(history, 'app:2')?.id, 'v1');
});

test('falls back to the deployment image when nothing is marked active', () => {
  const history = [
    { id: 'v2', image: 'app:2', isActive: false, createdAt: at(2) },
    { id: 'v1', image: 'app:1', isActive: false, createdAt: at(1) }
  ];
  assert.equal(pickPreviousImage(history, 'app:2')?.id, 'v1');
});

test('returns null when there is nothing to roll back to', () => {
  assert.equal(pickPreviousImage([], 'app:1'), null);
  assert.equal(
    pickPreviousImage([{ id: 'v1', image: 'app:1', isActive: true, createdAt: at(1) }], 'app:1'),
    null
  );
});

const OLD = `sha256:${'a'.repeat(64)}`;
const NEW = `sha256:${'b'.repeat(64)}`;

test('a moving tag rolls back to the digest it ran, not to the tag', () => {
  const history = [
    { id: 'new', image: 'n8nio/n8n:latest', digest: NEW, isActive: true, createdAt: at(3) },
    { id: 'old', image: 'n8nio/n8n:latest', digest: OLD, isActive: false, createdAt: at(2) }
  ];
  const target = pickPreviousImage(history, 'n8nio/n8n:latest');
  assert.equal(target?.id, 'old');
  assert.equal(rollbackImageFor(target!), `n8nio/n8n:latest@${OLD}`);
});

test('an undigested entry of the same moving tag is not a rollback target', () => {
  const history = [
    { id: 'new', image: 'n8nio/n8n:latest', digest: NEW, isActive: true, createdAt: at(3) },
    { id: 'legacy', image: 'n8nio/n8n:latest', digest: null, isActive: false, createdAt: at(2) },
    { id: 'v1', image: 'n8nio/n8n:1.0.0', digest: null, isActive: false, createdAt: at(1) }
  ];
  assert.equal(pickPreviousImage(history, 'n8nio/n8n:latest')?.id, 'v1');
});

test('after a digest rollback, previous keeps walking back', () => {
  const history = [
    { id: 'c', image: 'app:latest', digest: NEW, isActive: false, createdAt: at(3) },
    { id: 'b', image: 'app:latest', digest: OLD, isActive: true, createdAt: at(2) },
    { id: 'a', image: 'app:1', digest: null, isActive: false, createdAt: at(1) }
  ];
  assert.equal(pickPreviousImage(history, `app:latest@${OLD}`)?.id, 'a');
});

test('pinned refs keep the tag, replace an old digest and ignore junk', () => {
  assert.equal(pinnedImageRef('ghcr.io/a/b:main', OLD), `ghcr.io/a/b:main@${OLD}`);
  assert.equal(pinnedImageRef(`ghcr.io/a/b:main@${NEW}`, OLD), `ghcr.io/a/b:main@${OLD}`);
  assert.equal(pinnedImageRef('ghcr.io/a/b:main', null), 'ghcr.io/a/b:main');
  assert.equal(pinnedImageRef('ghcr.io/a/b:main', 'sha256:nope'), 'ghcr.io/a/b:main');
  assert.equal(imageTagOf('registry:5000/a/b'), 'latest');
  assert.equal(imageTagOf('registry:5000/a/b:2'), '2');
  assert.equal(imageTagOf(`a/b:3@${OLD}`), '3');
});
