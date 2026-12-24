# Brevo delivery events and recipient suppression

## Delivered locally

The existing email senders now share a recipient-suppression check, backed by
PostgreSQL, when `BREVO_EVENT_MONITORING_ENABLED=true`.

- Public endpoint: `POST /integrations/brevo/events`, authenticated with an independent
  `Authorization: Bearer …` webhook token. No API key, secret query string, cookie or
  merchant browser session is accepted as a substitute.
- Merchant endpoint: `GET /admin/email-monitoring`, protected by native admin
  authentication and the existing merchant session fence. No write/unblock endpoint.
- Dashboard: **Orders → Email delivery monitoring**, English/Arabic/Turkish. Displays
  masked recipient addresses, latest 50 events, latest 50 blocked recipients and total
  blocked count. Disabled, empty and unavailable states are distinct. Refresh the
  Orders page to read new events; no background browser polling or external alert
  destination was added.
- Migration: `merchant-security/migrations/Migration20261224000100.ts`. No manual
  table installer, demo seed or provider connection is required. The normal backend
  migration command creates the two tables. Downgrade refuses nonempty evidence.
- Shared Compose backend configuration (including its CloudPanel entrypoint) passes
  the two new variables, defaulting to disabled/empty. No send flags are enabled.

## Provider event contract

Official schema reference: https://developers.brevo.com/docs/transactional-webhooks
and webhook configuration: https://developers.brevo.com/reference/create-webhook.

Subscribe only to these **transactional email** event selections in Brevo:
`sent`/`request`, `delivered`, `hardBounce`, `softBounce`, `blocked`, `spam`,
`invalid`, `deferred`, `unsubscribed` and `error` where supported by the account.
Provider subscription names are not always the names inside the event payload.
The endpoint accepts payload `event` values:

| Payload value | Local action |
| --- | --- |
| `hard_bounce`, `blocked`, `spam`, `unsubscribed`, `invalid_email` | Record event and permanently suppress future application sends to the normalized address |
| `soft_bounce`, `deferred`, `error` | Record failure/delay for review; no automatic permanent suppression or resend |
| `delivered`, `request` | Record provider report only; never clear a suppression or promise inbox/read receipt |

Required fields: `event`, `email`, `message-id`, and integer Unix-seconds
`ts_event` (preferred) or `ts`. Dates more than five minutes in the future are
rejected; old adverse reports are allowed because delayed reports must still stop
future sends. The endpoint accepts a single event or an array of 1–50 events, with
a 64 KiB body-parser limit. Do not enable opens/clicks/marketing/SMS/contact events
on this URL. An unsupported or malformed item rejects the whole batch with 400;
no partial acknowledgement or partial writes occur.

Authentication failure returns 401, a disabled/unavailable installation returns
503, and only a committed database transaction returns 204. Provider retries are
safe: a deterministic event identity deduplicates recipient/message/event/second.
Concurrent duplicate deliveries do not duplicate rows. Adverse updates are monotonic
by provider event time; a later delivery or an older bounce cannot lift a block.

The webhook token grants authority to submit reports. Configure it only on the
**correct merchant's transactional webhook**, preferably an isolated account or
provider-supported application-specific filter. There is no independent outbound
message-ID ownership registry in this slice. Authenticated events are interpreted as
recipient-level reports for this installation, not proven associations to a specific
native order/dispatch journal. Do not share the token across tenants/accounts.

## Safe activation — only at an authorized deployment checkpoint

No steps in this document were executed against staging or Brevo during development.
Use the existing project-only release/migration procedure; no host-wide changes.

1. Snapshot the project's database and release configuration. Include these tables
   in existing backup/restore protection; they contain personal data and delivery
   safety evidence. Stop this project's writers during its normal migration window.
2. Run the project's standard backend migrations, without reseeding. Confirm the
   new migration succeeds before enabling monitoring or senders.
3. Generate an independent 32-byte URL-safe token privately, for example with
   `openssl rand -hex 32`. Set `MERCHANT_EMAIL_PROVIDER=brevo`,
   `BREVO_EVENT_MONITORING_ENABLED=true` and `BREVO_EVENT_WEBHOOK_TOKEN` in the
   project's private operator environment. Restart only the matching backend/worker
   deployment. Do not put secrets in chat, source control, URLs or screenshots.
4. In Brevo create/update the merchant's transactional webhook for
   `https://<backend-host>/integrations/brevo/events`. Configure its custom header
   `Authorization: Bearer <the private webhook token>`. Use only the subscriptions
   above and batches no larger than 50 (single-event mode is fine). Never send the
   Brevo API key to this endpoint. Configure the edge to retain HTTPS and the
   Authorization header, enforce request limits and avoid logging headers/bodies.
5. Open Dashboard → Orders. Confirm monitoring is enabled, not “unavailable”. A
   deliberate wrong-token synthetic request must return 401 and create no event.
   Submit an authenticated synthetic event only for a controlled test address;
   confirm the event and suppression appear once, including on replay. It will
   deliberately block future application mail to that address.
