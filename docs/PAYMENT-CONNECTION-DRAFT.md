# Owner-only encrypted payment connection drafts

Status: source implementation, off by default; **NOT a complete connection/activation flow**.
This advances M5 merchant setup while native checkout safety work remains unfinished.
No real merchant credential or provider call was used. Migrations ran only in a fresh,
disposable PostgreSQL test cluster; existing merchant/demo databases were not changed.

## What exists

- Payments -> Merchant connection draft (`/{locale}/payments/connection`), Arabic/English;
  Turkish remains planned with the dashboard localization work. A draft-only disable button
  is available; no enable or live-payment stop/drain control exists.
- API key and IPN secret are password inputs; current staff password confirms a save.
  Inputs clear after each submitted attempt. Server action returns only revision/notice,
  never a password, credential fragment, ciphertext or version identity to the browser.
- Native admin authentication plus explicit installation-owner user-ID allowlist and bearer
  token required for backend reads/writes. Customers, machine API keys and cookie-only
  requests cannot manage drafts. Allowlist provisioning is installation/agency work,
  not another merchant credential. Full permission-administration UX is still pending.
- Save checks the owner's native emailpass password and matching auth identity. A native
  MFA challenge requires a fresh authenticator-app TOTP in the same attempt. The server
  verifies only the newly issued challenge, bound to that owner identity; no client-selected
  challenge IDs, reusable step-up token or recovery-code fallback. Enabled factors without
  a native challenge fail closed. Completion must be fresh and within two minutes.
  Dashboard login now handles native password/TOTP before issuing a session cookie; its
  partial token stays server-side. Recovery-code login is not supported in this interface.
  **Do not disable MFA.** Keep the draft feature off until database/browser acceptance.
  Native TOTP replay controls apply: a login code may not be reusable immediately for save;
  wait for a new authenticator code. A successful challenge may be consumed even if the
  later revision/DB save fails; retry with fresh credentials/code after the save throttle.
- Persistent PostgreSQL throttle shared by installation: at most five step-up attempts per
  15-minute window, at least 60 seconds between attempts, using DB time and row locking.
  Counts persist after bad password; unknown/non-owner callers cannot consume this budget.
- Each save produces a new AES-256-GCM encrypted credential version. Fresh nonce per field;
  authenticated context binds schema, provider, installation, version and field. Swapping
  API/IPN ciphertext or restoring against the wrong installation/key fails closed.
- Database singleton row lock and exact revision check/CAS prevent stale draft overwrite.
  Saving credential version, pointer/revision and nonsecret audit is one DB transaction;
  audit failure rolls back the save. Disposable PostgreSQL tests now exercise these properties.
- Only disabled/configured draft states accept replacement; ready/enabled/draining reject.
  Saving always yields configured/unverified, activation_allowed=false. A separately gated
  [merchant read check](NOWPAYMENTS-MERCHANT-READ-CHECK.md) now exists, but does not verify
  IPN, write permissions or eligibility. No enable action or existing env-wiring change.
- Configured drafts can be disabled with an explicit confirmation and fresh password/TOTP.
  `POST /admin/payment-connection/disable` has the same bearer owner checks and persistent
  step-up throttle as saves, a 4 KiB body limit, and a strict confirmation/password/revision
  body (optional `mfa_code`). It locks the singleton, checks exact revision, retains the
  credential pointer/version, increments revision and appends `draft_disabled` atomically.
  Disabled/empty/stale/ready/enabled/draining/deleted/exhausted rows reject the operation.
  **This only withdraws a draft; it does not stop legacy env-wired payments or cancel invoices.**
  Re-saving a disabled draft requires entering both gateway secrets again and creates a new
  unverified version; the old version is retained, never silently re-enabled or deleted.
- Credential versions and successful-change audit are append-only via DB update/delete/
  truncate triggers. References use restrict-delete FKs. Downgrade refuses any credential
  or audit evidence. Owners/superusers can bypass DB protection: use least privilege.

## Deployment configuration — do not provision credentials for development now

Backend only (also forwarded by full-stack Compose):

```dotenv
GATEWAY_SETTINGS_DRAFT_ENABLED=false
GATEWAY_SETTINGS_OWNER_IDS=
# Canonical HTTPS dashboard origin; required even when auth email is disabled.
MERCHANT_DASHBOARD_ORIGIN=
PAYMENT_INSTALLATION_ID=
PAYMENT_CREDENTIAL_ACTIVE_KEY_ID=
PAYMENT_CREDENTIAL_KEYS=
```

