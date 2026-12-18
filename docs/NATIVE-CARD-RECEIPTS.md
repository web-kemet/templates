# Native captured-card receipts (staging only)

Normal native Stripe, Moyasar and iyzico orders can now receive the existing English/Arabic original-payment receipt through the installation-selected Medusa Brevo or SendGrid provider. This does not change payment execution. Synthetic verification is not live-provider or inbox acceptance.

## Gates

`ORDER_NATIVE_EMAIL_ENABLED=false` is the default and production Compose forces it false. Opt-in additionally requires the existing isolated-staging order-email configuration and an explicit canonical UTC `ORDER_NATIVE_EMAIL_START_AT` timestamp. The cutoff applies to native payment `captured_at`; choose it immediately before a controlled staging test, not as historical backfill. No keys or DNS changes are needed for local synthetic tests.

## Eligibility and safety

The SQL reader requires a version-one, noncanceled native order, notifications not suppressed, one active order/cart/collection relationship, supported payment provider, full captured amount, matching currencies and raw payment/capture amounts, authorized session, completed collection/cart, matching native capture transactions and fully paid order summary. It rejects admission/accounting orders, existing admission receipts, refunds/refund commands, credit lines, returns, edited orders and ambiguous accounting. Soft-deleted relationship history from compensated failed checkout attempts is ignored; multiple active bindings are rejected.

The dispatcher consumes committed accounting, never an authorization alone or a checkout redirect. It does not contact payment providers or mutate payment/capture/accounting rows. A permanent order/payment journal records `unknown` before email network I/O; the insert trigger rechecks and hashes source accounting. Only an acknowledgment transition to `accepted` is permitted. Review entries are unsent. Unknown entries are terminal, including lost provider responses, failed local acknowledgments, and crashes before transmission. There is deliberately no automatic retry or failover. At-most-one application attempt is not exactly-once delivery: retained history and backups matter.

The same `paid-receipt-v1:${orderId}` native notification idempotency key is used, with admission orders excluded to prevent duplicate receipt paths. The merchant email-status panel includes native history when enabled. Payment wording confirms the original recorded amount, not shipment, tax invoicing or current refundable balance. Shipment notifications remain independently gated.

## Local verification

- 19 focused tests: existing provider/recovery/payment/shipment tests plus actual PostgreSQL native source/journal eligibility and immutable history, disabled configuration, concurrent dispatch/replay, Arabic/escaping, provider-response loss, local acknowledgment loss, invalid recipient and old capture cutoff.
- Full disposable native Medusa schema suite passed: Stripe/Moyasar authorization-only no-send; real native committed capture workflows for Stripe/Moyasar/iyzico followed by one synthetic Brevo native notification under concurrent/repeated ticks; signed merchant checkout/refund regressions and existing shipment/payment suite.
- Workspace typecheck and backend/dashboard production builds passed.

No real payments, external email sends, deployment or inbox checks were performed. Native capture receipts currently cover the three named card provider IDs, not NOWPayments or every supported wallet configuration. Supported full-refund/cancellation notices now have separate local verification; see [notification closeout](NOTIFICATIONS-CLOSEOUT.md). Real staging acceptance remains unfinished. Whole-project delivery status: [current checklist](CURRENT-CHECKLIST.md).
