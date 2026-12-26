import test from "node:test";
import assert from "node:assert/strict";
import { qrGrowth } from "../qr-growth";
import { billingIndex, type Payment } from "../billing";

test("gerador separa atividade, cadastros e primeira venda sem duplicar renovações", () => {
  const user = {
    createdAt: "2025-01-04",
    attribution: {
      source: "google",
      qr: { generated: true, downloaded: true, downloadDay: "2025-01-02" },
    },
  };
  const e = {
    externalId: "a",
    eventType: "purchase_approved",
    outcome: "activated",
    reason: "starter",
    amount: 19.99,
    createdAt: "2025-01-05",
  };
  const history: Payment[] = [
    { ...e, amount: 50, createdAt: "2025-01-06" },
    e,
    e,
    { ...e, externalId: "b", eventType: "subscription_renewed" },
    { ...e, externalId: "b", outcome: "pending_claim" },
    { ...e, externalId: "c", outcome: "claimed" },
  ];
  const result = qrGrowth(
    [
      { id: "2025-01-02", ev: { qr_download: { total: 3, uniq: 2 } } },
      { id: "2024-12-01", ev: { qr_download: { total: 8 } } },
    ],
    [
      { ...user, id: "a" },
      { ...user, id: "b" },
      {
        ...user,
        id: "c",
        attribution: { qr: { downloaded: true, downloadDay: "2024-12-31" } },
      },
      { id: "d", createdAt: user.createdAt },
    ],
    history,
    billingIndex([], history).charge,
    "2025-01-01",
    (v) => new Date(v),
  );
  assert.equal(result.activity.find((d) => d.key === "qr_download")?.total, 3);
  assert.equal(result.accounts.length, 3);
  assert.equal(result.buyers, 2);
  assert.equal(result.afterDownload, 1);
  assert.equal(result.gross, 39.98);
  assert.equal(result.plans.get("starter"), 2);
});
