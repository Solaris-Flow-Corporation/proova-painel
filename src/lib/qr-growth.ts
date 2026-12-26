import { sale, type Payment, type Charge } from "./billing";
import { acquisition } from "./acquisition";

const events = {
  qr_view: "Visitas",
  qr_search: "Buscas",
  qr_generate: "Códigos gerados",
  qr_download: "Cliques em baixar",
  qr_copy: "Links copiados",
  qr_plans: "Cliques em conhecer ou ver planos",
  qr_checkout: "Inícios de checkout",
};

type Daily = {
  id: string;
  ev?: Record<string, { uniq?: number; total?: number }>;
};
type Account = {
  id: string;
  attribution?: unknown;
  createdAt?: unknown;
  name?: string;
  companyName?: string;
};

export function qrGrowth(
  docs: Daily[],
  users: Account[],
  history: Payment[],
  charge: (e: Payment) => Charge,
  from: string,
  date: (v: any) => Date | null,
) {
  const day = (d: Date) =>
    d.toLocaleDateString("en-CA", { timeZone: "America/Fortaleza" });
  const daily = docs.filter((d) => d.id >= from);
  const activity = Object.entries(events).map(([key, label]) => ({
    key,
    label,
    total: daily.reduce((n, d) => n + (d.ev?.[key]?.total || 0), 0),
    uniq: daily.reduce((n, d) => n + (d.ev?.[key]?.uniq || 0), 0),
  }));
  const first = new Map<string, Payment>();
  for (const e of history) {
    if (
      !e.externalId ||
      e.externalId === "unknown" ||
      !sale(e) ||
      e.outcome === "pending_claim" ||
      e.eventType !== "purchase_approved"
    )
      continue;
    const prev = first.get(e.externalId);
    if (
      !prev ||
      (date(e.createdAt)?.getTime() ?? Infinity) <
        (date(prev.createdAt)?.getTime() ?? Infinity)
    )
      first.set(e.externalId, e);
  }
  const today = day(new Date());
  const accounts = users
    .flatMap((u) => {
      const a = acquisition(u.attribution);
      const created = date(u.createdAt);
      if (!a.qr || !created || day(created) < from) return [];
      const purchase = first.get(u.id);
      return [
        {
          id: u.id,
          attribution: u.attribution,
          name: u.name || u.companyName || "Sem nome",
          created,
          channel: a.label,
          downloaded:
            a.qr.downloaded &&
            !!a.qr.downloadDay &&
            a.qr.downloadDay >= from &&
            a.qr.downloadDay <= today,
          purchase: purchase ? charge(purchase) : null,
        },
      ];
    })
    .sort((a, b) => b.created.getTime() - a.created.getTime());
  const buyers = accounts.filter((a) => a.purchase);
  const plans = new Map<string, number>();
  for (const buyer of buyers) {
    const plan = buyer.purchase?.plan || "unknown";
    plans.set(plan, (plans.get(plan) || 0) + 1);
  }
  return {
    activity,
    accounts,
    plans,
    buyers: buyers.length,
    afterDownload: buyers.filter((a) => a.downloaded).length,
    gross: buyers.reduce((n, a) => n + (a.purchase?.cents ?? 0), 0) / 100,
    missing: buyers.filter((a) => a.purchase?.cents == null).length,
  };
}
