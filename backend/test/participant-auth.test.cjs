const { test } = require('node:test');
const assert = require('node:assert/strict');
const { hashParticipantPassword, verifyParticipantPassword, createParticipantToken, digestParticipantToken } = require('../dist/contest/participant-password');

test('password hashes are salted and never plaintext', async () => {
  const password = 'ExamplePassword123!';
  const a = await hashParticipantPassword(password, password);
  const b = await hashParticipantPassword(password, password);
  assert.notEqual(a, password);
  assert.notEqual(a, b);
  assert.equal(await verifyParticipantPassword(password, a), true);
  assert.equal(await verifyParticipantPassword('incorrect', a), false);
});
test('invalid passwords are rejected', async () => {
  await assert.rejects(async () => hashParticipantPassword('short', 'short'));
  await assert.rejects(async () => hashParticipantPassword('LongPassword123', 'DifferentPassword123'));
  await assert.rejects(async () => hashParticipantPassword('a'.repeat(73), 'a'.repeat(73)));
});
test('session tokens are unique and stored as digests with future expiry', () => {
  const a = createParticipantToken();
  const b = createParticipantToken();
  assert.match(a.token, /^[a-f0-9]{64}$/);
  assert.notEqual(a.token, b.token);
  assert.notEqual(a.token, a.digest);
  assert.equal(digestParticipantToken(a.token), a.digest);
  assert.ok(a.expiresAt.getTime() > Date.now());
});