When the draft is eventually rehearsed, installation setup provides a stable independent
installation ID, explicit staff user IDs, and a JSON keyring mapping key IDs to independently
generated 32-byte **canonical base64** keys. Active key ID must exist. No plaintext fallback,
automatic startup key generation, database-stored master key or NEXT_PUBLIC configuration.
Never copy an agency-wide key across merchant installations. Do not reuse JWT/cookie/email
bridge/Brevo keys or enter master keys into the merchant form. No real sample key here.

Keyring supports decryption of old versions while selecting a new key for new encryption;
this is NOT a delivered live re-encryption/retirement workflow. Keep required old keys
securely outside the DB, preserve matching installation identity and encrypted backups,
and rehearse restore/key loss. Removal/retention/rotation for outstanding provider invoices
and safe credential retirement remain implementation work; there is no delete endpoint.
Never change actual provider-side IPN/API secrets just to test this draft form.

Enabled misconfiguration fails backend startup. Draft feature is independently disabled;
no payment source gate was opened. The three unapplied gatewaySettings migrations are separate from the
13 unapplied payment-ledger and two merchantSecurity migrations. Review the full migration
plan with stopped writers/backups; a generic db:migrate may include all modules.

## Explicit remaining work

1. Native MFA acceptance and final owner permission/onboarding UX, authentication abuse
   controls and audit/monitoring policy for denied/failed attempts (current audit records
   successful draft saves/disables and completed read-check outcomes only; failed step-up is
   counted, not a detailed audit trail).
2. Complete provider validation and configuration screens/capability policy. The documented
   read-only merchant-currency probe is not IPN/invoice-write/eligibility proof or a sandbox.
3. Validated-revision activation, runtime version-pinned credential resolution, protected
   callbacks/reconciliation, disabling/draining and outstanding-invoice/rotation semantics.
4. Native quote/order/inventory/coordinator enforcement and isolated fault/race/full journey.
5. Full server DB-role/authorization/middleware/MFA/HTTP body/CSRF tests,
   populated browser AR/EN (then planned TR), secret/log/network redaction and restore drills.

## Checks executed

Workspace typecheck and backend/dashboard production builds passed. The focused suite
reported **65 passing tests**, including 15 disposable PostgreSQL cases, seven direct
route cases, seven loopback HTTP cases, their three parent tests, and 33 other pure/mock cases. Run
`pnpm test:payment-connection` for the focused backend build plus crypto/policy, mock TOTP/
login transport, amount/persistence contract, and disposable PostgreSQL repository tests.
The PostgreSQL test uses the existing embedded-postgres development dependency, binds a
fresh loopback port, creates a unique ignored `.local/payment-connection-test-*` directory,
generates synthetic secrets and never reads `.env` or `DATABASE_URL`. It stops/removes the
scratch cluster afterwards. It applies **only** the three gatewaySettings migrations there.
No additional testing dependency was required.

Covered SQL paths: simultaneous first saves, save-versus-disable races (one winner per
revision), retained version/pointer, stale/repeated disable rejection, injected audit faults
rolling back both save and disable, non-draft/deleted/revision-exhausted rejection, immutable
evidence update/delete/truncate protections, FK checks, guarded downgrades and shared
step-up throttle. Native authentication, HTTP middleware/body limits, browser submission,
least-privilege deployed roles, provider calls and full checkout remain untested.
M5 remains incomplete; no activation/deployment/merchant credential action needed now.

## Fresh TOTP implementation checkpoint

Backend and dashboard typechecking/builds and isolated mock tests cover the new path.
`tests/payment-connection-stepup.test.cjs` checks identity/provider/expiry/completion binding
and no password downgrade; `tests/merchant-login-flow.test.cjs` simulates native HTTP
responses and ensures partial-token failure stays closed. These are not live native MFA,
DB concurrency or browser acceptance. Enrollment/recovery UX, shared login throttling,
provider credential validation/activation and the full isolated payment journey remain
unfinished. Existing login throttling is process-local; draft-save throttling is persistent.

## Draft disable migration

