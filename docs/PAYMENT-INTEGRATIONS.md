# Payment integrations — Milestone 5 checkpoint

> Current inventory: **21 payment-ledger + 2 merchantSecurity + 6 gatewaySettings migrations authored; merchant/demo migrations untouched**.
> M5 remains incomplete; [latest native boundary findings](CHECKOUT-PERSISTENCE-BOUNDARY.md).
> Earlier checkpoint counts below are historical. Turkish merchant UI is planned.

> New opt-in staging path: [merchant sandbox selection](MERCHANT-SANDBOX-SELECTION.md).
> Saved account activation is implemented for three conventional gateways in test mode;
> this is **not** the completed four-gateway milestone or real-provider acceptance.

> NOWPayments now has [merchant-owned isolated-staging checkout and recovery](NOWPAYMENTS-MERCHANT-CHECKOUT.md),
> including native order admission/accounting and browser acceptance with synthetic I/O.
> Ordinary production release gates remain closed; real-provider acceptance is still outstanding.

## Current implementation direction — reuse first

The approved immediate gateway scope is **Stripe, iyzico, Moyasar and NOWPayments**.
Apple Pay, Google Pay and STC Pay are methods through eligible gateway integrations,
not standalone adapters or automatically available on every connected account.
The older scope and checkpoints below are historical, not a claim of current activation.

See [gateway reuse audit and implementation sequence](PAYMENT-GATEWAY-REUSE-AUDIT.md).
Prefer installed official Stripe and evaluate the official Moyasar Medusa v2 source
before extending local replacements. The reviewed iyzico community candidate is not
approved unchanged. Source/registry inspection is not sandbox certification. Merchant
setup should use dashboard-managed encrypted credentials, not require env edits; this
is a target, not functionality already available for all four gateways.

## Earlier scope (historical)

Providers: Stripe, Moyasar, Tabby, Tamara, iyzico, PayTR. Methods: Apple Pay, mada, STC Pay, subject to verified provider capabilities and merchant eligibility. Built-in ZATCA e-invoicing is required separately; optional 15% VAT is configured in Markets & tax. Each brand has independent deployment secrets/accounts; no shared platform merchant account.

## Implemented at this checkpoint

- Read-only authenticated `/admin/payment-setup` installation inventory, explicitly private/no-store. It returns only fixed provider metadata and presence booleans for allowlisted environment variables. No secret values, arbitrary environment lookup, credential mutation, provider calls or payment activation.
- Bilingual dashboard `/en/payments` and `/ar/payments`, existing shell/navigation and styles. Explicit implementation/pending-verification descriptions and failure state; optional VAT link to existing commerce controls.
- Existing native Stripe registration remains unchanged: registration when STRIPE_API_KEY is supplied, webhook secret required by existing startup configuration. This is not a verified merchant checkout integration. All other adapters remain planned. Initial environment checklists are not full provider onboarding specifications.
- ZATCA remains draft persistence only, not a compliant invoice issuer. The screen states this limitation.

## Implementation contract for subsequent work

1. Agency installs supported, versioned Medusa provider adapters; merchants configure supported integrations, not executable third-party code. Credentials must stay server-side and outside Git, browser bundles, order metadata and downloadable archives. Environment presence does not determine account environment or validity. Do not infer live/test mode from generic secret names.
2. Credential editing/secret storage, explicit test/live selection and region activation are **not implemented** by this checkpoint. Select a secure installation-specific secret management approach before introducing dashboard writes. Require explicit confirmation and revisions for commercial configuration changes. Never silently replace working merchant settings.
3. Map provider-specific hosted/tokenized payment flows into Medusa session/authorize/capture/refund/cancel lifecycle after checking the exact current provider contract. Do not collect raw card numbers/CVV in application forms. Keep amount precision, currency and eligibility server-authoritative; never trust browser success or return-query parameters as payment proof.
4. Provider webhooks must be authenticated according to provider specifications, replay-safe and idempotent, with durable event processing and retries. Ensure duplicate/out-of-order events cannot double-capture, fulfill twice or regress a terminal state. Logs must exclude secrets and sensitive payloads.
5. Redirect/3DS/BNPL returns must restore the correct cart/order without placing bearer credentials in URLs. Validate return destinations against installation origin, verify server-side payment state, and coordinate order completion with Milestone 6.
6. Method mapping is not inferred: verify Apple Pay/domain requirements, mada/STC Pay availability, countries/currencies, account permissions and partial capture/refund behavior per provider. Fail closed for unsupported flows. Manual/internal Medusa providers are not proof that any listed external gateway works.
7. ZATCA requires separate compliant document generation/signing, certificate onboarding, immutable fiscal snapshots, numbering, QR, reporting/clearance, retries and credit/debit note workflows. Do not issue legal invoices from the draft scaffold. Coordinate with compliance milestone and accountant review; VAT calculation alone is not ZATCA compliance.

## Validation and deferred gates

Workspace typecheck and backend/dashboard production builds passed. No gateway calls, credentials, payment mutations, merchant-data changes or migrations were required. No server-side acceptance tests ran under the user's deferred testing policy. New screen runtime/responsive/RTL/accessibility review remains pending; compilation does not establish UI acceptance.

