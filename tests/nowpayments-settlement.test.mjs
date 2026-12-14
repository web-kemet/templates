// Deferred pure-policy runtime suite. No network requests or real keys.
import test from 'node:test';
import assert from 'node:assert/strict';
import { canonicalCryptoAmount, compareCryptoAmounts, nowpaymentsSettlement } from '../apps/backend/src/integrations/nowpayments/settlement.ts';
test('exact decimals preserve tiny differences and exponent form', () => {
  assert.equal(canonicalCryptoAmount('1e-8'), '0.00000001');
  assert.equal(canonicalCryptoAmount('0.010000'), '0.01');
  assert.equal(compareCryptoAmounts('1.000000000000000001', '1'), 1);
  assert.equal(compareCryptoAmounts('0.999999999999999999', '1'), -1);
  assert.equal(compareCryptoAmounts('1.00', '1e0'), 0);
  assert.equal(canonicalCryptoAmount(0.1), null); // fractional JS numbers are not exact source tokens
  assert.equal(canonicalCryptoAmount('-1'), null);
  assert.equal(canonicalCryptoAmount('1e1000'), null);
});
test('finished and exact full amount is only a candidate, never an order transition', () => {
  const result = nowpaymentsSettlement('finished', '0.00000001', '1e-8');
  assert.equal(result.decision, 'candidate');
  assert.equal(result.reason, 'exact_amount_finished');
  assert.equal(result.policy, 'exact-finished-v1');
  assert.equal('order_id' in result, false);
});
test('no automatic underpayment tolerance or overpayment acceptance', () => {
  assert.equal(nowpaymentsSettlement('finished', '1', '0.999999999999999999').reason, 'underpayment');
  assert.equal(nowpaymentsSettlement('finished', '1', '1.000000000000000001').reason, 'overpayment');
  assert.equal(nowpaymentsSettlement('finished', '1', null).decision, 'needs_review');
  assert.equal(nowpaymentsSettlement('finished', '0', '0').decision, 'needs_review');
});
test('non-final, partial and terminal failures cannot become candidates', () => {
  for (const status of ['waiting', 'confirming', 'confirmed', 'sending']) assert.equal(nowpaymentsSettlement(status, '1', '1').decision, 'pending');
  for (const status of ['failed', 'expired', 'refunded']) assert.equal(nowpaymentsSettlement(status, '1', '1').decision, 'blocked');
  assert.equal(nowpaymentsSettlement('partially_paid', '1', '1').decision, 'needs_review');
  assert.equal(nowpaymentsSettlement('future-status', '1', '1').decision, 'needs_review');
});
