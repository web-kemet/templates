// Deferred pure comparison/parity fixtures. Build backend first; no workflows/network.
import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';
import {checkoutDisplayedPriceRevision as storefrontRevision} from '../apps/storefront/lib/checkout-price-policy.ts';
const require=createRequire(import.meta.url);
const {checkoutDisplayedPriceRevision,checkoutPricingChanged}=require('../apps/backend/.medusa/server/src/lib/checkout-pricing.js');
const fixture=()=>({currency_code:'usd',total:12,subtotal:10,tax_total:1,shipping_total:1,discount_total:0,email:'test@example.invalid',items:[{id:'item_test',variant_id:'variant_test',quantity:1,unit_price:10,total:10,tax_lines:[{id:'tax_original',rate:10,code:'standard'}]}],shipping_methods:[{id:'sm_test',shipping_option_id:'so_test',amount:1}],promotions:[],metadata:{checkout_delivery_revision:'x'}});
test('displayed-price revision agrees between storefront and backend',()=>{
 const cart=fixture();assert.equal(storefrontRevision(cart),checkoutDisplayedPriceRevision(cart));
 assert.notEqual(storefrontRevision(cart),storefrontRevision({...cart,total:13}));
});
test('equal grand total cannot hide changed tax/shipping distribution',()=>{
 const cart=fixture();assert.equal(checkoutPricingChanged(cart,structuredClone(cart)),false);
 assert.equal(checkoutPricingChanged(cart,{...cart,tax_total:2,shipping_total:0}),true);
});
test('regenerated tax IDs are not price changes, but changed rates are',()=>{
 const cart=fixture();const fresh=structuredClone(cart);fresh.items[0].tax_lines[0].id='tax_regenerated';
 assert.equal(checkoutPricingChanged(cart,fresh),false);
 fresh.items[0].tax_lines[0].rate=11;assert.equal(checkoutPricingChanged(cart,fresh),true);
});
const {checkoutPricingEvidenceValid}=require('../apps/backend/.medusa/server/src/lib/checkout-pricing.js');
test('missing computed amounts are not equal-price evidence',()=>{
 assert.equal(checkoutPricingEvidenceValid(fixture()),true);
 for(const patch of [{total:null},{subtotal:undefined},{items:[]},{shipping_methods:[]},{tax_total:NaN}])assert.equal(checkoutPricingEvidenceValid({...fixture(),...patch}),false);
});