Before release: authentication/access checks and secret-redaction checks; provider-specific sandbox sessions/3DS/declines/cancellation/capture/refund; verified/replayed/out-of-order webhooks; cart/order reconciliation; currency precision; merchant activation approval; deployment secret rotation, HTTPS/return URLs and webhook delivery; ZATCA sandbox/compliance onboarding. Live payments must not be advertised as ready from this inventory screen.

Arena embedded-preview login remains an open review blocker; see ARENA-PREVIEW-COOKIE-INCIDENT.md. It is not an authorization to bypass staff authentication. Real S3/CDN, blog acceptance and other deployment checks remain pending.

## Moyasar transport follow-up

Added an unregistered server-side transport and exact amount helpers in `apps/backend/src/integrations/moyasar`. Derived from the official MIT-licensed Medusa integration at pinned commit `738e37710c964f262fc3bf8f3c11bf61cf0378c6`; attribution and local hardening notes are included. The npm package was unavailable (404), so no unpinned dependency or archived SDK was added. Supports intent and payment lifecycle requests at the transport level, not a functioning merchant adapter. No secrets, provider calls, checkout activation or merchant data changes. See its README for deferred mock/sandbox checks and remaining adapter/security work. Outbound gateway access is not permitted in the current sandbox network environment; real verification requires an allowed test deployment.

## Moyasar Medusa lifecycle follow-up

An unregistered development adapter now exists at `apps/backend/src/modules/moyasar` with HMAC-signed checkout fields including Medusa's generated session ID, server retrieval and identity/amount/currency checks, lifecycle methods and deliberately disabled webhook actions. The inventory labels it development-only. No config registration or checkout activation was added. This supersedes the earlier statement that no lifecycle adapter exists, but not the release blockers: durable ownership/idempotency/webhook processing, concurrency, storefront and sandbox verification remain incomplete. See the module README; signing session data does not by itself prevent replay across carts or provide a durable provider-payment ledger.

## Durable ledger and webhook inbox checkpoint

Registered `paymentLedger` persistence module with generated additive migration `Migration20261212115533` (not applied locally). Added first-writer ownership claims, fixed allowlisted normalized events, deterministic IDs, unique financial identifiers including full-history indexes, duplicate-content fingerprints and a restrictive ownership foreign key. Added body-size-limited Moyasar webhook inbox route, authenticated by configured shared secret and bound account/mode/payment/amount/currency checks, **disabled by default and not to be enabled yet**. No raw events, payment sources or secret tokens are persisted.

This is storage/ingestion groundwork, not end-to-end replay-safe reconciliation. Adapter ownership invocation, durable creation idempotency, worker leasing/retries/provider re-fetch/monotonic state and cart completion remain pending. Provider verification handshake is not implemented. Migration/runtime/server acceptance deferred; see modules/payment-ledger/README.md. No merchant records or provider requests were made. Generated migration must be applied before using the ledger; no schema use is required while ingestion/adapter remain disabled.

## Confirmed crypto addition — external processing only

NOWPayments selected, not implemented. Optional/disabled by default, independent merchant-owned accounts, labelled referral signup at https://account.nowpayments.io/create-account?link_id=4209355099 with existing-account connection supported. Target Bitcoin/Lightning and USDC/USDT only after exact provider/network/country eligibility verification. Launch-market list and completion steps are in [`REQUIREMENTS-AND-ROADMAP.md`](../REQUIREMENTS-AND-ROADMAP.md). The user explicitly excludes locally hosted crypto operators: no BTCPay, Bitcoin/Lightning nodes, blockchain indexers or wallet operators on their server. Earlier BTCPay options are not approved scope. Keep conventional merchant installations possible independently of crypto eligibility.

## NOWPayments onboarding/API checkpoint

Added bilingual labelled referral onboarding and existing-account guidance, read-only credential-presence inventory, unregistered hosted-invoice/payment/currency transport and HMAC-SHA512 IPN helper using pinned official source references. No SDK, public checkout/webhook route, Medusa registration, activation, provider calls or merchant mutations. Optional crypto remains disabled. Mock suite authored but not executed under deferred runtime-testing policy. Exact country eligibility, asset/network list (including Lightning), sandbox environment, price precision/minimum preflight, namespaced ledger and reconciliation remain pending. See integrations/nowpayments/README.md; Moyasar-only ledger cannot be reused without provider/account namespacing.

## NOWPayments creation reservation follow-up

Added an internal invoice-creation orchestrator and durable `gateway_attempt` model,
with generated additive `Migration20261214104529` **not applied**. One DB reservation
is inserted before the provider POST; identical ready results are reused, changed
account/amount/network/config inputs conflict, and uncertain attempts block blind
recreation. No automatic timeout takeover or provider-side exactly-once guarantee.
Full-history provider/session and provider/account/invoice reservations included.
The helper is not called by any route/provider yet; crypto remains disabled.
Provider state/expiry revalidation, orphan recovery and namespaced webhook/session
binding are next; DB/concurrency/runtime tests remain deferred.

## NOWPayments authenticated inbox follow-up

