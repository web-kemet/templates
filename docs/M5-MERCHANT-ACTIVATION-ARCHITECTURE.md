# M5 completion architecture — merchant-activated external gateway

Status: implementation design, not delivered functionality or approved activation.
Supersedes “bounded development closure” as the overall M5 completion target. Existing
source-gated code is a foundation; M5 is reopened until the items below are implemented
and evidenced. Do not open source gates merely to expose a settings screen.

## Requirements and responsibility

The agency delivers an independently deployed single-merchant store. NOWPayments is an
optional external processor; no local crypto nodes/operator. Merchant enters their own
credentials through authenticated setup, not chat or source files. Agency engineering
owns secure setup, configuration, checkout integrity, recovery and verification.

Project target markets: Saudi Arabia (SA), UAE (AE), Jordan (JO), Turkey (TR), Oman (OM),
Bahrain (BH), USA (US), UK (GB), Canada (CA). Store delivery coverage, fiat pricing,
provider merchant eligibility and permitted crypto payment destinations are distinct.
Do not silently invent a currency/asset/network mapping from this list. Preserve existing
merchant regions/prices. TR remains blocked for crypto pending qualified approval;
this is not a prohibition on the store serving Turkey via other permitted methods.
Any other gateway eligibility restriction must be established, not assumed away.

## 1. Merchant connection and activation

Implement authenticated bilingual dashboard setup plus narrow backend APIs. Reuse the
existing UI/fetch stack, staff authentication and deployment-origin protections. Add
explicit gateway-settings permission/owner restriction rather than granting every
staff account credential-management access. Require recent authentication for secret
replacement/activation; reject cross-origin writes, rate-limit and audit them. Native
admin authentication alone is not evidence that these controls are complete.

Lifecycle: not_configured -> configured -> validating -> ready -> enabled -> draining
-> disabled. Failed validation remains configured with allowlisted error codes. Keep
release capability separate from merchant state: merchant cannot override a closed
software release gate, legal restriction or failed installation prerequisite.

- Merchant supplies API key and IPN signing secret into password inputs. Inputs never
  echo stored secrets. GET settings returns only presence, timestamps, configuration
  version, state and safe validation findings. Save does not imply verified identity.
- Use authenticated encryption (AES-256-GCM, random nonce per write) with a deployment
  master key outside the database and Git. Bind ciphertext to installation, gateway,
  credential version and field via associated data. Never store the master key beside
  ciphertext. Missing key fails closed; no plaintext or silent regenerated-key fallback.
- Master key provisioning is an installer/deployment responsibility, not another field
  the merchant must fill. Record key identifiers; implement and rehearse key rotation,
  backup/restore and redaction. Runtime settings changes invalidate verification.
- Derive callback and return URLs from validated installation origins. Do not accept
  arbitrary merchant-supplied callback URLs or API hosts. Fixed provider API destination;
  no SSRF-capable “custom endpoint” in production. Assets/settings are allowlisted using
  actual provider capabilities, not guessed country mappings.
- Validation checks installation prerequisites and an authenticated provider operation
  documented to be supported. Public status/currency calls do NOT verify account
  ownership or write permissions. Confirm available provider API/sandbox semantics
  before coding validation; do not invent a credential-validation endpoint.
- Activation is a compare-and-set against a validated configuration version, approved
  eligibility and healthy dependencies. Audit actor, action, version and outcome only.
  Register the adapter as installation capability after release acceptance; it reads
  server-side versioned settings at request time. A merchant toggle must not edit
  source, restart the backend or dynamically mutate Medusa's module registry.
- Region payment-method exposure follows enabled state; direct/native API calls must
  enforce the same policy server-side. UI hiding is not authorization.
- Disable blocks NEW invoices immediately. Existing invoice notifications, settlement
  reads and order finalization continue using their pinned credential/config version.
  Do not delete a provider/session to disable. Draining ends only after outstanding
  obligations are reconciled; unresolved ones remain visible to the merchant.
- Credential replacement retains only the encrypted versions required for outstanding
  obligations and follows a reviewed rotation policy. Verify actual provider behavior
  for IPN-secret rotation: changing it may alter signatures for old invoices. Do not
  assume old credential retention alone solves provider-side revocation. Block unsafe
  replacement or require the approved draining/reconciliation sequence.

## 2. Financial authority and concurrency

The current cooperative Redis/HTTP helper is insufficient as a universal boundary.
Do not claim it protects direct module writes. Redis remains a queue, not correctness.

Implementation spike first: inspect pinned Medusa PostgreSQL schema, links, workflow
transactions and stock reservation semantics. Produce exact protected-table/key map
and transaction integration proof BEFORE adding cross-module constraints/triggers.
Avoid an unreviewed trigger that blocks required completion or breaks normal checkout.

Target design:

1. Create immutable checkout-attempt evidence: cart/customer ownership, item identities,
   quantities, authoritative prices/taxes/discounts/shipping, currency/total, quote
   version, configuration/credential version, expiry and stable provider binding.
   Serialize attempt admission in PostgreSQL with unique active-attempt/cart identity;
   perform native refresh, final authoritative comparison and reservation transitions
   through an explicit state machine. No network call inside a long-lived DB lock.
2. Close the direct-writer gap at the persistence boundary: DB-level guards for the
   mapped cart/cart-child/payment identity records, with an enforceable state/operation
   predicate, not a caller-supplied metadata flag or Redis lease. Account for insert,
   update, delete, reassignment, soft-delete and native cascades. Use least-privilege
   runtime roles; migrations use a separate role. Trigger bypass by a DB owner remains
   outside the application threat boundary and must not be described as prevented.
