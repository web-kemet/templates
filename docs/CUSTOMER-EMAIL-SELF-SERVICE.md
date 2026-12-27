# Merchant-managed customer security email

**Settings → Customer email** (`/{locale}/settings/email`) now connects a merchant's
Brevo or SendGrid account for customer email verification and password reset.
The merchant saves a provider, verified sender and API key, checks the sender,
then explicitly activates. Saving replacement details pauses customer security
mail until checked and activated again. Disable removes the primary saved key.
These settings do not change merchant authentication mail or order/lifecycle mail.

## Installation infrastructure (not merchant credentials)

Apply the merchant-security migration `Migration20261226000100` normally.
The installer provisions:

- `EMAIL_PROVIDER_SETTINGS_ENABLED=true` on the backend;
- the existing shared credential vault: `PAYMENT_INSTALLATION_ID`,
  `PAYMENT_CREDENTIAL_ACTIVE_KEY_ID`, `PAYMENT_CREDENTIAL_KEYS`;
- `GATEWAY_SETTINGS_OWNER_IDS` containing the single installed merchant ID;
- `MERCHANT_DASHBOARD_ORIGIN` (exact HTTPS origin);
- `CUSTOMER_AUTH_SECURITY_ENABLED=true`, a unique generated
  `CUSTOMER_AUTH_BRIDGE_SECRET`, exact HTTPS `CUSTOMER_STOREFRONT_ORIGIN`, Redis,
  and the existing event-bus/customer-session infrastructure;
- the matching bridge/origin and `CUSTOMER_AUTH_EMAIL_ENABLED=true` in the
  storefront deployment, enabling its existing customer-security controls.

For a fresh merchant-managed deployment, the backend's legacy
`CUSTOMER_AUTH_EMAIL_ENABLED` can remain false: activation is read from the database,
not this legacy switch. No backend Brevo/SendGrid credential is needed for this
customer-only path. Legacy merchant/order email configuration remains independent;
if enabled, its existing installer-provided configuration is still required.
The shared vault and owner IDs do not require enabling payment draft settings.
Never enter private credentials in a ticket, Git file or conversation.

## Merchant workflow

1. Verify a sender/domain with Brevo or SendGrid, including required DNS records.
2. Create a restricted key permitting sender reads and transactional sends.
3. Save connection details using the merchant's current password and fresh
   authenticator code if MFA is enabled. Keys/passwords are never returned.
4. Check sender. A fixed-origin **GET** checks provider-listed verified sender
   evidence; no email is sent. A sender absent from the bounded response is refused.
5. Within 15 minutes, explicitly activate with fresh password/MFA confirmation.
6. During authorized provider acceptance, request and consume an actual customer
   verification and password-reset link. Sender evidence is not proof of send
   permission or inbox delivery. No real-provider acceptance was run in this work.

The software uses the existing Brevo adapter and the official SendGrid SDK with an isolated client per
provider instance. The upstream Medusa SendGrid adapter uses a process-global SDK
account, so it cannot safely support separate customer and merchant/order accounts.
It does not change the notification module's provider registration or restart a
worker when the customer-only account changes. Confidential links still use the
existing encrypted queue and bypass native plaintext notification history.

## Failure and retention behavior

- Persisted revisions and a transaction-wide singleton lock reject stale or
  concurrent writes, including racing first saves.
- Sender checks/activation are password/MFA protected and persistently throttled.
  Checks have a ten-second transport timeout, a 64 KiB response bound, fixed
  HTTPS endpoints and no redirects, retries, provider-body logging or fallback.
- Once a merchant row exists in managed mode, a disabled, unverified or undecryptable
  connection never falls back to an installer account. Keep the managed-mode
  infrastructure switch enabled; use the merchant's Disable control to pause mail.
- Configuration changes clear sender-check evidence. Activation validates the
  customer security/bridge/origin/Redis prerequisites as well as recent evidence.
- An uncertain write clears entered secrets and blocks further form operations
  until a reload reads persisted status. A reload is a read, not a repeated write.
- Changing the sender deliberately invalidates previously queued envelopes bound
  to the old sender; request fresh links. Do not replay queue history automatically.
- Keys are sealed through the existing versioned vault with a distinct customer-email
  purpose, installation, credential version, provider and sender binding. Old vault
  keys must remain available while referenced credentials/backups need them.
- Disable clears the current ciphertext. It cannot erase retained backups or revoke
  a provider key; rotate/revoke it with the provider and apply backup retention.
- Settings/audit tables hold sender/provider/account configuration, not token content.
  Audit events contain actor ID, revision, operation and timestamp only.

Local evidence includes actual PostgreSQL migrations/lifecycle/concurrency, existing
vault and email regressions, actual native authenticated API saves/disable in independent
installations, and EN/AR/TR browser workflows with synthetic provider transport.
Production/provider acceptance and the platform's other release blockers are separate.
