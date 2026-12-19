# Shared authentication abuse protection

Status: backend implemented and locally verified against actual Medusa/PostgreSQL;
**not enabled/accepted on the VPS**. Overall product estimate remains about 60%.
No VPS changes, new provider account, Redis credentials or user secrets were required.

## Infrastructure choice

The installed native Medusa password routes were inspected: they do not provide the
shared request budgets needed here. Existing frontend `auth-limit.ts` guards are process
local and cannot protect direct backend calls. Reuse the already installed PostgreSQL
`merchant_email_limit` infrastructure with atomic SQL counters instead of adding another
identity system, Redis client/pool or custom rate-limit framework. Native password checks,
authentication, tokens, customer workflows and recovery stay native/unchanged.

`src/lib/auth-abuse.ts` is a bounded middleware/counter adapter. No counter stores raw
email/IP/password/token; keys are namespaced HMAC identifiers using an independent
operator secret. Backend processes share counters in the installation database, including
across restarts. Separate installations must use separate databases/secrets.

## Enablement (operator only, immediately before public staging)

1. Back up and apply normal merchant-security migrations. The existing counter table is
   reused; `Migration20261223000100` adds an expiry index, not accounts or auth records.
2. Generate a new independent secret locally: `openssl rand -hex 32`.
3. In the private backend/deployment env, set `AUTH_RATE_LIMIT_SECRET` to that value and
   `AUTH_RATE_LIMIT_ENABLED=true`. Keep the same secret across all backend server/worker
   instances; never reuse JWT, cookie, auth bridge or payment keys. Never paste it into
   chat, Git, a URL or `NEXT_PUBLIC_*`.
4. Restart matching backend/worker services through the reviewed deployment procedure.
   Compose forwards both settings. Frontend configuration needs no secret/counter change.
5. Verify real ingress/proxy limits as well as backend 429/503 behavior before public use.

Templates keep the feature **off for controlled rollout**, consistent with existing
security migrations/flags. Off means the shared guard is NOT active; the local frontend
map is not production protection. Startup rejects malformed enabled configuration.
Database errors, missing table/configuration at runtime or counter timeouts fail closed
with generic 503 and `Retry-After: 60`; no memory fallback bypasses the shared guard.

## Protected paths / admission

With the flag enabled:

- `POST /auth/{customer|user}/emailpass`: shared login budgets, whether requested by
  the storefront/dashboard or called directly. Valid unknown/existing emails are charged
  identically. Malformed credentials get a generic 400 before native password work.
- `POST /auth/customer/emailpass/register`: independent signup budgets; password minimum
  12, maximum 128, consistent with the storefront. Emails are normalized for keys.
- Authenticated native `POST /store/customers` and custom
  `POST /store/customer-registration`: completion budgets keyed by native identity,
  after native authentication. The latter retains interruption/replay ownership checks.
- GET password login, emailpass callback aliases, unknown emailpass actor types, public
  merchant identity registration and `/auth/emailpass/user` creation are closed with
  generic 404. This installation uses native POST password login and protected offline
  first merchant creation—not public staff signup or OAuth callback password transport.
- Encoded actor paths, case-insensitive routing, absolute-form request targets and trailing slash variants receive the same policy.
- Auth requests and native/custom customer registration bodies are capped at 4 KiB.
  This also bounds native auth helper/MFA payloads; future providers must review this
  contract rather than assuming all callback methods/sizes remain supported.

Session/token operations are not password-login bypasses: they require an existing
native bearer/session. They are not falsely described as rate-limited by this feature.
Custom email verification/reset handlers retain their own existing admission/limit/
session-fence rules. Enabling this guard also closes native emailpass reset/update paths
for customers/merchant users, even if the older security flags are off: they must not
be an unmetered alternative to the guarded recovery flow. Until auth email/security is
properly configured, password recovery is unavailable, not silently routed to native
unguarded recovery. Normal password login and offline reviewed operator recovery remain.
Rate limiting does not enable email or replace the security rollout flags.

## Budgets

All attempts count, including successful logins and native duplicate-registration
rejections. Budgets are separate by action and actor type; customer and merchant logins
cannot exhaust each other's installation/source budgets. Login and signup are separate.

| Action                | Installation | Direct socket peer | Identity/email  |
| --------------------- | ------------ | ------------------ | --------------- |
| Login (per actor)     | 300 / minute | 300 / 5 minutes    | 20 / 15 minutes |
| Customer registration | 60 / minute  | 60 / 15 minutes    | 10 / 15 minutes |
| Customer completion   | 300 / minute | 300 / 5 minutes    | 30 / 15 minutes |