Added default-disabled `/integrations/nowpayments/ipn`, HMAC-verified matched invoice/
account/price/network admission, provider/account payment-ID binding and normalized
pending notification rows. Semantic dedup includes optional settlement amount changes;
no raw payload/secrets/wallet details stored. Generated `Migration20261214105652`
(not applied) adds bindings/inbox with full-history uniqueness and restrictive foreign
keys. No worker/state transition/checkout completion. Docker explicitly keeps inbox
off. Unknown/mismatched owners require reconciliation; full runtime/concurrency/
provider-retry/security acceptance remains deferred. See NOWPayments README.

## NOWPayments evidence reconciliation checkpoint

Added default-disabled one-minute scheduled worker with bounded due batch, per-event
shared lock, persisted retry count/cooldown and safe failure codes. Re-fetches payment
identity/invoice/reference/fiat amount/currency/network and stores immutable verified
observations. Six-attempt transient retry policy; mismatches need review. No order
or payment state transitions. Generated `Migration20261214110212` not applied;
all four payment-ledger migrations remain pending. Docker explicitly disables the
worker. Runtime/concurrency/lease/recovery/provider tests remain deferred. Orphan
recovery and Medusa checkout wiring are not implemented by this checkpoint.

## Read-only merchant payment activity

Added authenticated `/admin/payment-activity` and dashboard
`/[locale]/payments/activity`, linked from payment setup. Bilingual view shows
NOWPayments invoice creation records, notification status/retries/safe diagnostics
and provider-fetched observations. It distinguishes invoice-created, binding-checked
and actual order-paid states; no action button enables or changes payment state.
Queries are bounded to 20 attempts/page and the latest 100 notifications/100
observations for those attempts, with truncation warning. This is not an audit export
or complete history. Projection excludes checkout URLs, account hashes, credentials,
wallet data and raw payloads. Missing schema/backend shows unavailable, never a false
empty-success state. Pending migrations must be applied before runtime use; none
were applied in this checkpoint. Access/runtime/pagination/redaction, populated/empty
UI, RTL/responsive/accessibility checks remain deferred/not passed. Builds and types
are compilation checks only. Arena embedded-preview auth blocker remains open.

## Guarded invoice identity recovery

Added default-disabled staff recovery action and bilingual Payment activity form.
Explicit confirmation, revision, ten-minute quiet period and shared creation/recovery
lock protect attaching a provider-fetched payment/invoice to an uncertain reservation.
Checks configured account, reference, amount/currency/network and unique payment
ownership. Stores recovered_by/recovered_at via generated `Migration20261214112521`
(not applied). This does not create an invoice, refund, settle or complete an order.
Invoices without discoverable payment IDs still require provider/operator investigation.
Shared creation now requires Redis locking; Compose forces recovery off. No live
requests; all runtime/access/lock/recovery checks deferred. Details in NOWPayments README.

## Exact settlement classification checkpoint

Added pinned MIT lossless-json 4.3.4 for provider-response number-token preservation
and pure exact decimal/BigInt policy. Finished + exact positive quote/paid match is
candidate only; under/overpayment, partial or ambiguous values require review;
failed/expired/refunded block; earlier statuses wait. No commercial tolerance or
paid/order transition. Worker records versioned decision/amount evidence; activity
labels it explicitly as a candidate, not completed order. Nullable observation fields
via generated Migration20261214113057 (not applied). Six ledger migrations pending.
Pure-policy tests authored, not run. Provider fee/amount/multiple-payment semantics
and deployment/merchant acceptance remain release blockers. License retained.

NOWPayments now has an **unregistered development lifecycle adapter** under
`src/modules/nowpayments`, in addition to durable inbox/reconciliation/recovery.
Fresh owned exact settlement gates authorization/capture; signed public references
alone cannot authorize a different session. See the integration README for required
shared dependency wiring and Medusa trusted-context constraints. Unsupported refunds,
cancellations and deletion fail closed. No checkout/return flow or activation is
included; six migrations and runtime/provider/security acceptance remain pending.

### Gated storefront handoff / return development checkpoint

The existing checkout now includes a bilingual server-action handoff component;
its disabled appearance remains the default. `payment-checkout.ts` has an explicit
**false source release gate**, so environment variables alone cannot enable payment.
The future contract additionally requires NOWPAYMENTS*STOREFRONT_ENABLED=true,
NOWPAYMENTS_PROVIDER_ID (exact registered Medusa pp_nowpayments*\* ID), and an explicit
NOWPAYMENTS_APPROVED_SHIPPING_COUNTRIES allowlist. These are not deployment approval
or legal detection; Türkiye shipping is blocked regardless of that allowlist.

The action derives cart only from the existing HTTP-only cart cookie, revalidates
address/country, delivery revision and current shipping quote, checks region provider
availability, creates/reuses a collection/session, rejects competing providers or
ambiguous/terminal sessions, compares session amount/currency and rereads cart before
handoff. No client URL, price, provider/session ID, or context is forwarded. Redirect
policy permits only a single numeric iid at https://nowpayments.io/payment/.
It never deletes/cancels/replaces an earlier invoice or silently chooses another
payment. The fixed provider success/cancel URLs can eventually target the deployed
locale's `/en/payment-return` or `/ar/payment-return` (no query correlation needed).

