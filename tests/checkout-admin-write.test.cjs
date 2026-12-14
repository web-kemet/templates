// Deferred source-policy/mock fixtures. Build backend first; no native workflows/network.
const test=require('node:test');const assert=require('node:assert/strict');
const {adminCheckoutWriteTarget,checkoutAdminWriteMiddleware}=require('../apps/backend/.medusa/server/src/lib/checkout-admin-write.js');
test('native manual money/order writes are classified by authoritative identity',()=>{
 assert.deepEqual(adminCheckoutWriteTarget('/admin/payment-collections/pay_col_test/mark-as-paid'),{kind:'collection',id:'pay_col_test'});
 assert.deepEqual(adminCheckoutWriteTarget('/admin/payments/pay_test/capture'),{kind:'payment',id:'pay_test'});
 for(const root of ['orders','draft-orders','order-edits'])assert.deepEqual(adminCheckoutWriteTarget(`/admin/${root}/order_test/cancel`),{kind:'order',id:'order_test'});
 assert.equal(adminCheckoutWriteTarget('/admin/products/prod_test'),null);
 assert.equal(adminCheckoutWriteTarget('/admin/orders/export'),null);
});
test('malformed and encoded identity paths cannot silently skip classification',()=>{
 for(const path of ['/admin/orders/%6frder_test/cancel','/admin//orders/order_test','/admin/payments/bad/refund','/admin/orders/order_test/../cancel'])assert.throws(()=>adminCheckoutWriteTarget(path));
});
test('disabled release never queries or changes current merchant admin operations',async()=>{
 let next=0;await checkoutAdminWriteMiddleware({scope:{resolve(){throw Error('must not query');}}},{},()=>{next++;});assert.equal(next,1);
});
const {secondaryOrderCart}=require('../apps/backend/.medusa/server/src/lib/checkout-admin-write.js');
test('secondary order resources are not treated as unrelated writes',()=>{
 for(const [path,resource,id] of [['claims','claim','claim_test'],['returns','return','return_test'],['exchanges','exchange','oexc_test'],['order-changes','change','ordch_test']]){
  assert.deepEqual(adminCheckoutWriteTarget(`/admin/${path}/${id}/confirm`),{kind:'secondary',resource,id});
  assert.throws(()=>adminCheckoutWriteTarget(`/admin/${path}/order_wrong/confirm`));
 }
});
test('secondary resource uses native order relation then native cart relation',async()=>{
 for(const [resource,id,entity] of [['claim','claim_test','order_claim'],['return','return_test','return'],['exchange','oexc_test','order_exchange'],['change','ordch_test','order_change']]){
  const calls=[];
  const scope={resolve:()=>({graph:async args=>{calls.push(args);return {data:args.entity==='order_cart'?[{cart_id:'cart_owner'}]:[{order_id:'order_owner'}]};}})};
  assert.equal(await secondaryOrderCart(scope,resource,id),'cart_owner');
  assert.equal(calls[0].entity,entity);assert.deepEqual(calls[0].filters,{id});assert.deepEqual(calls[1].filters,{order_id:'order_owner'});
 }
});
test('missing/ambiguous/malformed secondary ownership fails closed',async()=>{
 for(const data of [[],[{order_id:null}],[{order_id:'wrong'}],[{order_id:'order_a'},{order_id:'order_b'}]]){
  await assert.rejects(secondaryOrderCart({resolve:()=>({graph:async()=>({data})})},'claim','claim_test'));
 }
 await assert.rejects(secondaryOrderCart({resolve(){throw Error('must not query');}},'claim','return_wrong'));
});
