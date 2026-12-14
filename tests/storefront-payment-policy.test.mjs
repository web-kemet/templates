// Authored for deployment acceptance; not executed during development deferral.
import test from 'node:test';
import assert from 'node:assert/strict';
import {hostedCheckoutUrl} from '../apps/storefront/lib/payment-policy.ts';
test('only one exact hosted invoice destination is accepted',()=>{
  assert.equal(hostedCheckoutUrl('https://nowpayments.io/payment/?iid=123'),'https://nowpayments.io/payment/?iid=123');
  for(const url of [undefined,'https://evil.example/payment/?iid=123','https://nowpayments.io.evil.example/payment/?iid=123','http://nowpayments.io/payment/?iid=123','https://user@nowpayments.io/payment/?iid=123','https://nowpayments.io:8443/payment/?iid=123','https://nowpayments.io/payment/?iid=123#paid','https://nowpayments.io/payment/?iid=123&next=https://evil.example','https://nowpayments.io/payment/?iid=123&iid=456','https://nowpayments.io/payment/?iid=0','https://nowpayments.io/other?iid=123']) assert.throws(()=>hostedCheckoutUrl(url));
});
