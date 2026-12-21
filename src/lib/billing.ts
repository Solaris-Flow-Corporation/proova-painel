export const LAUNCH_CENTS = { starter: 1999, gold: 4949, enterprise: 49499 };
export type Plan = keyof typeof LAUNCH_CENTS;
export const labels = { starter: 'Starter', gold: 'Mensal', enterprise: 'Anual' };
export function paidPlan(value?: string): Plan | null {
  return value === 'starter' || value === 'gold' || value === 'enterprise' ? value : null;
}

type Member = { plan: Plan; active: boolean; subscription?: string; order?: string; uid?: string; email?: string };
export type Payment = {
  id?: string; externalId?: string; outcome?: string; createdAt?: any; eventType?: string; status?: string; reason?: string;
  amount?: unknown; amountCents?: number; productName?: string;
  payload?: { data?: { id?: string; refId?: string; status?: string; subscription?: { id?: string };
    currency?: string; amount?: unknown; amountCents?: number; offer?: { name?: string; currency?: string }; product?: { name?: string } } };
};
export type Subscriber = { id?: string; membershipStatus?: string; caktoSubscriptionId?: string;
  email?: string; billingEmail?: string; planActivatedAt?: any };
export type Charge = { cents: number | null; launch: boolean; plan: Plan | null; refunded?: boolean };

// Uma cobrança de valor zero pode ser válida. Só o reembolso confirmado exclui o plano.
export function distributionPlan(status?: string, charge?: Charge | null) {
  if (charge?.refunded) return null;
  return paidPlan(status) ?? 'free' as const;
}

// O webhook preserva data.amount na moeda do produto, já com desconto.
// Campos legados e tabela da campanha só se aplicam quando a cobrança não veio no payload.
function amount(e: Payment, fallback: number | null = null) {
  const data = e.payload?.data;
  const currency = data?.currency ?? data?.offer?.currency;
  if (currency != null && currency !== 'BRL') return null;
  const hasAmount = data && 'amount' in data;
  if (!hasAmount) {
    const cents = data?.amountCents ?? e.amountCents;
    if (cents != null) return Number.isSafeInteger(cents) && cents >= 0 ? cents : null;
    if (e.amount === undefined) return fallback;
  }
  const charged = hasAmount ? data.amount : e.amount;
  if (typeof charged !== 'number' && typeof charged !== 'string') return null;
  const raw = String(charged).trim().replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(raw)) return null;
  const value = Math.round(Number(raw) * 100);
  return Number.isSafeInteger(value) ? value : null;
}

function eventPlan(e: Payment) {
  const plan = paidPlan(e.reason);
  if (plan) return plan;
  const data = e.payload?.data;
  const name = [data?.offer?.name, data?.product?.name, e.productName].join(' ');
  if (/\b(starter|inicial)\b/i.test(name)) return 'starter';
  if (/\b(anual|annual|yearly|enterprise)\b/i.test(name)) return 'enterprise';
  if (/\b(mensal|monthly|gold|premium)\b/i.test(name)) return 'gold';
  return null;
}

const order = (e: Payment) => String(e.payload?.data?.id || e.payload?.data?.refId || '');
const subscription = (e: Payment) => String(e.payload?.data?.subscription?.id || '');
const time = (t: any) => t?.toMillis?.() ?? (t?.seconds != null ? t.seconds * 1000 : new Date(t).getTime() || 0);
export function sale(e: Payment) {
  return ['activated', 'claimed', 'pending_claim'].includes(e.outcome || '') &&
    (!e.eventType || ['purchase_approved', 'subscription_renewed'].includes(e.eventType));
}

