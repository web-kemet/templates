# iyzico native lifecycle — unregistered test implementation

Wraps the fixed-origin, signed-response Checkout Form client. Deliberately absent
from deployment payment-provider registration and public shopper checkout.

## Implemented

Native session allocation is now **two-phase**. `initiatePayment` creates only a
signed `awaiting_details` projection and performs no external write. This solves
the native-session-ID ordering problem: a trusted backend operation can read the
allocated session, reconstruct the actual cart and sign buyer/basket details before
calling native `updatePaymentSession`. A public client cannot sign those details.

`nativeIyzicoProjection` validates actual native item/shipping totals, exact decimals,
country names, explicit billing-address choice, buyer identity number and trusted IP.
It supports native framework BigNumber values and PostgreSQL fractional zero padding
without rounding. It does not establish ownership or acquire a cart lane; those
remain mandatory responsibilities of the future HTTP handoff operation. Do not log
its buyer identity/IP or persist its input in native session data. Update output and
the attempt ledger contain only the minimal signed provider projection.

Before initialization, a durable `iyzico_checkout_attempt` row reserves the unique
native session. Only the reservation winner may call the provider. A ready result
can be replayed without another call. A failed/uncertain write, crash or failed
result persistence leaves a blocking reservation: never blindly issue a second form.
Request hashes are keyed; raw customer identity/IP is not stored in this ledger.
Ready attempts cannot be changed, deleted, soft-deleted or truncated by normal SQL.

Server retrieval checks signed amount/currency/token/basket/conversation binding.
Checkout Form is auto-captured, not authorization-only. Fraud review remains pending;
rejection is an error. Browser returns and arbitrary webhooks cannot mark payments
paid. Capture verifies an already-captured payment. Refunds/cancellation/deletion
remain unavailable and fail closed without monetary writes.

## Evidence

- `pnpm test:payment-connection`: provider, projection, tampering, exact decimals,
  concurrent reservation, ready replay, uncertainty and persistence-failure tests.
- `pnpm test:checkout-native-schema`: real disposable Medusa cart/session workflows,
  actual graph-derived basket, concurrent initialization, durable replay, unpaid
  completion refusal, paid order/replay, native auto-capture, unsupported refund
  rejection, database-level attempt immutability. API transport is stubbed; this
  is not a real sandbox checkout.

The ledger migration is tested against disposable databases only. No merchant/demo
migration or live activation was performed.

## Remaining before shopper activation

1. Protected hosted handoff under cart ownership and the shared write lane, with
   delivery/price revision checks and trustworthy deployment client-IP extraction.
2. Shopper identity-number/billing consent input and privacy handling; fixed callback
   and return/recovery path. No buyer identity or IP may be invented.
3. Safe expiry/replacement/reconciliation tools for uncertain provider writes.
4. Verified item-transaction refunds/cancellation, plus real sandbox/browser testing.
   Retrieve currently excludes transaction IDs needed for item refunds; never
   substitute the overall payment ID.
5. Merchant saved-account binding (the adapter is test-only and not registered).

Merchants create/approve their own account at https://merchant.iyzipay.com/;
https://docs.iyzico.com/en/getting-started/preliminaries/sandbox explains separate
sandbox access. Account approval is not a substitute for the integration work above.
