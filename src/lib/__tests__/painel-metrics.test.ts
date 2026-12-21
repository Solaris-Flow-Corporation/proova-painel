import test from 'node:test';
import assert from 'node:assert/strict';
import { computeDashboard, tierOf, toDate } from '../painel-metrics';

const NOW = new Date(2026, 11, 20, 15, 0, 0); // 20/12/2026
const ago = (n: number, h = 12) => { const d = new Date(2026, 11, 20 - n, h, 0, 0); return d; };

test('tierOf separa pago, teste e sem plano', () => {
  assert.equal(tierOf('enterprise'), 'enterprise');
  assert.equal(tierOf('gold'), 'gold');
  assert.equal(tierOf('trial'), 'trial');
  for (const s of ['base', 'expired', undefined, null, '']) assert.equal(tierOf(s as any), 'free');
});

test('toDate aceita Timestamp, {seconds}, Date e texto', () => {
  const d = new Date(2026, 0, 5);
  assert.equal(toDate({ toDate: () => d })!.getTime(), d.getTime());
  assert.equal(toDate({ seconds: d.getTime() / 1000 })!.getTime(), d.getTime());
  assert.equal(toDate(d)!.getTime(), d.getTime());
  assert.equal(toDate('lixo'), null);
  assert.equal(toDate(null), null);
});

test('MRR e ARR usam só planos pagos; teste não entra', () => {
  const users = [
    { membershipStatus: 'gold', charge: { plan: 'gold' as const, launch: false, cents: 8999 }, createdAt: ago(5) },
    { membershipStatus: 'gold', charge: { plan: 'gold' as const, launch: false, cents: 8999 }, createdAt: ago(5) },
    { membershipStatus: 'enterprise', charge: { plan: 'enterprise' as const, launch: false, cents: 89999 }, createdAt: ago(5) },
    { membershipStatus: 'trial', createdAt: ago(2) },
    { membershipStatus: 'base', createdAt: ago(1) },
  ];
  const d = computeDashboard(users, [], [], 30, NOW);
  assert.equal(d.gold, 2); assert.equal(d.enterprise, 1); assert.equal(d.trial, 1); assert.equal(d.free, 1);
  assert.equal(d.paying, 3);
  assert.equal(d.mrr, Math.round((2 * 89.99 + (899.99 / 12)) * 100) / 100);
  assert.equal(d.arr, 3059.75);
  assert.equal(d.arpu, 84.99);
  assert.equal(d.conversion, 3 / 5);
});

test('sem usuários nada divide por zero', () => {
  const d = computeDashboard([], [], [], 7, NOW);
  assert.equal(d.mrr, 0); assert.equal(d.arpu, 0); assert.equal(d.conversion, 0);
  assert.equal(d.refundRate, null);
  assert.equal(d.signups.length, 7);
});

test('cadastros por dia e usuários acumulados', () => {
  const users = [
    { createdAt: ago(40) }, // antes da janela de 7 dias
    { createdAt: ago(3) }, { createdAt: ago(3, 20) },
    { createdAt: ago(0) },
  ];
  const d = computeDashboard(users, [], [], 7, NOW);
  assert.deepEqual(d.signups.map((p) => p.value), [0, 0, 0, 2, 0, 0, 1]);
  assert.deepEqual(d.usersCumulative.map((p) => p.value), [1, 1, 1, 3, 3, 3, 4]);
  assert.equal(d.newUsers, 3);
});

test('série de MRR soma assinantes pela data de ativação', () => {
  const users = [
    { membershipStatus: 'gold', charge: { plan: 'gold' as const, launch: false, cents: 8999 }, createdAt: ago(20), planActivatedAt: ago(4) },
    { membershipStatus: 'enterprise', charge: { plan: 'enterprise' as const, launch: false, cents: 89999 }, createdAt: ago(20), planActivatedAt: ago(1) },
  ];
  const d = computeDashboard(users, [], [], 7, NOW);
  const v = d.mrrSeries.map((p) => p.value);
  assert.equal(v[0], 0);
  assert.equal(v[2], 89.99); // 4 dias atrás
  assert.equal(v[6], Math.round((89.99 + (899.99 / 12)) * 100) / 100);
});

test('taxa de reembolso = pedidos ÷ ativações do período', () => {
  const events = [
    { createdAt: ago(2), outcome: 'activated' },
    { createdAt: ago(3), outcome: 'activated' },
    { createdAt: ago(4), outcome: 'claimed' },
    { createdAt: ago(5), outcome: 'activated' },
    { createdAt: ago(1), outcome: 'unmatched' },
    { createdAt: ago(60), outcome: 'activated' }, // fora do período
  ];
  const refunds = [
    { createdAt: ago(2), status: 'pending' },
    { createdAt: ago(40), status: 'resolved' }, // fora do período
  ];
  const d = computeDashboard([], events, refunds, 30, NOW);
  assert.equal(d.activations, 4);
  assert.equal(d.refundsInPeriod, 1);
  assert.equal(d.refundRate, 1 / 4);
  assert.equal(d.refundsPending, 1);
  assert.equal(d.paymentOutcomes[0].outcome, 'activated');
  assert.equal(d.paymentOutcomes.find((o) => o.outcome === 'unmatched')!.n, 1);
});

