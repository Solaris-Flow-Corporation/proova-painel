import test from 'node:test';
import assert from 'node:assert/strict';
import { simulate, type Action } from '../qr-simulation';
import { LAUNCH_CENTS } from '../billing';

for (const plan of ['starter','gold','enterprise'] as const) {
  test('simulação isolada do plano '+plan,()=>{
    const attr = Object.freeze({source:'google',campaign:'teste-qr',
      qr:Object.freeze({generated:true,downloaded:true,downloadDay:'2025-01-01'})});
    const run=(...steps:Action[])=>simulate(attr,plan,true,steps);
    const price=LAUNCH_CENTS[plan]/100;
    assert.equal(run().metrics.buyers,0);
    assert.throws(()=>run('refund'));
    const approved=run('purchase_approved');
    assert.equal(approved.metrics.afterDownload,1);
    assert.equal(approved.metrics.plans.get(plan),1);
    assert.match(approved.metrics.accounts[0].channel,/teste-qr/);
    assert.equal(approved.metrics.gross,price);
    assert.equal(run('purchase_approved','refund').balance,0);
    const renewed=run('purchase_approved','subscription_renewed','subscription_canceled');
    assert.equal(renewed.status,'canceled');
    assert.equal(renewed.metrics.buyers,1);
    assert.equal(renewed.balance,price*2);
    const refund=run('purchase_approved','subscription_renewed','refund');
    assert.equal(refund.balance,price);
    assert.equal(refund.metrics.gross,price);
    assert.equal(run().balance,0);
    assert.equal(simulate({source:'ig',qr:{}},plan,false,['purchase_approved']).metrics.afterDownload,0);
  });
}
