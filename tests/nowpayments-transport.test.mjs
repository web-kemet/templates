// Deferred runtime suite: mocks only; never contacts NOWPayments.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { NowpaymentsClient } from '../apps/backend/src/integrations/nowpayments/client.ts';
import { verifyNowpaymentsIpn } from '../apps/backend/src/integrations/nowpayments/ipn.ts';
const secret = 'unit-test-only-not-a-real-ipn-secret-0000';
const options = {
  apiKey: 'unit-test-only-not-a-real-api-key',
  ipnCallbackUrl: 'https://api.example.com/ipn',
  successUrl: 'https://store.example.com/return',
  cancelUrl: 'https://store.example.com/cancel',
};
const input = { amount: 10.5, currency: 'usd', reference: 'payses_test', payCurrency: 'btc' };
function invoiceResponse(overrides = {}) {
  return { id: '12345', invoice_url: 'https://nowpayments.io/payment/?iid=12345', order_id: input.reference, price_amount: 10.5, price_currency: 'usd', ...overrides };
}
test('IPN canonicalization sorts nested objects while preserving arrays', () => {
  const payload = { z: [{ b: 2, a: 1 }], a: 'value' };
  const canonical = '{"a":"value","z":[{"a":1,"b":2}]}';
  const signature = createHmac('sha512', secret).update(canonical).digest('hex');
  assert.equal(verifyNowpaymentsIpn(payload, signature, secret), true);
  assert.equal(verifyNowpaymentsIpn({ ...payload, a: 'tampered' }, signature, secret), false);
  assert.equal(verifyNowpaymentsIpn(payload, signature.slice(2), secret), false);
  assert.equal(verifyNowpaymentsIpn(payload, signature, 'different-test-secret-with-more-than-32-characters'), false);
  assert.equal(verifyNowpaymentsIpn([], signature, secret), false);
});
test('invoice creation is fixed-origin, server-keyed and allowlisted', async () => {
  let calls = 0;
  const client = new NowpaymentsClient({ ...options, fetch: async (url, init) => {
    calls++;
    assert.equal(url, 'https://api.nowpayments.io/v1/invoice');
    assert.equal(init.headers['x-api-key'], options.apiKey);
    assert.equal(init.redirect, 'error');
    assert.equal(init.cache, 'no-store');
    const body = JSON.parse(init.body);
    assert.equal(body.ipn_callback_url, options.ipnCallbackUrl);
    assert.equal(body.price_amount, 10.5);
    assert.equal(body.order_id, input.reference);
    assert.equal(body.malicious, undefined);
    return Response.json(invoiceResponse());
  }});
  assert.deepEqual(await client.createInvoice({ ...input, malicious: 'ignored' }), { id: '12345', checkout_url: 'https://nowpayments.io/payment/?iid=12345', reference: input.reference });
  assert.equal(calls, 1);
});
test('no automatic retry or raw upstream-error leakage on uncertain creation', async () => {
  let calls = 0;
  const client = new NowpaymentsClient({ ...options, fetch: async () => { calls++; return Response.json({ message: 'sensitive-upstream-body' }, { status: 500 }); }});
  await assert.rejects(client.createInvoice(input), error => error.message === 'NOWPayments API HTTP 500');
  assert.equal(calls, 1);
});
test('rejects mismatched invoice and checkout URL before redirect', async () => {
  for (const overrides of [
    { order_id: 'other-session' }, { price_amount: 11 },
    { invoice_url: 'https://evil.example/payment/?iid=12345' },
    { invoice_url: 'https://nowpayments.io/payment/?iid=999' },
    { invoice_url: 'https://nowpayments.io/payment/?iid=12345&next=https://evil.example' },
  ]) {
    const client = new NowpaymentsClient({ ...options, fetch: async () => Response.json(invoiceResponse(overrides)) });
    await assert.rejects(client.createInvoice(input));
  }
});
test('invalid callback and invoice inputs fail without provider requests', async () => {
  assert.throws(() => new NowpaymentsClient({ ...options, successUrl: 'http://store.example.com/return' }));
  let calls = 0;
  const client = new NowpaymentsClient({ ...options, fetch: async () => { calls++; throw new Error('unexpected request'); }});
  await assert.rejects(client.createInvoice({ ...input, amount: -1 }));
  await assert.rejects(client.createInvoice({ ...input, reference: '../other' }));
  assert.equal(calls, 0);
});
