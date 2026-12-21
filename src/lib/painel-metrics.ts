import { distributionPlan, monthly, paidPlan, refundIndex, type Charge, type Payment, type Plan } from './billing';

export type Tier = 'free' | 'trial' | Plan;

export function tierOf(status?: string | null, charge?: Charge | null): Tier | null {
  return status === 'trial' ? 'trial' : distributionPlan(status ?? undefined, charge);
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

export type UserLike = { charge?: Charge | null; membershipStatus?: string; createdAt?: any; planActivatedAt?: any };
export type EventLike = Payment;
export type RefundLike = { createdAt?: any; status?: string };

export type Point = { label: string; value: number };

export type Dashboard = {
  totalUsers: number;
  distributionTotal: number;
  newUsers: number;
  paying: number;
  starter: number;
  gold: number;
  enterprise: number;
  missing: number;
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
  churn: ReturnType<typeof cancellationChurn>;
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

// Reconstitui a base paga da Cakto antes do primeiro dia, inclusive planos anuais.
// Cada cliente da base entra no numerador uma única vez, mesmo após reativação.
function cancellationChurn(history: EventLike[], days: Date[], now: Date, label: (date: Date) => string) {
  const active = new Set<string>();
  const cancelled = new Set<string>();
  const events = history.flatMap(event => {
    const uid = event.externalId;
    const date = toDate(event.createdAt);
    if (!date || date > now) return [];
    return [{ uid, date, event }];
  }).sort((a, b) => a.date.getTime() - b.date.getTime());

  // O reembolso do mesmo pedido pode chegar depois do cancelamento ou sem UID.
  const refunds = refundIndex(events.map(({ event }) => event));
  let cursor = 0;
  function advance(end: Date, initial?: Set<string>) {
    while (cursor < events.length && events[cursor].date < end) {
      const { uid, event } = events[cursor++];
      if (!uid || uid === 'unknown') continue;
      if (event.outcome && ACTIVATION_OUTCOMES.includes(event.outcome)) active.add(uid);
      if (event.outcome === 'deactivated') {
        const wasActive = active.delete(uid);
        if (wasActive && event.eventType === 'subscription_canceled' && initial?.has(uid) && !refunds.has(event)) {
          cancelled.add(uid);
        }
      }
    }
  }

  advance(days[0]);
  const initial = new Set(active);
  const series = initial.size ? days.map(day => {
    advance(addDays(day, 1), initial);
    return { label: label(day), value: cancelled.size / initial.size };
  }) : [];
  return {
    initial: initial.size, cancelled: cancelled.size,
    rate: initial.size ? cancelled.size / initial.size : null, series,
  };
}

export function computeDashboard(users: UserLike[], events: EventLike[], refunds: RefundLike[], days: number, now: Date = new Date(), history: EventLike[] = events): Dashboard {
  const today = startOfDay(now);
  const first = addDays(today, -(days - 1));
  const dayList = Array.from({ length: days }, (_, i) => addDays(first, i));
  const label = (d: Date) => d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });

  const rows = users.map((u) => ({ charge: u.charge, tier: tierOf(u.membershipStatus, u.charge), created: toDate(u.createdAt), activated: toDate(u.planActivatedAt) }));
  const count = (t: Tier) => rows.filter((r) => r.tier === t).length;
  const starter = count('starter'), gold = count('gold'), enterprise = count('enterprise');
  const payingRows = rows.filter(r => r.tier && paidPlan(r.tier));
  const paying = payingRows.length;
  const missing = payingRows.filter(r => r.charge?.cents == null).length;
  const mrr = payingRows.reduce((sum, r) => sum + monthly(r.charge), 0);

  const createdBefore = (d: Date) => rows.filter((r) => r.created && r.created < d).length;
  const signups = dayList.map((d) => {
    const next = addDays(d, 1);
    return { label: label(d), value: rows.filter((r) => r.created && r.created >= d && r.created < next).length };
  });
  let running = createdBefore(first);
  const usersCumulative = signups.map((p) => ({ label: p.label, value: (running += p.value) }));

  // MRR ao longo do tempo: assinantes ATUAIS somados pela data em que o plano foi ativado.
  // Não enxerga quem já cancelou; sem data de ativação usa a de cadastro.
  const activatedAt = (r: (typeof rows)[number]) => r.activated || r.created || new Date(0);
  const mrrSeries = dayList.map((d) => {
    const end = addDays(d, 1);
    return { label: label(d), value: Math.round(payingRows.filter((r) => activatedAt(r) < end).reduce((s, r) => s + monthly(r.charge), 0) * 100) / 100 };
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
    churn: cancellationChurn(history, dayList, now, label),
    totalUsers: rows.length,
    distributionTotal: rows.filter(r => r.tier !== null).length,
    newUsers: signups.reduce((s, p) => s + p.value, 0),
    paying, starter, gold, enterprise, missing, trial: count('trial'), free: count('free'),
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
