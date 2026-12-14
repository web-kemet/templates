# NOWPayments API groundwork — not an activated crypto adapter

External provider only. No local Bitcoin/Lightning node, wallet operator, payout
signing keys, BTCPay, blockchain indexer or shared agency merchant account.

## Implemented at this checkpoint

- Read-only payment inventory and bilingual merchant setup guidance include labelled
  referral signup: https://account.nowpayments.io/create-account?link_id=4209355099
  Existing-account users are told no new signup is required. Referral navigation
  uses no-referrer/noopener/noreferrer and is separate from payment URLs.
- Unregistered server transport for currency discovery, hosted invoice creation and
  payment retrieval. Fixed `https://api.nowpayments.io/v1` origin, server-only API key,
  HTTPS fixed callback destinations, redirect rejection, timeout, bounded streamed
  response, allowlisted fields, redacted errors and no automatic write retries.
- Hosted checkout URL restricted to provider payment path + matching invoice ID;
  invoice reference/price/currency checked. Payment reads return a narrow internal
  projection, not raw wallet/customer/source data.
- Pure HMAC-SHA512 notification verifier with recursively sorted object keys,
  array order preserved, strict signature length and timing-safe comparison.
  Rejects unsafe integer/non-JSON payloads, excessive nesting/size. Not exposed
  through any webhook route; signature authenticity is not proof an order is paid.
- Deferred mock suite: `tests/nowpayments-transport.test.mjs`, not executed under
  the user's deferred server-runtime testing policy.

## Provider references reviewed

Official source:
https://github.com/NowPaymentsIO/nowpayments-sdk-nodejs/tree/08e14f901804a08914ff88f4f1da7f1820bf2e08
(`README.md`, `src/ipn.js`, `src/http.js`), and older API wrapper:
https://github.com/NowPaymentsIO/nowpayments-api-js/tree/e1ea479aba1e53ae2ec6a6036bffb6db3d936170
(`README.md`, `src/utils/connect-api.ts`). Endpoint/header and canonical-signature
contracts are based on those sources, not a live provider test. No upstream SDK
or payout/TOTP capability was installed. Local IPN implementation follows the
published algorithm; upstream MIT license retained for attribution.

## Explicitly unfinished

No Medusa NOWPayments provider registration, activation setting, credential-editing
UI, sandbox-mode implementation, country approval/terms decision, confirmed ticker/
network list, minimum-amount/rate preflight, exact fiat price conversion policy,
durable intent/invoice idempotency, provider/account namespaced ownership ledger,
authenticated durable webhook route/worker, payment-state binding/reconciliation,
checkout return route, refunds or order completion. Current ownership/inbox tables
are Moyasar-specific and MUST NOT be reused for NOWPayments without namespacing.

Caller-supplied price/reference/ticker are internal transport inputs only. The future
adapter must derive them from owned server-side checkout state and an approved asset/
network allowlist. Currency discovery alone is not eligibility approval. No decimal
rounding, stablecoin settlement, Lightning or country availability is promised.
Provider status `confirmed` alone must not become order-paid without a reviewed
settlement policy. Failed/partial/expired/refunded/unknown payments need explicit
handling. Browser return parameters never establish payment success.

## Verification pending

Mock tests, provider sandbox API/response shapes, canonical IPN fixtures including
numeric edge cases, timeouts/size limits/redirects, payment identity/price binding,
country/account eligibility, asset/network/settlement/custody confirmation, webhook
replay/out-of-order recovery, checkout/refunds and merchant activation approval.
No keys, external requests, payment mutations or merchant data changes were used.
The current sandbox's outbound allowlist does not permit the provider API.

## Durable invoice-creation follow-up

`src/lib/nowpayments-invoices.ts` now provides an **internal, unconnected** creation
orchestrator backed by `gateway_attempt`. Additive `Migration20261214104529` is
generated but not applied. This supersedes the earlier absence of creation-record
storage, not the pending Medusa/checkout/webhook/reconciliation work.

Before calling the provider it inserts one deterministic provider/session
reservation. Account identity, server minor amount, fiat currency, exact asset ticker
and trusted callback/mode/policy configuration hash are fingerprinted. Identical
ready attempts return the recorded checkout; changed inputs or creating/uncertain
attempts conflict. Full-history unique constraints reserve session/reference and
provider/account/invoice identity even after soft deletion. No raw payload/API/IPN
secret is stored. Stable account identity must not be derived from a rotating API
key. Callers must supply a hash of trusted installation configuration and already
approved asset/merchant eligibility. This helper does not itself grant eligibility.

