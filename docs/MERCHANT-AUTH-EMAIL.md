# Merchant password reset and email verification — Brevo + Cloudflare

> Provider update: Brevo remains the default, with **SendGrid** available through the same Medusa provider interface. See [provider configuration and security-content boundary](NOTIFICATION-PROVIDERS.md). Confidential reset/verification mail deliberately invokes the selected provider class directly rather than persisting token content in native notifications. Existing auth gates, encrypted queue, single-account scope and deferred real-delivery acceptance remain unchanged.

Status: source implemented; delivery/runtime/security acceptance pending. Off by default.
Scope is Medusa **staff/user** emailpass accounts and the custom Next.js merchant dashboard.
Storefront customer accounts use a separate bridge/security enrollment; see
[CUSTOMER-LIFECYCLE-SETUP.md](CUSTOMER-LIFECYCLE-SETUP.md). This does not create staff accounts or
change staff permissions. Verification is mailbox proof displayed in Account security,
not a login-blocking rule; it never prevents password recovery. No domain/DNS changes,
credentials, outbound mail or migration application were performed during implementation.

## Implementation

- Login -> Forgot password -> generic accepted request -> encrypted email queue -> Brevo
  -> reset page -> explicit new-password submission -> sign in again.
- Settings -> Account security -> send verification -> email -> explicit Verify action
  -> refreshed security status. Existing staff can verify without creating a new account.
- English/Arabic text/RTL, existing dashboard styles. No new UI/auth runtime library.
- Fixed Brevo HTTPS transactional API; API key backend-only, no custom host/redirects.
  Uses a dedicated auth-mail transport, not the development notification sink. Does not
  replace the existing Medusa notification provider or introduce a second identity DB.
- Tokens use installed Medusa auth APIs: hashed single-use reset-token reservation,
  reset-purpose signed JWT with 15-minute expiry, native token consumption; verification
  uses native token provider (default 15-minute TTL and transactional replay rejection).
  Deployment MUST verify these actual installed APIs/schema and semantics, not merely
  assume that every package advertising the same version has equivalent behavior.
- Identity must map to one real staff user plus one emailpass provider identity whose
  auth-identity user_id agrees. Customer-only, ambiguous, missing and mismatched identities
  receive no recovery email. Email normalization is lowercase; legacy inconsistent records
  need explicit reconciliation, never an automatic rewrite or duplicate staff account.
- Request/confirmation routes behind the dashboard BFF need a server-only independent
  bridge secret. BFF requires exact configured Origin, rejects cross-site requests,
  bounds streamed JSON to 6 KB, and never exposes bridge/Brevo secrets upstream to browsers.
- Reset requests always return the same accepted body/status for unknown accounts,
  rate limiting and provider/identity failure once bridge/configuration passes. Provider
  delivery is queued, not awaited, with a response floor; this is not a proof of constant
  timing. Deploy trusted edge IP/bot limits as additional DoS protection.
- Shared PostgreSQL HMAC-keyed limits: five requests/hour per normalized email or staff
  user with a 60-second same-hour cooldown; 250 combined admission attempts per UTC day,
  including unknown identities/failures. Hour-boundary requests can be less than 60 seconds
  apart. Confirmation attempts limited globally to 120/hour per operation. No raw email,
  IP, password or token in counter rows. Global budgets protect costs, not availability:
  sustained public abuse can exhaust them; edge protection is a deployment requirement.
- Queue payload encrypted/authenticated AES-256-GCM with random nonce and HKDF-derived
  key from the bridge secret; origin/sender bound as associated data. Event is
  `merchant.auth_email_requested`. Requires configured Redis event bus and worker.
  Subscriber discards expired messages before attempting delivery. Transport has no
  immediate retry; broker redelivery can duplicate the same email/link, never a password
  mutation. API acceptance is NOT inbox delivery. Monitor exhausted retries/queue delays
  and Brevo bounces; no automatic secondary-provider failover or delivery dashboard exists.
- Links put tokens in fragments (not query/access-log URLs), remove fragment from history
  on mount and consume only on explicit POST. Referrer policy is no-referrer. Reloading a
  token page after removal requires reopening the email link. Password manager autofill
  supported; reset password must be 16–128 characters and confirmation must match.
