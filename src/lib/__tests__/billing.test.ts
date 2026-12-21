import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { billingIndex, monthly, totals } from '../billing';
import { computeDashboard } from '../painel-metrics';
import { ppPlanOf } from '../pp-plans';

const orders = (['starter', 'gold', 'enterprise'] as const).map(plan => ({
  plan, active: true, order: 'order-' + plan, subscription: 'sub-' + plan,
}));
const events = orders.map(m => ({
  outcome: 'activated', eventType: 'purchase_approved', externalId: m.plan,
  payload: { data: { id: m.order, subscription: { id: m.subscription } } },
}));
const normal = { externalId: 'customer', eventType: 'purchase_approved', outcome: 'claimed',
  createdAt: new Date('2026-05-01'), payload: { data: { id: 'normal', amount: '74.50' } } };

test('lançamento separa venda anual integral, MRR e ARR', async () => {
  const index = billingIndex(orders, events);
  const users = await Promise.all(orders.map(async m => {
    const user = { id: m.plan, membershipStatus: m.plan, caktoSubscriptionId: m.subscription };
    return { ...user, charge: await index.current(user) };
  }));
  const d = computeDashboard(users, events, [], 7);
  assert.deepEqual(users.map(u => u.charge?.cents), [1999, 4949, 49499]);
  assert.deepEqual([d.starter, d.gold, d.enterprise, d.paying], [1, 1, 1, 3]);
  assert.equal(d.mrr, 110.73);
  assert.equal(d.arr, 1328.75);
  assert.deepEqual(totals([...events, normal, normal, { ...normal, outcome: 'deactivated' }], index.charge),
    { launch: 564.47, regular: 74.5, gross: 638.97, missing: 0 });
});

test('o último pagamento normal define o MRR, sem preço de tabela ou duplicação', async () => {
  const old = { ...normal, createdAt: new Date('2026-04-01'), payload: { data: { id: 'old', amount: 89.99 } } };
  const index = billingIndex([], [normal, old]);
  assert.equal(monthly(await index.current({ id: 'customer', membershipStatus: 'gold' })), 74.5);
  assert.equal(totals([normal, old], index.charge).regular, 164.49);
  assert.equal(totals([{ outcome: 'activated' }], index.charge).missing, 1);
  assert.equal(await index.current({ membershipStatus: 'trial' }), null);
});

test('cancelamento preserva histórico e troca de assinatura não herda desconto', async () => {
  const index = billingIndex([{ ...orders[0], active: false }], events);
  assert.equal(index.charge(events[0]).launch, true);
  assert.equal((await index.current({ id: 'starter', membershipStatus: 'starter' }))?.cents, null);
  assert.equal((await billingIndex(orders, events).current({ id: 'starter', membershipStatus: 'starter', caktoSubscriptionId: 'new' }))?.launch, false);
});

test('identidade da campanha sem assinatura usa SHA-256 como no projeto principal', async () => {
  const uid = createHash('sha256').update('customer').digest('hex');
  const index = billingIndex([{ uid, active: true, plan: 'gold' }], []);
  assert.equal((await index.current({ id: 'customer', membershipStatus: 'gold' }))?.cents, 4949);
  assert.equal((await index.current({ id: 'other', membershipStatus: 'gold' }))?.cents, null);
});

test('plano da empresa segue os níveis do projeto principal', () => {
  assert.deepEqual(['starter','gold','enterprise'].map(ppPlanOf), ['premium','pro','pro']);
});

test('renovações da campanha somam uma vez por pedido, sem incluir estornos', () => {
  const { charge } = billingIndex(orders, []);
  const renewal = { ...events[1], eventType: 'subscription_renewed',
    payload: { data: { id: 'renewal', subscription: { id: orders[1].subscription } } } };
  const refund = { ...normal, eventType: 'refund', outcome: 'deactivated' };
  assert.equal(totals([events[1], renewal, renewal, refund], charge).gross, 98.98);
});

