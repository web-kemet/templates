# Merchant platform — requirements and completion roadmap

> **Bulk upload v1 checkpoint:** EN/AR XLSX/CSV template → validation/full preview → explicit confirmation → background native draft products/variants/prices/initial stock → per-row results. Create-only, bounded, actor-owned, no publication or existing stock changes; native/schema and isolated browser checks pass. [Scope, security and deployment gates](docs/BULK-PRODUCT-IMPORT.md). Stats exports and Turkish UI are still separate unfinished slices. Overall **~53%, not production-ready**.

> **Current notification-slice closeout:** local implementation and synthetic acceptance cover merchant recovery/verification, admission and native-card payment receipts, the existing guarded manual-shipment action, and confirmed full-refund/cancellation notices. See [coverage, exclusions and deferred deployment acceptance](docs/NOTIFICATIONS-CLOSEOUT.md). Default off; no real delivery/deployment acceptance. Overall **~53%, not production-ready**. This supersedes older notification checkpoint statements below.


> Shipment email checkpoint: committed full-order manual “mark as sent” facts now produce EN/AR notifications through the selected Medusa email provider, with a separate explicit enable flag/watermark, durable duplicate prevention and labeled Orders status. Rollback/no-send and committed native shipment acceptance pass with synthetic delivery. See [scope and rollout](docs/SHIPMENT-NOTIFICATIONS.md). Overall **~53%, not production-ready**.


> Email provider checkpoint: one installation-selected **Brevo or SendGrid** provider using Medusa's abstraction; order receipts use its public notification module, confidential recovery uses the same provider class without native content persistence, and durable dispatch deduplication remains. See [provider options](docs/NOTIFICATION-PROVIDERS.md). Guarded manual-shipment receipts now have local synthetic verification; native captured-card and confirmed full-refund/cancellation notices now pass local synthetic verification; real delivery remains unverified. Overall **~53%, not production-ready**; no account/key/DNS action needed yet.


## Current scope and precedence

Overall **~53%, not production-ready**. This rough whole-project estimate is unchanged by scope simplification. Older milestone tables and checkpoint narratives below are historical, not current arithmetic or release approval.

- Brevo staging checkpoint: paid-admission receipts now reuse the existing fixed HTTPS transport, with a durable once-only dispatch journal and read-only Orders status. Synthetic PostgreSQL/HTTP and a real guarded native-order fixture pass; no live mail. Native captured-card receipts and confirmed full-refund/cancellation notices now pass local synthetic checks. Non-admission shipment operations are not implemented and are not added by this email slice. See `docs/ORDER-NOTIFICATIONS.md` (or `ORDER-NOTIFICATIONS.md` within docs/).
- One merchant dashboard account only. Keep authentication, recovery and access protections; staff invitations, role management and agency RBAC are out of scope.
- One shipping point only; simple merchant confirmation that an order was sent. No multi-warehouse management.
- Finish the existing bilingual plain-text Blog CMS, then Brevo transactional notifications using existing supported transport/SDK groundwork. Do not replace the CMS or build an unnecessary messaging framework.
- Payments are parked at implemented staging scope: Stripe, Moyasar, iyzico and NOWPayments paths; native regional synthetic refund/cancellation verification passed. This is not real-provider or production acceptance. See ORDER-REFUNDS.md (under docs/ from the repository root).
- All user-dependent accounts, API keys, DNS/domain setup and provider approvals are deferred until immediately before test deployment. No user action required during this development pass.
- Blog development checkpoint: PostgreSQL row-lock revision writes and unique-slug races tested; draft/public snapshot isolation and unpublish preservation tested locally. Populated EN/AR editor and public components now have isolated browser coverage (synthetic admin/data), mobile/RTL/axe and no-JavaScript save. Actual authenticated HTTP publication and deployment/restart/backup acceptance remain open. Brevo transport has seven passing synthetic fixtures; live delivery remains unverified.


Living requirements register. Update during development when scope, implementation, verification or blockers change. This file consolidates confirmed user requirements; detailed technical evidence stays in the linked documents. Do not treat a planned item, scaffold or successful build as production acceptance.

**Overall project estimate: ~53% complete**, not production-ready. This is a rough
whole-project engineering estimate, not a payment-only percentage or release score.
See [`docs/PROJECT-STATUS.md`](docs/PROJECT-STATUS.md) for the stable milestone basis.

**Current position:** milestones 1–3 have core implementation/local acceptance; the existing Blog CMS now has PostgreSQL lifecycle and isolated populated editor/public-component browser checks. Deployment acceptance remains open. Payments are parked at current tested staging scope (see `docs/ORDER-REFUNDS.md`), not production verified. Brevo merchant recovery/verification has a source implementation and seven passing synthetic fixtures, disabled pending deployment acceptance; a paid-admission receipt consumer now passes local verification; native captured-card and confirmed full-refund/cancellation notices now pass local synthetic verification; guarded manual-shipment receipts now have local verification. No third-party account, credential or DNS action is required now.

## 1. Product and merchant ownership

| ID | Requirement | Steps to complete / acceptance |
|---|---|---|
| R01 | Reusable, self-hosted single-merchant ecommerce software sold, installed and configured by the agency. Not multi-tenant SaaS. | Maintain one versioned product. Give each merchant an independent deployment/domain/database/media/credentials. Demonstrate a second-brand clean installation with no source fork or shared merchant data. |
| R02 | bubbles is the demo/first brand, not permanent platform identity. | Configure supported branding, content and integrations through merchant settings. Audit hardcoded demo assumptions and separate optional demo provisioning from clean installation. |
| R03 | Preserve merchant content, prices, inventory, publication, configuration and data across development/upgrades. | Use additive migrations, explicit revisions/confirmations and backup/restore. Never destructively reseed a merchant installation or overwrite saved content with demo defaults. Test upgrades on a restored copy before production. |
| R04 | Monorepo: Medusa backend, Next.js storefront and custom merchant dashboard. | Keep `apps/backend`, `apps/storefront`, `apps/dashboard` with shared packages. Medusa is commerce source of truth; avoid a parallel product/order database. |
| R05 | Industry-standard merchant dashboard, not a limited demo. | Finish and verify catalog/variants/options/collections/categories/media, inventory, orders/fulfillment/returns/refunds, customers, discounts, live reports, settings and invoices. Enforce permissions server-side; no invented report figures. Existing slices do not establish completion of the whole dashboard. |

## 2. Design, localization and storefront requirements

| ID | Requirement | Steps to complete / acceptance |
|---|---|---|
| R06 | Preserve approved Furni storefront and InApp dashboard layout direction. | Use the actual selected layout seeds, shared primitives and approved geometry, hero/cards, motion and cart/full-page behavior. No generic replacement shell. Apply taste-skill and anti-slop during design/development, not only at delivery. |
| R07 | Unified UI stack. | One Tailwind system, icon library and consistent fetch approach; no conflicting UI runtimes. References include Tailark, Preline, Square UI and shadcn, not additional runtime stacks. CoreBunch/Instatic are optional references, not mandatory CMS services. Never bulk-read `_templates/`; inspect only specific files from 2–4 selected templates as needed. |
| R08 | Responsive Arabic/English with optimized RTL and system/manual locale selection. | Translate UI/errors/metadata and transactional/invoice surfaces. Manual choice overrides system preference. Verify keyboard/focus, contrast, alt text, small screens, RTL isolation of IDs/prices/emails and no overflow. |
| R09 | Approved palette and supplied brand/product photography. | Preserve defaults: `#FCFDFD`, `#E6F7F5`, `#0F7D73`, `#664FB2`, `#F3A638`, `#123C42`. Match approved product photos only; keep unmatched products unchanged. Use transparent logo/assets and lifestyle imagery appropriately. No invented organic/pH5.5/product claims. |
| R10 | Preserve specifically approved storefront refinements. | Retain authorized hero parallax and copy/CTAs; six-real-product full-bleed photographic swiper with 3.5-second autoplay and approved royalbev reference; services section removed; shop 12 items/page with matching hero; approved catalog/checkout appearance; branded preloader only when destination imagery is not loaded. New refinements must not silently revert these decisions. |
| R11 | Real commerce browsing and customer experience. | Verify search/filter/sort/pagination, product variants/gallery/stock, shared cart, delivery/address/checkout, accounts/profile/addresses/scoped order history and real order confirmation. Do not show fictional successful purchases. |

## 3. Merchant configuration and content

