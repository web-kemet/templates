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