test('pagamento resgatado antes da ativação e valor explícito em centavos', async () => {
  const e = { ...normal, payload: { data: { amountCents: 89999 } } };
  const newer = { ...normal, createdAt: new Date('2026-06-01'), productName: 'Starter' };
  const index = billingIndex([], [e, newer]);
  const charge = await index.current({ id: normal.externalId, membershipStatus: 'enterprise', planActivatedAt: new Date('2026-05-05') });
  assert.equal(charge?.cents, 89999);
});

test('Cakto usa o plano da ativação e o valor cobrado em reais, inclusive com desconto', async () => {
  const payment = { ...normal, outcome: 'activated', reason: 'gold', productName: 'Starter',
    amountCents: 9999, payload: { data: { id: 'sale', amount: 72.49, baseAmount: 89.99,
      currency: 'BRL', offer: { price: 89.99, name: 'Plano' } } } };
  const index = billingIndex([], [payment]);
  assert.deepEqual(index.charge(payment), { plan: 'gold', launch: false, cents: 7249 });
  assert.equal((await index.current({ id: 'customer', membershipStatus: 'gold' }))?.cents, 7249);
});

test('campanha identifica a origem da compra e respeita o valor real, inclusive zero', async () => {
  for (const [amount, cents] of [[39.99, 3999], [0, 0], [null, null]] as const) {
    const event = { ...events[1], payload: { data: { ...events[1].payload.data, amount, currency: 'BRL' } } };
    const index = billingIndex(orders, [event]);
    assert.deepEqual(index.charge(event), { plan: 'gold', launch: true, cents });
    assert.equal((await index.current({ id: 'gold', membershipStatus: 'gold' }))?.cents, cents);
  }
});

test('moeda estrangeira e cobrança nula ficam fora dos totais em reais', () => {
  const index = billingIndex(orders, []);
  const usd = { ...events[0], payload: { data: { id: orders[0].order, currency: 'USD', amount: 19.99 } } };
  const absent = { ...normal, payload: { data: { id: 'other', amount: null, baseAmount: 89.99 } } };
  assert.deepEqual(totals([usd, absent], index.charge), { launch: 0, regular: 0, gross: 0, missing: 2 });
});

test('reembolso confirmado retira a venda normal uma vez, em qualquer ordem', () => {
  const { charge } = billingIndex([], []);
  const refund = { ...normal, eventType: 'refund', outcome: 'ignored' };
  const expected = { launch: 0, regular: 0, gross: 0, missing: 0 };
  assert.deepEqual(totals([normal, refund, refund], charge), expected);
  assert.deepEqual(totals([refund, normal], charge), expected);
  assert.deepEqual(totals([{ ...normal, status: 'refunded' }], charge), expected);
});

test('reembolso por referência preserva a renovação da mesma assinatura', () => {
  const { charge } = billingIndex(orders, []);
  const data = events[1].payload.data;
  const original = { ...events[1], payload: { data: { ...data, refId: 'A' } } };
  const renewal = { ...events[1], eventType: 'subscription_renewed',
    payload: { data: { ...data, id: 'renewal', refId: 'B', amount: 39.99 } } };
  const refund = { payload: { data: { refId: 'A', status: 'refunded' } } };
  assert.deepEqual(totals([original, renewal, refund], charge),
    { launch: 39.99, regular: 0, gross: 39.99, missing: 0 });
});

test('solicitação, cancelamento e reembolso sem pedido não removem outra venda', () => {
  const { charge } = billingIndex([], []);
  const pending = { ...normal, eventType: 'refund_requested', status: 'refund_requested' };
  const canceled = { ...normal, eventType: 'subscription_canceled', outcome: 'deactivated' };
  const unknown = { eventType: 'refund', externalId: normal.externalId };
  assert.equal(totals([pending, normal, canceled, unknown], charge).regular, 74.5);
});

