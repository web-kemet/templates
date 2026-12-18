# Order email — staging checkpoint

> **Current notification-slice closeout:** local implementation and synthetic acceptance cover merchant recovery/verification, admission and native-card payment receipts, the existing guarded manual-shipment action, and confirmed full-refund/cancellation notices. See [coverage, exclusions and deferred deployment acceptance](NOTIFICATIONS-CLOSEOUT.md). Default off; no real delivery/deployment acceptance. Whole-project delivery status: [current checklist](CURRENT-CHECKLIST.md). This supersedes older notification checkpoint statements below.


> Shipment extension: [committed manual mark-as-sent messages](SHIPMENT-NOTIFICATIONS.md) are now implemented through the same Medusa providers, with their own explicit enable flag/watermark and durable journal. This document's paid-receipt scope is unchanged. Orders status combines both kinds when enabled. Native captured-card receipts and confirmed full-refund/cancellation notices are now locally tested. Non-admission shipment flows require a separate order-operations implementation.


**Implemented and locally tested: an original-payment receipt for admission-accounted orders. Not the complete notification milestone; not production-ready.** Whole-project delivery status: [current checklist](CURRENT-CHECKLIST.md). No live mail, user credentials, domain/DNS changes, merchant migrations or reseeding were performed.

## Current provider boundary

Delivery now uses Medusa's notification-provider abstraction with a deployment choice of **Brevo or SendGrid**. Order receipts go through the native notification module; confidential auth messages use the same configured provider class directly to avoid persisting recovery content. The durable dispatch journal remains in force. See [provider choices, configuration, privacy and verification](NOTIFICATION-PROVIDERS.md). Brevo-specific descriptions below identify the first delivery transport; they are not a vendor lock. Native notification history now stores order-recipient/provider/status records in addition to the small dispatch journal.

## Scope and reuse

- Reuses the existing Brevo transactional HTTPS transport or the official Medusa SendGrid provider/SDK, selected once per installation. No custom broker or generalized messaging framework was added. Merchant reset/verification uses the same provider classes without persisting security-token mail in native notification history.
- Sends EN/AR original-payment receipt text from the immutable server-side admission quote and its hash. Recipient/currency must agree with the native order. Amounts use existing exact fiat validation, not floating-point rounding. Text is escaped; no public order links, guest capabilities, address details or payment secrets are emailed.
- This receipt states that the **original payment was recorded**. It is not a tax invoice, live order-status assertion or shipment confirmation. Store/sender are per-install configuration, not hard-coded client branding.
- Only `gateway_admission_accounting` joined to `gateway_admission_paid_event` with `gateway.order.paid.v1` qualifies. Prepared carts, redirects, unverified webhooks and missing paid facts do not qualify. Orders older than the explicit start watermark are excluded, preventing accidental historical backfill. Canceled/deleted orders and any existing refund request are excluded when selecting work. A refund that starts after selection cannot retract an already dispatched original-payment receipt.
- **Current coverage is the guarded paid-admission path (including the native NOWPayments fixture), not ordinary native Stripe/Moyasar/iyzico orders without admission accounting.** Normal native card-order receipts, non-admission shipment/refund/cancellation notifications and customer auth mail remain unfinished. No payment/provider code or acceptance gate was expanded to generate these messages.

## Delivery safety and the small dispatch journal

The installed Medusa 2.23.2 notification implementation was inspected before choosing this approach. Its idempotency-key path explicitly leaves concurrent-key locking unresolved, and notifications marked failed can be retried. That alone does not distinguish an upstream rejection from a lost response after Brevo acceptance.

A small `merchant_order_email` journal is therefore added to the existing ledger migrations (`Migration20261219130100`); no new module/database or queue is introduced:

1. A once-per-minute job selects one eligible paid source with a PostgreSQL row lock and `SKIP LOCKED`.
2. It validates/renders the source and **commits** a unique order dispatch (`unknown`) before HTTP. Invalid sources receive `review` without an HTTP call, so one invalid order cannot starve later orders.
3. The native Medusa notification module invokes the selected adapter. Brevo uses a fixed `https://api.brevo.com/v3/smtp/email` POST with a 10-second timeout and rejected redirects; SendGrid uses the official adapter/SDK. Native success from the expected provider is recorded as `accepted`. No response body, headers, message payload, recipient or credential is put in application errors.
4. Brevo acceptance is **not inbox delivery**. An HTTP error, timeout, lost response, crash before HTTP, or lost local acceptance write remains `unknown`. Subsequent ticks do not automatically resend it. This favors avoiding duplicate dispatches over guaranteed delivery; some unknown messages may never have reached Brevo.
5. Schema guards prevent removal/reset, direct accepted-row insertion and downgrade of populated history. The only normal update is unknown → accepted after the call returns. The journal stores a message hash, not another copy of the recipient/body. Native order/payment/stock records are not mutated by this worker.