| ID | Requirement | Current state and remaining steps |
|---|---|---|
| R12 | Branding/settings without source changes. | Core implementation/local acceptance delivered. Complete production permissions, independent-brand onboarding and deployed persistence checks. See `docs/PLATFORM-PROGRESS.md`. |
| R13 | Media library, bilingual storefront content/navigation/policies/SEO and supported section controls. | Core implementation/local acceptance delivered. Verify real S3/CDN, permissions and deployed database/media restore. Supported theme slots are not an arbitrary visual page builder. See `docs/MEDIA-LIBRARY.md` and `docs/STOREFRONT-CONTENT.md`. |
| R14 | Catalog, inventory, publication, shipping/readiness, markets/currencies and optional taxes. | Core slices/local checks exist. Preserve native Medusa workflows and fail-closed availability/delivery. Finish broader merchant operations and deployment acceptance; no implicit currency conversion. See `docs/COMMERCE-CONFIGURATION.md`. |
| R15 | Bilingual Blog CMS with draft/preview/publish, covers/alt text and real public pages. | Initial implementation exists: separate saved-draft/published snapshots, saved-text preview, explicit publish/unpublish, real journal/article pages. Body is escaped plain-text paragraphs, not rich HTML. Full editor, populated content, API/persistence/security/concurrency acceptance remains deferred. See `docs/BLOG-CMS.md`. |

## 4. Conventional payments and fiscal requirements

| ID | Requirement | Steps to complete / acceptance |
|---|---|---|
| R16 | Stripe, Moyasar, Tabby, Tamara, iyzico and PayTR adapters. | Finish provider-specific lifecycle/session integrations, secure per-installation configuration, region/currency eligibility and explicit sandbox/live activation. Stripe currently has conditional native registration; Moyasar has unregistered development transport/adapter and separate ledger/inbox groundwork. Other adapters are not completed. |
| R17 | Apple Pay, mada and STC Pay. | Map through verified gateway capabilities, merchant contracts, countries/currencies and domain requirements. These are methods, not assumed independent gateways. Do not promise every method with every provider. |
| R18 | Plugin-like merchant setup without source edits. | Agency installs/upgrades supported versioned adapters. Merchant configures supported options in dashboard. Not an unrestricted executable plugin marketplace. Credential editing/secure storage and activation UX remain to be completed; current inventory is read-only. |
| R19 | Reliable payment-to-order completion. | Bind server-authoritative amounts/currencies and owned sessions; persist idempotency/ownership; authenticate webhooks; handle duplicates/out-of-order events, unknown write outcomes, retries, failures/3DS/returns, capture/refunds and reconciliation. Coordinate inventory, fulfillment and real confirmation without double orders/charges. |
| R20 | Built-in ZATCA e-invoicing. | Current implementation is draft persistence only. Complete compliant XML/signing/QR, immutable fiscal snapshots/numbering, certificate onboarding, reporting/clearance, credit/debit notes, retries/audit retention and order wiring. ZATCA sandbox validation and qualified Saudi review are release blockers. Never label the scaffold compliant. |
| R21 | Optional 15% VAT. | Calculation controls exist. Preserve optional activation and explicit inclusive/exclusive behavior. Verify deployed totals and merchant/accountant approval. VAT calculation is not ZATCA compliance. |

Detailed payment status and release blockers: `docs/PAYMENT-INTEGRATIONS.md`, `apps/backend/src/modules/moyasar/README.md`, `apps/backend/src/modules/payment-ledger/README.md`.

## 5. Crypto — confirmed scope and hosting exclusion

**Latest binding scope decision: the user will NOT host any crypto operator locally.** Do not deploy BTCPay, Bitcoin/Lightning nodes, blockchain indexers, wallet operators or self-hosted stablecoin processing on the user's server. Earlier BTCPay suggestions are superseded. The ecommerce application remains self-hosted; external crypto processing is through NOWPayments.

| ID | Requirement | Steps to complete / acceptance |
|---|---|---|
| R22 | NOWPayments is the selected external crypto provider. | Review current API/terms/sandbox and implement a server-side adapter plus checkout integration. Onboarding, unregistered API transport and IPN signature helper now exist; Medusa adapter/checkout/activation and runtime acceptance remain pending. Do not substitute a provider without approval. |
| R23 | Optional crypto, disabled by default. | Require explicit setup and approved eligibility before activation. Fail closed when unavailable. No crypto checkout enabled merely by entering a key. |
| R24 | Merchant-owned NOWPayments accounts and payout configuration; not an agency collection account. | Each independent merchant configures their own credentials/payout settings with the provider. Customer money must not route through a shared agency wallet/account. Never request seed phrases/private keys. |
| R25 | Referral signup during merchant onboarding. | Show `https://account.nowpayments.io/create-account?link_id=4209355099` as a clearly labelled referral link. Existing-account holders can connect without signing up again. Do not attach referral signup URLs to callbacks or payment verification, or send merchant/customer data through them. |
| R26 | Bitcoin/Lightning plus USDC/USDT where supported. | Verify NOWPayments support for each exact asset/network pair, merchant region and settlement product. Lightning is not verified. Do not advertise unsupported rails. Handle quote expiry, confirmations, under/overpayment, wrong networks, unknown outcomes and refunds explicitly. |
| R27 | Launch markets: Qatar, Saudi Arabia, UAE, Bahrain, Oman, Jordan, Türkiye, USA, UK, Canada. | Validate each jurisdiction and provider eligibility independently; no blanket Arab-world approval. Record support evidence before activation. Türkiye's identified crypto-payment restriction remains an activation blocker absent qualified legal confirmation; foreign processing/fiat conversion is not an assumed workaround. Conventional-payment software can remain available independently. |
| R28 | Safe external processing on existing hosting. | Keep private keys and blockchain infrastructure out of this product deployment. Verify provider custody/payout model, fees, account restrictions and supported assets before promising features. Do not ask the user to buy crypto, fund wallets or acquire extra node servers for development. |

No country/provider approval is implied by inclusion in the target list. Public documentation/eligibility research may proceed now; sandbox transactions and production approval follow the user's testing policy.

## 6. Messaging, security, delivery and operations

| ID | Requirement | Steps to complete / acceptance |
|---|---|---|
| R29 | Messaging/bot integrations and transactional notifications. | Transactional email local slice closed for existing supported operations: Medusa Brevo/SendGrid, recovery/verification, admission/native-card receipts, guarded manual shipment and confirmed full-refund/cancellation. Default off; real deployment/inbox acceptance is deferred. See `docs/NOTIFICATIONS-CLOSEOUT.md`. Bot/channel scope remains separate and unconfirmed; do not invent it. |
| R30 | Production security and independent secrets. | Server-side access control, CSRF/session safety, shared locks, secret storage/redaction, bounded queries/uploads, TLS and safe callback origins. Rotate/invalidate development credentials/session material exposed during troubleshooting; changing passwords does not prove old-token revocation. |
| R31 | Docker operation rather than 5–6 terminal windows. | Deliver full application Compose stack/images, persistent volumes, environment/secrets configuration, migrations, health checks, background restart policies and useful logs. Include storefront/dashboard/backend, necessary worker, PostgreSQL/Redis and HTTPS ingress appropriate to deployment. Root `compose.yaml` remains PostgreSQL-only. Added full-stack candidate at `deploy/compose.yaml`, `Dockerfile`, wrapper and `docs/DOCKER-STAGING.md`; Docker execution/HTTPS/provisioning/restore/load acceptance is pending. One backend uses shared server/worker mode. |
| R32 | Target server: 2 CPU cores, 8 GB RAM, 100 GB disk, 8 TB bandwidth. | Validate capacity under representative load; no hosting guarantee from specs. Prefer image builds outside production server; monitor storage/resources and keep backups off-host. No local crypto infrastructure. Clarify capacity separately before hosting multiple independent merchant stacks on one machine. |
| R33 | Staging first; production only after acceptance. | Stable HTTPS staging enables review/gateway testing outside Arena preview. Before production: successful end-to-end purchase, eligible providers, secure operations, ZATCA where applicable, real S3/CDN, backup/restore, second-brand isolation and upgrade checks. No reliable production date is established yet. |
| R34 | Standalone root bubbles ZIP and Windows/WSL guide. | Refresh the standalone app archive at delivery checkpoints, preserve START-HERE/Windows setup guidance, include migrations/docs and required licenses. Exclude runtime database, credentials, secrets, dependencies/build outputs and the full template repository. State when ZIP trails development. |

## 7. Development and reporting rules