test('reembolso da última cobrança zera MRR, ARR e gráfico sem recuperar a anterior', async () => {
  const old = { ...normal, createdAt: new Date('2026-04-01'), payload: { data: { id: 'old', amount: 80 } } };
  const refund = { eventType: 'refund', outcome: 'ignored', payload: { data: { id: 'normal' } } };
  const user = { id: 'customer', membershipStatus: 'gold', planActivatedAt: old.createdAt };
  const charge = await billingIndex([], [refund, old, normal]).current(user);
  const d = computeDashboard([{ ...user, charge }], [], [], 7, new Date('2026-05-10'));
  assert.deepEqual([d.mrr, d.arr, d.mrrSeries.at(-1)?.value], [0, 0, 0]);
});

test('reembolso anual impede o preço de lançamento mesmo sem evento de ativação', async () => {
  const user = { id: 'enterprise', membershipStatus: 'enterprise', caktoSubscriptionId: orders[2].subscription };
  const refund = { status: 'refunded', payload: { data: { refId: orders[2].order } } };
  for (const history of [[refund], [events[2], { ...refund, payload: events[2].payload }]]) {
    const charge = await billingIndex(orders, history).current(user);
    const d = computeDashboard([{ ...user, charge }], [], [], 7);
    assert.deepEqual([d.mrr, d.arr, d.paying, d.distributionTotal], [0, 0, 0, 0]);
  }
});

test('renovação válida mantém receita após reembolso anterior e solicitação pendente', async () => {
  const initial = { ...events[1], createdAt: new Date('2026-04-01') };
  const renewal = { ...initial, eventType: 'subscription_renewed', createdAt: new Date('2026-05-01'),
    payload: { data: { ...initial.payload.data, id: 'new', amount: 39.99 } } };
  const index = billingIndex(orders, [initial, renewal, { ...initial, eventType: 'refund' },
    { ...renewal, eventType: 'refund_requested', status: 'refund_requested' }]);
  assert.equal(monthly(await index.current({ id: 'gold', membershipStatus: 'gold' })), 39.99);
});

test('reembolso sai de pagantes e da distribuição, mas preserva os cadastros', async () => {
  const refund = { ...normal, eventType: 'refund', outcome: 'deactivated' };
  const index = billingIndex([], [refund, normal]);
  for (const membershipStatus of ['gold', 'expired']) {
    const user = { id: 'customer', membershipStatus };
    const d = computeDashboard([
      { ...user, charge: await index.current(user) },
      { membershipStatus: 'expired' },
      { membershipStatus: 'trial' },
      { membershipStatus: 'starter', charge: { plan: 'starter', cents: 1999, launch: true } },
    ], [], [], 7);
    assert.deepEqual([d.totalUsers, d.paying, d.gold, d.free, d.trial, d.starter], [4, 1, 0, 1, 1, 1]);
    assert.equal(d.distributionTotal, 3);
    assert.equal(d.arpu, 19.99);
    assert.equal(d.conversion, 0.25);
  }
});

test('renovação válida de valor zero após reembolso continua no plano mensal', async () => {
  const renewal = { ...normal, eventType: 'subscription_renewed', createdAt: new Date('2026-06-01'),
    payload: { data: { id: 'next', amount: 0 } } };
  const index = billingIndex([], [normal, { ...normal, eventType: 'refund' }, renewal]);
  const user = { id: 'customer', membershipStatus: 'gold' };
  const d = computeDashboard([{ ...user, charge: await index.current(user) }], [], [], 7);
  assert.deepEqual([d.paying, d.gold], [1, 1]);
});

test('sem venda original, só a última desativação por reembolso exclui o plano expirado', async () => {
  const refund = { ...normal, eventType: 'refund', outcome: 'deactivated' };
  const cancel = { ...refund, eventType: 'subscription_canceled', createdAt: new Date('2026-06-01') };
  const user = { id: 'customer', membershipStatus: 'expired' };
  assert.equal((await billingIndex([], [refund]).current(user))?.refunded, true);
  assert.equal(await billingIndex([], [cancel, refund]).current(user), null);
});
