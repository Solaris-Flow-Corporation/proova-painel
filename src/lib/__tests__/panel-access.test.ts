import test from 'node:test';
import assert from 'node:assert/strict';
import { authorizePanel } from '../panel-access';
import { POST } from '../../app/api/session/route';

const account = { uid: 'firebase-uid', email: 'Admin@example.org' };

test('sessão do painel', async t => {
  const previous = process.env;
  process.env = { ...previous, ALLOWED_EMAILS: account.email, SESSION_SECRET: 'test-only' };
  t.after(() => { process.env = previous; });

  await t.test('e-mail sozinho não abre uma sessão', async () => {
    const response = await POST(new Request('https://example.org/api/session', {
      method: 'POST', body: JSON.stringify({ email: account.email }),
    }));
    assert.equal(response.status, 401);
    assert.equal(response.headers.has('set-cookie'), false);
  });

  await t.test('bloqueia antes de ler o documento', async () => {
    const neverRead = async () => assert.fail('consulta inesperada ao Firestore');
    const other = { uid: 'other', email: 'other@example.org' };
    assert.equal(await authorizePanel(other.email, other, neverRead), null);
    assert.equal(await authorizePanel(account.email, other, neverRead), null);
    assert.equal(await authorizePanel(account.email, { uid: 'anonymous' }, neverRead), null);
    assert.equal(await authorizePanel(null, account, neverRead), null);
    process.env.ALLOWED_EMAILS = '';
    assert.equal(await authorizePanel(account.email, account, neverRead), null);
    process.env.ALLOWED_EMAILS = account.email;
  });

  await t.test('exige isAdmin booleano verdadeiro', async () => {
    for (const value of [undefined, null, false, 'true', 1]) {
      assert.equal(await authorizePanel(account.email, account, async () => value), null);
    }
  });

  await t.test('normaliza o e-mail e consulta apenas o UID autenticado', async () => {
    const reads: string[] = [];
    const result = await authorizePanel(' ADMIN@example.org ', account, async uid => {
      reads.push(uid);
      return true;
    });
    assert.deepEqual(reads, [account.uid]);
    assert.equal(result, 'admin@example.org');
  });
});
