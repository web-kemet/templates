// Deferred mocked suite. Build backend first; no Redis/database/network calls.
const test=require('node:test');
const assert=require('node:assert/strict');
const {assertCartNotFrozen,withCheckoutWriteLock,checkoutCoordinationEnabled}=require('../apps/backend/.medusa/server/src/lib/checkout-coordination.js');
const {POST}=require('../apps/backend/.medusa/server/src/api/store/nowpayments/handoff/route.js');
test('source release gate cannot be enabled by environment alone',async()=>{
  const previous=process.env.NOWPAYMENTS_CHECKOUT_COORDINATION_ENABLED;
  process.env.NOWPAYMENTS_CHECKOUT_COORDINATION_ENABLED='true';
  try {
    assert.equal(checkoutCoordinationEnabled(),false);
    const response={setHeader(){},status(code){this.code=code;return this;},json(body){this.body=body;return this;}};
    await POST({scope:{resolve(){throw Error('must not access database');}}},response);
    assert.equal(response.code,503);
    assert.equal(response.body.code,'payment_unavailable');
  } finally {if(previous===undefined)delete process.env.NOWPAYMENTS_CHECKOUT_COORDINATION_ENABLED;else process.env.NOWPAYMENTS_CHECKOUT_COORDINATION_ENABLED=previous;}
});
test('all reservation states block mutation, not only ready invoices',async()=>{
  for(const state of ['creating','ready','needs_review']){
    await assert.rejects(assertCartNotFrozen({resolve:()=>({listGatewayCheckouts:async()=>[{state}]})},'cart_test'));
  }
  await assertCartNotFrozen({resolve:()=>({listGatewayCheckouts:async()=>[]})},'cart_test');
  await assert.rejects(assertCartNotFrozen({resolve(){throw Error('must not read');}},'invalid'));
});
test('lock loss is checked before work and after completion',async()=>{
  const previous=process.env.REDIS_URL;process.env.REDIS_URL='redis://unit-test-not-used:6379';
  try {
    let calls=0;
    const controller=new AbortController();controller.abort();
    await assert.rejects(withCheckoutWriteLock({resolve:()=>({execute:async(_key,fn)=>fn(controller.signal)})},'cart_test',async()=>{calls++;}));
    assert.equal(calls,0);
    const live=new AbortController();
    await assert.rejects(withCheckoutWriteLock({resolve:()=>({execute:async(_key,fn)=>fn(live.signal)})},'cart_test',async()=>{calls++;live.abort();return 'not-success';}));
    assert.equal(calls,1);
  } finally {if(previous===undefined)delete process.env.REDIS_URL;else process.env.REDIS_URL=previous;}
});
