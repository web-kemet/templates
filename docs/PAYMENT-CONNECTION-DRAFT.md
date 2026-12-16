# Owner-only encrypted payment connection drafts

Status: source implementation, off by default; **NOT a complete connection/activation flow**.
This advances M5 merchant setup while native checkout safety work remains unfinished.
No credential was requested, saved or used; no provider call/migration application occurred.

## What exists

- Payments -> Merchant connection draft (`/{locale}/payments/connection`), Arabic/English;
  Turkish remains planned with the dashboard localization work. No enable/disable button.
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
  audit failure rolls back the save. These SQL/transaction properties await real DB tests.
- Only disabled/configured draft states accept replacement; ready/enabled/draining reject.
  Saving always yields configured/unverified, activation_allowed=false. There is no
  connection validation, enable action, provider request or change to existing env wiring.
- Credential versions and successful-save audit are append-only via DB update/delete/
  truncate triggers. References use restrict-delete FKs. Downgrade refuses any credential
  or audit evidence. Owners/superusers can bypass DB protection: use least privilege.

## Deployment configuration — do not provision credentials for development now

Backend only (also forwarded by full-stack Compose):

```dotenv
GATEWAY_SETTINGS_DRAFT_ENABLED=false
GATEWAY_SETTINGS_OWNER_IDS=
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
no payment source gate was opened. New gatewaySettings migration is separate from the
13 unapplied payment-ledger and two merchantSecurity migrations. Review the full migration
plan with stopped writers/backups; a generic db:migrate may include all modules.

## Explicit remaining work

1. Recent MFA-capable step-up and final owner permission/onboarding UX, authentication abuse
   controls and audit/monitoring policy for denied/failed attempts (current audit records
   successful draft saves only; failed step-up is counted, not a detailed audit trail).
2. Documented authenticated provider validation and configuration screens/capability policy;
   no invented API-key validation endpoint or sandbox claim.
3. Validated-revision activation, runtime version-pinned credential resolution, protected
   callbacks/reconciliation, disabling/draining and outstanding-invoice/rotation semantics.
4. Native quote/order/inventory/coordinator enforcement and isolated fault/race/full journey.
5. Real DB FK/immutability/CAS/audit rollback/authorization/middleware/MFA/HTTP body/CSRF tests,
   populated browser AR/EN (then planned TR), secret/log/network redaction and restore drills.

## Checks executed

Workspace typecheck and backend/dashboard production builds passed. Six new isolated pure
vault/policy tests passed, plus seven prior pure amount/persistence tests (13/13 total).
Tests use synthetic in-memory keys only. They do NOT test real DB transactions, native
password/MFA, API authorization, browser forms, provider calls or the full payment journey.
M5 remains incomplete; no activation/deployment/merchant credential action needed now.

## Fresh TOTP implementation checkpoint

Backend and dashboard typechecking/builds and isolated mock tests cover the new path.
`tests/payment-connection-stepup.test.cjs` checks identity/provider/expiry/completion binding
and no password downgrade; `tests/merchant-login-flow.test.cjs` simulates native HTTP
responses and ensures partial-token failure stays closed. These are not live native MFA,
DB concurrency or browser acceptance. Enrollment/recovery UX, shared login throttling,
provider credential validation/activation and the full isolated payment journey remain
unfinished. Existing login throttling is process-local; draft-save throttling is persistent.
