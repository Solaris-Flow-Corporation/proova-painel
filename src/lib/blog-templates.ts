/**
 * Templates de artigo do blog. ESPELHO de build/templates.mjs do repositório blog-Proova-AI:
 * os ids (guia, estudo, gestao, hospitalidade, rapido) são o que vai para o campo `template` no Firestore.
 * O template define o rótulo do selo (quando o artigo não tem categoria) e se há sumário.
 * Se criar um template novo, adicione nos dois lugares.
 */
export type BlogTemplate = {
  id: string;
  label: string;
  hint: string;
  toc: boolean;
};

export const BLOG_TEMPLATES: BlogTemplate[] = [
  { id: 'guia', label: 'Guia Completo', hint: 'Com sumário automático. Para artigos longos e completos.', toc: true },
  { id: 'estudo', label: 'Estudo & Autoridade Local', hint: 'Com sumário automático. Para análises e comparativos.', toc: true },
  { id: 'gestao', label: 'Gestão & Experiência do Paciente', hint: 'Com sumário automático. Para rotina, recepção e processos.', toc: true },
  { id: 'hospitalidade', label: 'Hotéis & Restaurantes', hint: 'Com sumário automático. Para hotelaria e gastronomia.', toc: true },
  { id: 'rapido', label: 'Dica Rápida', hint: 'Sem sumário. Para textos curtos e diretos.', toc: false },
];

export const DEFAULT_TEMPLATE_ID = 'guia';
export const templateById = (id: string | undefined | null) => BLOG_TEMPLATES.find((t) => t.id === id) ?? BLOG_TEMPLATES[0];
