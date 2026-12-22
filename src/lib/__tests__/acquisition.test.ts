import test from 'node:test';
import assert from 'node:assert/strict';
import { acquisition, convertedUsers } from '../acquisition';

test('exibe o mesmo canal na conta e na assinatura, mesmo sem detalhes', () => {
  assert.equal(acquisition({ source: 'instagram', medium: 'direct', campaign: 'pagou-gostou' }).label, 'Instagram · direct · pagou-gostou');
  assert.equal(acquisition({ source: 'IG' }).source, 'Instagram');
  assert.equal(acquisition(undefined).label, 'Sem origem');
  assert.equal(acquisition({source: {}, medium: {}}).label, 'Sem origem');
});

test('conta pessoas uma vez, mesmo após renovação ou cancelamento, e inclui resgates', () => {
  assert.deepEqual([...convertedUsers([
    { externalId: '1', outcome: 'activated', eventType: 'purchase_approved' },
    { externalId: '1', outcome: 'activated', eventType: 'subscription_renewed' },
    { externalId: '1', outcome: 'deactivated' },
    { externalId: '2', outcome: 'pending_claim' },
    { externalId: '3', outcome: 'ignored' },
    { externalId: '4', outcome: 'claimed' },
  ])], ['1', '4']);
});
