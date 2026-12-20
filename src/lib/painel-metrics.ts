/**
 * Métricas do dashboard (Visão geral). Funções puras, sem Firestore: recebem as listas já lidas.
 * MRR = soma do preço de tabela dos planos ativos (Premium e PRO), sem descontar cupons.
 */

export const PRICE = { free: 0, premium: 59.9, pro: 119.99 } as const;

export type Tier = 'free' | 'trial' | 'premium' | 'pro';

/** Plano "pago" vem de gold/enterprise. Teste (trial) é contado à parte e não entra no MRR. */
export function tierOf(membershipStatus?: string | null): Tier {
  if (membershipStatus === 'enterprise') return 'pro';
  if (membershipStatus === 'gold') return 'premium';
  if (membershipStatus === 'trial') return 'trial';
  return 'free';
}

export function toDate(t: any): Date | null {
  if (!t) return null;
  if (typeof t.toDate === 'function') return t.toDate();
  if (typeof t.seconds === 'number') return new Date(t.seconds * 1000);
  const d = new Date(t);
  return isNaN(d.getTime()) ? null : d;
}

const startOfDay = (d: Date) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

export type UserLike = { membershipStatus?: string; createdAt?: any; planActivatedAt?: any };
export type EventLike = { createdAt?: any; outcome?: string };
export type RefundLike = { createdAt?: any; status?: string };

export type Point = { label: string; value: number };

export type Dashboard = {
  totalUsers: number;
  newUsers: number;
  paying: number;
  premium: number;
  pro: number;
  trial: number;
  free: number;
  mrr: number;
  arr: number;
  /** MRR médio por assinante pagante */
  arpu: number;
  /** assinantes pagantes ÷ usuários (0 a 1) */
  conversion: number;
  signups: Point[];
  usersCumulative: Point[];
  mrrSeries: Point[];
  activations: number;
  paymentOutcomes: { outcome: string; n: number }[];
  refundsInPeriod: number;
  refundsPending: number;
  /** pedidos de reembolso ÷ ativações de plano no período; null se não houve ativações */
  refundRate: number | null;
  /** pedidos de reembolso por dia (períodos de até 14 dias) ou por semana */
  refundsSeries: Point[];
  refundsBucket: 'dia' | 'semana';
};

const ACTIVATION_OUTCOMES = ['activated', 'claimed'];

export function computeDashboard(users: UserLike[], events: EventLike[], refunds: RefundLike[], days: number, now: Date = new Date()): Dashboard {
  const today = startOfDay(now);
  const first = addDays(today, -(days - 1));
  const dayList = Array.from({ length: days }, (_, i) => addDays(first, i));
  const label = (d: Date) => d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });

  const rows = users.map((u) => ({ tier: tierOf(u.membershipStatus), created: toDate(u.createdAt), activated: toDate(u.planActivatedAt) }));
  const count = (t: Tier) => rows.filter((r) => r.tier === t).length;
  const premium = count('premium');
  const pro = count('pro');
  const paying = premium + pro;
  const mrr = premium * PRICE.premium + pro * PRICE.pro;

  const createdBefore = (d: Date) => rows.filter((r) => r.created && r.created < d).length;
  const signups = dayList.map((d) => {
    const next = addDays(d, 1);
    return { label: label(d), value: rows.filter((r) => r.created && r.created >= d && r.created < next).length };
  });
  let running = createdBefore(first);
  const usersCumulative = signups.map((p) => ({ label: p.label, value: (running += p.value) }));

  // MRR ao longo do tempo: assinantes ATUAIS somados pela data em que o plano foi ativado.
  // Não enxerga quem já cancelou; sem data de ativação usa a de cadastro.
  const payingRows = rows.filter((r) => r.tier === 'premium' || r.tier === 'pro');
  const activatedAt = (r: (typeof rows)[number]) => r.activated || r.created || new Date(0);
  const mrrSeries = dayList.map((d) => {
    const end = addDays(d, 1);
    return { label: label(d), value: Math.round(payingRows.filter((r) => activatedAt(r) < end).reduce((s, r) => s + PRICE[r.tier as 'premium' | 'pro'], 0) * 100) / 100 };
  });

  const inWindow = (t: any) => { const d = toDate(t); return !!d && d >= first && d < addDays(today, 1); };
  const windowEvents = events.filter((e) => inWindow(e.createdAt));
  const outcomeMap = new Map<string, number>();
  windowEvents.forEach((e) => outcomeMap.set(e.outcome || 'sem_resultado', (outcomeMap.get(e.outcome || 'sem_resultado') || 0) + 1));
  const paymentOutcomes = [...outcomeMap.entries()].map(([outcome, n]) => ({ outcome, n })).sort((a, b) => b.n - a.n);
  const activations = windowEvents.filter((e) => e.outcome && ACTIVATION_OUTCOMES.includes(e.outcome)).length;

  const windowRefunds = refunds.filter((r) => inWindow(r.createdAt));
  const bucket = days <= 14 ? 1 : 7;
  const buckets = Math.max(1, Math.ceil(days / bucket));
  const refundsSeries = Array.from({ length: buckets }, (_, i) => {
    const start = addDays(first, i * bucket);
    const end = addDays(start, bucket);
    return { label: label(start), value: windowRefunds.filter((r) => { const d = toDate(r.createdAt)!; return d >= start && d < end; }).length };
  });

  return {
    totalUsers: rows.length,
    newUsers: signups.reduce((s, p) => s + p.value, 0),
    paying, premium, pro, trial: count('trial'), free: count('free'),
    mrr: Math.round(mrr * 100) / 100,
    arr: Math.round(mrr * 12 * 100) / 100,
    arpu: paying ? Math.round((mrr / paying) * 100) / 100 : 0,
    conversion: rows.length ? paying / rows.length : 0,
    signups, usersCumulative, mrrSeries,
    activations, paymentOutcomes,
    refundsInPeriod: windowRefunds.length,
    refundsPending: refunds.filter((r) => r.status === 'pending').length,
    refundRate: activations ? windowRefunds.length / activations : null,
    refundsSeries,
    refundsBucket: bucket === 1 ? 'dia' : 'semana',
  };
}
