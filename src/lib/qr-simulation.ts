import {
  billingIndex,
  totals,
  LAUNCH_CENTS,
  type Payment,
  type Plan,
} from "./billing";
import { qrGrowth } from "./qr-growth";

export const regular = { starter: 2499, gold: 8999, enterprise: 89999 };
export const actions = {
  purchase_approved: "Aprovar pagamento",
  subscription_renewed: "Renovar",
  subscription_canceled: "Cancelar assinatura",
  refund: "Reembolsar última cobrança",
};
export type Action = keyof typeof actions;
const states = {
  pending: ["purchase_approved"],
  active: ["subscription_renewed", "subscription_canceled", "refund"],
  canceled: ["refund"],
  refunded: [],
} as const;

// Recebe somente dados de origem. Identificadores e cobranças são sempre fictícios.
export function simulate(
  attribution: unknown,
  plan: Plan,
  founder: boolean,
  steps: Action[],
) {
  const cents = (founder ? LAUNCH_CENTS : regular)[plan];
  const events: Payment[] = [];
  let status: keyof typeof states = "pending";
  let order = 0;
  for (const eventType of steps) {
    const allowed: readonly Action[] = states[status];
    if (!allowed.includes(eventType)) throw Error("Transição inválida");
    const paid =
      eventType === "purchase_approved" || eventType === "subscription_renewed";
    if (paid) order++;
    status = paid ? "active" : eventType === "refund" ? "refunded" : "canceled";
    events.push({
      eventType,
      externalId: "sim-user",
      outcome: paid ? "activated" : "deactivated",
      reason: plan,
      createdAt: events.length + 1,
      payload: {
        data: { id: "sim-" + order, amountCents: cents, currency: "BRL" },
      },
    });
  }
  const { charge } = billingIndex([], events);
  const metrics = qrGrowth(
    [],
    [{ id: "sim-user", createdAt: 1, attribution }],
    events,
    charge,
    "",
    (t) => new Date(t),
  );
  const allowed: readonly Action[] = states[status];
  return {
    status,
    allowed,
    cents,
    metrics,
    events,
    balance: totals(events, charge).gross,
  };
}
