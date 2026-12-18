# Paid-order operations — staged manual dispatch and review intake

> Notification update: manual dispatch itself remains a local stock/fulfillment transaction with no synchronous mail. An explicitly enabled separate job can now send a message from its committed fact; see [shipment notifications](SHIPMENT-NOTIFICATIONS.md). Local native rollback/no-send and committed-fact delivery checks pass with synthetic provider traffic only.


Partial lifecycle milestone. Isolated staging only; not production-ready.

Update: native manual delivery confirmation is now locally implemented and verified; see [order lifecycle](ORDER-LIFECYCLE.md). Bounded [selected-item shipping](PARTIAL-FULFILLMENT.md) for accounted admission orders also now exists with residual reservations and split-shipment delivery. These paths have their own explicit guard installation; wider native/conventional fulfillment, returns and partial refunds remain open.

## Available

- Owner-only EN/AR dashboard `/en/orders` / `/ar/orders`, latest 100 accounted orders.
- Separate recorded payment and pending/review-required/manually-shipped lifecycle statuses.
- Full-order **manual warehouse dispatch** for untouched paid orders with a single
  original reserved warehouse. Records one native Medusa fulfillment, delivery address,
  items, order link and fulfilled/shipped quantities. Decrements stocked AND reserved
  quantities and soft-deletes the exact original reservations in one transaction.
- Explicit confirmation that every item has already been manually handed to the
  delivery service. This is not carrier-label purchasing, tracking, physical delivery,
  or an instruction to a logistics provider.
- No payment provider call and no change to the original capture, accounting or quote.
- Atomic local dispatch journal and stock effects. PostgreSQL constructs the exact
  permitted native records from persisted order/reservations; no HTTP-supplied effects,
  warehouse selection, money amount or gateway/account overrides.
- Deferred checks protect the resulting native fulfillment, order counters and
  reservation effects. Original quote/payment guards remain installed and active.
- Same-command replay after commit returns the original fulfillment. A crash before
  commit rolls back ALL native/journal/stock effects; a different command cannot ship
  an order again. Stale revisions reject. Refund/cancel review requests block dispatch.
- Separate fulfillment/cancellation/refund **review requests** do NOT execute anything.
  Append-only intake now has [non-executing withdrawal/escalation](ORDER-REVIEW-DECISIONS.md); it remains distinct from financial reconciliation and is not a generic execution outbox.
- Fresh owner password/MFA, step-up throttle, trusted write-origin boundary, no-store,
  body limits and no credentials persisted in command history.

## Explicitly not available

- Automated crypto refund/cancellation remains unavailable. Conventional merchant
  full captured refunds and cancellations now have a separate staging execution path;
  see [ORDER-REFUNDS.md](ORDER-REFUNDS.md) for provider coverage and recovery limits.
- Partial/multi-warehouse shipments, shipment edits/cancellation, returns. Native delivered transitions now have the separate guarded path above. Dispatch snapshots deliberately prevent later mutation until separately
  authorized lifecycle effects are implemented.
- Carrier APIs/labels, shipment emails or native workflow/event-bus emission. Native
  fulfillment data is present, but this bounded SQL path does not claim full workflow
  or downstream notification/event compatibility. No delivery side effect is retried.
- Real-provider acceptance. Conventional refund crash/reconciliation tests are
  documented separately in ORDER-REFUNDS.md.
- Production or real Redis multi-process/failover acceptance.

## Explicit staging installation

Apply normal backend migrations. The dispatch migration initially refuses all inserts,
so setting an environment flag alone does not grant inventory mutation authority.

Set `MERCHANT_ORDER_OPERATIONS_ENABLED=true`, `MERCHANT_TEST_CHECKOUT_ENABLED=true`,
`PAYMENT_CHECKOUT_STAGE=isolated-staging`. Existing gateway owner/vault/dashboard-origin
and step-up configuration is required. Original native quote, payment and inventory
guards must already be installed for Medusa **2.23.2**.

Run the one-time explicit upgrade (not from startup or HTTP):

```
MANUAL_DISPATCH_GUARD_INSTALL_CONFIRM=isolated-staging-native-2.23.2 \
pnpm --filter @bubbles/backend exec medusa exec ./src/scripts/install-manual-dispatch-staging-guards.ts
```

Then set `MERCHANT_MANUAL_DISPATCH_ENABLED=true` to expose execution. Upgrading replaces
only the initial inventory guard function with exact journal-authorized stock and
reservation effects; it never drops quote/accounting protection. Existing undispatched
paid orders may be upgraded, but installing over dispatch history is refused. No
production installation is authorized. Disabling the flag stops new dispatch while
committed native effects and protection remain.

## Validation

- `pnpm test:order-operations`: backend build, policy/auth, disposable PostgreSQL review
  intake tests (minimal table contract, not native lifecycle acceptance).
- `pnpm test:checkout-native-schema`: real isolated Medusa 2.23.2 schema/container,
  synthetic merchant provider: payment → accounted order → forced deferred precommit
  failure → complete rollback → concurrent dispatch replay → one native shipped
  fulfillment and exact inventory release/decrement; duplicate command rejection,
  post-commit mutation protection, and receipt/payment accounting unchanged.

No tests contact a real payment gateway. See ignored `.local/manual-dispatch-native.log`
and `.local/checkout-native-schema-merchant-selection.log` for the last local run.

## Conventional payment lifecycle

Card/gateway merchant orders use native Medusa accounting, not the crypto admission
journal. Their full-refund/cancellation path is implemented separately without
changing any crypto freeze. See [ORDER-REFUNDS.md](ORDER-REFUNDS.md). Never retry an
uncertain money movement blindly.
