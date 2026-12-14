// Deferred pure response-boundary fixtures; no network or app runtime needed.
import test from 'node:test';
import assert from 'node:assert/strict';
import {parsePaymentReturn} from '../apps/storefront/lib/payment-return-policy.ts';
const summary=()=>({status:'order',order:{display_id:12,total:10,currency_code:'usd'}});
test('malformed or partial success cannot become confirmation',()=>{
 for(const value of [null,[],{status:'paid'},{status:'order'},{status:'order',order:{display_id:12,total:null,currency_code:'usd'}},{...summary(),order:{...summary().order,display_id:true}}])assert.equal(parsePaymentReturn(value).status,'unavailable');
});
test('non-order status drops injected order identity',()=>{
 assert.deepEqual(parsePaymentReturn({...summary(),status:'pending'}),{status:'pending'});
});
test('valid minimal order survives unavailable details with only allowlisted keys',()=>{
 const result=parsePaymentReturn({...summary(),secret:'never-project',order:{...summary().order,email:'never-project@example.invalid',details:{items:[]}}});
 assert.equal(result.status,'order');assert.equal(result.order.details,null);assert.equal('email' in result.order,false);assert.equal('secret' in result,false);
});
test('bounded native details are projected and invalid details are suppressed',()=>{
 const details={items:[{title:'Native title',variant:null,quantity:1,unit_price:10,total:10}],items_truncated:false,subtotal:10,shipping_total:0,tax_total:0,discount_total:0};
 assert.equal(parsePaymentReturn({status:'order',order:{...summary().order,details}}).order.details.items.length,1);
 for(const bad of [{...details,items:Array.from({length:101},()=>details.items[0])},{...details,tax_total:null},{...details,items:[{...details.items[0],quantity:0}]}])assert.equal(parsePaymentReturn({status:'order',order:{...summary().order,details:bad}}).order.details,null);
});
