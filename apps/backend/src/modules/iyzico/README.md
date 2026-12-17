# iyzico native lifecycle — explicit sandbox reference

Wraps the fixed-origin, signed-response Checkout Form client. Explicit sandbox-only
registration, owned shopper handoff and callback/return are now implemented.
See `docs/NATIVE-IYZICO-CHECKOUT.md` for the local milestone, setup and limitations.
Live mode and saved merchant-account activation remain unsupported.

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
are enforced by the owned HTTP handoff operation. Do not log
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
paid. Capture verifies an already-captured payment. Cancellation/deletion remain
unavailable and fail closed without monetary writes.

Refunds now use the official **payment-level Refund V2 API** (`/v2/payment/refund`),
not the older item-transaction endpoint. The implementation deliberately supports
only the first refund (full or partial) per bound payment. A durable reservation
records the native idempotency key/amount/configuration hash before the write;
concurrent requests, changed amounts/keys and uncertain outcomes cannot submit a
second refund. The exact same completed native refund request can replay from its
immutable minimal receipt even if the provider is subsequently unavailable.

Refunds require verified captured settlement, a native idempotency key and explicit
`refundIp` provider option: the genuine, trusted server refund-request IP for the
deployment. Do not invent an address or take one from untrusted request data. No
refund API call is made when it is missing. The native test fixture uses a clearly
synthetic documentation IP; the adapter still has no deployment registration.

Refund V2 response signatures cover payment ID and conversation ID only (per the
pinned official SDK sample); HTTPS transport plus explicit success/amount/currency
checks are also required. Conversation IDs are not treated as provider idempotency
guarantees. A timeout or failed receipt persistence blocks resubmission pending
reconciliation. Refunds initiated outside this application require reconciliation
before further native actions; this is not a complete refund-recovery console.

## Evidence

- `pnpm test:payment-connection`: provider, projection, tampering, exact decimals,
  concurrent reservation, ready replay, uncertainty and persistence-failure tests.
- `pnpm test:checkout-native-schema`: real disposable Medusa cart/session workflows,
  actual graph-derived basket, concurrent initialization, durable replay, unpaid
  completion refusal, paid order/replay, native auto-capture, partial refund/replay,
  additional-refund rejection, database-level checkout/refund attempt immutability. API transport is stubbed; this
  is not a real sandbox checkout.

The ledger migrations are tested against disposable databases only. No merchant/demo
migration or live activation was performed.

## Remaining before shopper activation

1. Deployed acceptance of the protected hosted handoff, cart revision checks and
   trustworthy ingress client-IP extraction; real browser/challenge/return testing.
2. Broader privacy/access/stock/shipping-refresh and internal-workflow race acceptance.
3. Safe expiry/replacement/reconciliation tools for uncertain provider writes.
4. Further-refund support, cancellation and uncertainty/manual recovery acceptance,
   plus real sandbox/browser Refund V2 verification. The overall payment ID is used
   only with the documented payment-level V2 endpoint, never an item-refund API.
5. Merchant saved-account binding (deployment sandbox config is not merchant activation).

Merchants create/approve their own account at https://merchant.iyzipay.com/;
https://docs.iyzico.com/en/getting-started/preliminaries/sandbox explains separate
sandbox access. Account approval is not a substitute for the integration work above.

## Refund V2 contract source

Official SDK pinned at `1ad9c52e99ac40b73cb134624251735d5cec0f1b`:
- https://github.com/iyzico/iyzipay-node/blob/1ad9c52e99ac40b73cb134624251735d5cec0f1b/lib/resources/RefundV2.js
- https://github.com/iyzico/iyzipay-node/blob/1ad9c52e99ac40b73cb134624251735d5cec0f1b/lib/requests/CreateRefundV2Request.js
- https://github.com/iyzico/iyzipay-node/blob/1ad9c52e99ac40b73cb134624251735d5cec0f1b/samples/IyziPayRefundV2Samples.js

Only the API contract is reused; no SDK dependency or copied executable code added.
