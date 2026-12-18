# Manual shipment email — staging checkpoint

**Implemented:** an EN/AR email after a committed full-order merchant “mark as sent” action for the existing admission-accounted manual-dispatch path. Uses the same Medusa notification providers, templates boundary and durable dispatch policy as payment receipts. Whole-project delivery status: [current checklist](CURRENT-CHECKLIST.md). No live delivery, merchant migration, credential or DNS changes were performed.

## What qualifies

- A committed `merchant_order_dispatch` fact, bound to an admission-accounted order and its `gateway.order.paid.v1` fact.
- The native fulfillment has `shipped_at`, no cancellation/deletion, and its complete database JSON still matches the immutable dispatch snapshot. Its native order/fulfillment link must also match the snapshot exactly. Current canceled/deleted orders and existing refund requests are excluded at selection time.
- The original frozen quote/hash, recipient and currency pass the same validation as payment receipts. No browser redirect, review request, unpaid prepared order, draft fulfillment or external tracking event is sufficient.
- The dispatch timestamp is at or after the **separate explicit shipment-email watermark**. Enabling paid receipts alone cannot enable shipment messages or silently backfill earlier shipments.

This is the one shipping point / simple merchant confirmation model. The email says the merchant marked the complete order as sent; it does **not** invent a carrier, tracking link, delivery ETA, carrier acceptance, delivered status or tax invoice. It is not a carrier integration, partial fulfillment, multiple-warehouse or returns feature.

The guarded manual-dispatch transaction still performs its original local fulfillment/stock effects without a synchronous email/network call. A rollback therefore cannot send a shipment message. A separate once-per-minute job consumes only committed facts. No new payment, stock or carrier operation is introduced by notification delivery.

## Reused delivery and deduplication

- The existing shared `deliverClaimedEmail` boundary handles both receipt types through public `Modules.NOTIFICATION.createNotifications` and the installation-selected Brevo or official SendGrid adapter.
- An additive `merchant_shipment_email` journal (`Migration20261219140100`) references the committed dispatch/order. PostgreSQL row locks/skip-locked selection and a unique order key commit `unknown` before any provider call. Invalid quote/message sources are retained as `review` without sending.
- Shipment idempotency is `shipment-receipt-v1:<order_id>`, distinct from `paid-receipt-v1:<order_id>`. A payment receipt cannot suppress the shipment message or vice versa. The shipment journal is separate so existing payment dispatch history and its immutable constraints are not rewritten.
- Only native success from the expected real provider becomes `accepted`. Provider rejection, timeout/lost response, native persistence failure or lost local acknowledgement stays `unknown` and is not automatically resent, including after a provider change. A crash between claim commit and send can leave an unsent unknown. This favors duplicate prevention, not guaranteed inbox delivery.
- Native notification/provider history stores recipient/resource/status information; confidential recovery still uses the direct provider class and encrypted queue rather than native token-content history. See [provider privacy/retention](NOTIFICATION-PROVIDERS.md).
- Guarded shipment-email history cannot be reset, deleted, truncated or downgraded once populated. Do not remove records or retry failed native notifications to force another send; review the provider first. Older backup restores require review and deliberate watermarks before restarting notification jobs.

The worker only observes state at selection time. A later refund/status change cannot retract a message already handed off to the provider. Legitimate later native fulfillment changes that no longer match the frozen dispatch snapshot fail closed; they are not silently interpreted as another shipment.

## Merchant status and rollout gates

The existing read-only Orders email panel combines the latest payment and shipment dispatches (at most 20), labels their message kind and distinguishes accepted/unknown/review. It reports when shipment emails are disabled. No recipient, content, credentials or hashes are exposed by this custom status endpoint. Native authentication/single-merchant protections remain unchanged.

Defaults:

```dotenv
ORDER_EMAIL_ENABLED=false
ORDER_SHIPMENT_EMAIL_ENABLED=false
ORDER_SHIPMENT_EMAIL_START_AT=
```

Shipment activation additionally requires all existing order-email/selected-provider config, isolated staging, `MERCHANT_TEST_CHECKOUT_ENABLED=true`, `MERCHANT_ORDER_OPERATIONS_ENABLED=true` and `MERCHANT_MANUAL_DISPATCH_ENABLED=true`. The shipment watermark must be an explicit valid UTC `YYYY-MM-DDTHH:mm:ss.sssZ` timestamp. It is separate from the paid-receipt watermark; do not silently backdate it. Production Compose forces both email flags off.

Apply the additive migration through the normal approved backup/upgrade procedure before enabling in test deployment; never reseed. The migration was exercised only on disposable databases during this work. **No setup is requested now.** Accounts/keys/domain verification, selected sender, tracking/quota/bounce review and real inbox acceptance remain consolidated immediately before test deployment.

## Local verification and remaining boundaries

- `pnpm test:order-email`: prior provider/payment-email fixtures plus shipment gate/message tests and disposable PostgreSQL + loopback synthetic HTTP. Covers disabled no-I/O, missing paid fact, no dispatch, old/canceled/refund exclusion, missing shipment timestamp, snapshot mismatch, invalid-source review, concurrent/repeated ticks, separate payment/shipment keys, committed pre-HTTP claim, lost provider response, lost local acknowledgement, history removal/reset/truncate/downgrade rejection and narrow combined status output.
- `pnpm test:checkout-native-schema`: actual Medusa schema, native guarded full manual dispatch and notification registry. The existing forced precommit shipment rollback sends no mail; a committed shipment creates one native provider notification, concurrent and repeated ticks do not resend, and its payment receipt remains separate. All provider traffic is synthetic. Existing order/payment/refund and provider-switch regression fixtures remain in the runner.
- Workspace typecheck, backend build and dashboard production build are checked separately. This is not real-provider, full deployed UI/auth, restart/backup/restore or production acceptance.

Remaining: ordinary native captured-card order receipts and any shipment path outside the guarded admission/manual-dispatch flow, explicitly scoped cancellation/refund notices, actual inbox/bounce/quota behavior, deployment UI/auth/restart/restore/security acceptance. Do not label the entire notification milestone complete.

Recorded for this checkpoint: **17 tests passed**, workspace typecheck, backend and dashboard builds passed, and the complete disposable native schema/provider-switch suite passed including the shipment rollback/commit checks. No live email was sent; production readiness is unchanged.
