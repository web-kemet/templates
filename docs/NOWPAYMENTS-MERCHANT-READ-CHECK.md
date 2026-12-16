# NOWPayments merchant read check — narrow capability, not activation

Status: implemented behind independent disabled flag; live provider behavior is unaccepted.
No real key, provider account password, API call, invoice or funds used in implementation tests.

## Provider evidence and limits

Inspected provider-maintained `NowPaymentsIO/nowpayments-sdk-nodejs` at commit
`08e14f901804a08914ff88f4f1da7f1820bf2e08`:

- [src/client.js](https://github.com/NowPaymentsIO/nowpayments-sdk-nodejs/blob/08e14f901804a08914ff88f4f1da7f1820bf2e08/src/client.js): `getMerchantCoins` calls `GET /v1/merchant/coins`;
  `getMerchantCurrencies` describes this as the currencies enabled for the specific merchant.
- [src/http.js](https://github.com/NowPaymentsIO/nowpayments-sdk-nodejs/blob/08e14f901804a08914ff88f4f1da7f1820bf2e08/src/http.js): requests default to API-key authentication;
  the merchant-coins operation does not request Bearer authentication.
- [README authentication section](https://github.com/NowPaymentsIO/nowpayments-sdk-nodejs/blob/08e14f901804a08914ff88f4f1da7f1820bf2e08/README.md#authentication-and-automatic-jwt-refresh): payment-list reads require API key **and** JWT acquired using provider
  dashboard email/password. We do not collect these provider login credentials or use
  the payments list as an API-key-only check.
- [src/normalizers.js](https://github.com/NowPaymentsIO/nowpayments-sdk-nodejs/blob/08e14f901804a08914ff88f4f1da7f1820bf2e08/src/normalizers.js): currencies may be an array or `currencies` array; entries may be strings or code-bearing objects.

This establishes a supported read operation, not a no-funds proof of invoice-write
permission. Successful `200` with an expected currency-list shape is labeled
**merchant read access confirmed only**. An empty list is acceptable read evidence,
not asset/payment readiness. Provider behavior still needs approved real acceptance.
No claim of legal eligibility, verified merchant identity, IPN-secret validity, callback
delivery, settlement, payout permissions or sandbox support follows from this check.
No provider SDK dependency was added.

## Flow and safety

- `GATEWAY_SETTINGS_PROVIDER_PROBE_ENABLED=false` by default, separately from draft setup
  and all closed payment gates. True requires draft setup true. Malformed flags fail startup.
- `POST /admin/payment-connection/check`: bearer owner, fresh password/TOTP, persisted
  step-up throttle, strict confirmation `check_merchant_read` plus revision/password and
  optional mfa_code; 4 KiB body limit. The Next server action does not forward gateway
  secrets when checking; the stored API key is decrypted only on the backend.
- Only configured drafts with exact expected revision and installation-bound immutable
  credential versions can be checked. IPN secret is neither sent nor tested.
- One fixed HTTPS `GET https://api.nowpayments.io/v1/merchant/coins`; API key in header
  only, no query/body, no redirect following, cookies, provider login, retries or writes.
  Ten-second fetch deadline and 64 KiB streaming response limit; JSON/currency-list shape
  is validated. No raw response/error/list/account data is returned, logged or persisted.
- Four allowlisted outcomes: merchant_read_confirmed, merchant_read_rejected (401/403),
  merchant_read_unavailable (transport/other HTTP), merchant_read_invalid_response.
- Snapshot under row lock; release transaction before network. Re-lock and compare
  exact revision/version/state before appending outcome and incrementing revision in
  one transaction. A concurrent save/disable or winning probe makes the result stale;
  it cannot attach to replacement credentials. No DB lock waits on provider I/O.
- GET projects only the matching current revision/version's outcome, expiring after
  15 minutes. Any later save/disable invalidates it. All results leave state configured,
  verification=not_verified and activation_allowed=false. No transition to ready/enabled.
- `Migration20261216122713` adds audit operation values only; existing immutability/FKs
  remain. Downgrade refuses probe evidence. Three gatewaySettings migrations remain
  unapplied to merchant/demo databases; only disposable tests applied them.

## Executed acceptance boundary

`pnpm test:payment-connection` uses fake HTTP responses and a new disposable embedded
PostgreSQL cluster. It tests transport restrictions/redaction, malformed/oversized bodies,
status/network failure classifications, revision/version association and expiry, competing
probes, replacement during network I/O, audit rollback, and installation/flag rejection.
It never calls the provider. Existing draft/MFA mock, money/contract and SQL tests remain.

Outstanding: live provider semantics, native auth/HTTP/browser/AR/EN acceptance, explicit
deployed origin-policy/HTTP acceptance, IPN proof and callback delivery, invoice-write proof with approved
obligations/funds, full settings and eligibility policy, guarded activation/live drain,
version-pinned payment runtime and native checkout/order persistence protections/full journey.
No deployment or merchant action is needed at this checkpoint.


Settings writes now enforce the [origin and actual-Bearer boundary](PAYMENT-CONNECTION-DRAFT.md#settings-write-origin-and-actual-bearer-checkpoint).
Direct-handler tests with native JWT verification pass; full HTTP/browser acceptance
remains distinct. No live provider validation follows from those security tests.
