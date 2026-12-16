/**
 * Templates de artigo do blog. ESPELHO de build/templates.mjs do repositório blog-Proova-AI:
 * os ids (guia, estudo, gestao, rapido) são o que vai para o campo `template` no Firestore.
 * Se criar um template novo, adicione nos dois lugares.
 */
export type BlogTemplate = {
  id: string;
  label: string;
  hint: string;
  toc: boolean;
  cta: { title: string; text: string; button: string };
};

export const BLOG_TEMPLATES: BlogTemplate[] = [
  {
    id: 'guia', label: 'Guia Completo', hint: 'Sumário automático e chamada final. Para artigos longos e completos.', toc: true,
    cta: { title: 'Pronto para elevar a reputação da sua clínica no Google Maps?', text: 'Conheça o Proova AI e veja como estruturar a coleta de avaliações e respostas com inteligência artificial de forma simples, consistente e alinhada à rotina da sua clínica.', button: 'Conhecer o Proova AI' },
  },
  {
    id: 'estudo', label: 'Estudo & Autoridade Local', hint: 'Sumário automático e chamada final. Para análises e comparativos.', toc: true,
    cta: { title: 'Construa reputação local sem depender da memória da equipe', text: 'O Proova AI ajuda clínicas a manterem um fluxo constante de avaliações reais no Google e a responderem comentários com inteligência artificial, transformando a rotina de pós-atendimento em autoridade local.', button: 'Conhecer o Proova AI' },
  },
  {
    id: 'gestao', label: 'Gestão & Experiência do Paciente', hint: 'Sumário automático e chamada final. Para rotina, recepção e processos.', toc: true,
    cta: { title: 'Transforme pacientes satisfeitos em prova social contínua no Google', text: 'Com o Proova AI, sua clínica estrutura a coleta de avaliações reais de forma simples e apoia a equipe na resposta aos comentários com inteligência artificial, ganhando consistência sem sobrecarregar a recepção.', button: 'Conhecer o Proova AI' },
  },
  {
    id: 'hospitalidade', label: 'Hotéis & Restaurantes', hint: 'Sumário automático e chamada final para hotelaria e gastronomia.', toc: true,
    cta: { title: 'Organize as avaliações do seu restaurante ou hotel no Google', text: 'Com o Proova AI, você estrutura a coleta de avaliações reais por link e QR Code e organiza as respostas com inteligência artificial, mantendo um fluxo constante de avaliações sem sobrecarregar a equipe.', button: 'Conhecer o Proova AI' },
  },
  {
    id: 'rapido', label: 'Dica Rápida', hint: 'Sem sumário. Para textos curtos e diretos.', toc: false,
    cta: { title: 'Leve o Proova AI para a rotina da sua clínica', text: 'Veja como simplificar a coleta de avaliações e organizar respostas com IA para fortalecer a presença da sua clínica no Google todos os dias.', button: 'Explorar o Proova AI' },
  },
];

export const DEFAULT_TEMPLATE_ID = 'guia';
export const templateById = (id: string | undefined | null) => BLOG_TEMPLATES.find((t) => t.id === id) ?? BLOG_TEMPLATES[0];