6. At the separately approved actual-provider acceptance checkpoint, use controlled
   recipients/provider-supported test events to verify exact payloads, webhook
   authentication/retry behavior and real sender/inbox outcomes. Confirm sends to
   a suppressed test address do not leave the application. Do not intentionally
   send spam or mail arbitrary nonexistent addresses to manufacture bounces.
7. Refresh Orders to review recent adverse events and existing durable order notice
   attempts together. Provider acceptance is not delivery, and delivery is not read.

If the provider's actual payload/auth/header behavior differs, keep the endpoint
unactivated until resolved locally. Never weaken authentication to make a test pass.

## Send refusal, uncertainty and recovery

Suppression is checked immediately before the current application send paths:
customer verification/recovery, merchant verification/recovery, legacy paid/native/
shipment/refund receipts, and unified lifecycle notices. Missing database/schema/
scope or invalid monitoring configuration fails closed while enabled. Existing
anti-enumeration responses and confidential-message content handling are unchanged;
customers are not told whether an address is blocked. No auth tokens, message bodies,
subjects, provider reason strings, raw provider payloads or API keys enter these tables.
The generic raw Brevo transport is not itself a database-aware public mail service;
future application send paths must use the guarded helpers too.

A send already in flight when a webhook commits cannot be recalled. Checks do not
promise global serialization with provider delivery. The existing dispatch journals
remain authoritative: refusals caught by their conservative send-error handling
stay **unknown/review**, never accepted. The monitoring panel shows the recipient
block separately. Do not label an unknown historical attempt “definitely unsent”
based only on a later bounce/suppression. No automated retries, provider failover,
retroactive status rewrite or replay of previously claimed notices was added.

Keep monitoring enabled after activation. **Turning the feature off also removes
its application suppression checks; it is not an incident or token-rotation
procedure.** For incidents pause the affected application's email send flags and/or
block only webhook intake at the edge while retaining the suppression checks. Fix
configuration/storage, then review the existing unknown-send recovery guide before
resuming. Rotate the webhook token privately in the backend and provider; nonmatching
requests receive 401 during the coordinated change. Hash identities do not depend
on the token, so rotation does not clear evidence.

No merchant one-click unblock is provided. Do not switch providers, disable the
feature, delete records, change customer email or resend to bypass a complaint/
unsubscribe. An exceptional correction requires an operator to pause senders,
verify the original provider record and lawful recipient consent/applicability,
record the reviewed decision privately, and reconcile provider/local state under
an approved offline data-change procedure. Normal development must not delete
suppression evidence. An ordinary delivered report is never sufficient clearance.

## Privacy, retention and operating limits

`email_delivery_event` stores normalized recipient, bounded kind, provider event
time, local receipt time, deterministic event ID and a hash of the provider message
ID. `email_recipient_suppression` stores normalized recipient, adverse kind and time.
Full addresses remain in the private database to enforce exact recipient lookup;
merchant API/UI output masks the local part. Protect database access and backups.
Masking is not anonymization, and domains can still identify a person/organization.

The scheduled `email-monitoring-retention` job deletes up to 1,000 event rows older
than 90 days every ten minutes. Its bound may leave a temporary cleanup backlog;
verify the shared worker is running and monitor database/disk growth. Suppressions
never expire automatically. Retention/erasure requests need a reviewed policy that
does not silently restore delivery to opted-out addresses. The panel is a bounded
recent-activity view, not full searchable analytics, a provider health guarantee,
an external alerting system or confirmation that an inactive webhook is healthy.
Zero records may mean no traffic **or** incorrect provider setup: verify provider
webhook delivery logs during rollout and operating checks.

## Local evidence

Repeatable command: `pnpm test:email-monitoring` (builds the backend first). The
existing `test:order-email` regression command also includes the monitoring tests.

- Production backend build and dashboard typecheck.
- `node --test tests/email-monitoring.test.mjs tests/merchant-email.test.cjs tests/order-email.test.mjs tests/notification-providers.test.cjs tests/native-order-email.test.mjs tests/refund-order-email.test.mjs`: 25 passing checks.
- New tests use an isolated temporary PostgreSQL database and the actual compiled
  migration, event route, merchant route, persistence/suppression/read helpers,
  confidential/order send helpers, actual lifecycle dispatcher (minimal native SQL
  contracts) and retention job. They cover replay/concurrency,
  timestamps/normalization/order, batch rollback, database failure, admin refusal,
  masked output, blocked versus allowed sends and downgrade protection.
- EN/AR/TR monitor component is rendered with a synthetic admin adapter for populated,
  disabled and failed states. Existing merchant mail/refund/native receipt regression
  checks pass. No actual provider HTTP, public-edge webhook or mailbox acceptance.