The dynamic return page ignores provider query parameters, reads only this browser's
cart/session, and describes stored Medusa state as pending/review/recorded, never as
an order confirmation. It does not poll the provider, authorize, complete a cart,
clear its cookie or create an order. A missing cookie/completed cart is deliberately
not guessed from a query string. It contains a manual refresh and checkout link.

Before lifting the source gate: validate the pinned Medusa Store API response shapes,
add backend atomic cart/session ownership + single-flight creation and mutation
coordination (the pre-redirect reread is NOT a transaction), audit guest cart-cookie
ownership and trusted context paths, test cart/session changes across tabs, price/
tax/shipping changes, ambiguous failures/retries and safe resume; implement the actual
order-completion/idempotency and paid-order lookup/confirmation flow. The adapter
is still unregistered. The handoff is development scaffolding, NOT an accepted
end-to-end checkout. Authored redirect-policy tests remain unexecuted. No environment
flags changed, no provider calls, no migrations, no live checkout enabled.

### Durable backend handoff coordination checkpoint

The storefront no longer creates payment collections/sessions through separate native
Store requests. It calls `/store/nowpayments/handoff` with a server-only bridge header,
current cart ID, expected total/currency and delivery revision. This route is 503 by
default behind a second **false source release gate** in checkout-coordination.ts.
Future activation also requires NOWPAYMENTS_CHECKOUT_COORDINATION_ENABLED=true and
an independent NOWPAYMENTS_CHECKOUT_BRIDGE_SECRET (at least 32 characters, matching
only backend + storefront server; never NEXT_PUBLIC, never share provider/IPN secrets).
No secret/flag has been provisioned or changed. Use private networking or HTTPS for
the backend link and redact the bridge header in deployment proxy/access tracing.

The backend checks provider-region association, allowed non-TR shipping country,
current cart total/currency, one shipping method, coverage and a recomputed delivery
revision. A durable `gateway_checkout` reservation freezes the cart before any
payment workflow runs. It stores only cart/provider/session IDs and a snapshot hash,
not raw address/email. Creating/needs-review reservations never auto-expire or trigger
a second creation. Ready replay must match snapshot/provider/exact single session;
pre-existing sessions are not implicitly adopted. Failures remain blocked for manual
reconciliation; there is deliberately no unlock/delete/replacement API. Generated
Migration20261214120227 is **not applied**: now seven ledger migrations pending.
An additional all-history cart unique index prevents soft-delete/recreate reuse.

A disabled Store-write middleware shares a conservative installation-wide Redis lock
with handoff, holds normal writes through response finish, checks frozen cart and
linked payment-collection mutations, and rejects direct native NOWPayments session
creation. After source acceptance, mutation protection remains active even when the
handoff environment flag is turned off. All Store writes serialize in this development
design; this is not a high-throughput final architecture. No normal Store writes are
intercepted while the source gate remains false. Admin/workflow/background mutations
are NOT covered by this HTTP middleware and must be audited/coordinated before release.

**Remaining safety boundary:** native downstream workflows do not consume this
middleware's abort signal or database fencing token. Redis lease loss, the 90-second
request watchdog, process death, and disconnected requests can leave work in flight;
response locking alone is NOT transactional exclusion or proven split-brain safety.
Durable reservation protects against another handoff creation, but does not retroactively
cancel an already-running cart mutation. Keep BOTH source gates false until mutation
fencing/transaction boundaries, disconnect/timeout/lease-loss behavior, all nested route
matching, shared-provider wiring and multi-process races have been accepted. Current
backend checks do not recalculate shipping quotes/taxes inside a single transaction;
those remain acceptance work, as do storefront cookie-ownership review and live
Medusa workflow/response fixtures. Actual paid-order completion remains unimplemented.
Mocked guard/gate/abort tests authored at tests/checkout-coordination.test.cjs, not run.

### Persistent write barrier (supersedes Redis-only exclusion)

Added `gateway_write_barrier` around both the guarded handoff and the disabled Store
write middleware. A database-unique occupied singleton slot is acquired BEFORE
validation/dispatch. Redis remains a queue, not the authority to admit a replacement
writer. Dispatch is explicitly marked immediately before native work begins. Normal
completion releases only that owner's row; a pre-dispatch validation error can also
release it. Exceptions/abort/watchdog after dispatch retain the occupied slot as
uncertain. A crash or uncertain insert/update acknowledgement likewise cannot cause
a timed takeover. Soft-deleting an occupied row cannot free its slot: an all-history
unique index also covers deleted rows. SQL constrains finished rows to a null slot
and active/uncertain rows to the fixed singleton slot.

This closes the _automatic replacement admission_ gap for cooperating Store writes:
a late native mutation cannot overlap another admitted handoff merely because Redis
expired. It is deliberately NOT a database fencing token injected into every Medusa
write, and does NOT prove all background work ends at response finish. An occupied
barrier is never automatically cleared on timeout, disconnect, lease reacquisition,
process restart, or health recovery. It has no unlock/retry/recovery API. Operator
recovery requires proving all original writers/workflow continuations have stopped,
reconciling provider/cart state and an audited deployment recovery procedure first;
never delete a row, clear its slot or rerun an ambiguous request merely to restore service.

