# iyzico Medusa lifecycle adapter — not registered

This adapter wraps the existing fixed-origin, signed-response Checkout Form client.
It is deliberately absent from payment module registration and public checkout.
It is **not** a completed shopper integration.

Implemented and mocked-tested:
- Test-only options with independent native-session binding secret.
- Signed trusted-cart projection required before initializing a hosted form; amount,
  currency and native session ID must match. Signature domain is
  `iyzico-cart-projection-v1\n` followed by JSON serialization of the projection.
- Minimal signed session projection: token, conversation/basket reference, amount,
  currency, redirect and native session; customer identity/card data is not persisted
  in the provider session. Do not log projection inputs or tokens.
- Server retrieval and signature/amount verification before reporting captured.
  Checkout Form auto-captures; it is not an authorization-only intent.
  Fraud review remains pending; rejection is an error. Browser returns and arbitrary
  webhook payloads cannot mark a payment paid.
- Capture is only an idempotent verification of an already captured payment.
- Changed totals, cancellation/deletion of possibly payable hosted forms, and refunds
  fail closed without issuing monetary writes.

Remaining before registration:
1. A trusted server workflow must assemble the actual native basket, buyer identity,
   billing/shipping addresses and trusted client IP, bind/sign to the allocated
   native session ID, and ensure the projection cannot be replayed into a new form.
   Do not let public payment-session data manufacture/sign this projection.
2. Implement protected hosted handoff and callback recovery, including uncertain
   initialization, expiry, replacement and duplicate completion.
3. Add verified item-transaction refund/cancellation APIs and native workflow tests.
   Checkout Form retrieve does not currently retain item transaction IDs needed
   for refunds; never invent or substitute the overall payment ID.
4. Exercise a real iyzico sandbox account before enabling checkout.

Merchants create/approve their own account at https://merchant.iyzipay.com/;
https://docs.iyzico.com/en/getting-started/preliminaries/sandbox explains separate
sandbox access. No account/credentials were supplied and none are required in chat.
Merchant account approval is distinct from the integration work listed above.