Only the successful inserting caller invokes createInvoice. It never takes over an
abandoned reservation automatically. An API timeout, process crash, lost response or
DB write failure blocks a second invoice creation pending reconciliation. This is
fail-closed first-writer admission, **not provider-side exactly-once execution**.
Crash/orphan reconciliation, safe recovery tooling, SQL concurrency acceptance and
binding the confirmed invoice/payment to an owned Medusa session are still required.
The ready result is a recorded creation outcome, not evidence an invoice remains
payable, unexpired or unpaid; checkout must revalidate provider state before reuse.

Additional deferred acceptance: concurrent identical claims (one POST), changed
amount/account/network/config conflict (zero extra POSTs), create timeout after
provider success, DB persistence failure after success, process death before/after
POST, stale recorded URLs, soft-deleted claim reuse rejection, exact minor-unit
conversion for supported fiat precision and provider/account collision isolation.
No runtime/database tests were run for this follow-up.

## Authenticated IPN inbox follow-up

Added default-disabled `POST /integrations/nowpayments/ipn` (64KB body limit) and
internal ingestion service. It verifies HMAC before DB writes, matches recorded
ready invoice/reference/account/fiat amount/exact asset ticker, reserves remote
payment identity and stores a normalized pending notification. A provider payment
ID cannot be reassigned across invoice attempts in the same account namespace.
Full-history unique indexes and restrictive foreign keys are included in generated
`Migration20261214105652`, not applied. No raw payload, signature, wallet details,
IPN secret or API credential is persisted by this service.

`NOWPAYMENTS_IPN_INBOX_ENABLED` is false by default and explicitly false in Docker
staging. Do not enable it yet. `NOWPAYMENTS_ACCOUNT_HASH` must be the same stable
installation account namespace used by invoice creation, never derived from a
rotating API key. No account approval, live/test environment selection or credential
editing is implemented by this flag. The provider creation helper has no caller yet.

IPN has no guaranteed unique event ID in this implementation. Semantic fingerprints
include invoice/payment identity, status, price/currency/network and optional amount
observations (pay_amount/actually_paid/outcome_amount). Identical observations are
coalesced; changed settlement amounts trigger a distinct observation even if status
is unchanged. This is not an immutable full financial-event log or proof of settlement.

Unknown/in-flight/mismatched owners fail closed rather than acknowledging and dropping
events. A crash between binding/event inserts is recoverable by retrying the same
valid IPN; database/concurrent behavior is untested. Queued notifications do not
update payment state, authorize a cart or create an order. There is no worker yet.
Worker must re-fetch provider state, validate invoice/reference/payment/account/price/
network again, handle partial/late/refunded/expired/out-of-order updates, then perform
idempotent Medusa transitions under durable coordination. No promise that provider
retries alone will recover every event; polling/orphan recovery remain required.

Deferred checks: wrong/missing/malformed signature, excessive/nested input, wrong
account/invoice/reference/network/price, unknown owner, duplicate concurrent IPNs,
payment-ID reuse across attempts, changed amount with same status, soft-deleted ID
reuse, partial binding/event write failure, pending row persistence/recovery and no
order completion from ingestion. No API calls, keys or merchant changes were made.

## Evidence reconciliation worker follow-up

Added `src/jobs/nowpayments-reconcile.ts` and an internal reconciliation processor.
It is scheduled once per minute but immediately returns without DB/API work unless
`NOWPAYMENTS_RECONCILIATION_ENABLED=true`. Docker explicitly forces it false. Do not
enable until runtime/deployment acceptance. Enabled configuration requires Redis,
API key, fixed HTTPS IPN/success/cancel URLs and the stable account namespace.

The processor selects at most 20 due pending notifications, serializes each with
Medusa shared locking, persists attempt count/backoff before I/O, and re-fetches
payment state from the provider. It checks remote payment/invoice/reference/fiat
amount/currency/asset against the stored binding/creation attempt before writing an
immutable allowlisted observation and marking the notification `verified`.
`verified` means **identity/price binding checked**, not a paid order or legal invoice.
Neither IPN order nor browser status transitions a payment. Provider statuses such as
partial, expired, failed or refunded can produce verified observations too.

