import { BLOG_TEMPLATES } from '@/lib/blog-templates';

/** Endereço público do blog (usado para montar o link do artigo publicado). */
export const BLOG_URL = 'https://blog.useproovaai.com.br';
export const postUrl = (slug: string) => `${BLOG_URL}/artigos/${slug}.html`;

export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const MAX_SLUG = 90;
export const LIMITS = { title: 200, description: 300, category: 80, content: 200_000, minContentToPublish: 200 };

/** Palavras-chave: 1 principal e até 8 secundárias. Os mesmos limites são aplicados pelo gerador do blog. */
export const KEYWORD_LIMITS = { main: 80, secondary: 60, count: 8 };

/** Chave de comparação: sem acentos e sem diferenciar maiúsculas ("Avaliações" = "avaliacoes"). */
const foldKeyword = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const cleanKeyword = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max).trim() : '');

/**
 * Limpa as palavras-chave: espaços, tamanho, duplicadas (sem diferenciar acentos nem maiúsculas) e quantidade.
 * A secundária aceita lista ou texto separado por vírgula, ponto e vírgula ou quebra de linha.
 */
export function normalizeKeywords(focus: unknown, secondary: unknown): { focusKeyword: string; secondaryKeywords: string[] } {
  const focusKeyword = cleanKeyword(focus, KEYWORD_LIMITS.main);
  const list = Array.isArray(secondary) ? secondary : typeof secondary === 'string' ? secondary.split(/[,;\n]/) : [];
  const seen = new Set(focusKeyword ? [foldKeyword(focusKeyword)] : []);
  const secondaryKeywords: string[] = [];
  for (const raw of list) {
    const k = cleanKeyword(raw, KEYWORD_LIMITS.secondary);
    if (!k || seen.has(foldKeyword(k))) continue;
    seen.add(foldKeyword(k));
    secondaryKeywords.push(k);
    if (secondaryKeywords.length >= KEYWORD_LIMITS.count) break;
  }
  return { focusKeyword, secondaryKeywords };
}

/**
 * Slugs que não podem ser usados:
 *  - os 3 artigos originais do blog (escritos à mão; o gerador do blog ignoraria o do banco);
 *  - "novo", que é a rota do editor no painel (/blog/novo).
 */
export const RESERVED_SLUGS = ['estrelas-google-maps-clinicas', 'autoridade-local-estudo-clinicas', 'pos-atendimento-recepcao-clinicas', 'novo'];

export type PostStatus = 'draft' | 'published';

export type PostInput = {
  slug: string;
  title: string;
  description: string;
  category: string;
  template: string;
  contentMarkdown: string;
  /** Palavra-chave principal (opcional). */
  focusKeyword: string;
  /** Palavras-chave secundárias (opcional, até 8). */
  secondaryKeywords: string[];
  /** true = deixa publicado; false = salva como rascunho (ou despublica). */
  publish: boolean;
};

/** "Como pedir avaliações?" -> "como-pedir-avaliacoes" */
export function slugify(text: string): string {
  return text
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
    .slice(0, MAX_SLUG).replace(/-+$/g, '');
}

/** Lê e limpa o corpo recebido da tela. Nunca confia nos tipos. */
export function parsePostInput(body: unknown): PostInput {
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === 'string' ? v : '');
  return {
    slug: str(b.slug).trim(),
    title: str(b.title).trim(),
    description: str(b.description).trim(),
    category: str(b.category).trim(),
    template: str(b.template).trim(),
    contentMarkdown: str(b.contentMarkdown).replace(/\r\n/g, '\n'),
    ...normalizeKeywords(b.focusKeyword, b.secondaryKeywords),
    publish: b.publish === true,
  };
}

/** Lista de problemas em português; vazia = pode salvar. */
export function validatePost(p: PostInput): string[] {
  const errors: string[] = [];
  if (!p.slug) errors.push('Informe o endereço (slug) do artigo.');
  else if (p.slug.length > MAX_SLUG || !SLUG_RE.test(p.slug)) errors.push('O endereço só pode ter letras minúsculas sem acento, números e hífen (ex.: como-pedir-avaliacoes).');
  else if (RESERVED_SLUGS.includes(p.slug)) errors.push('Esse endereço é reservado. Escolha outro.');
  if (p.title.length < 5) errors.push('O título precisa ter pelo menos 5 caracteres.');
  if (p.title.length > LIMITS.title) errors.push(`O título pode ter no máximo ${LIMITS.title} caracteres.`);
  if (p.description.length > LIMITS.description) errors.push(`A descrição pode ter no máximo ${LIMITS.description} caracteres.`);
  if (p.category.length > LIMITS.category) errors.push(`A categoria pode ter no máximo ${LIMITS.category} caracteres.`);
  if (!BLOG_TEMPLATES.some((t) => t.id === p.template)) errors.push('Escolha um template válido.');
  if (!p.contentMarkdown.trim()) errors.push('Escreva o conteúdo do artigo.');
  else if (p.contentMarkdown.length > LIMITS.content) errors.push('O conteúdo é grande demais.');
  else if (p.publish && p.contentMarkdown.trim().length < LIMITS.minContentToPublish) errors.push(`Para publicar, o conteúdo precisa ter pelo menos ${LIMITS.minContentToPublish} caracteres.`);
  return errors;
}