3. Global catalog/tax/config changes need not be frozen for the duration of an invoice:
   immutable accepted quote evidence is authoritative for that attempt. Ensure native
   completion consumes that exact accepted evidence without silently repricing it.
   If native workflows cannot preserve it, implement a dedicated supported completion
   path rather than reconciling a changed amount after payment. This is a required
   implementation/proof obligation, NOT a guarantee of the existing refresh path.
4. Reserve inventory with explicit expiry/late-payment policy before exposing a payable
   invoice. Paid-but-stock-unavailable becomes an exception requiring reviewed action,
   never an invented fulfillment guarantee or automatic refund. Verify interaction with
   native completion reservation conversion and crash compensation.
5. Enforce at-most-one order identity per accepted attempt/cart at the DB boundary,
   including native order-cart linking paths, not just the custom completion endpoint.
   Inspect existing constraints first. Native workflows must not create a second order
   before discovering a link collision; prove rollback or use a reserved order identity
   and a durable supported completion coordinator. Never adopt an unrelated/partial order.
6. Durable reservation/outbox before external invoice creation; stable identity for
   callbacks and retries. Establish provider idempotency guarantees from documented
   behavior. If creation acknowledgement is lost and safe lookup/idempotent replay is
   unavailable, retain unknown state and reconcile; never blindly create another invoice.
7. Verified settlement -> durable completion command -> native order -> recorded result.
   Persist workflow identity and reconcile native transaction/link/payment evidence after
   crashes. No exactly-once claim across provider/DB/Medusa; no timeout-based unlocking.
   Duplicate/out-of-order notifications and concurrent workers converge on the same
   state transition. A recovery action must not dispatch another unknown native workflow.
8. Recovery uses the same authoritative invariants and append-only audits. Existing
   narrow barrier repair is not a general recovery solution. Operator intervention must
   preserve the accepted quote, provider obligation and order identity.

If pinned Medusa cannot support these invariants, report the exact incompatibility and
implement a revised coordinator boundary; do not transfer writer isolation to merchants
or permanently disable ordinary admin/catalog changes as the finished product design.

## 3. Demonstration and evidence

Two distinct tracks, reported separately:

- Deterministic provider simulator + isolated PostgreSQL/Redis/backend: exercise the
  complete setup/enable/checkout/hosted-payment/IPN/reconcile/order/disable journey.
  Simulator is dependency injection into test transport only, never a merchant-editable
  API destination or production bypass. Inject timeouts before/after provider acceptance,
  duplicate callbacks, tampering, partial/late/multiple payments and worker crashes.
- Actual configured NOWPayments environment: establish supported sandbox/testing mode
  from provider documentation; do not call a simulator or production environment a
  sandbox. Use merchant-approved test account/funds only, via secure setup. Demonstrate
  real credentials, callback delivery and settlement/order evidence. If no suitable
  provider environment is accessible, report this track blocked rather than passed.

Include direct/native DB mutation attempts, native/admin APIs, jobs, two replicas,
Redis lease loss, DB disconnect/commit ambiguity, duplicate complete calls, cross-cart
identity attacks, stock races and configuration rotation/disable races. Assert protected
financial evidence, one payable-attempt policy, no duplicate orders, no unsafe recovery,
no secret leakage and preserved merchant data. Verify real AR/EN/RTL settings and flow.

User has requested a demonstrated full journey: tests necessary for this work can run
against isolated fixtures once available, not existing merchant/demo data. The earlier
deployment deferral remains the default for unrelated server tests. No actual provider
credentials/environment or spending authorization is available in this session.

## Implementation sequence and completion conditions

- [ ] A. Native schema/workflow spike and persistence-boundary proof; document exact
      enforcement map, supported completion transaction and inventory/late-payment policy.
- [ ] B. Encrypted versioned settings, permissions, safe validation/activation/draining APIs
      and AR/EN dashboard; automatic secure installer prerequisites.
- [ ] C. Immutable quote/reservation and enforceable mutation/order identity constraints;
      migrate existing gated code without destructive reseeding or unsafe backfills.
- [ ] D. Version-aware provider/reconciliation/coordinator and recovery transitions.
- [ ] E. Isolated full journey + race/fault/security fixtures, then actual provider track;
      publish commands, configuration prerequisites, outcomes and unresolved failures.
- [ ] F. Deployment/upgrade/restore/rotation instructions and merchant acceptance. Only
      then separately approve software release gates; normal merchant toggles thereafter.

M5 remains incomplete until this sequence is implemented and evidenced. Existing thirteen
unapplied payment-ledger migrations, source gates and older M4 ZIP are unchanged by this design.
Real S3/CDN acceptance remains outstanding; M6–M9 are not included in this architecture.


### Native boundary spike progress

Source ordering/schema inspection and stable native workflow identity are implemented;
actual native persistence enforcement remains incomplete. See
[boundary evidence and outstanding work](CHECKOUT-PERSISTENCE-BOUNDARY.md).
Merchant UI now also requires [Turkish localization](MERCHANT-TURKISH-LOCALIZATION.md);
this is planned, not translated. No storefront Turkish scope was added.

### Encrypted draft setup progress

[Owner-only encrypted draft storage/UI](PAYMENT-CONNECTION-DRAFT.md) is now implemented,
not a completed provider connection. Fresh password/TOTP step-up and draft withdrawal
are implemented; native auth/browser acceptance is pending. A separately gated
[merchant read check](NOWPAYMENTS-MERCHANT-READ-CHECK.md) is documented and tested with
simulated provider responses, not live provider acceptance or full credential verification.
Missing IPN/write/eligibility proof, full settings/options, runtime pinned versions,
activation/live draining and native boundary/full journey remain blockers. Three separate
gatewaySettings migrations remain unapplied to merchant/demo databases.
