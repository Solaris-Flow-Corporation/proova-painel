import { CreditCard, Headphones, LayoutDashboard, Megaphone, MessageCircle, PenSquare, RotateCcw, TrendingUp, Users, type LucideIcon } from 'lucide-react';

export type NavKey = 'home' | 'growth' | 'usuarios' | 'pagamentos' | 'reembolsos' | 'support' | 'contatos' | 'advanced' | 'blog';

export type NavItem = {
  key: NavKey;
  label: string;
  description: string;
  icon: LucideIcon;
  href: string;
  /** ativo também nas subpáginas (ex.: /blog/novo, /support/[userId]) */
  prefix?: boolean;
};

/** Mapa único do painel: o menu lateral e a Visão geral leem daqui. */
export const NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: 'Painel',
    items: [
      { key: 'home', label: 'Visão geral', description: 'Atalhos para todas as áreas', icon: LayoutDashboard, href: '/' },
      { key: 'growth', label: 'Growth & MRR', description: 'Crescimento e receita recorrente', icon: TrendingUp, href: '/growth' },
      { key: 'usuarios', label: 'Usuários', description: 'Leads, planos e andamento do setup', icon: Users, href: '/usuarios' },
    ],
  },
  {
    title: 'Financeiro',
    items: [
      { key: 'pagamentos', label: 'Pagamentos', description: 'Últimos eventos de pagamento recebidos', icon: CreditCard, href: '/pagamentos' },
      { key: 'reembolsos', label: 'Reembolsos', description: 'Pedidos de reembolso e situação', icon: RotateCcw, href: '/reembolsos' },
    ],
  },
  {
    title: 'Atendimento',
    items: [
      { key: 'support', label: 'Fila de suporte', description: 'Responder chamados abertos', icon: Headphones, href: '/support', prefix: true },
      { key: 'contatos', label: 'Boas-vindas (WhatsApp)', description: 'Acompanhar novos contatos', icon: MessageCircle, href: '/contatos' },
      { key: 'advanced', label: 'Avisos globais', description: 'Enviar mensagens no Dash', icon: Megaphone, href: '/advanced' },
    ],
  },
  {
    title: 'Conteúdo',
    items: [
      { key: 'blog', label: 'Blog', description: 'Escrever e publicar artigos', icon: PenSquare, href: '/blog', prefix: true },
    ],
  },
];