This is an at-most-one application dispatch policy per retained order record, not an exactly-once email/inbox guarantee. Do not delete/reset journal rows to retry, or claim that an unknown result means failure. There is no resend/reconciliation endpoint in this checkpoint. Review the provider account before any separate manual customer follow-up. Provider delivery/bounce webhooks and automated reconciliation are not implemented.

## Merchant status

Orders includes an EN/AR read-only status panel, backed by authenticated `/admin/order-emails` GET. It uses native admin authentication and existing merchant session protections, rejects customer/machine actors, disables caching, and returns the latest 20 order IDs/states/timestamps only. It does not expose recipients, bodies, credentials or hashes. This follows the single-account scope; no staff roles or gateway-vault permissions were added.

- `accepted`: email provider API accepted; delivery unverified.
- `unknown`: committed dispatch, outcome uncertain; do not automatically resend.
- `review`: invalid source; no send attempted.

No journal query occurs when the email feature is disabled. Failure to load status is shown as unavailable, not as zero successful messages.

## Gates and later setup — no user action now

Default `ORDER_EMAIL_ENABLED=false`. Enabled startup requires all of:

- `PAYMENT_CHECKOUT_STAGE=isolated-staging` and `MERCHANT_TEST_CHECKOUT_ENABLED=true`.
- Backend-only key for `MERCHANT_EMAIL_PROVIDER=brevo|sendgrid` (`BREVO_API_KEY` or `SENDGRID_API_KEY`) and valid `MERCHANT_EMAIL_FROM`.
- `ORDER_EMAIL_STORE_NAME` for the independent installation.
- `ORDER_EMAIL_START_AT`, an exact UTC timestamp such as the format `YYYY-MM-DDTHH:mm:ss.sssZ`, selected before test delivery. Do not silently backdate it.

The production Compose recipe explicitly keeps order emails off. The auth-email flag does not enable order receipts, and order receipts do not require auth bridge/DNS setup during synthetic development. The new migration was exercised on disposable databases only. Apply normal backup/migration procedures before an approved staging deployment; never reseed.

Immediately before test deployment, consolidate with the existing [merchant email setup](MERCHANT-AUTH-EMAIL.md): privately provision the Brevo key, verify the actual installation's sender/domain, review existing MX/SPF/DKIM/DMARC without replacing inbound routing, review account-side tracking, quotas and bounce handling, choose the start watermark, then verify AR/EN inbox rendering and logs. No API key should be supplied in chat.

Do not enable this job after restoring a backup that predates possible sends without provider review and a deliberate new watermark. Restoring older dispatch history can defeat local deduplication. Retain notification evidence alongside native order backups. Real backup/restore and migration rollout acceptance remain open.

## Verification

- `pnpm test:order-email`: backend build, existing seven merchant-email synthetic regressions plus configuration/message/security fixtures and disposable PostgreSQL + loopback HTTP acceptance. Covers disabled no-I/O, staging gate, exact/escaped bilingual messages, source binding, unpaid/missing-fact/old/canceled/refund exclusion, concurrent ticks, duplicate processing, HTTP rejection, lost response, lost local acknowledgement, invalid-source review, journal reset/delete/truncate/downgrade rejection and narrow read projection.
- `pnpm test:checkout-native-schema`: fresh actual Medusa schema/migrations and a real guarded native paid-order quote → committed email dispatch → synthetic Brevo acceptance → duplicate tick with no resend. Existing payment/refund/dispatch fixtures still pass. This is not real-provider acceptance or native card-order email coverage.
- Workspace typecheck, backend build and dashboard production build pass. Populated deployed status/browser/auth acceptance remains open.
- Run native fixtures with a stable backend build: they load `.medusa/server` throughout execution. One repeat run timed out in the existing native crash probe while a simultaneous backend rebuild was replacing that directory; a subsequent isolated run passed. Do not rebuild concurrently with this suite.

Remaining notification work: normal native captured-card orders, shipment paths beyond the guarded manual-dispatch flow, any explicitly scoped cancellation/refund notices, operational inbox/bounce/quota handling, actual HTTP authorization and populated deployment UI, real delivery, restart/restore and release approval. Keep payments parked at their existing staging scope while adding those consumers; never confirm an unpaid prepared order.