- Work in the current tracked branch/session; no repo migration or replacement.
- Follow approved plans; stop for unsafe commercial decisions, unknown scope or necessary access. Ask for exact keys/access only when needed, never passwords/tokens in chat.
- All server-side tests and approvals are deferred to deployment **unless necessary for development continuity**. Builds/typechecks and useful UI checks can continue. Do not mark deferred checks passed. This postpones verification, not release requirements.
- Every progress reply includes a very small **overall project completion percentage** (explicitly estimated), plus brief **Next immediate steps** and **Untested / needs your action** notes. Percentage covers the whole project, not only current payment work; use `docs/PROJECT-STATUS.md` as the reporting baseline.
- Maintain this requirements register as work proceeds, with honest implementation versus verification status. Keep linked technical docs consistent; historical milestone names may differ from the current platform roadmap.
- Arena embedded-preview login remains an open blocker for preview dashboard review. Credentials were accepted; cookies were not received by subsequent observed application requests. Exact browser/application/proxy cause is unverified. User elected to defer troubleshooting and continue development. Never bypass authentication or mark login review passed. See `docs/ARENA-PREVIEW-COOKIE-INCIDENT.md`.

## 8. Completion sequence / execution checklist

These checkboxes mean **completion of the named task**, not merely code present. Documentation tasks do not imply feature acceptance.

- [x] Platform milestones 1–3 core implementation and local acceptance recorded (production gates still apply).
- [ ] Finish Blog CMS acceptance on deployment; no acceptance claim from empty-list UI/build checks alone.
- [x] Record NOWPayments/referral/country/no-local-crypto scope in project tracking (documentation only; provider integration still pending).
- [ ] Deliver full Docker Compose staging packaging and validate clean startup/persistence/recovery.
- [ ] Wire Moyasar adapter to durable ownership/idempotency; handle orphan intent recovery.
- [ ] Build authenticated durable reconciliation worker, leasing/retries and provider state verification.
- [ ] Finish Moyasar storefront form/return flow and eligible merchant activation.
- [ ] Implement remaining conventional adapters/method mappings and NOWPayments; no false ready indicators.
- [ ] Complete payment-to-order/stock/confirmation/fulfillment/refund/return workflows.
- [ ] Finish remaining merchant customer/discount/report/operations surfaces and agreed messaging/bots.
- [ ] Complete ZATCA and production security/compliance work.
- [ ] Deployment acceptance: real S3/CDN, gateway sandboxes/webhooks, responsive bilingual UI, access/security/concurrency, invoice/tax approval, backup/restore, second-brand independent install, upgrades and representative load.
- [ ] Refresh standalone ZIP, installation/operations/upgrade guides and license inventory.
- [ ] Explicit production handover after applicable gates pass; unverified features remain disabled.

## 9. Inputs needed later — request only at the appropriate stage

| Input | When / secure handling |
|---|---|
| NOWPayments test-account registration country and sandbox availability | Before account-specific sandbox setup; share status only, not credentials. |
| Gateway test keys, webhook verification secrets and provider account approvals | When relevant adapter can be exercised; configure through deployment secrets/environment, not chat/Git/ZIP. |
| Domain/DNS/TLS and deployment environment | For staging rollout; provide exact changes rather than requesting broad unnecessary access. |
| S3-compatible bucket/CDN and restricted credentials | For deployed media validation; configure secrets outside repository. |
| ZATCA taxpayer/onboarding details and certificates | During fiscal integration; use secure storage and qualified review, never chat or order metadata for private signing keys. |
| Messaging/bot scope and provider account details | Before that milestone; exact providers/channels remain to be confirmed. |
| Merchant/accountant and production acceptance | Deployment stage under current policy; no premature approval requests. |

## 10. Maintenance rule

On each meaningful checkpoint: update implementation status, next actionable dependencies, migration/application state, tests actually run, deferred checks and archive currency. Requirements are not removed because they are difficult, deferred or blocked. Record new user changes explicitly; the latest no-local-crypto decision overrides earlier hosting suggestions.

### Latest Docker implementation checkpoint

Added full-stack staging Compose candidate, non-root app image targets, private DB/Redis ports, HTTPS proxy, persistent volumes, explicit migration tool, bounded logs, liveness checks and conditional Medusa Redis modules. No Docker daemon/runtime is available in this development sandbox; packaging is not deployment acceptance. Fresh-install wizard, mail delivery, image optimization/scanning and all production gates remain pending. No local crypto infrastructure or payment activation added. See `docs/DOCKER-STAGING.md`.

### Latest NOWPayments checkpoint

Added bilingual referral onboarding (existing-account path described), read-only credential presence, unregistered hosted-invoice/payment/currency transport and pure IPN verifier based on pinned official API sources. No provider registration/activation, network/country approval or webhook route. Mock suite authored but not executed; server acceptance deferred. No secrets, deposits, crypto nodes or payment requests used. See `apps/backend/src/integrations/nowpayments/README.md`.

### Latest invoice-creation checkpoint

NOWPayments now has internal durable creation reservations (`gateway_attempt`) and
first-writer invoice orchestration. Account/configuration/amount/network conflicts
and uncertain outcomes fail closed. The generated additive migration
`Migration20261214104529` is not applied. There is no public/adapter caller yet;
crypto remains disabled. Reconciliation/orphan recovery, payment/session ownership,
IPN persistence and checkout/provider-state validation remain incomplete. No runtime
or database acceptance ran; this does not check off the payment completion gates.

### Latest NOWPayments notification checkpoint

Added signature-verified, default-disabled IPN ingestion linked to ready invoice
attempts and provider/account-specific payment ownership bindings. Normalized pending
notifications detect semantic duplicates without storing raw payloads/secrets/wallet
data. New additive `Migration20261214105652` generated, not applied. Worker/provider
re-fetch, order transitions, ownership/concurrency acceptance and orphan recovery
remain pending. No activation, provider calls or merchant-data changes. Payment
completion is still unchecked; see NOWPayments README for precise limitations.

### Latest reconciliation checkpoint

NOWPayments has a default-disabled evidence reconciler with provider-state re-fetch,
shared per-notification locking, bounded attempts/cooldown and immutable binding-
checked observations. `Migration20261214110212` generated, not applied; all four
ledger migrations pending. No order/payment transitions, API calls or activation.
Orphan recovery, settlement decisions, manual recovery, Medusa/storefront wiring and
runtime/security/concurrency acceptance remain incomplete. Docker keeps worker off.

### Latest merchant activity checkpoint

Added read-only bilingual Payments → Payment activity with authenticated bounded API.
It shows recorded NOWPayments invoice attempts, notifications and provider-fetched
binding observations, not an order-paid claim. No activation/retry/refund mutation
controls. Missing pending ledger schema is reported unavailable rather than empty.
No new migration applied; UI/runtime/security/accessibility acceptance remains pending.
The complete operational payments milestone remains unchecked.

### Latest manual recovery checkpoint

Added guarded existing-invoice identity recovery (API and bilingual activity form),
disabled by default and in Compose. Requires staff confirmation, matching revision,
ten-minute quiet period, shared creation lock and provider-fetched identity/price/
network match. Stores actor/time via pending `Migration20261214112521`. No actual
recovery/provider call occurred. Does not create invoices or pay orders; no automatic
orphan search without a known payment ID. Settlement and Medusa/storefront integration
remain next; runtime/security/concurrency/UI acceptance and all five ledger migrations
are pending. Lightweight attribution is not the complete production audit requirement.

### Latest settlement-policy checkpoint

Provider API parsing now uses pinned MIT lossless-json 4.3.4 to preserve decimal
number tokens. Pure exact policy classifies finished/exactly paid as candidate only;
under/over/partial/ambiguous payments require review; failure/expiry/refund block.
Worker records policy/version/amount evidence and bilingual activity explains the
decision without marking orders paid. Additive Migration20261214113057 generated,
not applied (six ledger migrations pending). Pure-policy tests authored, not run.
Actual provider fee/amount/late/multiple-payment rules and merchant approval remain
pending; no commercial tolerance/refund terms silently chosen. Medusa lifecycle and
storefront checkout remain incomplete and disabled.

### NOWPayments lifecycle-adapter slice

- [x] Unregistered Medusa adapter: durable invoice initiation/replay, signed session
  ownership, trusted-context authorization guard, fresh provider identity/amount/
  settlement checks and explicit unsupported cancel/delete/refund handling.
- [x] Document dependency wiring, exact ticker/currency/secret/URL contract and
  Medusa caller-context override risk. Mocked lifecycle fixtures authored, not run.
