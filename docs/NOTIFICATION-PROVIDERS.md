> Customer-only verification/password-reset email now has a merchant self-service
> connection at Settings → Customer email. See [CUSTOMER-EMAIL-SELF-SERVICE.md](CUSTOMER-EMAIL-SELF-SERVICE.md).
> The deployment-selected configuration below still applies to merchant and order/lifecycle mail.

# Merchant email provider options

> **Current notification-slice closeout:** local implementation and synthetic acceptance cover merchant recovery/verification, admission and native-card payment receipts, the existing guarded manual-shipment action, and confirmed full-refund/cancellation notices. See [coverage, exclusions and deferred deployment acceptance](NOTIFICATIONS-CLOSEOUT.md). Default off; no real delivery/deployment acceptance. Whole-project delivery status: [current checklist](CURRENT-CHECKLIST.md). This supersedes older notification checkpoint statements below.


**Implemented:** deployment-selected Brevo or SendGrid, one email provider per independent installation, using Medusa's notification-provider abstraction. **Not production verified.** Whole-project delivery status: [current checklist](CURRENT-CHECKLIST.md). No account, key or DNS action is needed from the user until immediately before test deployment.

## Options offered to the merchant

| Option | Implementation | Current boundary |
| --- | --- | --- |
| Brevo (default) | Small `AbstractNotificationProviderService` adapter around the existing fixed-origin transactional HTTPS transport | HTML + plain text; 10-second HTTP timeout; HTTP 201 means API acceptance only |
| SendGrid | Native Medusa provider using isolated official `@sendgrid/mail` **8.1.6** clients | Sends subject + plain text + HTML with a ten-second timeout. Isolated clients prevent customer-account changes from overwriting merchant/order credentials in a process-global SDK singleton. Real delivery/quota/timeout acceptance remains open |
| SES, Postmark, Resend, Mailgun, SMTP | Future options through the same interface | Not installed, implemented, selectable or verified in this checkpoint. Add a compatible supported Medusa adapter only when required |

No provider-selection/credential dashboard or multi-provider failover is added. Merchant chooses during installation; installer sets backend secrets/configuration. Orders shows supported options, the currently configured provider when enabled, and provider-neutral delivery status. Selecting a provider does not activate unfinished payment/order features.

## Configuration — later, not a request for secrets now

```dotenv
# Exactly one; default preserves existing Brevo installations.
MERCHANT_EMAIL_PROVIDER=brevo
MERCHANT_EMAIL_FROM=
BREVO_API_KEY=
SENDGRID_API_KEY=
```

For SendGrid choose `MERCHANT_EMAIL_PROVIDER=sendgrid` and privately provision its key; an inactive Brevo key is not required. For Brevo choose `brevo`; no SendGrid key is required. No key is sent to the dashboard or included in errors. Unknown provider values, missing selected credentials and invalid senders fail closed when email is enabled. There is no fallback to a different provider/account.

`MERCHANT_AUTH_EMAIL_ENABLED` and `ORDER_EMAIL_ENABLED` remain separate activation gates, off by default. The native Medusa notification module registers only the selected real provider when either email feature is active. When both are inactive, development retains its explicit non-delivering sink; production has no configured development sink. A sink result is not accepted as real order-email acceptance.

`ORDER_EMAIL_ENABLED` still requires isolated payment staging, the explicit start watermark and per-installation store name; production Compose forces order receipts off. Auth mail retains the bridge, security/session, Redis and trusted-origin requirements. Compose forwards the provider choice and optional selected credential; it does not enable mail merely because a key exists.

Restart the backend/worker after changing provider, sender or credentials; this is not a live runtime toggle. Drain/expire confidential auth-email queue work before changing the sender/bridge/origin. Preserve order dispatch and native notification history; a provider change must never clear unknown/sent records or replay historical paid events.

## Shared architecture and safety

- Business code produces provider-neutral subject/plain-text/HTML content. Providers receive the same internal `merchant-rendered-v1` DTO and reject unsupported channels/templates, sender overrides, arbitrary provider data and attachments.
- Order receipts call the public `Modules.NOTIFICATION.createNotifications` API. Native Medusa chooses the registered provider, records its provider ID and notification status, and invokes its `send` implementation. Only native success from the expected selected provider is accepted locally; pending/failure, missing response and sink/wrong-provider results remain uncertain.
- The existing PostgreSQL once-only dispatch journal remains the outer authority. Claim commits before calling Medusa. Neither SDK errors, lost responses, native acknowledgement loss nor switching provider permit automatic resend. Medusa idempotency is an additional guard, not a substitute for the journal's concurrency/unknown-outcome protections. Do not manually retry its failed native notifications outside that policy.
- **Confidential recovery/verification exception:** these messages call the same configured Medusa provider class directly instead of `createNotifications`. This avoids putting recovery content into ordinary notification history. Their existing encrypted expiring queue and auth protections remain intact. This path intentionally does not claim a persisted native notification audit trail or exactly-once delivery.
- Native order notification history now retains recipient/sender and resource/provider/status data. The application passes inline content rather than putting it into `data`/`provider_data`; the pinned native schema does not persist inline content. Treat native notification records as personal data in access, retention and backup policies. Do not infer that a future Medusa version has the same persistence behavior without review.
- No native notification dependency, Medusa event or provider response authorizes a new payment, refund, shipment or tax-invoice claim. Existing [order notification scope](ORDER-NOTIFICATIONS.md) remains unchanged: native captured-card and confirmed full-refund/cancellation consumers are locally tested; the guarded manual-shipment consumer is implemented with synthetic native verification (see [shipment scope](SHIPMENT-NOTIFICATIONS.md)).

## Verification and release gates

`pnpm test:order-email` rebuilds the backend and runs merchant-email, order-dispatch and provider fixtures. Coverage includes configuration selection, inactive credentials, both provider classes, official SendGrid SDK stubs, sanitized errors/no fallback, public native-service delegation, rejection of non-success/wrong-provider outcomes, and confidential direct-provider delivery. Existing PostgreSQL/loopback HTTP deduplication/lost-response tests remain in the suite.

`pnpm test:checkout-native-schema` uses fresh actual Medusa tables/container/registry with synthetic delivery only: a guarded paid admission dispatches through the native Brevo provider, then a separate module startup selects SendGrid, retains Brevo history, sends through the isolated official SDK with a transport stub and checks same-key native replay without another send. Do not run backend builds concurrently: fixtures load the compiled backend throughout.

Still required: live provider accounts/sender/domain approval, account-side tracking review, real AR/EN inbox rendering and spam/bounce/quota behavior, native HTTP/status/browser acceptance, upgrade/backup/restore and provider-switch operational acceptance. Keep existing MX/SPF/DMARC/inbound routing intact; use only actual provider-issued verification records. No DNS changes or secrets in chat.

Recorded locally for this checkpoint: **16 tests passed**, workspace typecheck, backend build, dashboard production build, and full disposable native schema/provider-switch suite passed. Provider traffic was synthetic throughout. No merchant database migration, provider account activation or live email was performed.

Shipment extension: the same public native notification boundary now handles committed manual-shipment facts using a distinct idempotency key and separate immutable journal. Local suite is now **17 passing tests**; actual native rollback/no-send and committed shipment/provider acceptance pass. Provider delivery is still synthetic.