Trade-off / release blockers: the current slot is installation-wide. A hung or
disconnected request can stop ALL coordinated Store writes until reconciliation;
that is also a denial-of-service/availability risk on public Store routes. Completed
barrier rows accumulate (no retention/deletion job added). Before activation, decide
and implement bounded per-cart/collection lanes or a suitable transaction/fencing
boundary, authenticated/rate-limited admission, audited recovery, retention and load
acceptance. Admin/scripts/background mutations remain outside this boundary. Tests
must exercise real database uniqueness, HTTP lifecycle, Redis lease loss, disconnects,
crash/restart and workflow continuation behavior. The mocked suite is authored at
`tests/checkout-write-barrier.test.cjs`, NOT executed.

Read-only Medusa admin endpoint GET `/admin/checkout-coordination` reports source-gate
disabled, clear/occupied, or unavailable with bounded barrier ID/state/timestamps only;
no cart/address/secrets and no mutation operation. It does not query the new table
while the source gate is false. "Occupied" alone does not mean the writer is orphaned.
Generated Migration20261214120801 is NOT applied: **eight ledger migrations pending**.
Workspace typechecking and backend build passed; no provider/runtime calls or source
gate/credential changes occurred. Verified settlement -> order completion is still
unfinished, and both payment source gates stay false.

### Current coordination slice: per-cart admission lanes

**Supersedes the installation-wide barrier/lock described above.** Redis queues and
persistent DB barriers now share one deterministic `cart-write-v1:<sha256(cart_id)>`
lane per cart. A hung/uncertain cart retains only its own occupied slot; unrelated
carts do not contend on a global application lock or occupied singleton. This is
still cooperating-write admission exclusion, not universal Medusa database fencing.
Both source release gates remain false; no environment changes or payment activation.

The Store middleware routes all nested `/store/carts/:id/...` writes to that cart.
Collection creation takes its cart identity from the native cart_id body; writes to
`/store/payment-collections/:id/...` resolve the cart from the backend relation, reject
missing/ambiguous relations, and recheck that relation after lane admission. Handoff
acquires its server-derived cart lane itself (no double acquisition). Direct native
NOWPayments session creation is still rejected. Encoded/ambiguous write paths, dot
segments, malformed IDs and missing collection-creation identities fail closed.
New-cart creation and unrelated Store writes have no existing-cart lane and are not
serialized by this guard. This mapping is intentionally explicit: new/custom routes
that mutate existing carts/collections must be added and audited, not assumed covered.
Admin/scripts/subscribers and relation reassignment remain outside this HTTP boundary.

Response finish releases only the admitted owner; close without writableFinished,
watchdog expiry or lease-loss after dispatch records uncertainty and retains that
cart's slot. No automatic expiry/takeover/unlock/retry has been added. This removes
the previous global denial-of-service blast radius, not every availability risk:
a caller able to write to a particular guest cart can still strand that cart's lane.
Guest ownership, rate limits, recovery/retention, downstream post-response/background
work, real DB uniqueness and disconnect/Redis/process-failure acceptance remain gates.
Quote/tax transaction checks and actual paid-order completion are still unfinished.

Additive **authored, unapplied** Migration20261214121500 changes the SQL state/slot
constraint to hashed cart lanes; the all-history unique slot index is retained. Upgrade
AND downgrade refuse to run with ANY occupied slot, including soft-deleted rows.
Deploy with all writers stopped: never mix old singleton code with lane code, clear
an occupied row to get a migration through, or assume source/env flags stop a running
workflow. No schema/data migration was executed. **Nine ledger migrations pending.**

Admin GET `/admin/checkout-coordination` now returns schema_version 2, up to 20 oldest
occupied barriers and has_more, not a singleton `barrier` field. It includes soft-deleted
occupied rows so accidental soft deletion is not mistaken for a free lane. Optional
validated `cart_id` filter selects a single hashed lane without echoing cart identity;
responses expose only barrier ID/state/timestamps/deleted marker, never slot/hash or
customer data. Clear means no occupied rows in that query scope, NOT payment readiness.
The false source gate still returns disabled without accessing unapplied tables.

Deferred fixtures cover lane identity, nested route mapping, ambiguous-path rejection,
collection ownership resolution, same-cart exclusion and different-cart independence,
including an uncertain/running first cart. Tests authored/updated, not executed.
Workspace typechecking/backend build are development validation only, not concurrency
or provider acceptance. No merchant action or credentials needed for this checkpoint.

### Gated verified settlement -> native order completion

Added source-gated server-bridge POST `/store/nowpayments/complete` and read-only POST
`/store/nowpayments/status` (POST keeps cart identity out of URLs). Both require the
same independent bridge header as handoff, reject extra body fields, and accept only
a cart_id supplied by the storefront server from its existing cart cookie. They are
unavailable while the source gate is false. Store middleware delegates these exact
coordinator paths; completion itself acquires the same per-cart Redis/DB admission
lane. Status performs no provider/payment/order mutations. No public GET finalizes
orders; return URL parameters are never read as evidence or identity.

