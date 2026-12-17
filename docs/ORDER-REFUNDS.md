# Original-account full refunds / cancellation — isolated staging

**Not production-ready. No real merchant credentials or provider transactions verified.**

## Scope

Native Medusa **2.23.2** merchant-owned Stripe, Moyasar and iyzico orders, one payment
collection and fully captured payment, original version-1 full accounting, supported
two-decimal currencies USD/EUR/SAR/TRY/GBP (subject to gateway eligibility). No original
credits, partial refunds, edits, returns, partial shipments, multi-payment/split tender,
uncaptured voids or unpaid-order cancellation. Those cases reject, not approximate.

- **Cancel unshipped:** refund the entire captured amount through the original account;
  only AFTER confirmation, create the native refund/negative order transaction/credit,
  update collection and summary, cancel the order, release its original active native
  reservations. Stocked quantity stays unchanged.
- **Refund fully shipped:** same full financial effects; preserve fulfillment, order
  counters and stocked quantity. This does not restock, return or cancel shipments.
- Crypto admission-accounted orders are explicitly excluded. NOWPayments automatic
  refunds remain unsupported, with review-only controls. Crypto freezes are unchanged.
- No refund notifications, emails or native workflow/event-bus emission are claimed.
  This exact local projection is separate from the multi-transaction native refund
  workflow so that provider success cannot be undone by local workflow compensation.

## Dispatch and uncertainty

1. Fresh owner password/MFA, explicit irreversible full-refund confirmation and a
   displayed revision. No amount/account/provider/credential override is accepted.
2. Join the original native order/payment/capture/session to its immutable merchant
   session version. Save an append-only command and baseline under the original cart's
   durable write barrier. Uncertain command-commit acknowledgement stays fail-closed.
3. Commit a unique **dispatch marker before credential resolution or provider I/O**.
   This marker cannot be cleared, reset or expired. Only the first caller can submit.
4. Inspect the original provider. An already confirmed full refund can be reconciled;
   no second refund is submitted. Otherwise, the original signed merchant wrapper
   delegates one full refund request with the durable command ID as idempotency key.
   iyzico and Moyasar transports do not blindly retry monetary requests. Stripe SDK
   transport retries use its stable provider idempotency key.
5. Record only validated provider evidence. Provider pending is NOT local success.
   Timeout/invalid response/credential failure yields pending/unknown, never a replacement
   command. Replaying the original command is read-only; a different command is refused.
6. Apply the exact native financial and (for cancellation) reservation effects in ONE
   transaction. PostgreSQL constructs expected rows from the saved native baseline;
   deferred guards reject missing, duplicate or altered effects. Original captures,
   payment data, quote content and historical transactions remain unchanged.
7. Lost response after commit returns the same result on replay. Failure before local
   commit rolls back all local effects while preserving remote confirmation. Recovery
   retries local accounting only; it does not issue a new provider refund.

The owner controls are in `/en/orders` and `/ar/orders`, with distinct refunded,
canceled, refund-pending and review-required states. The API exposes neither vault
credentials nor raw provider failures. Stored baselines contain native order/payment
records (including existing native signed session data); normal database access,
backup security and eventual retention policy are still required.

### Provider recovery coverage

| Provider    | Dispatch                                                             | Recovery evidence / limits                                                                                                                                                                                                                                                                                                                                          |
| ----------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Stripe      | Existing official provider, original test account/version            | Read original payment intent and refunds through the pinned credentials. Require exact currency, captured amount, test mode and exactly one matching full refund. Pending remains pending; partial/multiple/failed/unexpected refunds require review.                                                                                                               |
| Moyasar     | Existing bounded provider, original test account/version             | GET original payment with exact ID/amount/currency and `refunded` total. A matching full refund confirms; a partial amount requires review. No POST on reconciliation.                                                                                                                                                                                              |
| iyzico      | Existing signed Refund V2 provider with trusted configured refund IP | A durable `ready` receipt already verified by the iyzico client can recover local accounting. A `creating`/missing uncertain receipt is NOT permission to call Refund V2 again. **No remote lookup for unknown iyzico Refund V2 outcomes is implemented**: these remain provider/operator review. The app accepts no merchant-entered receipt to fabricate success. |
| NOWPayments | Unsupported                                                          | Approved external/manual procedure and separate accounting review only; no automatic refund/cancel invocation.                                                                                                                                                                                                                                                      |