- [ ] Deployment acceptance: shared Redis/module dependencies, all six unapplied
  migrations, workflow/replay/security/provider tests and approved settlement terms.
- [ ] Separate next slice: gated storefront checkout/return and order lifecycle UX.
  Provider registration and payments stay disabled until acceptance; this is not
  a working live checkout or a refreshed M5 standalone ZIP.

### Storefront payment handoff / return checkpoint

- [x] Bilingual checkout handoff component retaining disabled default and geometry;
  server-derived cart, address/delivery checks, session/amount/provider checks and
  strict hosted invoice redirect policy. Environment alone cannot lift source gate.
- [x] Bilingual dynamic payment-return page ignores URL payment claims; stored-state
  notices only, no fictional order success, automatic retry, or cart completion.
- [x] Redirect-policy tests authored (not executed); storefront production build passed.
- [ ] Backend atomic handoff/single-session coordination, cart mutation races,
  pinned Store API/runtime/security/provider acceptance, and actual paid-order
  completion/confirmation are unfinished; keep source release gate false.
- [ ] Six ledger migrations, merchant/legal/network/settlement approval and S3/CDN
  deployment acceptance remain pending. No keys/actions required for this checkpoint.

### Durable backend checkout coordination checkpoint

- [x] Replace split storefront collection/session writes with server-bridge handoff;
  gated backend workflow validates current cart, provider/region, delivery revision,
  country and totals, then persists a cart reservation before session creation.
- [x] Durable creating/ready/review guard with no automatic expiry/replacement;
  same-snapshot/session-only replay; Store mutation/collection guard scaffold shares
  conservative global Redis lock. Both source release gates remain false.
- [x] Migration20261214120227 generated, NOT applied (seven ledger migrations now
  pending). Mocked gate/freeze/abort fixtures authored, not executed.
- [ ] Production safety is NOT complete: native mutation fencing/lease loss,
  disconnected requests, watchdog/process crashes, admin/background mutation coverage,
  transactional quote/tax checks, route coverage, Redis/load and workflow acceptance.
- [ ] Verified settlement -> idempotent order completion and paid-order lookup remain
  unfinished. Do not enable/register NOWPayments or claim end-to-end checkout ready.

### Persistent write-barrier checkpoint

- [x] Add database-unique occupied barrier before guarded Store/handoff dispatch;
  retain occupied state after ambiguous dispatch/abort/timeout rather than admit a
  replacement on Redis expiry. Safe pre-dispatch validation can release its own row.
- [x] All-history slot uniqueness + SQL state/slot consistency; no timeout takeover,
  automatic unlock or destructive recovery API. Read-only admin diagnostics added.
- [x] Migration20261214120801 generated, NOT applied: eight ledger migrations pending.
  Mocked uniqueness/abort/prevalidation cases authored, not run. Workspace typecheck
  and backend build passed; payment source gates remain false.
- [ ] Broader safety/availability: installation-wide barrier can halt all Store writes
  on disconnect/crash (public admission/DoS risk). Need bounded lane/fencing design,
  authenticated/rate-limited admission, recovery/retention, background/admin coverage
  and real DB/HTTP/Redis/workflow lifecycle acceptance before lifting gates.
- [ ] Verified settlement -> idempotent order completion and real order lookup/UI
  remain unfinished. No merchant actions/keys needed for continued development.

### Per-cart coordination slice — code complete, runtime acceptance deferred

- [x] Replace singleton Redis lock/DB barrier with matching hashed cart lanes;
  same-cart uncertainty remains blocking without stopping unrelated carts.
- [x] Explicit cart/nested-route/collection-create mapping; resolve linked collection
  cart server-side and recheck after admission. Reject ambiguous paths/identities.
  Skip new-cart creation and unrelated Store writes; keep native NOW session guard.
- [x] Treat premature response close as uncertainty; no timeout takeover or unlock.
  Bounded admin diagnostics v2 include soft-deleted occupancy and optional cart filter.
- [x] Author additive Migration20261214121500, NOT applied (nine ledger migrations
  pending). Upgrade/downgrade refuse occupied slots; all writers must be stopped.
- [x] Update deferred lane/barrier/routing fixtures. Typechecks/build passed; no
  runtime tests executed, provider calls, migrations, keys or release-gate changes.
- [ ] Remaining deployment/development gates: audited Store route coverage plus
  admin/background work, per-cart abuse/ownership/rate limits, recovery/retention,
  real DB/HTTP/Redis/process-failure acceptance and transactional quote/tax checks.
- [ ] Next separate development slice: verified-payment idempotent order completion
  and real confirmation lookup/UI. End-to-end checkout is still disabled/incomplete.

### Verified-payment native completion development slice

- [x] Gated bridge completion/status routes; same-cart persistent admission, shared
  snapshot/session/currency/amount checks, fresh signed provider verification before
  native completeCartWorkflow dispatch. No browser-query payment claims trusted.
- [x] Unique durable completion reservation; finished result replay, ambiguous work
  stays review with no automatic native retry or adoption of partial order links.
- [x] Lookup real native order via finished record + session/cart/order links; minimal
  validated display number/total/currency. Bilingual manual finalization/confirmation
  UI keeps cart cookie for lookup after completion; GET status is read-only.
- [x] Migration20261214122353 generated, NOT applied (ten ledger migrations pending).
  Mocked lookup/gate tests authored, NOT executed. No live order/provider activation.
- [ ] Deployment acceptance: pinned native workflow/graph fields, both provider/verifier
  configurations, capture/compensation/stock/hooks, replay/crash/concurrency/security
  and populated Arabic/English UI. Runtime semantics are not proven by compilation.
- [ ] Recovery/retention and broader mutation/guest ownership gates remain; full order
  detail/receipt/notifications/fulfillment/refund UX still outstanding. No keys needed now.

### Completion visibility / order-detail checkpoint

- [x] Read-only bounded admin completion diagnostics with cart filter/pagination,
  historical-state and occupied-barrier evidence; Arabic/English merchant page linked
  from Payments. No completion-recovery/unlock/retry/adoption action exposed.
- [x] Bounded native order-detail projection (100 items + native totals) and bilingual
  confirmation details, with explicit truncation/unavailable states. Not a fiscal
  invoice, shipment confirmation, current refund statement or full PDF/email receipt.
- [x] Draft reconciliation/recovery runbook documents writer quiescence, independent
  provider/native order/stock checks and prohibited unsafe row edits/retries.
- [x] Deferred projection/disabled-diagnostic fixtures authored. No new migration;
  ten ledger migrations still pending. Both source release gates remain false.
- [ ] Populated UI/authorization/native graph-field/runtime acceptance; audited recovery
  mechanism, retention, PDF/email receipt and notification workflows remain pending.
  No merchant keys/actions required now; real S3/CDN acceptance remains outstanding.

### Payment configuration / deployment guard checkpoint

- [x] Redacted configuration audit in admin payment-setup v2 and bilingual Payments
  UI: presence/shape, independent secrets, fixed destinations, fiat/ticker/country/
  provider identities and boolean flags. Always unverified; never an activation claim.
- [x] Shared source gates for backend runtime/startup and storefront build/runtime;
  attempted gated activation or malformed flags fail early. Block public NOWPayments
  env configuration and provider API/IPN/binding secrets in the storefront environment.
- [x] Complete blank-secret backend/storefront examples; deployment Compose explicitly
  pins all crypto activation flags false and passes no crypto credentials.
- [x] Deferred pure configuration/redaction fixtures authored, not run. No migrations
  added (ten remain pending), registration, secret provisioning or source-gate changes.
- [ ] Deployment-only checks: cross-service bridge/option parity, real Redis/provider,
  legal/settlement/region eligibility, callback delivery, rotation/outstanding invoices,
  runtime/security/merchant isolation and real S3/CDN verification. No user action now.

### Payment-slice review / response-boundary hardening

- [x] Runtime allowlist parser for storefront status/finalization responses; malformed
  success cannot become confirmation. Invalid optional details are unavailable, not
  invented or forwarded. Minimal summary remains if independently valid.
- [x] Native display amount/ID validation rejects null/boolean/empty coercion; unknown
  order state remains review. Deferred backend/storefront boundary fixtures authored.
- [x] `docs/PAYMENT-SLICE-REVIEW.md` distinguishes implemented code, agent-side gaps
  (authoritative pricing boundary, broader writers, recovery/retention, dependency wiring)
  from deployment-only acceptance. No user access required to continue development.