- Reset consumes token, persists a staff session fence, changes native credentials, emits
  native credentials-updated event; no automatic login. Uncertain failure after consumption
  requires a fresh link; no unsafe replay. Old staff bearer/session admissions and refresh
  are rejected by fence while security rollout enabled. A login in the same second may need a retry.
  Already-admitted requests/refresh/login races cannot be retroactively undone; these are
  explicit concurrency acceptance cases, not a universal instantaneous-revocation claim.
  Machine secret API keys are independent credentials, not revoked by a staff password reset.
- Changing staff email does not mark the replacement verified: current email and identity
  must match the verified record. Reset does not silently mark email verified. No login
  gating, MFA enrollment/recovery, invitation/provisioning or email-change UX is added.

## Configure without breaking existing Cloudflare email

1. Create/use your merchant-owned Brevo account. Obtain approval/transactional access as
   required by Brevo. Add `webkmt.com` as a sending domain and `no-reply@webkmt.com` as sender.
2. Inspect existing Cloudflare DNS first (export/backup records). Preserve website records,
   MX records and existing Email Routing/mailbox destinations. Outbound Brevo delivery
   does not require moving nameservers, changing incoming mail or hosting a mailbox.
3. Add **only the exact account-issued authentication/branded records shown by Brevo**.
   Do not guess verification codes, DKIM selectors, targets or SPF includes from this guide.
   DKIM CNAMEs must be DNS-only (not proxied) with CNAME flattening off for those names.
4. Preserve/reconcile existing SPF and DMARC. Do not publish a second SPF policy or duplicate
   `_dmarc` record, weaken an existing policy, or replace incoming routing. If a supplied
   record conflicts, reconcile before saving. Brevo's current account setup determines
   whether branded return-path records are needed. Verify DKIM/DMARC alignment in received
   headers, not merely the “domain authenticated” screen.
5. Disable click/open tracking for authentication messages in the provider configuration;
   confirm resulting links are intact. Set billing/quota alerts and keep this auth stream
   separate from marketing that could consume the same daily account allowance.

References (account-issued records take precedence):

- https://help.brevo.com/hc/en-us/articles/35337929909778-Set-up-your-domain-in-Brevo
- https://help.brevo.com/hc/en-us/articles/16045394674066-Troubleshooting-issues-with-domain-authentication-Brevo-code-DKIM-DMARC

## Deployment configuration

Backend server-only environment:

```dotenv
MERCHANT_AUTH_EMAIL_ENABLED=false
MERCHANT_AUTH_SECURITY_ENABLED=false
BREVO_API_KEY=
MERCHANT_EMAIL_FROM=no-reply@webkmt.com
MERCHANT_DASHBOARD_ORIGIN=https://your-dashboard-host
MERCHANT_AUTH_BRIDGE_SECRET=
```

Dashboard server-only environment: same enabled flag, exact HTTPS origin **without trailing
slash/path**, and same bridge secret. Never use NEXT_PUBLIC variants. Generate an independent
random >=32-character ASCII base64url/hex bridge secret (max 256); never reuse JWT, cookie or
Brevo secrets. Existing `REDIS_URL` and DB must be configured. Backend fails startup on enabled
invalid configuration. Full-stack Compose now forwards these values; no real values are stored.
Per-merchant deployments use independent secrets and origins, not a shared agency API key.

Deploy with feature OFF. Back up and quiesce writers, review and apply the **two new
merchantSecurity migrations** (rate counters and session fences) along with required native
Medusa auth schema. These are separate from the **twelve unapplied payment-ledger migrations**;
do not mistake a general db:migrate for an auth-only operation. Follow DEPLOYMENT.md's stopped-
writer migration review, not blind execution against merchant data. No migration was applied.

Run staging acceptance, then set backend `MERCHANT_AUTH_SECURITY_ENABLED=true` permanently
and enable the email flag in backend and dashboard; restart/redeploy both. No source-code release gate is needed for this independent auth feature. HTTPS is
required, including local rehearsal via a proper HTTPS staging origin. Never enable a demo
sink as if it delivered recovery mail. Keep the existing merchant cookie/proxy protections.