`Migration20261216120942` extends the audit operation constraint with `draft_disabled`;
it does not rewrite/delete existing evidence. Its downgrade locks the audit table and
refuses when disable evidence exists. It remains unapplied to merchant/demo databases,
as do the initial gatewaySettings migration and merchant-read migration, 13 paymentLedger and two merchantSecurity
migrations. The scratch test application is not permission to run a general db:migrate.

## Merchant-read checkpoint

See [provider evidence, implementation and acceptance limits](NOWPAYMENTS-MERCHANT-READ-CHECK.md).
`GATEWAY_SETTINGS_PROVIDER_PROBE_ENABLED=false` is a separate backend-only flag forwarded
by Compose. No real provider request was made; simulated read outcomes are revision/version
bound and expire after 15 minutes. Checks never produce ready/enabled or verified IPN.

## Settings write origin and actual-Bearer checkpoint

All three writes (save, draft disable and merchant-read check) now enforce:

- Configured canonical `MERCHANT_DASHBOARD_ORIGIN`: exact HTTPS origin without a trailing
  slash, path, credentials, query or fragment. Enabled draft startup requires it; this
  does not require Brevo/auth email to be enabled. Compose already derives it from the
  configured dashboard host; no merchant-supplied request Host becomes trusted config.
- JSON media type (optionally UTF-8 charset) and Bearer header. Browser Origin must equal
  the configured origin; cross-site fetch metadata, null/duplicate/untrusted origins and
  simple-form media types reject before owner lookup/throttling/step-up/provider activity.
- No-Origin requests are allowed only with **no Sec-Fetch-Site header**, so existing Next
  server-to-server actions still work. This is not proof of server identity: a nonbrowser
  caller can forge/omit fetch metadata. Authorization remains actual signed owner Bearer
  plus fresh password/TOTP, not headers alone. CORS is not used as authorization.
- Central strict command parsing rejects unknown fields/actions, invalid/exhausted
  revisions, empty/oversized passwords, malformed/null MFA codes and malformed save
  secrets before consuming the persisted password-attempt budget. Backend JSON body
  limits remain 4 KiB; native body-parser/HTTP-order acceptance is still pending.

Native admin authentication can prefer an authenticated session over a Bearer header.
The earlier shape-only Bearer check could therefore accept a valid owner session plus
an arbitrary Bearer-looking string. Owner access now independently verifies the actual
Bearer using the native configured JWT verifier and binds its actor/auth identity to the
native request context and retrieved user/auth identity. Reset-purpose, expired/bad
signature, wrong identity/actor, and incomplete/invalid/future MFA claims reject. A
completed MFA login token does not replace fresh password/TOTP for each settings write.

Tests in `payment-connection-routes.test.cjs` execute actual handlers, origin/command/owner/
step-up code and native JWT verification with synthetic signed tokens. Native user/auth
services and repository writes are mocked. They do **not** run a Medusa HTTP server,
verify global middleware ordering/reset-revocation behavior, body-parser limits, live MFA,
proxy deployment, or browser CSRF behavior. These remain scoped acceptance work.
No new migration or provider request was introduced by this security checkpoint.

## Native-auth HTTP harness checkpoint

`tests/payment-connection-http.test.cjs` mounts actual compiled route handlers behind
installed Express/native Medusa `authenticate` on an ephemeral **127.0.0.1-only** listener,
then uses real Node fetch requests. It reads/asserts the configured 4 KiB body-limit values
from compiled application middleware definitions and mounts the installed JSON parser.
Native authentication handles synthetic signed JWTs; a test-only session fixture exercises
native session precedence, proving independent owner-Bearer checks reject invalid headers.
No fixture header or session bypass was added to production application code.

Seven HTTP cases cover server-to-server compatibility, expired/absent/customer/incomplete
MFA tokens, session fallback attacks, origin/fetch metadata, 413 and malformed-JSON rejection,
form media types/password failure, and owner/private GET behavior. Synthetic native
user/auth services and repository are mocked; existing separate PostgreSQL tests exercise
real repository SQL. The harness itself closes after the test and does not run a preview.

This is not full Medusa startup/router discovery/body-parser ordering, a persisted native
password/TOTP lifecycle, reset/session-revocation acceptance, browser/Next form behavior,
CORS/proxy production deployment, or a combined checkout/order/provider demonstration.
No existing merchant/demo DB, provider API, credentials or funds were used.