Each fixed window starts at the first admitted attempt. Expired counters reset atomically;
denied attempts do not extend expiry or increment without bound. There is no permanent
user lock/deactivation, password change or failed-login flag in the customer record.
An exhausted email bucket can temporarily deny legitimate logins: wait for the returned
cooldown. Distributed denial against a known email is not solved by these limits alone.
Password reset is independently limited/available; it does not erase login quotas.

A PostgreSQL transaction charges installation, then peer, then identity. A later refusal
commits earlier charges, so attackers cannot get free global attempts or unlimited new
identity rows by rotating email addresses. DB statement timeout is 2 seconds. Native
password work is never invoked after a counter denial. 429 has a generic body, private/
no-store caching and `Retry-After`; frontend messages remain generic, not account-existence
or exact-quota oracles.

Counter-only cleanup now runs each minute when auth or auth-email limits are enabled,
removing up to 5,000 expired counters per run with locked-row skipping and a 5-second
statement timeout. It never deletes session fences, native identities or verification/
financial evidence. Expiry still rejects/resets correctly if cleanup is delayed; storage/
vacuum/worker capacity needs target-host acceptance. Secret rotation starts new key
namespaces, so do not rotate as a casual way to reset quotas; old rows expire normally.

## Proxy boundary: intentionally conservative

The source is **`req.socket.remoteAddress` only**. `req.ip`, `X-Forwarded-For`,
`Forwarded` and `X-Real-IP` are not trusted for quota identities. IPv4-mapped peers are
normalized; an unavailable peer joins a shared fallback bucket. IPv6 addresses are not
aggregated into /64 networks. Global/account budgets still apply across changing peers.

Behind a Next.js server or reverse proxy, the peer is that server/proxy: the peer budget
is shared by its customers. This is safe against caller-supplied forwarded-IP spoofing
but is **not end-user-IP-aware edge protection**, and may throttle a busy shared proxy.
Do not "fix" it by trusting arbitrary forwarded headers or increasing thresholds blindly.

Before public CloudPanel staging: keep backend/Next published ports private/localhost,
use panel-managed Nginx, establish header overwriting/trusted hops and per-client-IP
request/connection limits at the actual edge, review NAT/shared-user behavior and test
that direct ingress cannot bypass the edge. The [CloudPanel candidate](CLOUDPANEL-STAGING.md) now includes loopback-only
publication, header overwriting and conservative edge limits with a fail-closed staging
allowlist. It is not runtime/deployment accepted; VPS changes remain paused. Network volumetric abuse,
credential-stuffing monitoring, challenges and blanket auth/session/MFA endpoint protection
are not claimed by this middleware.

## Verification

- Focused tests cover strict independent-key configuration, alias/unknown-actor policy,
  source header spoof resistance, native recovery closure and database-failure fail-closed behavior.
- Full disposable native suite: concurrent consumers admit exactly the quota; no lost
  increments; refusal preserves expiry; expiration restores admission. Existing native
  registration, customer/merchant lifecycle, refund/stock and notification guards pass.
- Actual HTTP: unknown-account login attempts reach 429 with Retry-After; the same quota
  is enforced by a **second backend process** sharing the database. Spoofed forwarded
  headers do not reset the quota. GET/callback/public-merchant/unknown-actor paths close;
  oversized bodies reject with 413.
- With the guard enabled, actual production storefront + disposable Medusa EN/AR account/
  cart and populated-order ownership browser suites pass, including interruption recovery,
  no-JS login, cart transfer, address checkout and cross-customer rejection.
- Logs: `.local/auth-abuse-{build,tests,native,http-browser,typecheck}.log`. No real Redis,
  HTTPS/Docker, email/payment traffic, load or CloudPanel proxy acceptance is implied.

## Signed-in password changes

`POST /store/customer-password` and `POST /admin/merchant-password` require native
bearer authentication plus the configured shared auth guard and respective
customer/merchant session-security flag. They use the existing atomic quota storage:
5 attempts per actor account / 15 minutes and 120 combined / 15 minutes before expensive
password verification. These are distinct from native login quotas. They do not need
transactional email configuration. Unknown/disabled/invalid attempts return generic
failure and the UI clears its local auth cookie; native authentication still rejects
anonymous and wrong-actor callers. No email/identity change fields are accepted.

Native emailpass password verification and existing enabled TOTP step-up precede
mutation. Identity changes serialize under an advisory lock, recheck the session fence,
and commit revocation before/after updating through the native auth service. A failure
can be uncertain; sign in with the new password first, then the old password or recovery.
No token is returned and already-admitted in-flight operations cannot be undone. As
with recovery, keep fencing enabled; sessions minted in the same second as revocation
may require signing in again after that second. HTTPS/proxy/provider acceptance remains
open. The merchant security page retains its verification/recovery controls.