test('reembolsos por semana (30 dias) e por dia (7 dias) somam o total do período', () => {
  const refunds = [{ createdAt: ago(1) }, { createdAt: ago(2) }, { createdAt: ago(10) }, { createdAt: ago(25) }];
  const d = computeDashboard([], [], refunds, 30, NOW);
  assert.equal(d.refundsSeries.reduce((s, p) => s + p.value, 0), 4);
  assert.equal(d.refundsSeries.length, 5);
  assert.equal(d.refundsBucket, 'semana');
  const w = computeDashboard([], [], refunds, 7, NOW);
  assert.equal(w.refundsBucket, 'dia');
  assert.equal(w.refundsSeries.length, 7);
  assert.equal(w.refundsSeries.reduce((s, p) => s + p.value, 0), 2);
});

test('churn acumula cancelamentos únicos da base inicial, inclusive com histórico anterior aos 90 dias', () => {
  const history = [
    { externalId: 'a', outcome: 'activated', createdAt: ago(200) },
    { externalId: 'a', outcome: 'activated', eventType: 'subscription_renewed', createdAt: ago(10) },
    { externalId: 'b', outcome: 'claimed', createdAt: ago(8) },
    { externalId: 'c', outcome: 'activated', createdAt: ago(20) },
    { externalId: 'c', outcome: 'deactivated', eventType: 'subscription_canceled', createdAt: ago(9) },
    { externalId: 'unknown', outcome: 'activated', createdAt: ago(12) },
    { externalId: 'novo', outcome: 'activated', createdAt: ago(6, 0) },
    { externalId: 'novo', outcome: 'deactivated', eventType: 'subscription_canceled', createdAt: ago(5) },
    { externalId: 'a', outcome: 'deactivated', eventType: 'subscription_canceled', createdAt: ago(4) },
    { externalId: 'a', outcome: 'activated', createdAt: ago(3) },
    { externalId: 'a', outcome: 'deactivated', eventType: 'subscription_canceled', createdAt: ago(2) },
    { externalId: 'b', outcome: 'deactivated', eventType: 'subscription_canceled', createdAt: ago(0, 17) },
  ];
  const { churn } = computeDashboard([], [], [], 7, NOW, history.reverse());
  assert.equal(churn.initial, 2);
  assert.equal(churn.cancelled, 1);
  assert.equal(churn.rate, 0.5);
  assert.deepEqual(churn.series.map(p => p.value), [0, 0, .5, .5, .5, .5, .5]);
});

test('reembolsos, contestações e cancelamentos ignorados não viram churn', () => {
  const events = ['refund', 'chargeback', 'subscription_canceled'].flatMap((eventType, i) => [
    { externalId: String(i), outcome: 'activated', createdAt: ago(31) },
    { externalId: String(i), outcome: i === 2 ? 'ignored' : 'deactivated', eventType, createdAt: ago(2) },
  ]);
  assert.equal(computeDashboard([], events, [], 30, NOW).churn.rate, 0);
  assert.deepEqual(computeDashboard([], events, [], 90, NOW).churn,
    { initial: 0, cancelled: 0, rate: null, series: [] });
});

test('churn exclui cancelamentos associados a reembolsos, em qualquer ordem de chegada', () => {
  const history = ['antes', 'depois', 'status', 'normal'].flatMap(externalId => [
    { externalId, outcome: 'activated', createdAt: ago(40) },
    { externalId, outcome: 'deactivated', eventType: 'subscription_canceled', createdAt: ago(4),
      payload: { data: { id: externalId, refId: 'ref-' + externalId,
        status: externalId === 'status' ? 'refunded' : 'canceled' } } },
  ]);
  const { churn } = computeDashboard([], [], [], 7, NOW, [
    ...history,
    { externalId: 'antes', outcome: 'deactivated', eventType: 'refund', createdAt: ago(5),
      payload: { data: { id: 'antes' } } },
    { externalId: 'depois', outcome: 'ignored', eventType: 'refund', createdAt: ago(1),
      payload: { data: { refId: 'ref-depois' } } },
    { externalId: 'normal', outcome: 'ignored', eventType: 'refund', createdAt: ago(2),
      payload: { data: { id: 'outra-compra' } } },
  ]);
  assert.deepEqual([churn.initial, churn.cancelled, churn.rate], [4, 1, .25]);
  assert.deepEqual(churn.series.map(p => p.value), [0, 0, .25, .25, .25, .25, .25]);
});
