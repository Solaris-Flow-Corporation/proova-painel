import test from 'node:test';
import assert from 'node:assert/strict';
import { BlogApiError, blogFetch, deployNotice } from '../blog-client';

const withFetch = async (impl: any, fn: () => Promise<void>) => {
  const orig = globalThis.fetch; globalThis.fetch = impl;
  try { await fn(); } finally { globalThis.fetch = orig; }
};
const user = { getIdToken: async () => 'TOKEN123' };

test('blogFetch manda o ID token e devolve o JSON', async () => {
  let seen: any;
  await withFetch(async (u: any, init: any) => { seen = { u, auth: init.headers.Authorization, ct: init.headers['Content-Type'] }; return new Response(JSON.stringify({ ok: 1 }), { status: 200 }); }, async () => {
    assert.deepEqual(await blogFetch(user, '/api/blog/posts'), { ok: 1 });
  });
  assert.deepEqual(seen, { u: '/api/blog/posts', auth: 'Bearer TOKEN123', ct: 'application/json' });
});

test('blogFetch sem usuário logado nem chama a rede', async () => {
  await withFetch(async () => { throw new Error('não devia chamar'); }, async () => {
    await assert.rejects(blogFetch(null, '/x'), (e: unknown) => e instanceof BlogApiError && e.status === 401);
  });
});

test('erro da API: usa a mensagem do servidor e os detalhes; 403 tem texto padrão', async () => {
  await withFetch(async () => new Response(JSON.stringify({ message: 'Já existe um artigo com esse endereço.', details: ['a', 'b'] }), { status: 409 }), async () => {
    await assert.rejects(blogFetch(user, '/x'), (e: unknown) => e instanceof BlogApiError && e.status === 409 && e.message.startsWith('Já existe') && e.details?.length === 2);
  });
  await withFetch(async () => new Response('{"error":"forbidden"}', { status: 403 }), async () => {
    await assert.rejects(blogFetch(user, '/x'), /Sem permissão/);
  });
  await withFetch(async () => new Response('<html>502</html>', { status: 502 }), async () => {
    await assert.rejects(blogFetch(user, '/x'), /Não foi possível falar com o servidor/);
  });
});

test('deployNotice: cada situação tem um texto honesto', () => {
  assert.equal(deployNotice('triggered', true).title, 'Publicado!');
  assert.equal(deployNotice('triggered', false).title, 'Atualizado!');
  assert.match(deployNotice('triggered', true).description, /1 a 2 minutos/);
  assert.equal(deployNotice('not_configured', true).variant, 'destructive');
  assert.match(deployNotice('not_configured', true).description, /BLOG_DEPLOY_HOOK_URL/);
  assert.equal(deployNotice('failed', true).variant, 'destructive');
  assert.equal(deployNotice('skipped', false).title, 'Rascunho salvo');
});