Completion compares the shared handoff snapshot and exact owned session/amount/
currency, country eligibility and ready guard, then uses a server-only adapter verifier
to fetch fresh provider evidence. This is the same signed ownership/exact-finished
policy, NOT an old inbox observation or a captured session flag. Nonfinal payment
returns pending without dispatch; blocked/review evidence cannot complete. Future
registered provider configuration MUST use the same nowpaymentsProviderOptions()
contract: NOWPAYMENTS_API_KEY/ACCOUNT_HASH/BINDING_SECRET/IPN_URL/SUCCESS_URL/CANCEL_URL/
PAY_CURRENCY/FIAT_CURRENCIES. No values have been configured and provider registration
is still absent. Separate verifier construction does not register a provider.

Before dispatch, a unique gateway_completion reservation records cart/session identity.
The pinned native completeCartWorkflow handles order/inventory/payment links and its
own adapter authorization; result errors or unfinished workflow transactions fail
closed. An existing unrecorded order_cart link is never silently adopted. Completion
is recorded finished only after a successful native result and matching cart/order
link. Ambiguous failures retain review and the cart write barrier, with no automatic
workflow retry, compensation refund, invoice replacement or provider payout. This
provides conservative at-most-once dispatch plus finished-result replay, not a claim
of distributed exactly-once execution. A crashed process can require manual recovery.

Lookup requires a finished completion record, matching checkout session and native
order_cart link, a real noncanceled order and valid summary. It returns only display
number/total/currency, not customer/address/email/raw provider payload. It is not a
fresh settlement/refund/fulfillment statement. Partial native links or pending records
never become order confirmation. Existing order/Medusa API response shapes, calculated
order total/display_id fields, compensation behavior and lifecycle hooks MUST be
validated on deployment; typechecking cannot establish their runtime semantics.

The bilingual return page reads this lookup using the cart cookie even after the
cart is completed (no cookie clearing yet). A manual server-action form requests fresh
verification/finalization; GET/refresh alone never creates orders. Action uncertainty
shows review without claiming payment failed or suggesting another charge. Success
refreshes the page to fetch the durable order summary, never a fabricated query-string
success. The generic thankyou page is unchanged. New cart/session ownership, full order
detail/receipt, fulfillment/refund messaging and recovery UX remain separate work.

Generated Migration20261214122353 is NOT applied: **ten ledger migrations pending**.
All-history unique cart/session/order indexes retain completion identities across soft
deletion. Mocked completion lookup/gate fixtures authored, not executed. Both source
gates stay false; no real provider calls, cart completions or credentials used.

### Read-only completion diagnostics and bounded order details

Added merchant-authenticated GET `/admin/checkout-completions` with bounded 20-row
pagination, optional validated cart_id filter, allowlisted completion state, historical
soft-delete visibility and occupied cart-barrier evidence. No provider GET, native
workflow execution, retry/adoption/unlock or secret/customer payload is returned.
The false source gate returns disabled without reading unapplied tables. Bilingual
merchant Payments → Completion diagnostics links the view and explains local-evidence
limits. No ability to mutate completion state was added. An absent barrier does not
make a prior completing/review record safe to retry.

Confirmed-order lookup now allowlists up to 100 native item rows and native subtotal,
shipping/tax/discount values. It never calculates settlement or invents item totals.
Missing/invalid details yield null while the validated minimal order confirmation
remains; truncation is visible. The bilingual return page labels this an order summary,
NOT a fiscal invoice, dispatch confirmation or current refund statement. Customer
address/email/raw provider data remain excluded. Graph-derived totals/items and
populated bilingual views remain unverified until runtime acceptance.

Recovery preconditions and prohibited shortcuts are documented in
`docs/CHECKOUT-RECOVERY-RUNBOOK.md` (draft, not deployment authorization). No schema
change/migration was added in this checkpoint: ten ledger migrations still pending.
Tests for bounded display projection and disabled diagnostics were authored, not run.
Both payment source gates stay false; no provider/recovery/native order operations used.

### Configuration audit and deployment activation safeguards

Admin payment-setup schema v2 now includes a pure redacted NOWPayments configuration
audit, shown bilingually in Payments. It checks presence/shape, shared supported fiat
precision, fixed HTTPS IPN/locale-return destinations, distinct secrets, allowlists
(including the TR shipping block), provider/account/ticker identity and flag syntax.
It returns only constant field names, booleans and allowlisted finding codes: never
values, callback URLs, secret hashes/fingerprints or raw parser errors. It always says
activation_allowed=false and verification=pending, even if all syntax checks pass.
Presence is not API validity, legal eligibility or a real shared Redis connection.
Cross-process bridge equality and provider registration parity cannot be established
by this backend-only audit and remain explicit deployment acceptance checks.

Backend startup now rejects malformed NOWPayments boolean flags or a requested
checkout-coordination activation while its shared source gate is closed. The gate is
centralized in the pure configuration module; runtime helpers import that same gate.
Storefront Next startup/build and checkout use a shared storefront source gate. A true
storefront flag while closed fails early instead of silently implying activation.
Both apps reject populated NEXT*PUBLIC_NOWPAYMENTS*\* configuration; storefront also
rejects backend API/IPN/binding secrets in its environment. Secret values never appear
in errors. Missing optional crypto configuration does not prevent normal disabled
commerce startup. Independent inbox/reconciliation/recovery flags are not commercial
approval and remain false in the deployment manifest.