- [ ] Overall M5 acceptance is NOT complete. Both gates remain false; ten migrations
  unapplied. Runtime/security/provider/UI/S3/CDN verification remains deferred.

### Pre-invoice native pricing refresh checkpoint

- [x] Rendered-price revision checked by storefront action and backend, in addition
  to delivery revision; stale totals/tax/shipping breakdown cannot silently proceed.
- [x] Before any payable invoice/guard/session exists, await native item-price,
  shipping-method and forced-tax/payment-collection refresh under cart admission.
  Successful changed prices return for review with no invoice; workflow uncertainty
  retains the cart barrier. Existing payable invoices are never mutated/replaced.
- [x] Store a separate financial fingerprint for replay/post-session/completion checks.
  Migration20261214130207 generated, NOT applied (eleven ledger migrations pending).
  Missing legacy evidence requires reconciliation, not automatic backfill/recreation.
- [x] Deferred fingerprint/displayed-revision parity fixtures authored. Both source
  release gates remain false; no native refresh/provider calls were performed.
- [ ] Universal transaction/fencing and admin/background/hook race coverage are NOT
  solved by awaited native workflows. Real provider/tax/shipping/concurrency acceptance
  remains deferred; no user credentials/action required now, real S3/CDN outstanding.

### Native/admin writer audit checkpoint

- [x] Inspect installed Medusa 2.23.2 Store/admin payment/order routes and trusted
  authorization context injection; document findings in CHECKOUT-WRITER-AUDIT.md.
- [x] Add inert/source-gated native admin payment/order guard; resolve/recheck native
  identities and reject NOW manual-money/session or frozen-cart bypasses. Supported
  mapped writes share Store's cart admission/lifecycle helper, not an unrelated lock.
- [x] Explicitly document restrictive unsupported standalone/bulk/frozen-order behavior
  pending M6 paths. No merchant operations changed while source gate remains false.
- [x] Deferred classification/disabled-guard fixtures authored, not run. No new schema,
  migration, credentials, provider registration or source-gate changes (eleven pending).
- [ ] Claims/returns/exchanges/order-change secondary resources, internal/background/
  plugin writers, config/inventory races and actual middleware/workflow acceptance
  remain blockers. No user access needed now; real S3/CDN acceptance outstanding.

### Secondary native order-resource guard checkpoint

- [x] Inspect pinned native claims/returns/exchanges/order-change ID prefixes and
  graph entities; resolve nested writes through resource -> order -> cart.
- [x] Re-resolve the full chain after cart admission and check supported top-level
  body resource/session/collection/order references select the same cart. Missing,
  ambiguous or malformed identities fail closed; NOW native authorization denied.
- [x] Add deferred secondary mapping/ownership fixtures and update writer audit.
  No new schema/migrations, source-gate changes, provider or native order operations.
- [ ] This is write-path protection, NOT implemented M6 claim/return/refund operations.
  Nested item/action ownership, native runtime semantics and auth ordering need
  acceptance; internal/background/plugin/config/inventory writers remain uncontained.
  Eleven migrations pending; real S3/CDN acceptance outstanding. No user action now.

### Combined local / production deployment documentation

- [x] Add primary docs/DEPLOYMENT.md covering fresh disposable Linux/WSL local setup,
  existing-data non-seeding upgrades, local PostgreSQL-only Docker alternative, and
  production prerequisites/rehearsal/configuration/migration/start/maintenance path.
- [x] Distinguish root database-only Compose from full-stack candidate, pending clean
  provisioning and release acceptance. Document backups, quiescing all writers,
  schema-compatible rollback, merchant isolation, HTTPS/media/secrets and payment gates.
- [x] Correct stale NOWPayments wording in staging instructions and link README/Windows
  guides to primary deployment entry point. Clearly mark standalone ZIP as older M4,
  not current M5 source. No archive regenerated, deployment or migrations executed.
- [x] Static guide-link/script references, wrapper shell syntax, ledger migration-file
  count and whitespace checked. No app changes requiring new build/runtime acceptance.
- [ ] Docker/runtime/production approval, real S3/CDN/restore/mail/HTTPS acceptance,
  internal/background writer admission, recovery/retention and provider wiring remain
  outstanding. Eleven ledger migrations pending; no credentials/user action needed now.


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
- [ ] Follow the single [M5 staging acceptance handoff](docs/M5-STAGING-ACCEPTANCE.md).
  Runtime/security/provider/restore/real S3/CDN acceptance is deferred. No action needed
  during development closure. M6–M9 remain future slices; approved demo unchanged.


## M5 scope correction — merchant activation and checkout integrity

Overall M5 is **reopened and incomplete**, not merely awaiting merchant testing. The
previous bounded closure covered a subset only. Engineering owns the secure merchant
connection/enable/disable experience and enforceable native/admin/background safety.

Target markets: Saudi Arabia, UAE, Jordan, Turkey, Oman, Bahrain, USA, UK and Canada.
Store-market coverage is separate from gateway eligibility; Turkey crypto activation
remains blocked pending qualified approval, not removed from the project's market list.

- [x] Record [M5 completion architecture](docs/M5-MERCHANT-ACTIVATION-ARCHITECTURE.md).
- [ ] Prove pinned Medusa persistence/completion/stock enforcement boundary.
- [ ] Implement encrypted versioned merchant credentials, permissioned setup, validation,
  enable/disable/draining and bilingual dashboard without source edits per merchant.
- [ ] Implement immutable financial authority, DB-enforced writer/order identity
  protections and version-aware settlement/recovery; no universal-fencing claim yet.
- [ ] Demonstrate isolated simulator full journey/race failures and separately a real
  configured provider journey. Report unavailable credentials/provider environments as
  blocked, never passed; merchant supplies secrets only through secure setup.
- [ ] Complete deployment/upgrade/restore and activation acceptance. Twelve unapplied
  migrations, closed source gates, unchanged M4 ZIP and outstanding real S3/CDN remain.

## Merchant authentication email — selected provider

- [x] User selected Brevo for merchant/dashboard password reset and email verification;
  sender `no-reply@webkmt.com`. Customer/storefront auth is outside this slice.
- [x] Architecture: Medusa backend sends via Brevo HTTPS transactional API; Next.js
  dashboard never receives the API key. Existing Cloudflare DNS/inbound email stays.
- [ ] Implement expiring single-use reset/verification flows, account-enumeration-safe
  responses, resend/abuse limits, AR/EN pages/emails and delivery-failure handling.
- [ ] Integrate a production notification transport; current dev sink is NOT delivery.
- [ ] Verify domain using exact account-issued Brevo DNS values. Preserve existing MX,
  SPF and DMARC; review existing records before any change. DKIM CNAMEs DNS-only, no
  flattening for those records. Do not invent DNS values or replace inbound routing.
- [ ] Validate SPF/DKIM/DMARC alignment and real reset/verification delivery before enable.
  Brevo selection is compatible in architecture, not proof of the domain's current
  configuration or actual delivery. No DNS/account/API key changes performed.

Provider reference: https://help.brevo.com/hc/en-us/articles/35337929909778-Set-up-your-domain-in-Brevo
Cloudflare troubleshooting: https://help.brevo.com/hc/en-us/articles/16045394674066-Troubleshooting-issues-with-domain-authentication-Brevo-code-DKIM-DMARC


### Merchant authentication email implementation checkpoint

- [x] Backend-only fixed Brevo HTTPS transport for `no-reply@webkmt.com`, independent
  of dev notification sink. No new auth identity provider/UI runtime dependency.
- [x] AR/EN forgot/reset/verify pages and Account security under Settings. No storefront
  customer changes or staff provisioning; verification does not block recovery/login.
- [x] Staff-bound native hashed/single-use tokens, reset-purpose JWT expiry, explicit
  confirmation, CSRF/body bounds, fragment links, shared DB request/confirmation budgets,
  encrypted private event queue and expired-message rejection.
- [x] Persist pre-reset staff session/JWT admission fence and native credential update;
  no automatic login or machine API-key revocation. In-flight/refresh races still need
  acceptance; do not claim instantaneous universal revocation.
- [x] Two merchantSecurity migrations generated, NOT applied. Twelve payment-ledger
  migrations remain separately unapplied. Feature false in all examples; no keys/DNS/mail.
- [x] Add [Brevo + Cloudflare deployment/acceptance guide](docs/MERCHANT-AUTH-EMAIL.md),
  server-only configuration and Compose forwarding. Preserve existing MX/SPF/DMARC/routing.
