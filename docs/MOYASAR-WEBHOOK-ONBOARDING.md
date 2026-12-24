# Moyasar test webhook onboarding

## Supported local implementation

Disabled by default; isolated staging only. This adds short-lived challenge receipt and an owner-only password/MFA-protected reveal for **manual confirmation in Moyasar**, not payment finalization or automatic provider verification. No outbound provider request is made by this feature. It reuses the existing merchant credential vault and shared step-up limiter; it creates no parallel payment system.

- Enable only `MOYASAR_WEBHOOK_ONBOARDING_ENABLED=true`, with the existing merchant-test installation and saved **test** Moyasar credential draft. `MOYASAR_WEBHOOK_URL` must be a fixed HTTPS URL ending `/integrations/moyasar/webhook`, without query, fragment or URL credentials. The Compose backend derives it from `BACKEND_HOST`.
- Save the same strong independent webhook secret in the merchant draft and the provider's test dashboard. Never put credentials or verification codes into chat, command arguments, URLs or logs.
- The provider's `webhook_verification` payload does not require `live`; explicit live mode is refused. Validate event/webhook UUIDs, six-digit string code, creation time/expiry and shared secret before storing anything.
- Only encrypted challenge evidence is retained. Identical replay is idempotent and cannot extend expiry; conflicting replay is rejected. Intake is serialized and limited to 60 new authenticated challenges per installation/hour. The request body is limited to 16 KB.
- Owner status returns no code. Revealing the latest unexpired challenge for the current credential version requires the existing authenticated owner bearer, write-origin boundary, fresh password/MFA and shared step-up admission (five/15 minutes, at least one minute apart). Responses are private/no-store. The admin body limit is 4 KB.
- English, Arabic and independently written Turkish guidance appears on Payments → Moyasar → test setup. A successful action clears the password field. The code disappears from the rendered page after at most one minute or earlier at expiry. This is not a guarantee of memory erasure or protection against screenshots/browser extensions; treat the displayed code as private.
- A five-minute job deletes up to 500 expired records per run after a one-hour grace period, using the full installation/event identity. Cleanup runs even if onboarding is paused. The migration refuses downgrade while retained records exist. Normal credential-vault key retention/rotation obligations still apply.
- `MOYASAR_WEBHOOK_INBOX_ENABLED` remains independently off. Receiving or manually confirming a challenge does **not** enable that inbox, settle a payment, update money/stock, select checkout or demonstrate payment-event delivery. Live and crypto admission remain closed.

## Merchant click checkpoints — only after authorized staging rollout

1. Open Payments, choose Moyasar and test setup. Save the merchant-owned test credentials and independent webhook secret using the existing protected form.
2. Confirm that the webhook setup section shows the intended public HTTPS backend URL. If unavailable, stop and ask the operator; do not improvise another URL or switch to live mode.
3. In the **Moyasar test dashboard**, add that webhook URL and the same secret, then request the verification code. Complete Moyasar's own account verification if prompted.
4. Refresh the shop dashboard. A received-code message is receipt evidence only. Enter your password and authenticator code if enabled, then click Show verification code.
5. Match the displayed webhook ID with the provider entry. Enter the six-digit code in Moyasar's Verify Webhook action. Do not share it with support/chat.
6. Check the provider's verified state there. This application deliberately does not label the webhook verified from receipt/reveal alone.
7. If missing/expired, request a new code in Moyasar and refresh. Verification notifications are sent once, not retried; expired/unverified events are not backfilled. Do not brute-force codes. Provider validity is 30 minutes and its wrong-attempt limit is five.
8. Separately execute the approved sandbox purchase/refund and payment-event acceptance plan. Do not mistake successful onboarding for a completed payment journey.

## Evidence and limits

`pnpm test:moyasar-onboarding` builds the backend and uses a disposable, migrated native Medusa 2.23.2/PostgreSQL database. It checks encrypted receipt, absent `live`, authentication refusal, concurrent identical replay, conflicting replay, expiry, current-version rotation, unauthenticated owner-route refusal, retention, independent payment-inbox refusal and zero monetary/provider effects. The bounded Chromium component check covers three languages, password clearing, timed removal and disabled/waiting/expired states with a **synthetic server action**. Dashboard production build also passes.

These are not connected Next-session/MFA, public HTTPS, real Moyasar, provider-dashboard confirmation, payment webhook/reconciliation or target-worker acceptance. No credentials are required from the merchant for these local tests. No target has been changed.

## Provider references

- https://docs.moyasar.com/guides/dashboard/setting-up-webhooks
- https://docs.moyasar.com/api/other/webhooks/webhook-reference
- https://docs.moyasar.com/api/other/webhooks/verify-webhook

The manual dashboard flow is intentional; the verification API is not called automatically. Reconfirm provider behavior immediately before the authorized connected test.