Examples now document the full future backend lifecycle contract and the smaller
storefront-only bridge/provider/country contract. All sample secrets are blank. Compose
explicitly pins coordination and storefront flags false in addition to existing crypto
inbox/worker/recovery flags; it passes no crypto credentials. Source gates are still
false, provider registration absent, ten migrations unapplied. Do not add provider
secrets to storefront/Docker build args or NEXT*PUBLIC* variables. The bridge alone
belongs in both server environments over private networking/HTTPS with header redaction.

Deployment acceptance must compare registered provider/verifier options, stable account
namespace, exact provider ID and ticker/network, fiat/country lists, fixed callback
hosts/paths, independent secrets and matching server bridge configuration. Verify each
merchant installation's domains/database/media/secrets remain separate. Any option/
secret/account rotation with outstanding invoices requires a reviewed migration and
reconciliation plan; this audit does not automatically rotate or rewrite records.
Deferred configuration fixtures authored, not run. No secrets/configured flags changed,
no database/provider calls made. Real S3/CDN acceptance is still outstanding.

### Pre-invoice native price/shipping/tax refresh

Handoff now requires the displayed-price revision from the rendered checkout as well
as the delivery revision. The storefront action compares that revision against its
fresh server cart; the bridge sends it for an independent backend comparison. This
revision is a stale-view guard, never a client-authoritative price or payment proof.
It includes native totals/item prices/shipping amounts so tax-only or equal-grand-total
breakdown changes are not silently accepted from an old browser tab.

Only when there is NO prior checkout guard or payment session, handoff marks dispatch
and awaits pinned native refreshCartItemsWorkflow(force_refresh), shipping-method
refresh and forced tax calculation/payment-collection refresh under its persistent
cart admission barrier. Each native transaction must finish. It rereads the cart,
compares full financial fingerprint and coverage, and returns checkout_changed on a
successful reprice rather than creating an invoice or guard. That normal return
releases admission; the storefront refreshes checkout and asks the customer to review.
An interrupted/failed native refresh is uncertainty and retains its barrier, not a
blind retry. Existing payable invoices are never repriced or replaced by this path.

New guards store pricing_snapshot_hash covering native total breakdown, item/shipping
prices, tax rates/codes, inclusive flags and adjustments (no raw customer details).
Post-session reread, replay and completion compare this evidence. Tax-row regenerated
IDs/timestamps are not price changes. Null legacy evidence fails closed on replay/
completion rather than being backfilled from unverified present-day prices. Generated
additive Migration20261214130207 is NOT applied: **eleven ledger migrations pending**.

This is a coordinated native-workflow refresh boundary, NOT one PostgreSQL transaction
or universal database fencing. Admin/background/native hooks outside the cart lane can
still race; pricing/tax provider semantics, calculated shipping, promotion hooks, native
refresh side effects and asynchronous continuations require runtime acceptance. Source
gates remain false. No refresh workflow/provider call was executed during development;
only compilation/build validation. Pure fingerprint/stale-view/parity fixtures authored,
not run. Invoice/account/settlement commercial terms were not changed.

## M5 bounded development closure — supersedes earlier remaining-work snapshots

- [x] Cooperative first-party internal cart admission helper uses the shared Redis lane
      and persistent DB barrier, rejects frozen carts/reentrancy and revokes settled context.
      Demo seed/account scripts reject production or configured payment-processing flags.
- [x] Disabled staff maintenance route provides audited assessment, narrow recorded-success
      uncertain-barrier release and approved-policy preview/apply retention (100 finished,
      unoccupied barrier rows maximum). No retry/adoption/unfreeze/payment mutation.
- [x] Append-only operational audit migration generated, NOT applied; downgrade refuses
      populated audit evidence. **Current total: twelve unapplied payment-ledger migrations.**
- [x] Explicit single payment-module descriptor preserves Stripe and conditionally imports
      ledger + locking for NOW. Both source gates false; NOW remains unregistered.
- [x] Workspace typechecking and backend build passed; closure pure/mock fixtures authored
      but NOT run. No migration application, provider/deployment action, keys or ZIP refresh.
- [ ] M5 release acceptance remains incomplete. Cooperative helpers are NOT universal
      native/plugin/background/catalog/config/inventory transactional fencing. Such writers
      require reviewed isolation/coordination and concurrency proof before activation; return
      any uncovered path for engineering, never replace this blocker with a build result.
- [ ] Follow the single [M5 staging acceptance handoff](M5-STAGING-ACCEPTANCE.md).
      Runtime/security/provider/restore/real S3/CDN acceptance is deferred. No action needed
      during development closure. M6–M9 remain future slices; approved demo unchanged.

## iyzico optional-activation plan

The existing iyzico scope now has a [dedicated integration plan](IYZICO-MERCHANT-INTEGRATION.md),
with pinned official SDK observations and explicit agency/merchant responsibilities.
This is planning, not an adapter or working merchant toggle. Hosted Checkout Form is the
preferred direction; raw card collection and marketplace/submerchant flows are not scope.
Sandbox/live keys, encrypted provider-specific versions, validation and verified callbacks,
native checkout safety, guarded activation/live drain and approved acceptance remain work.