Native full-refund/cancellation acceptance now covers **Stripe, Moyasar and iyzico**
with synthetic provider traffic. Moyasar and iyzico use their real HTTP client code
and signed merchant wrapper (iyzico fixtures validate request authorization and generate
signed synthetic responses). Tests create native carts/sessions/orders/captures and
tracked reservations, then exercise full cancellation, shipped full refund, original
account recovery after disable/rotation, duplicate actions and uncertain outcomes.
This is **not real provider verification**, card entry/wallet acceptance, or proof of
an actual bank/processor refund.

### Native payment-data merge compatibility

Medusa shallow-merges provider response data with the prior stored payment/session
data. The wrapper signs the same complete projection: verified prior fields plus
JSON-normalized provider output. Sparse/undefined response fields cannot silently
invalidate the next lifecycle call. Status reads return signed data, and Moyasar
capture explicitly reports the captured status. Unsigned iyzico shopper initialization
projections are excluded, not retained in the stored payment data.

The new lifecycle tests exposed this boundary bug in the earlier staging wrapper.
This fix prevents new inconsistent signatures; it does **not** relax signature
verification or automatically re-sign older inconsistent/tampered native records.
Any existing proof mismatch must remain review-required; do not replace credentials,
edit native JSON or issue another payment/refund to bypass it.

## Recovery controls

`POST /admin/merchant-order-refunds/:id/reconcile` requires the same owner step-up and
explicit `read_original_provider_only` confirmation. It can only inspect and apply a
confirmed local projection; it never calls `refundPayment`. A “no refund found” read
after a dispatch is review-required, NOT evidence authorizing another POST. The worker
uses the identical read-only function.

Native admin order/payment writes are blocked once that order has a refund journal,
before reaching a provider. Admission shares the checkout write barrier to exclude an
already-running admin workflow. Turning off the staging checkout flags does not reopen
native monetary endpoints: with refund history present, those endpoints fail closed
until controlled operator work. Direct native row changes also face deferred checks.
DB writer-role isolation and multi-process failure acceptance remain production gates.

## Explicit activation

Apply backend migrations first. Inserts initially reject until the operator installs
the native-schema guards. Required configuration:

```
MERCHANT_TEST_CHECKOUT_ENABLED=true
PAYMENT_CHECKOUT_STAGE=isolated-staging
MERCHANT_ORDER_OPERATIONS_ENABLED=true
```

Existing owner allowlist, vault keys/installation ID, trusted dashboard origin and
password/MFA configuration must remain available. Then run ONCE, before refund history:

```
REFUND_GUARD_INSTALL_CONFIRM=isolated-staging-native-2.23.2 \
pnpm --filter @bubbles/backend exec medusa exec ./src/scripts/install-refund-staging-guards.ts
```

The explicit command installs the read-only native quote projection/associated
admission quote guards if absent (requires no admission history), then adds refund
guards. It does not weaken/replace crypto accounting freezes. It refuses installation
over refund history and does not submit any payment operation.

Set `MERCHANT_ORDER_REFUNDS_ENABLED=true` to enable owner execution/reconciliation.
Optionally set `MERCHANT_ORDER_REFUND_RECONCILIATION_ENABLED=true` for a five-minute,
20-unresolved-command read-only job. Oldest last-checked records are considered first.
Disabling the job does not remove commands or permit resubmission.

Keep original credential versions/vault keys for recovery even when selecting another
gateway, rotating current credentials or draining/disabling new checkout. Missing old
credentials stays unknown/review; never fall back to the currently selected account.

## Validation

- `pnpm test:order-operations`: policy/authentication/UI text contracts and disposable
  PostgreSQL duplicate/replay intake coverage.
- `pnpm test:checkout-native-schema`: fresh real Medusa schema/container, signed
  merchant provider, native capture, cancellation/reservation release, shipped full
  refund without restock, lost provider response, no-resubmit duplicate actions,
  read-only recovery during current gateway switch + credential rotation, forced
  local precommit rollback, scheduled local recovery and exact single native accounting
  effects. Also provider-specific read inspection contracts and native admin bypass
  rejection. Regional native fixtures additionally exercise real Moyasar/iyzico HTTP
  transports, signed status-read round trips, signature tamper rejection, iyzico
  verified-receipt recovery after a journal acknowledgement failure, and keeping
  receipt-less iyzico uncertainty in review without releasing stock. All provider
  traffic is synthetic.
- `pnpm test:payment-connection`: existing payment regression suite.
- Full typecheck and dashboard production build.

Outstanding: real-provider acceptance for every gateway and refund status, iyzico
remote-unknown resolution,
uncaptured/partial/return scenarios, customer notifications/event compatibility,
production permissions/concurrency/failover and operational release sign-off.
