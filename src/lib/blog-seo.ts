/**
 * Análise de SEO do artigo a partir da palavra-chave principal e das secundárias.
 * São RECOMENDAÇÕES: nunca impedem salvar ou publicar. Tudo roda no navegador, sem rede.
 * A comparação ignora acentos e maiúsculas ("Avaliações" casa com "avaliacoes") e procura a expressão inteira.
 */
export type SeoStatus = 'ok' | 'warn' | 'info';
export type SeoCheck = { id: string; label: string; status: SeoStatus; detail: string };
export type SeoInput = {
  focusKeyword: string;
  secondaryKeywords: string[];
  title: string;
  slug: string;
  description: string;
  markdown: string;
};
export type SeoReport = {
  checks: SeoCheck[];
  /** quantas verificações (ok + alerta) passaram; as informativas não contam */
  passed: number;
  total: number;
  words: number;
  focusCount: number;
  /** ocorrências da principal a cada 100 palavras do texto */
  density: number;
};

export const SEO_TARGETS = { titleMax: 60, descMin: 120, descMax: 160, densityMin: 0.4, densityMax: 2.5, wordsGoal: 600, introWords: 100 };

const STOPWORDS = new Set(['a', 'o', 'as', 'os', 'de', 'do', 'da', 'dos', 'das', 'no', 'na', 'nos', 'nas', 'em', 'para', 'por', 'com', 'e', 'um', 'uma', 'ao', 'aos', 'que']);

/** Minúsculas, sem acentos, só letras/números separados por um espaço. */
export const toWords = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** Quantas vezes a expressão aparece (já normalizadas), respeitando limites de palavra. */
export function countPhrase(haystack: string, phrase: string): number {
  if (!phrase) return 0;
  const h = ` ${haystack} `, p = ` ${phrase} `;
  let n = 0, i = 0;
  while ((i = h.indexOf(p, i)) !== -1) { n++; i += p.length - 1; }
  return n;
}

/** Texto corrido do Markdown: sem blocos de código, endereços de links/imagens e tags HTML. */
export function markdownToPlain(md: string): string {
  return md
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, ' ');
}

const headingsOf = (md: string) => [...md.matchAll(/^#{2,3}[ \t]+(.+?)[ \t]*$/gm)].map((m) => m[1]);

export function analyzeSeo(input: SeoInput): SeoReport {
  const focus = toWords(input.focusKeyword);
  const plain = toWords(markdownToPlain(input.markdown));
  const words = plain ? plain.split(' ').length : 0;
  const focusCount = countPhrase(plain, focus);
  const density = words ? (focusCount / words) * 100 : 0;
  const checks: SeoCheck[] = [];
  const add = (id: string, label: string, status: SeoStatus, detail: string) => checks.push({ id, label, status, detail });

  if (!focus) {
    add('focus', 'Palavra-chave principal definida', 'warn', 'Defina a expressão que as pessoas pesquisariam para encontrar este artigo.');
  } else {
    add('focus', 'Palavra-chave principal definida', 'ok', `"${input.focusKeyword.trim()}"`);

    const title = toWords(input.title);
    const inTitle = countPhrase(title, focus) > 0;
    add('title', 'Está no título', inTitle ? 'ok' : 'warn',
      inTitle ? (title.indexOf(focus) > 30 ? 'Está no título. Perto do início é melhor.' : 'No título, perto do início.') : 'Use a palavra-chave no título, de preferência perto do começo.');

    add('description', 'Está na descrição', countPhrase(toWords(input.description), focus) > 0 ? 'ok' : 'warn',
      countPhrase(toWords(input.description), focus) > 0 ? 'A descrição aparece no Google e no card do blog.' : 'Inclua a palavra-chave na descrição: ela aparece no Google e no card do blog.');

    const content = focus.split(' ').filter((w) => !STOPWORDS.has(w));
    const slugTokens = new Set(input.slug.split('-'));
    const slugOk = (content.length ? content : focus.split(' ')).every((w) => slugTokens.has(w));
    add('slug', 'Está no endereço (slug)', slugOk ? 'ok' : 'warn',
      slugOk ? 'O endereço contém as palavras principais.' : 'Coloque as palavras principais no endereço (sem acentos, separadas por hífen).');

    const intro = plain.split(' ').slice(0, SEO_TARGETS.introWords).join(' ');
    const inIntro = countPhrase(intro, focus) > 0;
    add('intro', 'Está no início do texto', inIntro ? 'ok' : 'warn',
      inIntro ? 'Aparece nas primeiras linhas.' : `Cite a palavra-chave nas primeiras ${SEO_TARGETS.introWords} palavras do texto.`);

    const inHeading = headingsOf(input.markdown).some((h) => countPhrase(toWords(h), focus) > 0);
    add('headings', 'Está em algum subtítulo', inHeading ? 'ok' : 'warn',
      inHeading ? 'Há um subtítulo (##) com a palavra-chave.' : 'Use a palavra-chave em pelo menos um subtítulo (## ou ###).');

    if (words < 50) {
      add('density', 'Uso no texto', 'info', 'Escreva mais um pouco para medir a frequência da palavra-chave.');
    } else if (focusCount === 0) {
      add('density', 'Uso no texto', 'warn', 'A palavra-chave não aparece no texto do artigo.');
    } else if (density < SEO_TARGETS.densityMin) {
      add('density', 'Uso no texto', 'warn', `Aparece ${focusCount}x (${density.toFixed(1)}%). Pode citar um pouco mais, de forma natural.`);
    } else if (density > SEO_TARGETS.densityMax) {
      add('density', 'Uso no texto', 'warn', `Aparece ${focusCount}x (${density.toFixed(1)}%). Está demais e pode soar forçado. Use sinônimos.`);
    } else {
      add('density', 'Uso no texto', 'ok', `Aparece ${focusCount}x (${density.toFixed(1)}% do texto), uma frequência natural.`);
    }
  }

  const secondary = input.secondaryKeywords.map((k) => ({ k, w: toWords(k) })).filter((x) => x.w);
  if (secondary.length) {
    const missing = secondary.filter((x) => countPhrase(plain, x.w) === 0).map((x) => x.k);
    add('secondary', 'Secundárias aparecem no texto', missing.length ? 'warn' : 'ok',
      missing.length ? `Faltam no texto: ${missing.join(', ')}.` : `As ${secondary.length} palavras secundárias aparecem no texto.`);
  }

  const tl = input.title.trim().length;
  if (tl) add('title-length', `Título com até ${SEO_TARGETS.titleMax} caracteres`, tl <= SEO_TARGETS.titleMax ? 'ok' : 'warn', `${tl} caracteres.`);
  const dl = input.description.trim().length;
  if (dl) add('description-length', `Descrição com ${SEO_TARGETS.descMin} a ${SEO_TARGETS.descMax} caracteres`, dl >= SEO_TARGETS.descMin && dl <= SEO_TARGETS.descMax ? 'ok' : 'warn', `${dl} caracteres.`);
  add('words', `Texto com ${SEO_TARGETS.wordsGoal}+ palavras`, 'info', words >= SEO_TARGETS.wordsGoal ? `${words} palavras.` : `${words} palavras. Textos mais completos costumam cobrir melhor o assunto.`);

  const scored = checks.filter((c) => c.status !== 'info');
  return { checks, passed: scored.filter((c) => c.status === 'ok').length, total: scored.length, words, focusCount, density };
}
