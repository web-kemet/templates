// Deferred mocked lifecycle suite; requires `pnpm --filter @bubbles/backend build`.
// No network, real credentials, production database or registered provider.
const test = require('node:test');
const assert = require('node:assert/strict');
const Provider = require('../apps/backend/.medusa/server/src/modules/nowpayments/service.js').default;
function fixture() {
  const options = {apiKey:'unit-test-only-not-live-api-key', accountHash:'a'.repeat(64), bindingSecret:'unit-test-independent-binding-secret-000000', ipnCallbackUrl:'https://api.example.com/ipn', successUrl:'https://store.example.com/success', cancelUrl:'https://store.example.com/cancel', payCurrency:'btc', fiatCurrencies:['usd']};
  const rows = new Map();
  let invoiceCalls = 0;
  let bindings = [];
  let remote;
  const ledger = {
    createGatewayAttempts: async v => { if(rows.has(v.id)) throw new Error('duplicate'); rows.set(v.id,{...v}); return v; },
    listGatewayAttempts: async q => rows.has(q.id) ? [rows.get(q.id)] : [],
    retrieveGatewayAttempt: async id => { if(!rows.has(id)) throw new Error('missing'); return rows.get(id); },
    updateGatewayAttempts: async v => { Object.assign(rows.get(v.id),v); return rows.get(v.id); },
    listGatewayPaymentBindings: async () => bindings,
  };
  // Test double only; real deployment must use the configured shared Redis provider.
  const locking = {execute: async (_key, work) => work(new AbortController().signal)};
  const oldRedis = process.env.REDIS_URL;
  process.env.REDIS_URL='redis://unit-test-not-used:6379';
  let provider;
  try { provider=new Provider({paymentLedger:ledger,locking},options); }
  finally { if(oldRedis===undefined) delete process.env.REDIS_URL; else process.env.REDIS_URL=oldRedis; }
  provider.client={createInvoice:async input=>{invoiceCalls++; return {id:'1001',checkout_url:'https://nowpayments.io/payment/?iid=1001',reference:input.reference};},payment:async()=>remote};
  return {provider,rows,options,get invoiceCalls(){return invoiceCalls;},setBindings:v=>bindings=v,setRemote:v=>remote=v,async initiate(session='payses_test'){
    const prior=process.env.REDIS_URL; process.env.REDIS_URL='redis://unit-test-not-used:6379';
    try{return await provider.initiatePayment({amount:10,currency_code:'usd',data:{session_id:session},context:{idempotency_key:session}});}
    finally {if(prior===undefined)delete process.env.REDIS_URL;else process.env.REDIS_URL=prior;}
  }};
}
test('creation reuses durable invoice and rejects unsigned/cross-session authorization',async()=>{
  const f=fixture();const first=await f.initiate();await f.initiate();
  assert.equal(f.invoiceCalls,1);
  await assert.rejects(f.provider.authorizePayment({data:first.data,context:{idempotency_key:'payses_other'}}));
  await assert.rejects(f.provider.authorizePayment({data:{...first.data,signature:'0'.repeat(64)},context:{idempotency_key:'payses_test'}}));
  assert.equal((await f.provider.authorizePayment({data:first.data,context:{idempotency_key:'payses_test'}})).status,'requires_more');
});
test('only a fresh owned single finished exact-amount payment is captured',async()=>{
  const f=fixture(); const init=await f.initiate();
  const attempt=[...f.rows.values()][0];
  f.setBindings([{payment_id:'2001',account_hash:f.options.accountHash}]);
  const remote={id:'2001',invoice_id:'1001',reference:attempt.reference,price_currency:'usd',price_amount:'10',pay_currency:'btc',status:'finished',pay_amount:'0.00001',actually_paid:'0.00001'};
  f.setRemote(remote);
  const input={data:init.data,context:{idempotency_key:'payses_test'}};
  assert.equal((await f.provider.authorizePayment(input)).status,'captured');
  for(const status of ['confirmed','partially_paid','refunded','expired']){
    f.setRemote({...remote,status});assert.notEqual((await f.provider.authorizePayment(input)).status,'captured');
  }
  f.setRemote({...remote,actually_paid:'0.000009999999999999'});assert.notEqual((await f.provider.authorizePayment(input)).status,'captured');
  f.setRemote({...remote,reference:'wrong'});await assert.rejects(f.provider.authorizePayment(input));
  f.setRemote(remote);f.setBindings([{payment_id:'2001',account_hash:f.options.accountHash},{payment_id:'2002',account_hash:f.options.accountHash}]);await assert.rejects(f.provider.authorizePayment(input));
});
test('unsupported mutations and native webhook cannot pretend to succeed',async()=>{
  const f=fixture();
  for(const method of ['refundPayment','deletePayment','cancelPayment'])await assert.rejects(f.provider[method]({}));
  assert.equal((await f.provider.getWebhookActionAndData({})).action,'not_supported');
  assert.equal(f.invoiceCalls,0);
});
