import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BYPASS_HEADER,
  LEGACY_BYPASS_HEADER,
  bypassCandidates,
  grantsBypass,
  isConsumedBypassHeader
} from '../src/auth/protection-bypass';

const SECRET = 'super-secret-value';

test('the secret is accepted from the legacy and the standard headers', () => {
  for (const name of [LEGACY_BYPASS_HEADER, BYPASS_HEADER, 'x-auth-token']) {
    assert.equal(grantsBypass(bypassCandidates({ [name]: SECRET }), SECRET), true, name);
  }
});

test('a wrong or empty value grants nothing, and neither does a missing secret', () => {
  assert.equal(grantsBypass(bypassCandidates({ 'x-access-token': 'nope' }), SECRET), false);
  assert.equal(grantsBypass(bypassCandidates({ 'x-access-token': '' }), SECRET), false);
  assert.equal(grantsBypass(bypassCandidates({}), SECRET), false);
  assert.equal(grantsBypass(bypassCandidates({ 'x-access-token': SECRET }), null), false);
  assert.equal(grantsBypass(bypassCandidates({ 'x-access-token': SECRET }), ''), false);
});

test("one matching header is enough even when an app's own token sits in another", () => {
  const candidates = bypassCandidates({ 'x-auth-token': 'app-token', 'x-access-token': SECRET });
  assert.equal(grantsBypass(candidates, SECRET), true);
});

test('a prefix or longer value of the secret never matches', () => {
  assert.equal(grantsBypass(SECRET.slice(0, -1), SECRET), false);
  assert.equal(grantsBypass(`${SECRET}x`, SECRET), false);
  assert.equal(grantsBypass(`Bearer ${SECRET}`, SECRET), false);
});

test('only the legacy header is always consumed; the standard ones only when they are the secret', () => {
  assert.equal(isConsumedBypassHeader('X-Orchard-Protection-Bypass', 'anything', SECRET), true);
  assert.equal(isConsumedBypassHeader('X-Access-Token', SECRET, SECRET), true);
  assert.equal(isConsumedBypassHeader('x-auth-token', SECRET, SECRET), true);
  assert.equal(isConsumedBypassHeader('x-auth-token', 'app-token', SECRET), false);
  assert.equal(isConsumedBypassHeader('x-access-token', SECRET, null), false);
  assert.equal(isConsumedBypassHeader('authorization', SECRET, SECRET), false);
});
