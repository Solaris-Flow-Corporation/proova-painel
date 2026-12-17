import test from 'node:test';
import assert from 'node:assert/strict';
import { KEYWORD_LIMITS, normalizeKeywords, parsePostInput, slugify, validatePost, RESERVED_SLUGS, type PostInput } from '../blog-posts';

const ok = (o: Partial<PostInput> = {}): PostInput => ({
  slug: 'como-pedir-avaliacoes', title: 'Como pedir avaliações no Google', description: 'Passo a passo.', category: '',
  template: 'guia', contentMarkdown: '## Título\n\n' + 'Texto de exemplo para o artigo. '.repeat(12), focusKeyword: '', secondaryKeywords: [], publish: true, ...o,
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
  assert.deepEqual(p, { slug: '', title: '', description: '', category: '', template: '', contentMarkdown: 'a\nb', focusKeyword: '', secondaryKeywords: [], publish: false });
  assert.equal(parsePostInput(undefined).publish, false);
  assert.equal(parsePostInput({ publish: true }).publish, true);
});

test('palavras-chave: limpeza de espaços, duplicadas (sem diferenciar maiúsculas) e tipos inválidos', () => {
  const r = normalizeKeywords('  avaliações   no Google ', ['Google Maps', 'google maps', ' QR   Code ', '', 42, null, 'AVALIAÇÕES NO GOOGLE', 'pedir avaliações']);
  assert.deepEqual(r, { focusKeyword: 'avaliações no Google', secondaryKeywords: ['Google Maps', 'QR Code', 'pedir avaliações'] });
  assert.deepEqual(normalizeKeywords(undefined, undefined), { focusKeyword: '', secondaryKeywords: [] });
  assert.deepEqual(normalizeKeywords({}, { a: 1 }), { focusKeyword: '', secondaryKeywords: [] });
});

test('palavras-chave: limites de tamanho e de quantidade', () => {
  const r = normalizeKeywords('x'.repeat(200), ['y'.repeat(200), ...Array.from({ length: 20 }, (_, i) => `termo ${i}`)]);
  assert.equal(r.focusKeyword.length, KEYWORD_LIMITS.main);
  assert.equal(r.secondaryKeywords.length, KEYWORD_LIMITS.count);
  assert.equal(r.secondaryKeywords[0].length, KEYWORD_LIMITS.secondary);
});

test('palavras-chave secundárias aceitam texto separado por vírgula, ponto e vírgula ou linha', () => {
  assert.deepEqual(normalizeKeywords('', 'a, b;c\nd ,, a').secondaryKeywords, ['a', 'b', 'c', 'd']);
  assert.deepEqual(parsePostInput({ focusKeyword: 'x', secondaryKeywords: 'um, dois' }).secondaryKeywords, ['um', 'dois']);
});

test('palavras-chave são opcionais: artigo sem elas continua válido', () => {
  assert.deepEqual(validatePost(ok({ focusKeyword: '', secondaryKeywords: [] })), []);
});

test('palavras-chave: duplicada também sem acento ("avaliacoes" = "avaliações"), inclusive em relação à principal', () => {
  assert.deepEqual(normalizeKeywords('Avaliações no Google', ['avaliacoes no google', 'Pós-venda', 'pos-venda', 'POS-VENDA']),
    { focusKeyword: 'Avaliações no Google', secondaryKeywords: ['Pós-venda'] });
});
