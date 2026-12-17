import test from 'node:test';
import assert from 'node:assert/strict';
import { FieldValue, type Firestore } from 'firebase-admin/firestore';
import { BlogHttpError, deletePost, getPost, listPosts, savePost } from '../blog-service';
import type { PostInput } from '../blog-posts';

/** Firestore em memória, só com o que o serviço usa. Resolve FieldValue.serverTimestamp() com um relógio controlável. */
function fakeDb() {
  const store = new Map<string, Record<string, any>>();
  const clock = { now: 1_000 };
  const resolve = (v: any) => { if (!(v instanceof FieldValue)) return v; const t = clock.now; return { toMillis: () => t }; }; // congela o instante da gravação
  const db = {
    collection: (_name: string) => ({
      doc: (id: string) => ({
        get: async () => ({ exists: store.has(id), id, data: () => (store.has(id) ? { ...store.get(id) } : undefined) }),
        set: async (data: Record<string, any>, opts?: { merge?: boolean }) => {
          const next = Object.fromEntries(Object.entries(data).map(([k, v]) => [k, resolve(v)]));
          store.set(id, opts?.merge ? { ...(store.get(id) || {}), ...next } : next);
        },
        delete: async () => { store.delete(id); },
      }),
      limit: () => ({ get: async () => ({ docs: [...store.entries()].map(([id, d]) => ({ id, data: () => ({ ...d }) })) }) }),
    }),
  } as unknown as Firestore;
  return { db, store, clock };
}

const input = (o: Partial<PostInput> = {}): PostInput => ({
  slug: 'meu-artigo', title: 'Meu artigo de teste', description: 'Descrição.', category: 'Guia', template: 'guia',
  contentMarkdown: 'Conteúdo do artigo. '.repeat(20), focusKeyword: '', secondaryKeywords: [], publish: false, ...o,
});
const rejects = (p: Promise<unknown>, status: number) =>
  assert.rejects(p, (e: unknown) => e instanceof BlogHttpError && e.status === status);

test('criar rascunho: sem publishedAt e sem afetar o site', async () => {
  const { db, store } = fakeDb();
  const r = await savePost(db, input(), 'create');
  assert.equal(r.affectsSite, false);
  assert.equal(r.post.status, 'draft');
  const d = store.get('meu-artigo')!;
  assert.equal(d.status, 'draft'); assert.ok(d.createdAt && d.updatedAt); assert.equal(d.publishedAt, undefined);
});

test('criar já publicado: define publishedAt e afeta o site', async () => {
  const { db, store } = fakeDb();
  const r = await savePost(db, input({ publish: true }), 'create');
  assert.equal(r.affectsSite, true);
  assert.equal(store.get('meu-artigo')!.status, 'published');
  assert.ok(store.get('meu-artigo')!.publishedAt);
});

test('criar com slug existente é conflito (409) e não sobrescreve', async () => {
  const { db, store } = fakeDb();
  await savePost(db, input({ title: 'Original' }), 'create');
  await rejects(savePost(db, input({ title: 'Outro' }), 'create'), 409);
  assert.equal(store.get('meu-artigo')!.title, 'Original');
});

test('atualizar artigo inexistente é 404 e não cria nada', async () => {
  const { db, store } = fakeDb();
  await rejects(savePost(db, input(), 'update'), 404);
  assert.equal(store.size, 0);
});

test('dados inválidos: 400 com a lista de problemas e nada é gravado', async () => {
  const { db, store } = fakeDb();
  await assert.rejects(savePost(db, input({ slug: '../evil', title: 'x' }), 'create'),
    (e: unknown) => e instanceof BlogHttpError && e.status === 400 && (e.details?.length ?? 0) >= 2);
  assert.equal(store.size, 0);
});