Transport failure/HTTP 429/5xx retry with cooldown (up to six attempts). Binding,
account, schema and other failures need review with a fixed safe diagnostic code.
Pending state/cooldown survives a process crash; duplicate observation inserts are
checked against deterministic identity. Wrong-account rows are marked needs_review
rather than starving due rows in this single-account-per-installation worker.
No arbitrary provider error message/raw response is logged/persisted. A lock abort
is checked before post-fetch mutations; transactional/fencing failure modes still
require concurrency acceptance. No exactly-once or complete crash-recovery claim.

Generated additive `Migration20261214110212` adds retry metadata and
`gateway_observation`, full-history observation uniqueness, foreign keys and pending
lookup index. Not applied. All four ledger migrations remain pending locally.
Review constraints when generating future migrations.

Still no Medusa authorization/order transition, terminal-state policy, authoritative
settlement/underpayment decision, partial-amount aggregation, orphan-invoice lookup,
manual recovery/requeue UI, checkout route, sandbox selection or full provider
adapter. Recorded status evidence is not a safe substitute for a fresh check at
order authorization. No provider requests occurred during development.

Deferred worker checks: six-attempt bound, cooldown/time comparisons, Redis lease
loss, overlapping schedulers, API 429/5xx/auth/timeout, process death after read or
observation insert, changed remote binding, old IPN/new remote state, partial/refunded
statuses, wrong-account backlog, duplicate evidence and no order completion.

## Guarded manual identity recovery follow-up

Added authenticated `POST /admin/payment-activity/recover` and a bilingual activity
form. Default `NOWPAYMENTS_RECOVERY_ENABLED=false`; Compose explicitly forces false.
Requires shared Redis, stable configured account identity, API access, fixed HTTPS
callback configuration, a staff actor, explicit confirmation and a stale-edit revision.
The operator supplies a **payment ID**, not an invoice URL/ID or wallet secret.

The server locks the same provider/session reservation used by creation, requires
an uncertain attempt with no recorded invoice ID, and enforces a ten-minute quiet
period. It re-fetches the payment through the configured account API key, checks
reference/price/currency/network and claims the remote payment's unique binding.
Only then does it attach the invoice ID and canonical provider checkout URL, set
creation state ready, and record recovered_by/recovered_at. This is lightweight
actor/timestamp attribution, not a complete immutable audit log. Revision includes
updated_at/request hash/state/invoice identity and is rechecked under the lock.

This recovery is not a refund, replacement invoice, settlement decision or order-
paid transition. It can link an expired/refunded payment's invoice identity; ready
still means recorded creation, not payable or paid. It cannot recover an invoice
with no discoverable payment ID; provider dashboard/support reconciliation remains
necessary. It does not automatically search all provider payments or enable crypto.
Provider errors yield a generic failed action; no raw upstream data is returned.

Creation now also requires the shared attempt lock and checks lease-abort signals
before provider calls/record updates. Final database fencing, lock-loss and crash
behavior require runtime acceptance; locks/signals do not imply exactly-once writes.
Shared binding logic is reused by IPN and recovery, preventing payment reassignment.

Generated additive `Migration20261214112521` stores recovery actor/timestamp; not
applied. All five payment-ledger migrations are pending locally. No keys, provider
requests or merchant-data changes were used. Deferred checks: disabled endpoint,
unauthorized actor, confirmation/revision/age guards, wrong account/reference/price/
network, duplicate remote identity, concurrent creation/recovery, API timeout,
partial binding/persistence failures and no order transition. Full immutable audit,
requeue UX, automatic orphan discovery and settlement/Medusa checkout remain pending.

## Conservative exact settlement classification

Added pure `settlement.ts` policy `exact-finished-v1` and pinned MIT dependency
`lossless-json@4.3.4` (license in docs/licenses). Server API JSON numeric tokens are
now parsed as strings instead of lossy JS doubles. Exact nonnegative decimal/BigInt
comparison supports bounded exponent notation and up to 36 fractional digits, with
no floating tolerance. Fractional JS-number inputs to the pure policy are rejected;
only source decimal strings or safe integers are accepted. Scope is provider-fetched
API data; IPN verification canonicalization is unchanged and has separate numeric
fixture acceptance pending. No upstream SDK/payout/TOTP functions were installed.