- [x] Auth-email pure/mock fixtures run: 7 passing. Actual Brevo delivery,
  native schema/replay/concurrency/session/MFA/browser/restore acceptance outstanding.
  No activation, migration application, reseed, payment changes or ZIP regeneration.
- [x] Workspace typecheck plus backend and dashboard production builds passed for this
  source checkpoint. Pure/mock mail fixtures now pass; real-provider and end-to-end security acceptance remain
  deferred and are not represented as passed.


## Latest continuation — native payment boundary and Turkish merchant UI

### Confirmed language requirement

- [x] Add **Turkish (tr / Türkçe)** to the required merchant/admin/dashboard language scope,
  alongside Arabic and English. **Planned, not delivered.** Storefront remains ar/en.
- [ ] Implement dashboard-only locale capabilities, complete typed translations, selector,
  browser/manual preference, tr-TR formats, all merchant auth emails/pages and error states.
- [ ] Verify Turkish/mobile/accessibility and regression-test existing Arabic RTL/English.
  See [Turkish implementation checklist](docs/MERCHANT-TURKISH-LOCALIZATION.md). Do not
  globally add tr to the shared locale array and accidentally expose untranslated storefront.

### Payment boundary engineering continued

- [x] Inspect installed native cart/payment models, order-cart links and complete-cart
  step/compensation ordering. Native order/link/stock effects precede late authorization;
  refund/replacement compensation is not an approved NOWPayments coordinator policy.
- [x] Persist stable native workflow identity before new completion dispatch and bind
  native run context; mismatched returned identity fails closed. No retry/adoption added.
- [x] Generate additive identity/history migration, NOT applied. Current inventory:
  **13 payment-ledger migrations + 2 merchantSecurity migrations unapplied**. No backfill
  of unknown legacy workflow identities and no mixed-version live migration permitted.
- [x] Add catalog-only read-only schema audit command and conservative schema/index
  classifier. Command not executed against DB; no native fencing installed by this audit.
- [ ] Persistence enforcement, immutable quote/native completion boundary, inventory and
  failure policy, encrypted merchant setup/activation UI and simulated full journey remain
  engineering deliverables, NOT a requirement for the merchant to isolate writers manually.
  See [boundary findings](docs/CHECKOUT-PERSISTENCE-BOUNDARY.md). Both gates remain false.

### User-reported email preparation (not independently checked)

Brevo key created privately; webkmt.com authenticated and no-reply sender verified.
No mailbox/deployment exists or is needed for development. No key was shared/installed,
DNS edited by agent, migrations applied or email sent. Runtime auth/email acceptance,
real provider acceptance and real S3/CDN verification remain outstanding.

- [x] Continuation checks: workspace typecheck/backend build passed; **4/4 new isolated pure
  persistence-contract tests passed** (no DB/Redis/network/native workflow/demo mutations).
  This is not the simulated full journey; schema audit/DB triggers/concurrency, prior
  deferred fixtures and provider/security/email/S3/CDN acceptance remain unrun/pending.

## Confirmed merchant spreadsheet capabilities

- [x] Record requirement: **bulk product/item upload from a spreadsheet file**.
- [x] Deliver bounded **create-only v1** XLSX/CSV templates, upload/validation/full preview,
  explicit confirmation, background jobs and per-row result/error CSV. Native draft
  products/variants/prices/category/collection/initial stock are locally verified. No
  existing product updates, stock resets or publication. See `docs/BULK-PRODUCT-IMPORT.md`.
- [ ] Real authenticated deployment, worker restart/reconciliation, load and backup/restore
  acceptance. Update imports and broader workbook mappings are not part of create-only v1.
- [x] Record requirement: **business-performance spreadsheet downloads with date options,
  including all-time**.
- [ ] Deliver structured XLSX reports, presets/custom dates/all-time, merchant timezone and
  explicit metric/status/refund definitions, currency-separated totals, private permissioned
  downloads, large-report background jobs and spreadsheet-formula injection protections.
- [ ] Localize both workflows for planned Arabic/English/Turkish merchant UI. No storefront
  locale expansion. See [spreadsheet scope and acceptance](docs/SPREADSHEET-IMPORT-EXPORT.md).

Bulk upload **create-only v1 is locally implemented/tested in EN/AR**. Performance exports
remain **planned, not implemented**; Turkish remains planned. Neither is production acceptance
or a replacement for payment/merchant activation and deployed full-journey verification.

### Payment continuation alongside spreadsheet planning

- [x] Replace Number-coerced amount equality in handoff/replay/new-session/completion
  checks with exact currency minor-unit comparison; reject mismatches, malformed evidence,
  zero values, unsupported/excess precision and unsafe minor-unit range without rounding.
- [x] Workspace typecheck/backend build passed; **7/7 isolated pure tests passed** (three
  new amount-boundary tests, four prior persistence-contract tests rerun). No DB/native
  workflow/network/demo data touched and no additional migration generated.
- [ ] Enforceable persistence/quote/inventory/coordinator work, merchant setup/activation
  and simulated full payment journey remain incomplete; source gates remain closed.
  Migration inventory unchanged: 13 payment-ledger + 2 merchantSecurity unapplied.

## Payment merchant connection draft implementation

- [x] Add owner-only AR/EN dashboard connection draft, server action and redacted backend
  GET/save endpoints. Credentials/password never echoed. Draft access defaults off and
  requires explicit owner IDs and current-password confirmation, plus existing admin auth.
- [x] AES-256-GCM per-field credential vault bound to installation/provider/version/field;
  independent server master keyring, immutable encrypted versions, nonsecret save audit.
- [x] DB row-lock/throttled step-up and exact revision/CAS draft save; no live/ready/draining
  replacement, no automatic connection validation or activation. MFA challenge rejects
  until proper recent MFA step-up exists; never disable MFA to use this development screen.
- [x] Generate one separate gatewaySettings migration, NOT applied. Inventory now **13
  payment-ledger + 2 merchantSecurity + 1 gatewaySettings migrations unapplied**.
- [x] Workspace typecheck/backend+dashboard builds and **13/13 isolated pure tests** passed
  (six new vault/policy, seven existing amount/persistence). No DB/native auth/API/browser/
  provider/queue/full-journey evidence is implied. No secrets, migrations or demo writes.
- [ ] Provider validation, settings/options, activation/disable/draining, invoice-pinned
  runtime credentials, MFA-capable recent step-up, native safety enforcement and full
  simulated journey remain incomplete. Current checkout does NOT consume draft credentials.
  See [draft implementation and limits](docs/PAYMENT-CONNECTION-DRAFT.md).

Historical connection-draft boundary: it did not deliver these spreadsheet/localization
features. Current bulk upload v1 is now locally implemented; Turkish dashboard and dated/all-time
performance exports remain planned. See `docs/BULK-PRODUCT-IMPORT.md`.


## iyzico optional merchant activation plan and settings HTTP checkpoint

- [x] Expand the existing iyzico requirement into an [implementation and merchant-responsibility plan](docs/IYZICO-MERCHANT-INTEGRATION.md).
  Target provider-hosted Checkout Form, separate sandbox/live merchant-owned credentials,
  additive provider-namespaced vault/schema work, Medusa lifecycle/verified callbacks,
  exact amount/identity binding, guarded runtime enable/disable and shared native safety.
- [ ] Implement and accept the iyzico adapter/settings/validation/activation. No iyzico
  SDK, credentials, provider requests, checkout enablement or marketplace/submerchant
  functionality were added by this plan. Do not confuse Turkey crypto review with card
  eligibility; iyzico approval/currencies/settlement still require provider confirmation.
- [x] Continue shared M5 settings security testing with a loopback HTTP harness using real
  Express/native Medusa authentication, actual compiled route handlers and configured
  4 KiB limit values, synthetic signed JWTs, mocked user/auth services and repository.
  Full Medusa boot/router discovery/reset revocation/browser/native MFA remain unaccepted.
- Current unapplied schema inventory is **13 paymentLedger + 2 merchantSecurity + 3
  gatewaySettings migrations** in existing merchant/demo databases. Earlier counts above
  are historical. Scratch tests do not authorize general migration or deployment.

No merchant action is required yet. Finish implementation/isolated journey before deployment
instructions, merchant staging/secure connection and explicitly approved live acceptance.


## M5 isolated native persistence characterization

- [x] Add/run `pnpm test:checkout-native-schema`: a new disposable PostgreSQL cluster and
  scratch Medusa project with actual pinned native migrations/link synchronization plus
  the 13 custom paymentLedger migrations. No existing backend `.env`/DB or provider use.
