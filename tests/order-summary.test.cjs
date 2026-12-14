// Deferred pure display-policy fixtures. Build backend first; not executed in development.
const test=require('node:test');const assert=require('node:assert/strict');
const {orderSummaryDetails}=require('../apps/backend/.medusa/server/src/lib/order-summary.js');
const order=()=>({subtotal:'10',shipping_total:2,tax_total:1,discount_total:0,items:[{title:'Native title',variant_title:'Small',quantity:2,unit_price:5,total:10}],email:'never-project@example.invalid',shipping_address:{address_1:'never project'}});
test('allowlisted native values only; no personal data or invented calculations',()=>{
 const result=orderSummaryDetails(order());assert.equal(result.subtotal,10);assert.equal(result.items[0].total,10);
 assert.equal('email' in result,false);assert.equal('shipping_address' in result,false);
});
test('missing/invalid fields suppress details, not fabricated zero totals',()=>{
 for(const subtotal of [undefined,null,-1,'invalid',Infinity])assert.equal(orderSummaryDetails({...order(),subtotal}),null);
 assert.equal(orderSummaryDetails({...order(),items:[{...order().items[0],quantity:0}]}),null);
 assert.equal(orderSummaryDetails({...order(),items:[]}),null);
});
test('large orders are explicitly truncated and customer text is bounded',()=>{
 const result=orderSummaryDetails({...order(),items:Array.from({length:101},()=>({...order().items[0],title:'x'.repeat(300)}))});
 assert.equal(result.items.length,100);assert.equal(result.items_truncated,true);assert.equal(result.items[0].title.length,240);
});
const {orderDisplayAmount,orderDisplayId}=require('../apps/backend/.medusa/server/src/lib/order-summary.js');
test('summary identity/amount never coerce null/booleans/empty text into evidence',()=>{
 for(const value of [null,undefined,true,false,'',' ',{},Infinity]) {
  assert.equal(orderDisplayAmount(value),null);assert.equal(orderDisplayId(value),null);
 }
 assert.equal(orderDisplayAmount('0'),0);assert.equal(orderDisplayId('12'),12);
 assert.equal(orderDisplayId('0'),null);
});
