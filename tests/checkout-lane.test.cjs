// Deferred pure routing suite. Build backend first; no server/database/provider calls.
const test=require('node:test');
const assert=require('node:assert/strict');
const {checkoutCartLane,checkoutWriteTarget}=require('../apps/backend/.medusa/server/src/lib/checkout-lane.js');
test('one cart has one opaque deterministic Redis/database lane',()=>{
  assert.match(checkoutCartLane('cart_first'),/^cart-write-v1:[a-f0-9]{64}$/);
  assert.equal(checkoutCartLane('cart_first'),checkoutCartLane('cart_first'));
  assert.notEqual(checkoutCartLane('cart_first'),checkoutCartLane('cart_second'));
  assert.throws(()=>checkoutCartLane('invalid'));
});
test('cart nested writes and collection creation select the same cart',()=>{
  for(const path of ['/store/carts/cart_test','/store/carts/cart_test/line-items/item_x','/store/carts/cart_test/complete/','/store/carts/cart_test/shipping-methods?fields=id']){
    assert.deepEqual(checkoutWriteTarget(path,{}),{kind:'cart',cartId:'cart_test'});
  }
  assert.deepEqual(checkoutWriteTarget('/store/payment-collections',{cart_id:'cart_test'}),{kind:'cart',cartId:'cart_test'});
  assert.deepEqual(checkoutWriteTarget('/store/payment-collections/pay_col_test/payment-sessions',{}),{kind:'collection',collectionId:'pay_col_test'});
  assert.deepEqual(checkoutWriteTarget('/store/nowpayments/handoff/',{}),{kind:'handoff'});
});
test('unrelated writes and new carts do not share an existing cart lane',()=>{
  assert.deepEqual(checkoutWriteTarget('/store/carts',{}),{kind:'unrelated'});
  assert.deepEqual(checkoutWriteTarget('/store/customers/me/addresses',{}),{kind:'unrelated'});
});
test('ambiguous encodings and invalid collection/cart identities cannot bypass routing',()=>{
  for(const path of ['/store/carts/%63art_test','/store//carts/cart_test','/store/carts/cart_test/../complete','/store/carts/cart_test/%252e','/store/carts/cart_test\\complete','/store/carts/bad','/store/payment-collections/bad/payment-sessions']) assert.throws(()=>checkoutWriteTarget(path,{}));
  for(const body of [{},{cart_id:'invalid'},[{cart_id:'cart_test'}],null]) assert.throws(()=>checkoutWriteTarget('/store/payment-collections',body));
});
const {checkoutCollectionCart}=require('../apps/backend/.medusa/server/src/lib/checkout-write-middleware.js');
test('collection identity uses its backend relation, never a caller cart hint',async()=>{
  let filter;
  const scope={resolve:()=>({graph:async args=>{filter=args.filters;return {data:[{cart_id:'cart_owner'}]};}})};
  assert.equal(await checkoutCollectionCart(scope,'pay_col_test'),'cart_owner');
  assert.deepEqual(filter,{payment_collection_id:'pay_col_test'});
  for(const data of [[],[{cart_id:'cart_a'},{cart_id:'cart_b'}],[{cart_id:null}],[{cart_id:'bad'}]]) {
    await assert.rejects(checkoutCollectionCart({resolve:()=>({graph:async()=>({data})})},'pay_col_test'));
  }
});
