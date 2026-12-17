import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeSeo, countPhrase, markdownToPlain, toWords, type SeoInput } from '../blog-seo';

const filler = 'Texto de apoio para completar o artigo com bastante conteúdo útil sobre o assunto tratado aqui. '.repeat(8);
const good = (o: Partial<SeoInput> = {}): SeoInput => ({
  focusKeyword: 'avaliações no Google',
  secondaryKeywords: ['Google Maps', 'QR Code'],
  title: 'Avaliações no Google em restaurantes e hotéis',
  slug: 'avaliacoes-google-restaurantes-hoteis',
  description: 'Aprenda a pedir avaliações no Google para restaurantes e hotéis, no momento certo e dentro das regras, para aparecer melhor no Google Maps.',
  markdown: `Pedir avaliações no Google é o primeiro passo.\n\n## Como pedir avaliações no Google\n\n${filler}Use o QR Code e acompanhe o Google Maps.\n\n## Outro tema\n\n${filler}`,
  ...o,
});
const byId = (r: ReturnType<typeof analyzeSeo>, id: string) => r.checks.find((c) => c.id === id)!;

test('toWords ignora acento, maiúsculas e pontuação', () => {
  assert.equal(toWords('  Avaliações, no GOOGLE!! '), 'avaliacoes no google');
  assert.equal(toWords('Pós-atendimento'), 'pos atendimento');
});

test('countPhrase respeita limite de palavra e conta várias ocorrências', () => {
  assert.equal(countPhrase('o google e o google maps', 'google'), 2);
  assert.equal(countPhrase('googleplex', 'google'), 0);
  assert.equal(countPhrase('a a a', 'a a'), 1); // não conta sobreposição dupla
});

test('markdownToPlain tira endereço de link, imagem, código e HTML, mas mantém o texto do link', () => {
  const p = toWords(markdownToPlain('veja [avaliações no Google](https://x.com/avaliacoes) ![foto](https://x.com/a.png) `a` ```js\ncodigo\n``` <b>fim</b>'));
  assert.equal(p, 'veja avaliacoes no google a fim');
});

test('artigo bem otimizado passa em todas as verificações de palavra-chave', () => {
  const r = analyzeSeo(good());
  for (const id of ['focus', 'title', 'description', 'slug', 'intro', 'headings', 'density', 'secondary']) assert.equal(byId(r, id).status, 'ok', `${id}: ${byId(r, id).detail}`);
  assert.equal(r.passed, r.total, JSON.stringify(r.checks.filter((c) => c.status === 'warn')));
});

test('sem palavra-chave principal: só pede para defini-la (sem cobrar o resto)', () => {
  const r = analyzeSeo(good({ focusKeyword: '' }));
  assert.equal(byId(r, 'focus').status, 'warn');
  for (const id of ['title', 'description', 'slug', 'intro', 'headings', 'density']) assert.equal(r.checks.some((c) => c.id === id), false, id);
  assert.equal(analyzeSeo(good({ focusKeyword: '!!!' })).checks[0].status, 'warn'); // só pontuação = vazio
});

test('ausências são apontadas uma a uma', () => {
  const r = analyzeSeo(good({ title: 'Guia para restaurantes', slug: 'guia-restaurantes', description: 'Um guia.', markdown: `Começo.\n\n## Tema\n\n${filler}` }));
  for (const id of ['title', 'description', 'slug', 'intro', 'headings']) assert.equal(byId(r, id).status, 'warn', id);
  assert.equal(byId(r, 'density').status, 'warn');
  assert.match(byId(r, 'density').detail, /não aparece/);
});

test('slug ignora palavras de ligação (no, de, para…) mas exige as principais', () => {
  assert.equal(byId(analyzeSeo(good({ slug: 'avaliacoes-google' })), 'slug').status, 'ok');
  assert.equal(byId(analyzeSeo(good({ slug: 'avaliacoes-maps' })), 'slug').status, 'warn');
});

test('frequência: pouco, natural e exagero', () => {
  const body = (n: number, fill = 100) => `${'palavra solta '.repeat(fill)}${'avaliações no Google. '.repeat(n)}`;
  const few = analyzeSeo(good({ markdown: `## x\n\n${body(1, 200)}` })); // 1 em ~400 palavras = 0,25%
  assert.equal(byId(few, 'density').status, 'warn'); assert.match(byId(few, 'density').detail, /um pouco mais/);
  assert.equal(byId(analyzeSeo(good({ markdown: `## x\n\n${body(1)}` })), 'density').status, 'ok'); // 1 em ~204 = 0,49%, já natural
  assert.equal(byId(analyzeSeo(good({ markdown: `## x\n\n${body(3)}` })), 'density').status, 'ok');
  const many = analyzeSeo(good({ markdown: `## x\n\n${body(40)}` }));
  assert.equal(byId(many, 'density').status, 'warn'); assert.match(byId(many, 'density').detail, /demais/);
});

test('texto muito curto: informa em vez de cobrar frequência', () => {
  assert.equal(byId(analyzeSeo(good({ markdown: 'avaliações no Google' })), 'density').status, 'info');
});

test('secundárias ausentes são listadas pelo nome; sem secundárias a verificação some', () => {
  const r = analyzeSeo(good({ secondaryKeywords: ['Google Maps', 'Tripadvisor', 'delivery'] }));
  assert.equal(byId(r, 'secondary').status, 'warn');
  assert.match(byId(r, 'secondary').detail, /Tripadvisor, delivery/);
  assert.doesNotMatch(byId(r, 'secondary').detail, /Google Maps/);
  assert.equal(analyzeSeo(good({ secondaryKeywords: [] })).checks.some((c) => c.id === 'secondary'), false);
});

test('tamanhos de título e descrição, e meta de palavras só informativa', () => {
  const r = analyzeSeo(good({ title: 'T'.repeat(61), description: 'curta' }));
  assert.equal(byId(r, 'title-length').status, 'warn');
  assert.equal(byId(r, 'description-length').status, 'warn');
  assert.equal(byId(r, 'words').status, 'info');
  const total = r.checks.filter((c) => c.status !== 'info').length;
  assert.equal(r.total, total, 'verificações informativas não entram na pontuação');
});

test('acentos e maiúsculas não atrapalham ("AVALIACOES NO GOOGLE" casa com "avaliações no Google")', () => {
  const r = analyzeSeo(good({ title: 'AVALIACOES NO GOOGLE: o guia' }));
  assert.equal(byId(r, 'title').status, 'ok');
});