Policy: waiting/confirming/confirmed/sending stay pending; partial payments require
review; failed/expired/refunded are blocked. Only finished + valid positive quoted
amount + exactly equal actually_paid becomes a **candidate**. Underpayment and
overpayment require review; missing/invalid amounts and unknown states fail closed.
There is no automatic fee tolerance, overpayment acceptance, refund or order capture.
This is a conservative development policy, not approved commercial settlement terms.
Provider amount/fee/multi-payment semantics and merchant approval must be verified
before using it to authorize anything. Outcome/fiat payout fees are not inferred.

Reconciliation writes policy/version/decision/reason and normalized quote/paid values
on immutable observations; fingerprint includes decision/amounts. Activity view shows
safe decision/reason labels, with legacy rows explicitly unassessed. No Medusa paid
transition exists yet; an old observation must not authorize a later order without a
fresh ownership/amount/status check. No cross-payment aggregation or late-payment
policy is implemented. Model additions are nullable for historical compatibility.
Generated additive `Migration20261214113057` is not applied (six ledger migrations
pending). Pure-policy suite authored at tests/nowpayments-settlement.test.mjs but
not executed under the deferred runtime-testing policy. Sandbox/status/amount fixture,
precision/concurrency/UI/access acceptance remains pending. Dependency installation
reported an existing Medusa-dashboard/cva TypeScript peer warning and ignored sharp
build-script notice; no broad dependency upgrades or script approvals were made.

## Unregistered Medusa lifecycle adapter (development slice complete)

`src/modules/nowpayments` implements invoice initiation/replay, signed durable
session references, fresh owned-payment retrieval, authorization/status/capture,
and same-price update handling. Only a single matching finished/exact payment can
return CAPTURED; this is not enabled in this installation. No binding remains
requires-more; ambiguous/multiple/under/over payments cannot be captured. Capture
records external settlement eligibility, never sends a second provider debit.
Cancel/delete/refund explicitly throw rather than pretend an external payable
invoice was canceled/refunded. Native webhook returns not_supported: use the
separately gated authenticated durable inbox. Price changes require reconciliation,
not silent invoice replacement. Public session data is not a secret: HMAC protects
integrity, and authorization also compares the framework session context.

### Integration contract — not activation instructions

The provider identifier is `nowpayments`; its module is intentionally absent from
medusa-config. Required server-only options: apiKey, accountHash (installation's
stable 64-hex account namespace), independent bindingSecret (at least 32 characters;
rotate only with an explicit outstanding-session migration plan), fixed HTTPS
ipnCallbackUrl/successUrl/cancelUrl (no query/fragment), payCurrency (one approved
exact asset/network ticker), fiatCurrencies (explicit supported lowercase list).
Never expose API/IPN/binding secrets to store clients. Constructor validates these
and requires paymentLedger and locking dependencies plus REDIS_URL. A future payment
module registration must explicitly import/share those module services into its
provider container and configure the actual shared Redis locking provider; an
environment URL alone is NOT proof of distributed locking. No auto-registration or
fallback in-memory lock is provided. Dependency wiring needs deployment acceptance.

Pinned Medusa 2.23.2 injects `data.session_id` and `context.idempotency_key` during
initiation and the latter during authorization. The framework merges caller context
after its default key: server workflow callers MUST NOT permit storefront/client
context to override this key. Audit those call paths before enabling checkout. The
adapter rejects missing/mismatching trusted context; its HMAC cannot by itself
establish which cart a caller is completing. Return URLs are fixed destinations;
no return page, store route, browser redirect or order completion workflow is added
by this slice. Provider IPN binding must arrive before a payment can be assessed.

Deferred mocked lifecycle fixtures: `tests/nowpayments-adapter.test.cjs` (build first,
then node --test). They were authored, NOT executed. Live provider, framework workflow,
concurrency, key rotation, replay, late-payment and cancellation UX acceptance remain
mandatory, as do settlement terms/legal/network eligibility. Six ledger migrations
remain unapplied. Existing-account support and merchant-owned processing remain the
plan; no local crypto operator, storefront activation or Türkiye availability is added.