Once deployed, **keep `MERCHANT_AUTH_SECURITY_ENABLED=true` even when disabling email**.
For a delivery outage, switch only `MERCHANT_AUTH_EMAIL_ENABLED=false`: session/JWT
fences and native staff-reset bypass rejection remain enforced. Turning off security or
deleting fences can revive old JWTs. Any rollback of security needs an approved full
JWT/session-secret rotation with stopped writers. Session-fence downgrade refuses populated
evidence. Native customer endpoints
remain outside this feature; native user emailpass reset/update endpoints intentionally
reject while security rollout is enabled so they cannot bypass the staff-bound/session-invalidating flow.

Changing bridge secret, origin or sender invalidates queued encrypted mail. Drain/expire the
<=15-minute pending queue first, rotate securely with both services stopped, and request fresh
links. Bridge rotation also changes limiter HMAC keys; never rotate as a rate-limit workaround.
Old JWT/session fences must survive backup/restore; DB owners can bypass them and must be
trusted/restricted. Only expired rate-counter rows are cleaned (each minute, up to 5,000 rows with a five-second SQL timeout);
no session, credential or verification evidence is deleted by cleanup.

## Pending deployment acceptance

- [ ] Native auth schema/API compatibility and migration/upgrade/rollback review on restored data.
- [ ] Real Brevo account/sender authentication, SPF/DKIM/DMARC headers, Gmail/Outlook delivery,
      AR/EN rendering, spam folder, tracking disabled, quota/bounce/retry handling.
- [ ] Forgot/reset success; non-staff/unknown/mismatched emails get identical public response;
      no secrets in proxy/app/error/broker logs; origin spoofing/CSRF/body bounds rejected.
- [ ] Expired/tampered/used token, newer reset request, verification replay and concurrent
      confirms across replicas; only one password update succeeds; no account enumeration.
- [ ] Old staff cookie/JWT/refresh rejected, new login accepted, native MFA remains intact;
      reset-vs-login/refresh races documented/resolved before strong revocation claims.
      Customer bearer/session refresh, machine API keys and existing merchant operations preserved.
- [ ] Send/resend/global limit atomicity, clock sync, bot/edge controls, process restart,
      queue worker retry/timeout/expiry, key rotation and restore; no destructive demo actions.
- [ ] Real populated AR/EN/RTL/mobile forms and session transport in deployment. Arena preview
      login issue remains deferred; do not introduce a bypass for browser testing.

`tests/merchant-email.test.cjs` contains pure/mock fixtures only: **7 passed locally**. It is not
an end-to-end security certification. Payment activation, M5 completion, storefront recovery,
real S3/CDN and production certification are not delivered by this authentication slice.

## Development checks recorded

Workspace `pnpm typecheck`, backend `pnpm --filter @bubbles/backend build`, and dashboard
`pnpm --filter @bubbles/dashboard build` passed. New auth routes were included as dynamic
routes in the dashboard build. `pnpm test:merchant-email` rebuilds the backend and runs the seven pure/mock fixtures covering
configuration, bilingual links, fixed Brevo transport/error redaction, disabled guards, reset bypass
rejection and encrypted queue envelopes. No actual mail or account/DNS changes were made.
Migration generation is not application. Native recovery, queue and session end-to-end acceptance remain open.

The one-account merchant scope does not require staff invitations or roles. Existing Medusa
user/staff terminology here describes native authentication identities, not additional dashboard users.
Reuse this fixed Brevo API integration for the next transactional notification slice rather than
introducing another email framework. Current dev notification sink is not delivery. A staging paid-admission receipt consumer now reuses this transport; see [order notifications](ORDER-NOTIFICATIONS.md). Normal native captured-card order and shipment
email wiring is not yet implemented; do not send purchase confirmation at inventory reservation or
from a browser redirect. It must follow the authoritative completed/paid order, not an unpaid
prepared order. Credentials, sender/domain verification and DNS checks remain deferred until
immediately before test deployment.