- [x] Reproduce native `order_cart` accepting two synthetic links for one cart/different
  orders; roll fixtures back. Its primary key is `(order_id, cart_id)`, not `cart_id`.
  All expected columns and custom completion cart/session/workflow history indexes exist.
- [ ] Implement the supported **pre-order** coordination/identity and immutable-quote/
  native-write/compensation boundary. A late unique link index alone is not the fix.

This closes an observation step only. Gates remain closed, existing migration inventory
unchanged, and native workflow/browser/full simulated provider journey remains incomplete.
See [actual isolated findings](docs/CHECKOUT-PERSISTENCE-BOUNDARY.md#disposable-native-schema-execution-checkpoint).

### Native order API boundary refinement

- [x] Exercise real native order creation in the disposable cluster: identical attempt
  metadata can create two orders; do not treat metadata as idempotency.
- [x] Inject a late native item-association fault, prove two parent INSERT attempts with
  scratch-only sequence evidence, and verify native order/address/summary/item rollback.
- [x] Type-check the pinned public create API: caller-selected `id` is not supported.
- [ ] Prove supported atomic admission-to-native-order integration or reviewed pre-effect
  persistence enforcement. Module-local rollback is not cross-module/order-workflow safety.

These tests create synthetic native orders only in a new scratch database. No existing
merchant/demo records or live provider requests, and no activation or production guard.

### Atomic native order binding prototype

- [x] Prove a candidate DB admission/native-order atomic boundary in the disposable native
  service fixture using an INSERT guard and deferred FK, not an unsupported caller ID.
- [x] Verify concurrent one-winner creation, rollback of both admission/order after a late
  fault, committed identity lookup/no replay, protected-link rejection and normal unrelated
  order creation. All test guards are removed; no production migration or cutover.
- [ ] Harden/implement quote- and settlement-bound admission, native financial writer fences,
  stock/outbox/dedicated coordinator/recovery, activation/drain and full isolated journey.

The identity/currency prototype is not a secure payment coordinator by itself. M5 remains
incomplete and no merchant action or live credentials are requested at this checkpoint.

### Deferred native quote boundary prototype

- [x] Prove commit-time native relational quote equality and financial mutation rejection
  alongside atomic admission binding, using only the disposable native-service fixture.
- [x] Match nonempty tax/discount/shipping/credit/address evidence; reject mismatched native
  creates, tested direct financial edits, evidence tampering and financial TRUNCATE.
- [ ] Replace synthetic reference-order quote provenance with authenticated immutable cart/
  provider evidence, implement native cart/payment/inventory fencing, least-privilege
  production persistence/coordinator/outbox/recovery, activation/drain, and full journey.

No experimental DDL is a production migration. Runtime remains source-gated and M5 remains
incomplete; actual provider acceptance still follows engineering completion and user staging.

### Native writer/process-death boundary proof (isolated only)

- [x] Exercise native cart/line/payment-collection writes and direct cart/payment children;
  reject tested financial edits/reassignments/shared collection ownership after test freeze.
- [x] Prove pre-freeze child writer cannot commit after freeze; reject stale freeze evidence.
- [x] Kill real native Medusa order workers mid-transaction and after commit; observe rollback
  before retry and resolve surviving bound order without recreation.
- [ ] Replace global test lock/scans and over-frozen payment/completion fields with accepted
  production ownership, transition, inventory and recovery boundaries; full journey remains.

### Cart-derived quote comparison groundwork

- [x] Version a semantic cart/order quote comparator with exact decimal/raw evidence,
  loaded-relation requirements, deterministic multiset comparison and resource bounds.
- [x] Derive expected comparison content from an actually frozen native cart before native
  order creation; match nonempty taxes/discounts/shipping/credit/variant content.
- [ ] Enforce authenticated cart-derived quote consumption **inside** production admission
  before commit. Current native comparison is post-create diagnostic only; no activation.

### Frozen-cart commit-boundary extension (isolated only)

- [x] Bind generated native order identity and enforce frozen-cart-derived content/total
  before native transaction commit, without using a reference order, in disposable tests.
- [x] Prove seven mismatched native creates restore all checked order child rows/binding;
  concurrent matching creates yield exactly one order; tested later financial edits reject.
- [ ] Production authenticated quote/admission writer, schema/least-privilege integration,
  complete native writer/compensation policy, inventory/outbox/recovery, live transition/
  drain and full simulated journey acceptance. **M5 is not complete.**

### Fresh provider settlement evidence groundwork

- [x] Produce internal allowlisted fresh settlement-read evidence for an exact session/fiat/
  quote-hash context; recompute deterministic attempt/configuration and payment-binding identity.
- [x] Recheck local state after GET; reject changed, failed, stale, partial/overpaid/refunded
  data; retain exact framework BigNumber/raw input compatibility. Mock suite 88/88 passed.
- [ ] Bind immutable cart provenance, merchant settings/credential version and fresh evidence
  inside production admission locks. Read evidence alone is not authorization or completion.

### Admission connection-version metadata locking groundwork

- [x] Lock/compare installation, connection revision and immutable credential metadata in
  the caller's READ COMMITTED transaction without selecting ciphertext or secrets.
- [x] Disposable real-migration tests prove stale/changed/inactive/deleted metadata refuses
  and a competing disable cannot update the row before caller commit (payment suite 89 tests).
- [ ] Resolve the actual provider key by that immutable version and bind its fresh read to
  production admission. Metadata comparison alone is not credential-version authentication.


### Version-aware settlement read resolver

- [x] Resolve the actual API key from locked immutable vault version, perform GET outside
  locks, revalidate enabled revision/version, and return internal versioned read evidence.
- [x] Real disposable migrations/vault/adapter/parser plus mocked transport prove selected
  key use, no fallback and disable-during-read rejection (combined payment suite 90 tests).
- [ ] Consume this evidence under final production admission locks; persist per-invoice
  settings versions and complete rotation/drain, stock/outbox/recovery and full journey.

### Locked settlement evidence revalidation groundwork

- [x] Reject copied/fabricated versioned read evidence; revalidate live connection, checkout,
  invoice/binding and DB-clock freshness in a caller-owned transaction.
- [x] Exercise real settings + thirteen ledger migrations; reject extra binding history and
  prove retained locks block competing updates/inserts until commit (expanded 90-test suite).
- [ ] Replace/accept conservative global binding-lock performance and compatibility; integrate
  trusted native cart provenance, unique durable admission, inventory/outbox/compensation and
  full isolated journey. A validation helper alone is not final order admission.

### Durable admission reservation journal groundwork

- [x] Add SQL-only immutable evidence journal and transaction-bound quote/settlement
  reservation helper; all-history cart/session/attempt/payment identity uniqueness.
- [x] Disposable real-migration tests prove injected abort rollback, one concurrent winner,
  append-only evidence and downgrade refusal. Native-schema migration suite passes.
- [ ] Capture authenticated native frozen financial authority and bind/dispatch native order
  identity with inventory/outbox/recovery/compensation. Journal reservation is not an order.

The new fourteenth ledger migration is disposable-tested only; merchant/demo DB is unchanged.

### Locked native cart capture groundwork

- [x] Capture native financial graph directly under caller-owned temporary table locks;
  check stored raw/scalar agreement and calculate canonical quote with pinned native totals.
- [x] Prove quote parity with real native cart service and lock out competing child UPDATE/
  INSERT in disposable schema fixture; add internal native-capture reservation wrapper.
- [ ] Authenticate shopper/cart ownership and commit durable per-cart financial freeze,
  accepted lock order and native order/inventory/outbox dispatch before temporary locks end.

### Combined native/vault/read/journal integration proof

- [x] Exercise real native cart/payment rows, vault draft save, ledger services, simulated
  fresh provider GET, locked native quote capture and journal reservation in one disposable
  migrated Medusa container (fourteen ledger plus three settings migrations).
- [x] Reject committed cart change or connection disable after read, roll back injected
  caller abort, commit one matching reservation and reject duplicate identity.
- [ ] Full authenticated shopper/order journey with durable native financial/payment freeze,
  order/inventory/outbox dispatch, compensation/recovery and production activation acceptance.

### Initial native payment graph reservation checks

- [x] Under temporary graph locks, validate exclusive all-history link/session identity,
  exact scalar/raw amounts, unpaid/pending native state and original signed session data;
  refuse existing payment history through either collection or session association.
- [x] Eleven actual-native negative cases leave no reservation; competing session writer
  blocks until caller transaction ends. No authorized/captured/payment-history adoption.
- [ ] Durable per-cart/payment freeze and native financial transition/compensation/recovery
  policy, authenticated ownership, inventory/outbox/order dispatch and full acceptance.

### Durable initial financial freeze slice

- [x] Add append-only journal-linked fingerprint freeze; explicitly install deferred native
  cart/payment guards after native schema exists, never auto-activate on startup.
- [x] Persist journal+freeze atomically; reject missing/disabled native guards and tested
  post-commit native/payment mutations, including another real Medusa worker. Unrelated
  cart writes pass; freeze evidence contains hash/version rather than copied signatures/PII.
- [ ] Trusted order/payment/cart transition coordinator: native completion remains blocked
  intentionally. Accept lock performance/roles, shopper ownership, stock/outbox/recovery/
  compensation and complete full simulated journey before any M5 completion claim.

Fifteen ledger migrations now exist; none of this session's pending migrations was applied
to merchant/demo DB. Persistent initial freeze is not an activatable checkout workflow.

### Integrated reservation → real native order

- [x] Create real native order from journal quote; bind generated identity and native
  cart/order link atomically with native creation; relational quote mismatch refuses.
- [x] Combined fixture proves observed late-failure rollback, one order for concurrent
  callers, read-only repeat identity lookup, and protected quote/binding/link mutation refusal.
- [ ] Complete checkout (not merely materialization): authenticated storefront command,
  accepted stock/catalog checks, payment accounting/cart completion transitions,
  outbox/compensation/recovery, merchant activation/drain and full journey acceptance.

Sixteen ledger migrations now exist, disposable-tested only; activation and existing DBs unchanged.

Inventory implementation update: the isolated bound-order path now reserves real tracked stock
atomically and rejects shortages, with rollback/retry/concurrency tests and initial permanent
hold guards. This is not fulfillment, paid order completion, a release protocol, or M5 acceptance.
No merchant environment migration or real-provider operation has been performed.

Checkout recovery update: admission + preparation intent now commit together; the internal worker
reconciles one bound order and commits stock + internal stage fact atomically. Expired lease retry,
stale-worker fencing, failure rollback and review routing have isolated actual-native proof.
This is preparation only, not checkout success or automatic compensation. No deployment action is
required; activation remains closed and M5 acceptance remains incomplete.


Integrated accounting update: the isolated actual-native worker now commits stock and paid native
payment/capture/order accounting plus cart completion atomically from immutable admitted settlement.
Failure rollback, idempotent races/replay, native mutation refusal and separate-process readback
are proven locally. This does not issue provider charges or activate checkout. Shopper HTTP ownership,
public event delivery and merchant lifecycle/recovery/activation acceptance still block M5. The Arena
preview cart-cookie issue is parked per user instruction; no deployment or credential action is needed.


Owned checkout HTTP update: new-cart capability binding, server-derived admission command, durable
worker integration and ownership-checked receipt are now implemented behind the closed release gate.
Legacy completion/status URLs no longer dispatch the old compensating workflow. Real native DB +
loopback HTTP tests cover concurrent guest submission through paid native order receipt and rejected
proof/body/actor attacks (payment tests now 92/92). Frontend issuance/forwarding/logout hooks are in
source but inactive. Full browser/JWT middleware, native-cart ownership/transfer, vault handoff/drain,
public event delivery and lifecycle/review recovery still block M5; no user deployment action yet.

### M5 invoice configuration/drain increment — inactive
- [x] Internal vault-selected invoice issuance with durable per-session immutable config
  before external POST; reuse existing uncertain-write reservation/no-blind-retry journal.
- [x] Pinned configuration required on owned submission; bound invoice settlement can
  continue during audited drain, with final admission revision/digest checks.
- [x] Conservative internal drain: refuse new obligations and refuse disable until every
  pinned obligation has native accounting; disposable native/mock regression coverage.
- [ ] Wire native session creation/handoff to this building block with trusted derived amounts.
- [ ] Reconcile legacy/unpaid/expired/uncertain obligations and accept safe rotation operations.
- [ ] Reliable downstream order events; lifecycle/manual review; deployment/JWT/browser acceptance.
All source activation gates stay closed. Migration 20261217170100 authored/scratch-tested
only; merchant/demo databases unchanged.

### Approved merchant-selectable gateways — reuse-first sequence
- Immediate gateway set: Stripe, iyzico, Moyasar, NOWPayments; wallets/local methods through
  supported gateway checkout, subject to account/domain/region requirements.
- [x] Record source/registry audit and reuse decisions in `docs/PAYMENT-GATEWAY-REUSE-AUDIT.md`.
- [ ] Official Stripe native reference checkout and lifecycle acceptance (not custom crypto workflow).
- [ ] Minimal dashboard/vault setup for Stripe; no merchant env/redeploy requirement as target.
- [ ] Compile/test pinned official Moyasar Medusa provider and compare with local adapter.
- [ ] Resolve iyzico integration compatibility/authenticity and official Checkout Form contract.
- [ ] Finish NOWPayments native handoff/recovery independently; retain safe uncertain writes.
- [ ] Gateway-by-gateway staging, region activation, wallet/domain and lifecycle acceptance.
No new queue/platform/wallet framework. Existing safety gates remain closed.

### Merchant onboarding UX increment (not gateway activation)
- [x] EN/AR selection guides for Stripe, iyzico, Moyasar and NOWPayments, with fixed
  provider links, merchant-owned account/domain/method steps and explicit next actions.
- [x] Disabled activation and guide-only status; do not equate selection with connection.
- [x] SSR guide regression tests and installed official Stripe SDK contract tests.
- [x] Compile pinned official Moyasar source against installed Medusa 2.23.2 in scratch.
- [ ] Complete actual gateway connection forms/runtime credential integration and native
  checkout flows; these are still development work, not just merchant account setup.

### Secure gateway credential preparation
- [x] Owner-restricted Stripe/iyzico/Moyasar test/live encrypted credential drafts via dashboard.
- [x] Reuse owner bearer, session fence, fresh password/MFA, durable throttle and origin controls.
- [x] Immutable versions/audit, atomic revisions, redacted reads and explicit inactive status.
- [x] Internal official Stripe instance construction from an exact stored credential version.
- [ ] Native session/version binding, provider checks, shopper checkout, verified webhook
  lifecycle, region activation and safe disable/drain. Draft storage is not account verification.
Validation: payment106, merchant UX/actions7, native regression, typecheck, dashboard build.
Migration 20261218110100 authored/scratch-tested only; no merchant/demo changes or provider calls.

### Native Stripe reference slice
- [x] Official Payment Element and native collection/session/complete-cart storefront path.
- [x] Test-only deployment configuration, region validation, fixed provider, no client prices.
- [x] Actual installed official provider + real native modules/core workflows in disposable
  acceptance fixture (SDK network stubbed), including order replay/capture/partial refund.
- [x] Tested unregistered iyzico CF initialize/retrieve transport with signature/amount binding.
- [ ] Merchant-version binding/activation; browser/3DS/webhook/provider sandbox acceptance.
- [ ] Moyasar checkout integration, iyzico lifecycle and NOWPayments handoff completion.
No overall completion claim; see docs/NATIVE-STRIPE-CHECKOUT.md.


### iyzico first-refund implementation checkpoint

The unregistered native iyzico adapter now supports its first full-or-partial refund
through the documented payment-level Refund V2 endpoint, rather than inventing item
transaction IDs. Durable unique-session/payment reservations prevent duplicate writes;
identical native requests replay completed receipts, while uncertainty and further
refunds block for reconciliation. A genuine trusted server request IP is required.
145 tests and native workflows (provider transport stubbed) passed; no real provider
refund, merchant migration or activation. Hosted shopper handoff/callback, recovery,
merchant saved-account activation and overall payment completion remain unchecked.


### Milestone reached — locally verified iyzico hosted checkout reference

The protected sandbox shopper path now includes owner-bound new carts, required
buyer identity/billing confirmation, hosted handoff, fixed callback/return, pending
and order receipt verification. Native Medusa workflows retain order/accounting
ownership, with durable form/refund write reservations and uncertainty blocking.
150 tests, native/HTTP acceptance and isolated Chromium shopper-flow checks use
synthetic provider traffic; typecheck and storefront production build passed.
This is a real local development milestone, not real-account sandbox verification,
merchant saved-account activation or completion of payments/M5. See
`docs/NATIVE-IYZICO-CHECKOUT.md` for exact safety and deployment limitations.
Overall whole-project estimate: ~53%; production gates remain open.
