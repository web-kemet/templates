// Deferred mocked suite. Build backend first. No real keys/database/provider calls.
const test=require('node:test');const assert=require('node:assert/strict');
const {recordedNowpaymentsOrder}=require('../apps/backend/.medusa/server/src/lib/nowpayments-completion.js');
const {POST}=require('../apps/backend/.medusa/server/src/api/store/nowpayments/complete/route.js');
function fixture(completion,links=[{order_id:'order_test'}],order={id:'order_test',display_id:12,status:'pending',total:10,currency_code:'usd'}){
 const service={listGatewayCompletions:async()=>completion?[completion]:[],listGatewayCheckouts:async()=>[{session_id:'payses_test',state:'ready'}]};
 return {resolve:key=>key==='paymentLedger'?service:{graph:async({entity})=>({data:entity==='order_cart'?links:[order]})}};
}
test('no completion record means pending, not an inferred order',async()=>{
 assert.equal((await recordedNowpaymentsOrder(fixture(null),'cart_test')).status,'pending');
});
test('uncertain/in-flight work never becomes confirmation from a native order link',async()=>{
 for(const state of ['completing','needs_review']) assert.equal((await recordedNowpaymentsOrder(fixture({state,order_id:'order_test'}),'cart_test')).status,'review');
});
test('finished record requires matching cart/session/order linkage',async()=>{
 const row={state:'finished',order_id:'order_test',session_id:'payses_test'};
 assert.equal((await recordedNowpaymentsOrder(fixture(row),'cart_test')).status,'order');
 await assert.rejects(recordedNowpaymentsOrder(fixture(row,[{order_id:'order_other'}]),'cart_test'));
 await assert.rejects(recordedNowpaymentsOrder(fixture({...row,session_id:'payses_other'}),'cart_test'));
 const result=await recordedNowpaymentsOrder(fixture(row),'cart_test');
 assert.deepEqual(Object.keys(result.order).sort(),['currency_code','details','display_id','total']);
});
test('completion endpoint remains unavailable before touching dependencies',async()=>{
 const res={setHeader(){},status(code){this.code=code;return this;},json(value){this.body=value;return this;}};
 await POST({scope:{resolve(){throw Error('must not resolve');}}},res);
 assert.equal(res.code,503);assert.equal(res.body.status,'disabled');
});
test('null native totals cannot be displayed as zero-value confirmation',async()=>{
 const row={state:'finished',order_id:'order_test',session_id:'payses_test'};
 await assert.rejects(recordedNowpaymentsOrder(fixture(row,[{order_id:'order_test'}],{id:'order_test',display_id:12,status:'pending',total:null,currency_code:'usd'}),'cart_test'));
 assert.equal((await recordedNowpaymentsOrder(fixture(row,[{order_id:'order_test'}],{id:'order_test',display_id:12,status:'unknown',total:10,currency_code:'usd'}),'cart_test')).status,'review');
});