export function billingIndex(members: Member[], events: Payment[]) {
  const orders = new Map<string, Member>(), subs = new Map<string, Member>();
  for (const m of members) {
    if (!paidPlan(m.plan)) continue;
    if (m.order) orders.set(m.order, m);
    if (m.subscription) subs.set(m.subscription, m);
  }
  const member = (e: Payment) => orders.get(order(e)) ?? subs.get(subscription(e));
  function charge(e: Payment): Charge {
    // Uma venda histórica continua promocional mesmo após cancelamento.
    const m = member(e);
    return m ? { plan: m.plan, cents: amount(e, LAUNCH_CENTS[m.plan]), launch: true }
      : { plan: eventPlan(e), cents: amount(e), launch: false };
  }

  const refunds = refundIndex(events);
  const byUser = new Map<string, Payment[]>();
  const lastDeactivation = new Map<string, Payment>();
  for (const e of events) {
    if (!e.externalId || e.externalId === 'unknown') continue;
    if (e.outcome === 'deactivated') {
      const previous = lastDeactivation.get(e.externalId);
      if (!previous || time(e.createdAt) > time(previous.createdAt)) lastDeactivation.set(e.externalId, e);
    }
    if (!sale(e) || e.outcome === 'pending_claim') continue;
    const list = byUser.get(e.externalId) ?? [];
    list.push(e);
    byUser.set(e.externalId, list);
  }
  for (const list of byUser.values()) list.sort((a, b) => time(b.createdAt) - time(a.createdAt));

  async function current(user: Subscriber): Promise<Charge | null> {
    const plan = paidPlan(user.membershipStatus);
    if (!plan && user.membershipStatus !== 'expired') return null;
    const sub = String(user.caktoSubscriptionId || '');
    const matching = byUser.get(user.id || '')?.find(e => {
      if (sub && subscription(e) && subscription(e) !== sub) return false;
      const detected = member(e)?.plan ?? eventPlan(e);
      if (plan && detected && detected !== plan) return false;
      // O resgate posterior pode ativar uma compra mais antiga.
      return e.outcome === 'claimed' || time(e.createdAt) >= time(user.planActivatedAt) - 60000;
    });
    // Verifique após selecionar a cobrança atual para não reativar uma venda anterior.
    if (matching && refunds.has(matching)) {
      return { plan, launch: !!member(matching), cents: 0, refunded: true };
    }
    if (!plan) {
      // O webhook pode ter expirado o plano sem que a venda original esteja no histórico.
      const last = lastDeactivation.get(user.id || '');
      if (!matching && last && refunded(last) && time(last.createdAt) >= time(user.planActivatedAt) &&
          (!sub || !subscription(last) || subscription(last) === sub)) {
        return { plan: null, launch: !!member(last), cents: 0, refunded: true };
      }
      return null;
    }
    let m = subs.get(sub) ?? (matching && member(matching));
    if (!m && members.length) {
      // founders_v1 armazena hashes, inclusive nas compras resgatadas posteriormente.
      const candidates = members.filter(x => x.active && x.plan === plan && (!sub || !x.subscription || x.subscription === sub));
      if (candidates.length) {
        const [uid, email, billing] = await Promise.all([digest(user.id), digest(user.email?.trim().toLowerCase()), digest(user.billingEmail?.trim().toLowerCase())]);
        m = candidates.find(x => (uid && x.uid === uid) || (!x.uid && x.email && (x.email === email || x.email === billing)));
      }
    }
    if (m?.active && m.plan === plan) {
      if (!matching && m.order && refunds.hasOrder(m.order)) {
        return { plan, launch: true, cents: 0, refunded: true };
      }
      const cents = matching ? amount(matching, LAUNCH_CENTS[plan]) : LAUNCH_CENTS[plan];
      return { plan, launch: true, cents };
    }
    return { plan, launch: false, cents: matching && !member(matching) ? amount(matching) : null };
  }
  return { charge, current };
}

async function digest(value?: string) {
  if (!value) return '';
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('');
}

function refunded(e: Payment) {
  return e.eventType === 'refund' || e.status === 'refund' ||
    e.status === 'refunded' || e.payload?.data?.status === 'refunded';
}

export function refundIndex(events: Payment[]) {
  // O estorno pode chegar antes da venda na consulta. Cada renovação tem seu próprio pedido.
  const refundedIds = new Set<string>();
  const refundedRefs = new Set<string>();
  for (const e of events) {
    if (!refunded(e)) continue;
    const data = e.payload?.data;
    if (data?.id) refundedIds.add(data.id);
    if (data?.refId) refundedRefs.add(data.refId);
  }

  return {
    has(e: Payment) {
      const data = e.payload?.data;
      return refunded(e) || refundedIds.has(data?.id ?? '') || refundedRefs.has(data?.refId ?? '');
    },
    hasOrder(id: string) {
      return refundedIds.has(id) || refundedRefs.has(id);
    },
  };
}

export function totals(events: Payment[], charge: (e: Payment) => Charge) {
  const refunds = refundIndex(events);
  const seen = new Set<string>();
  let launch = 0, regular = 0, missing = 0;
  for (const e of events) {
    if (!sale(e) || refunds.has(e)) continue;
    const id = order(e);
    if (id && seen.has(id)) continue;
    if (id) seen.add(id);
    const item = charge(e);
    if (item.cents === null) missing++;
    else if (item.launch) launch += item.cents;
    else regular += item.cents;
  }
  return { launch: launch / 100, regular: regular / 100, missing, gross: (launch + regular) / 100 };
}

export function monthly(c?: Charge | null) {
  return (c?.cents ?? 0) / (c?.plan === 'enterprise' ? 1200 : 100);
}