test('rascunho -> publicar -> editar -> despublicar -> republicar: a data de publicação nunca muda', async () => {
  const { db, store, clock } = fakeDb();
  await savePost(db, input(), 'create');
  clock.now = 2_000;
  let r = await savePost(db, input({ publish: true }), 'update');
  assert.equal(r.affectsSite, true);
  assert.equal(r.post.publishedAt, 2_000);
  clock.now = 3_000;
  r = await savePost(db, input({ publish: true, title: 'Título editado' }), 'update');
  assert.equal(r.post.publishedAt, 2_000, 'editar não muda a data');
  assert.equal(r.post.updatedAt, 3_000);
  clock.now = 4_000;
  r = await savePost(db, input({ publish: false }), 'update');
  assert.equal(r.affectsSite, true, 'despublicar muda o site (a página precisa sair)');
  assert.equal(r.post.status, 'draft');
  assert.equal(r.post.publishedAt, 2_000);
  clock.now = 5_000;
  r = await savePost(db, input({ publish: true }), 'update');
  assert.equal(r.post.publishedAt, 2_000, 'republicar mantém a data original');
  assert.equal(store.get('meu-artigo')!.createdAt.toMillis(), 1_000, 'createdAt nunca é reescrito');
});

test('editar um rascunho que continua rascunho não afeta o site', async () => {
  const { db } = fakeDb();
  await savePost(db, input(), 'create');
  assert.equal((await savePost(db, input({ title: 'Ainda rascunho' }), 'update')).affectsSite, false);
});

test('lista inclui rascunhos e ordena do mais recente para o mais antigo', async () => {
  const { db, clock } = fakeDb();
  await savePost(db, input({ slug: 'a-primeiro' }), 'create');
  clock.now = 2_000; await savePost(db, input({ slug: 'b-segundo', publish: true }), 'create');
  clock.now = 3_000; await savePost(db, input({ slug: 'c-terceiro' }), 'create');
  const list = await listPosts(db);
  assert.deepEqual(list.map((p) => p.slug), ['c-terceiro', 'b-segundo', 'a-primeiro']);
  assert.deepEqual(list.map((p) => p.status), ['draft', 'published', 'draft']);
  assert.ok(!('contentMarkdown' in list[0]), 'a lista não carrega o texto inteiro');
});

test('getPost devolve o conteúdo; inexistente é 404', async () => {
  const { db } = fakeDb();
  await savePost(db, input(), 'create');
  assert.match((await getPost(db, 'meu-artigo')).contentMarkdown, /Conteúdo do artigo/);
  await rejects(getPost(db, 'nao-existe'), 404);
});

test('excluir: publicado afeta o site, rascunho não, inexistente é 404', async () => {
  const { db, store } = fakeDb();
  await savePost(db, input({ slug: 'pub', publish: true }), 'create');
  await savePost(db, input({ slug: 'rasc' }), 'create');
  assert.equal((await deletePost(db, 'pub')).affectsSite, true);
  assert.equal((await deletePost(db, 'rasc')).affectsSite, false);
  assert.equal(store.size, 0);
  await rejects(deletePost(db, 'pub'), 404);
});

test('palavras-chave são gravadas, devolvidas e podem ser apagadas na edição', async () => {
  const { db, store } = fakeDb();
  await savePost(db, input({ focusKeyword: 'avaliações no Google', secondaryKeywords: ['Google Maps', 'QR Code'] }), 'create');
  assert.equal(store.get('meu-artigo')!.focusKeyword, 'avaliações no Google');
  assert.deepEqual(store.get('meu-artigo')!.secondaryKeywords, ['Google Maps', 'QR Code']);
  const full = await getPost(db, 'meu-artigo');
  assert.equal(full.focusKeyword, 'avaliações no Google');
  assert.deepEqual(full.secondaryKeywords, ['Google Maps', 'QR Code']);
  assert.equal((await listPosts(db))[0].focusKeyword, 'avaliações no Google');
  await savePost(db, input({ focusKeyword: '', secondaryKeywords: [] }), 'update'); // apagar no editor apaga no banco
  assert.equal(store.get('meu-artigo')!.focusKeyword, '');
  assert.deepEqual(store.get('meu-artigo')!.secondaryKeywords, []);
});

test('documento antigo, sem palavras-chave, é lido sem erro', async () => {
  const { db, store } = fakeDb();
  store.set('antigo', { title: 'Antigo', status: 'draft', template: 'guia', contentMarkdown: 'texto', createdAt: { toMillis: () => 1 } });
  const full = await getPost(db, 'antigo');
  assert.equal(full.focusKeyword, ''); assert.deepEqual(full.secondaryKeywords, []);
});
