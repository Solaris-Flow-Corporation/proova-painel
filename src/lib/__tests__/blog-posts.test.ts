import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePostInput, slugify, validatePost, RESERVED_SLUGS, type PostInput } from '../blog-posts';

const ok = (o: Partial<PostInput> = {}): PostInput => ({
  slug: 'como-pedir-avaliacoes', title: 'Como pedir avaliações no Google', description: 'Passo a passo.', category: '',
  template: 'guia', contentMarkdown: '## Título\n\n' + 'Texto de exemplo para o artigo. '.repeat(12), publish: true, ...o,
});

test('slugify tira acentos, símbolos e limita o tamanho', () => {
  assert.equal(slugify('Como pedir avaliações no Google?'), 'como-pedir-avaliacoes-no-google');
  assert.equal(slugify('  Pós-atendimento & Recepção!! '), 'pos-atendimento-recepcao');
  assert.equal(slugify('!!!'), '');
  assert.ok(slugify('a'.repeat(200)).length <= 90);
  assert.ok(!slugify('palavra '.repeat(30)).endsWith('-'));
});

test('artigo válido passa', () => assert.deepEqual(validatePost(ok()), []));

test('slugs inválidos são barrados (inclui tentativa de path traversal)', () => {
  for (const slug of ['', 'Com Maiúscula', 'com espaço', 'acentuação', '../evil', 'a/b', '-inicio', 'fim-', 'dois--hifens', 'a'.repeat(91)]) {
    assert.notEqual(validatePost(ok({ slug })).length, 0, `deveria barrar: "${slug}"`);
  }
});

test('slugs reservados são barrados: artigos originais do blog e a rota /blog/novo', () => {
  assert.deepEqual([...RESERVED_SLUGS].sort(), ['autoridade-local-estudo-clinicas', 'estrelas-google-maps-clinicas', 'novo', 'pos-atendimento-recepcao-clinicas']);
  for (const slug of RESERVED_SLUGS) assert.match(validatePost(ok({ slug }))[0], /reservado/);
});

test('título, template e conteúdo', () => {
  assert.notEqual(validatePost(ok({ title: 'Oi' })).length, 0);
  assert.notEqual(validatePost(ok({ title: 'x'.repeat(201) })).length, 0);
  assert.notEqual(validatePost(ok({ template: 'inexistente' })).length, 0);
  assert.notEqual(validatePost(ok({ contentMarkdown: '   ' })).length, 0);
  assert.notEqual(validatePost(ok({ contentMarkdown: 'x'.repeat(200_001) })).length, 0);
});

test('rascunho aceita texto curto, publicação exige o mínimo', () => {
  assert.deepEqual(validatePost(ok({ contentMarkdown: 'Só um começo.', publish: false })), []);
  assert.match(validatePost(ok({ contentMarkdown: 'Só um começo.', publish: true }))[0], /pelo menos/);
});

test('parsePostInput nunca confia nos tipos recebidos', () => {
  const p = parsePostInput({ slug: 123, title: ['a'], description: null, template: {}, contentMarkdown: 'a\r\nb', publish: 'true' });
  assert.deepEqual(p, { slug: '', title: '', description: '', category: '', template: '', contentMarkdown: 'a\nb', publish: false });
  assert.equal(parsePostInput(undefined).publish, false);
  assert.equal(parsePostInput({ publish: true }).publish, true);
});

test('todos os templates do blog são aceitos, inclusive o de hotelaria', () => {
  for (const template of ['guia', 'estudo', 'gestao', 'hospitalidade', 'rapido']) assert.deepEqual(validatePost(ok({ template })), [], template);
});
