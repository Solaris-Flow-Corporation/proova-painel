import assert from 'node:assert/strict';
import test from 'node:test';
import { canReuseSession } from '../panel-login';

const user = { email: 'admin@example.org' };

test('primeiro acesso e logout exigem autenticação', () => {
  assert.equal(canReuseSession(null, user.email, false), false);
  assert.equal(canReuseSession({ email: null }, user.email, false), false);
});

test('reutiliza somente a sessão correspondente e válida', () => {
  assert.equal(canReuseSession(user, ' ADMIN@example.org ', false), true);
  assert.equal(canReuseSession(user, 'outro@example.org', false), false);
  assert.equal(canReuseSession(user, user.email, true), false);
});