### Secure multi-gateway credential drafts

Implemented owner-only EN/AR test/live credential forms and redacted draft APIs for
Stripe, iyzico and Moyasar, reusing existing fresh password/MFA, origin and vault controls.
NOWPayments retains its existing store and outstanding-invoice protection. Append-only
credential versions/audits and optimistic revisions are scratch-tested; added gatewaySettings
migration 20261218110100, not applied to merchant/demo data. Internal version-pinned
official Stripe provider construction is implemented, but native session binding and
checkout consumption are NOT. Saving/disabling drafts does not affect env-registered gateways.

Validation: payment106, guide/form/actions7, native schema/integration, workspace typecheck
and dashboard production build passed. No gateway requests or payment activation.
See [merchant gateway drafts](MERCHANT-GATEWAY-DRAFTS.md) for exact boundaries and remaining
provider/checkout/activation work. All-four-gateways completion remains unachieved.

### Native Stripe reference checkout (test mode only)

Added actual storefront Stripe Payment Element, server-derived native collection/session
creation, server-side native completion and allowlisted order receipt. This intentionally
uses existing deployment test credentials, not merchant drafts; live keys are refused and
default UI remains disabled. Native test fixture now exercises the installed official
Stripe provider with stubbed SDK network, real core workflows and native DB records:
unpaid rejection/compensation, authorized order, completion replay, capture and partial refund.
Added tested unregistered iyzico CF API transport, not a complete Medusa adapter.
See [native Stripe checkout](NATIVE-STRIPE-CHECKOUT.md) for setup/remaining boundaries.
Validation: payment117, native schema/workflow, merchant UX7, typecheck, storefront build.
No real provider/browser acceptance, merchant migration or live activation. Overall four-
gateway integration is still incomplete; do not equate this reference slice with delivery.

### Native Moyasar test reference

A deployment-only native Moyasar test checkout now accompanies the Stripe reference.
See [setup, evidence and limitations](NATIVE-MOYASAR-CHECKOUT.md). It does not consume
merchant draft credentials and is not live activation. Four-gateway merchant
selection remains incomplete; real provider checkout/webhook verification is pending.

### iyzico lifecycle progress (not shopper-ready)

An unregistered Medusa Checkout Form lifecycle adapter now verifies signed trusted
cart projections and native sessions, re-fetches settlement and fraud status, and
models Checkout Form as auto-captured (not authorization-only). Unsupported refunds,
cancellation and hosted-form deletion fail closed without monetary API calls.
Tests use mocked transport; no sandbox checkout was performed. Trusted projection
allocation, protected hosted handoff/callback/recovery, transaction-level refunds
and native workflow acceptance remain required. See
`apps/backend/src/modules/iyzico/README.md`. Registration remains intentionally off.

### iyzico native workflow and recovery acceptance

Native iyzico sessions now allocate before server-signed cart initialization. A
new durable, unique-session attempt reservation prevents duplicate hosted-form
writes and blocks uncertain outcomes for reconciliation; ready results replay
without another external call. Graph-derived cart projection validates actual
item/shipping totals, buyer identity, explicit billing choice and trusted IP.
Disposable native Medusa tests now cover unpaid rejection, order/replay, native
auto-capture, initialization replay/concurrency and attempt immutability with
provider transport stubbed. Deployment registration, protected shopper handoff,
callback/recovery UI, refunds and real sandbox checks remain unfinished. This does
not change merchant no-env activation status or the overall four-gateway release gate.

### iyzico first-refund acceptance checkpoint

Payment-level Refund V2 is implemented from the pinned official SDK contract. It
supports the first refund (full or partial), with native idempotency-key binding,
verified captured settlement, durable reservation and immutable minimal receipt.
Identical ready requests replay without a provider write; concurrent/different or
uncertain requests block. Further refunds and cancellation are intentionally not
implemented. A trusted actual server refund-request IP is required; no fabricated
shopper identity/IP is used. Native workflow tests exercise partial refund/replay
and additional-refund refusal with API transport stubbed. No real sandbox refund
or merchant activation occurred. Overall project estimate is tracked separately in
[PROJECT-STATUS.md](PROJECT-STATUS.md), not inferred from this payment checkpoint.

### iyzico hosted test-checkout milestone (locally accepted)

The sandbox reference now connects owned cart, reviewed buyer/delivery details,
protected hosted handoff, fixed callback/return and native order verification.
Local signed-API/native HTTP acceptance and a Chromium fixture importing the real
Next components/actions/callback passed. API/provider pages are synthetic; no real
iyzico account/browser payment was verified. The independent owner capability and
durable write/checkout slots block duplicate or uncertain issuance. New carts bind
before items are added; pre-existing carts are never silently adopted or reset.

Explicit sandbox registration remains disabled by default. Live mode, dashboard
saved-account activation, broader merchant operations, internal-workflow admission
safety, additional refunds/cancellation and deployed recovery remain incomplete.
See [NATIVE-IYZICO-CHECKOUT.md](NATIVE-IYZICO-CHECKOUT.md) for exact staging-only setup,
acceptance evidence and release limits. This does not lift NOWPayments source gates
or establish completion of the four-gateway selection feature.
