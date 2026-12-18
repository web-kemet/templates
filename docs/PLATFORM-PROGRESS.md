# Self-hosted platform conversion

> **Turkish item-list import:** recognized Turkish XLSX/UTF-8 CSV headers, semicolon/decimal-comma conventions, Turkish SKU/source text, full preview and confirmed native draft creation are locally verified. Turkish text is not mislabeled as English/Arabic; translations remain a separate edit before dashboard publication. 9 focused tests, 47 broader regressions, disposable native acceptance and synthetic browser checks pass; deployed acceptance and Turkish UI remain deferred. Overall **~53%, not production-ready**. See [import contract](BULK-PRODUCT-IMPORT.md).


> **Bulk upload v1 checkpoint:** EN/AR XLSX/CSV template → validation/full preview → explicit confirmation → background native draft products/variants/prices/initial stock → per-row results. Create-only, bounded, actor-owned, no publication or existing stock changes; native/schema and isolated browser checks pass. [Scope, security and deployment gates](BULK-PRODUCT-IMPORT.md). Stats exports and Turkish UI are still separate unfinished slices. Overall **~53%, not production-ready**.

> **Current notification-slice closeout:** local implementation and synthetic acceptance cover merchant recovery/verification, admission and native-card payment receipts, the existing guarded manual-shipment action, and confirmed full-refund/cancellation notices. See [coverage, exclusions and deferred deployment acceptance](NOTIFICATIONS-CLOSEOUT.md). Default off; no real delivery/deployment acceptance. Overall **~53%, not production-ready**. This supersedes older notification checkpoint statements below.


> Shipment email checkpoint: committed full-order manual “mark as sent” facts now produce EN/AR notifications through the selected Medusa email provider, with a separate explicit enable flag/watermark, durable duplicate prevention and labeled Orders status. Rollback/no-send and committed native shipment acceptance pass with synthetic delivery. See [scope and rollout](SHIPMENT-NOTIFICATIONS.md). Overall **~53%, not production-ready**.


> Email provider checkpoint: one installation-selected **Brevo or SendGrid** provider using Medusa's abstraction; order receipts use its public notification module, confidential recovery uses the same provider class without native content persistence, and durable dispatch deduplication remains. See [provider options](NOTIFICATION-PROVIDERS.md). Guarded manual-shipment receipts now have local synthetic verification; native captured-card and confirmed full-refund/cancellation notices now pass local synthetic verification; real delivery remains unverified. Overall **~53%, not production-ready**; no account/key/DNS action needed yet.


## Current scope and precedence

Overall **~53%, not production-ready**. This rough whole-project estimate is unchanged by scope simplification. Older milestone tables and checkpoint narratives below are historical, not current arithmetic or release approval.

- Brevo staging checkpoint: paid-admission receipts now reuse the existing fixed HTTPS transport, with a durable once-only dispatch journal and read-only Orders status. Synthetic PostgreSQL/HTTP and a real guarded native-order fixture pass; no live mail. Native captured-card receipts and confirmed full-refund/cancellation notices now pass local synthetic checks. Non-admission shipment operations are not implemented and are not added by this email slice. See `docs/ORDER-NOTIFICATIONS.md` (or `ORDER-NOTIFICATIONS.md` within docs/).
- One merchant dashboard account only. Keep authentication, recovery and access protections; staff invitations, role management and agency RBAC are out of scope.
- One shipping point only; simple merchant confirmation that an order was sent. No multi-warehouse management.
- Finish the existing bilingual plain-text Blog CMS, then Brevo transactional notifications using existing supported transport/SDK groundwork. Do not replace the CMS or build an unnecessary messaging framework.
- Payments are parked at implemented staging scope: Stripe, Moyasar, iyzico and NOWPayments paths; native regional synthetic refund/cancellation verification passed. This is not real-provider or production acceptance. See ORDER-REFUNDS.md (under docs/ from the repository root).
- All user-dependent accounts, API keys, DNS/domain setup and provider approvals are deferred until immediately before test deployment. No user action required during this development pass.
- Blog development checkpoint: PostgreSQL row-lock revision writes and unique-slug races tested; draft/public snapshot isolation and unpublish preservation tested locally. Populated EN/AR editor and public components now have isolated browser coverage (synthetic admin/data), mobile/RTL/axe and no-JavaScript save. Actual authenticated HTTP publication and deployment/restart/backup acceptance remain open. Brevo transport has seven passing synthetic fixtures; live delivery remains unverified.


> Overall project estimate: **~53%**, not production-ready. See [estimate and scope](PROJECT-STATUS.md).
>
> Source migration inventory: **23 payment-ledger + 2 merchantSecurity + 4 gatewaySettings**; scratch-tested, merchant/demo migrations untouched.
> M5 remains incomplete; [latest native boundary findings](CHECKOUT-PERSISTENCE-BOUNDARY.md).
> Earlier checkpoint counts below are historical. Turkish merchant UI is planned.

## Approved product model

One versioned software product, separate self-hosted deployment/database/media/credentials per merchant. Agency installs and configures it; merchant dashboard supports daily operation. Not multi-tenant SaaS. bubbles is the first configured client. No client-specific source forks should be necessary for supported configuration.

The user authorizes milestones 1–3 without intermediate design approval. Do not silently invent commercial terms or credentials. Verify each milestone before proceeding. Payments/orders stay disabled.

## Scope and current status

1. **Merchant configuration and branding foundation — delivered, with boundaries below.** Persisted versioned settings, bilingual dashboard form, storefront/dashboard identity, contact/social fields, theme tokens, locale routing, low-contrast feedback and stale-edit rejection. Integration tests cover alternate branding, error preservation, authorization, accessibility and mobile; restart persistence verified. This is not the full content-management or production-hardening milestone.
2. **Media/navigation/storefront content — core implementation and local acceptance delivered; deployment gates remain.** Private drafts/publish, bilingual copy/sections/images, header/footer navigation, policies, global SEO description, library uploads and exact showcase/featured-product targeting are implemented and integration-tested. Defaults preserve bubbles. Real S3 bucket/CDN and deployed backup/restore verification are not completed and must pass before production. The theme has supported slots/visibility controls, not an arbitrary page builder. Blog/editorial placeholders remain a separate later milestone and can be hidden on the homepage. See `docs/STOREFRONT-CONTENT.md` and `docs/MEDIA-LIBRARY.md`.
3. **Commerce configuration/product readiness — core implementation and local acceptance delivered; deployment gates remain.** Bilingual shipping-profile assignment/readiness, manual country zones/flat rates, default market/currency, simple country default tax/optional VAT and distinct currency/region price-inclusion controls. Native data/workflows, confirmation/revision guards, preserved merchant data and fail-closed delivery guards. See `docs/COMMERCE-CONFIGURATION.md`. No payment/order/ZATCA completion is implied.

## Initial branding implementation

- `store.metadata.platform_brand`, schema version 1, in existing Medusa store persistence. No separate database migration required. Exactly one Medusa store required. Defaults applied on read, never reseeded over saved data.
- Authenticated `/admin/brand-settings` GET/POST; public `/store/brand-settings` GET returns explicit allowed public settings only. Reuses Medusa admin authentication and the existing dashboard merchant guard.
- All existing authenticated merchant users have settings access. Agency-specific roles, audit history and production RBAC are not implemented yet. Settings access intentionally follows existing Medusa administrator access. POST requires the GET revision; stale edits receive 409. Updates through this endpoint serialize using Medusa locking. Local verification uses the in-memory provider: configure a shared locking provider before multi-process deployment. Native store metadata updates do not participate in this lock and must not independently edit platform_brand.
- No payment/messaging/deployment secrets belong in these settings. Database, domains, credentials/storage remain deployment concerns.
- Dashboard `/en/settings` and `/ar/settings`: names/descriptions, logo URLs, favicon, contact/social/address, palette and locale preferences. URLs are HTTPS or safe local paths. Branding accepts URL references; the media library now supplies validated upload URLs. Production object-storage credentials and deployment verification remain separate. Enabled/default locales control storefront redirects, including manual choice, cookies and system preference. Dashboard stays bilingual. Disabling a language does not delete its content.
- Storefront uses saved names for page titles and logo alternative text, logo URLs in header/footer, saved description in footer and metadata, favicon and six palette CSS variables.
- Brand API changes require backend deployment; backend/frontend should be deployed together. Branding lookup errors currently fail the page rather than silently show another merchant's defaults.

## Delivered acceptance and remaining platform boundaries

- Names, logo, favicon, descriptions and six palette values change without source edits. Header/footer and dashboard identity consume settings; contact and social fields render on the storefront.
- Field/URL validation and versioned public allowlisting reject unsafe input. Failed form submission retains entries. Low-contrast feedback is advisory, not an automatic theme repair; image and every interactive state still need merchant visual review.
- API unauthorized writes and stale edits are tested. All authenticated Medusa administrators may configure branding in this release. Do not hand this role to an untrusted content-only user; granular roles belong to security work.
- Full backend restart preserved the exact saved public settings and revision. English/Arabic branding/mobile/axe tests and existing hero/cart/checkout regressions pass.
- Hero copy and hero/showcase imagery are now configurable in milestone 2; other editorial demo copy/media remain unchanged; settings are not yet a clean-install onboarding wizard.
- API and dashboard must deploy together: authenticated settings POST now requires `_revision` from GET. Storefront settings are no-store; no rebuild needed for ordinary settings changes.
- Root archive refreshed for this foundation checkpoint; contains code/assets, never the live database or environment secrets.

## Verification so far

`node scripts/test-brand-settings.mjs` uses temporary alternate settings and restores original bubbles settings in `finally`. Requires local development `.local/accounts.json`, backend 9000, dashboard 3001, storefront 3000. Never run against production. English/Arabic save/reload and storefront second-brand title/logo/theme at four widths pass. Unsafe colors/URLs, missing name and invalid locale rejected; unauthenticated writes rejected. Cart and checkout bilingual regression passed after initial branding integration. Additional tests pass for schema validation, stale revision rejection, failed form retention, contrast feedback, contact fields, dashboard accessibility and enabled/default locale redirects.

## Remaining hardcoded assumptions inventory

- Brand-specific `/bubbles/` media remain the optional default for hero/showcase; these slots are now configurable. The Why/Lifestyle section imagery is now configurable; blog/editorial placeholders belong to the later blog milestone.
- Existing cookie/package/env names use `bubbles`; internal identifiers need not all become user settings, but document compatibility before renaming.
- Development notices and editorial copy still contain demo assumptions; merchant identity/contact now use settings.
- Seed/reconciliation scripts describe demo catalog/channel/location. Keep optional demo provisioning separate from clean installation.
- Default market/currency and base-price entry are now configurable. Demo seed/reconciliation still use their original SAR/TRY/USD demo fixtures; they are not merchant data migrations. There is no automatic currency conversion.
- Layout remains Furni theme, not an arbitrary visual page builder.

### Milestone 3 — local acceptance delivered

- Authenticated product setup diagnostics use channel-specific Medusa inventory, the effective default market currency, ordinary base-price checks, publication/content/channel/profile checks and configured shipping-option availability. Advisory only, not an address/cart delivery guarantee.
- Confirmed native-workflow shipping-profile assignment with per-product revision/locking. Bilingual shipping screen creates profiles/fulfillment sets/country zones/manual flat rates, edits country-only coverage/simple rates, disables rates, and adds missing location-channel/manual-provider links without removing existing links.
- Markets screen creates only unassigned-country markets, selects a native default region/matching default currency while preserving supported currencies, configures automatic tax calculation, simple system country default tax/optional 15% VAT, and currency vs region-specific inclusion separately. Advanced configurations are read-only in the simplified UI.
- Removed storefront/default product-entry SAR selection. Product/variant base prices use configured currencies with ISO-style decimal precision. Existing simple variant prices are preserved when a draft receives a new configured-market currency price.
- End-to-end acceptance created isolated EUR market/tax/shipping, then a product through dashboard draft → priced → stocked → imaged → profile assigned → published → real storefront/cart delivery. Exclusive/inclusive 15% and tax-off totals verified. Fixtures restored/removed; existing merchant products/prices/stock/status unchanged.
- English/Arabic at 320–1440px, axe, JavaScript-disabled profile save; API authentication/confirmation/stale/validation/advanced-rule guards passed. Existing variants/first-price/checkout/cart plus branding/content/merchandising/media/hero regressions passed. Typecheck and backend/dashboard/storefront builds passed. Older variant regression URL assertions updated to match the existing precise cart result codes, not weakened behavior.
- **Remaining deployment gates:** shared multi-process locking, actual S3/CDN, deployed database/media backup+restore, production access review, merchant/accountant tax approval and clean second-install onboarding. All admins retain broad settings access. Existing native-admin writes bypass custom locks. Payments/orders/ZATCA remain later milestones and disabled/incomplete.

### Current testing policy and Milestone 4

The user now defers **all server-side tests and approvals until deployment**, except checks necessary for development continuity. Continue typechecking, builds and useful presentation checks; do not count deferred checks as passed or block development on credentials/deployment approvals.

4. **Blog CMS — initial implementation checkpoint, acceptance deferred.** Dedicated Medusa blog module/table/migration, bilingual dashboard article editor and saved text preview, draft/published snapshots and explicit publication/unpublication, cover/media URLs and alt text, public journal listing/article routes and homepage recent posts. Plain-text paragraphs only at this stage. No demo articles inserted. See `docs/BLOG-CMS.md` for exact implemented limits and deferred checklist. Typecheck/all three builds passed; additive local migration applied for continuity; read-only empty/listing English/Arabic responsive/axe checks passed. Full editor/populated article checks and all server-side acceptance remain pending, not passed.

Remaining milestone titles: **5 Payment gateway adapters; 6 Order completion; 7 Messaging and bot integrations; 8 Compliance and security; 9 Deployment, onboarding and upgrades.** Exact supported gateway/adaptor selections must be confirmed from the agreed commercial scope, not guessed.

### Open review blocker — Arena embedded-preview login

User elected to continue development without further browser troubleshooting. Credentials were accepted and a session cookie was issued, but subsequent application requests in the observed preview path lacked that cookie. Browser storage showed a merchant cookie; browser-visible redirects used the same arena.site host. Copied fetch snippets do not establish whether Chrome sent the cookie. Suspected embedded-preview/browser/proxy interaction; exact root cause is **unverified**, and application/configuration causes are not ruled out. See `docs/ARENA-PREVIEW-COOKIE-INCIDENT.md`.

Do not bypass authentication, change credentials as a transport workaround, or mark preview login/dashboard review as passed. Resume investigation before deployment acceptance or when preview transport can be inspected. Previously exposed development credentials/session material must be rotated or invalidated before any public deployment; do not assume a password change revokes existing tokens. No secret values are recorded here.

Continue remaining development under the deferred-server-testing policy. Blog editor/populated-content acceptance, payment sandbox acceptance, real S3/CDN and deployment gates remain outstanding. Next milestone is payment gateway adapters: provider-neutral groundwork can proceed, but provider-specific adapters, supported methods and commercial behavior require the previously agreed gateway list (not available in current scope notes); do not invent it or enable live payments.

### Milestone 5 — payment installation inventory checkpoint

The gateway list is now confirmed: Stripe, Moyasar, Tabby, Tamara, iyzico, PayTR; methods Apple Pay, mada, STC Pay subject to provider/account eligibility. Built-in ZATCA and optional 15% VAT remain required. Added read-only admin installation inventory and bilingual Payments & invoicing dashboard, with allowlisted credential-presence booleans only. Existing Stripe registration and all merchant configuration remain unchanged; other adapters, merchant credential editing/activation and compliant ZATCA are not implemented. No payments enabled or provider requests made. Workspace typecheck and backend/dashboard builds passed; runtime/UI and server acceptance remain pending. See PAYMENT-INTEGRATIONS.md for next-stage implementation/security contract and deferred gates. The root ZIP remains the earlier M4 delivery, not this development checkpoint.

Moyasar follow-up: pinned MIT upstream-derived server transport/amount helpers added, intentionally unregistered and disconnected from checkout. Fixed API origin, no redirects, redacted errors, bounded timeout/response/read retries, no blind mutation retry, basic response identity/status checks and exact minor-unit guards. Full Medusa lifecycle adapter, session binding, durable webhooks, callbacks and storefront integration remain pending. No credentials or outbound payments used. Server/runtime verification deferred; see integrations/moyasar/README.md.

Moyasar lifecycle follow-up: added unregistered Medusa provider with session-field HMAC, Medusa-generated session ID, server-verified identity/amount/currency, authorization/status/capture/cancel/refund methods and fail-closed amount updates. All webhook actions explicitly unsupported until durable authenticated reconciliation exists. No activation/configuration/merchant mutation. Runtime/security/concurrency acceptance remains deferred and release-blocking; HMAC is not a durable cross-cart ownership ledger. Next: durable provider/session binding and authenticated webhook event processing, then storefront return/form integration.

Payment ledger/inbox follow-up: registered separate persistence module; generated additive `Migration20261212115533` **not applied**. Ownership/event unique claims and normalized pending-event inbox added. Default-disabled authenticated Moyasar ingress checks owner/account/mode/amount/currency and does not authorize or complete orders. No worker or adapter-ledger wiring yet; no end-to-end replay safety claim. Next: wire ownership and durable intent idempotency, then worker/reconciliation, then gated checkout. No merchant mutations/provider calls; runtime/database/security tests deferred.

### Living requirements register and crypto hosting decision

See [`REQUIREMENTS-AND-ROADMAP.md`](../REQUIREMENTS-AND-ROADMAP.md) for confirmed requirements, remaining steps, user inputs and deployment acceptance. Keep it updated during development. NOWPayments is selected for optional, default-disabled crypto using merchant-owned accounts and the user-specified referral signup link. Launch markets: Qatar, Saudi Arabia, UAE, Bahrain, Oman, Jordan, Türkiye, USA, UK, Canada; eligibility is unverified and Türkiye crypto activation remains blocked pending qualified legal confirmation. **User will not host any crypto operator locally:** no BTCPay, blockchain/Lightning nodes or wallet-processing infrastructure in the deployment. Previous self-hosted crypto suggestions are superseded. NOWPayments is not implemented. Full application Docker packaging is requested; current Compose runs PostgreSQL only. No runtime tests or application changes were made for this documentation checkpoint.

### Docker staging packaging checkpoint

Added full application Dockerfile targets and `deploy/compose.yaml` (root Compose remains PostgreSQL-only), per-merchant env example, Caddy HTTPS ingress, private PostgreSQL/Redis, non-root apps, explicit one-shot migration tool and background operation wrapper. Initial single backend uses shared server/worker; REDIS_URL conditionally selects Medusa Redis cache/events/locking. Frontend /api/health is process liveness only. No crypto operator, payment activation, seeding, actual migrations or credential changes. Full instructions/limits in DOCKER-STAGING.md. Docker is unavailable in the sandbox: image/Compose/Caddy/runtime/HTTPS/recovery/load acceptance is deferred. Existing application code builds/typechecks are not evidence of Docker operation.

Docker checkpoint checks actually completed: workspace typecheck, backend/storefront/dashboard builds, Compose YAML parsing/static assertions (service inventory, only proxy publishes ports, bounded logging, disabled Moyasar inbox, explicit migration profile), wrapper shell syntax and `git diff --check`. These are not Docker/Compose/Caddy runtime checks. Both Next preview processes were restarted with the new builds. Docker is not installed here. No database migration applied or payment enabled. Root ZIP remains the previous M4 delivery.

### NOWPayments onboarding/API groundwork

Added merchant-owned-account guidance, labelled referral signup plus existing-account instructions in Arabic/English, read-only credential presence and unregistered server transport/IPN signature helper. Hosted invoice creation validates server-supplied reference/price/currency and provider checkout destination; no consumer-facing invocation or activation. Official pinned GitHub API sources reviewed; no country/asset/network approval inferred. Deferred mock suite authored, not run. Workspace typecheck passed; build results recorded at checkpoint. No keys, provider calls, local crypto operator or merchant data changes. Next: namespaced durable ownership/creation claims and reconciliation, then full Medusa/storefront integration; minimum/rate/precision and provider eligibility remain open.

### NOWPayments invoice creation reservation checkpoint

Added internal first-writer creation orchestrator and provider/account-aware gateway
attempt storage. Generated `Migration20261214104529` (not applied), supplementing
pending payment-ledger migration. Unique creation admission precedes outbound POST;
ready identical results reuse recorded checkout, changed inputs conflict, unknown
outcomes require reconciliation rather than blind retries. No public caller,
provider registration, migration application, provider calls or activation. This is
not end-to-end payment idempotency/ownership verification. See NOWPayments README
for failure/concurrency/expiry cases awaiting deployment testing.

### NOWPayments authenticated inbox checkpoint

Added default-disabled IPN route with signature-first validation, existing ready
invoice/account/reference/price/network matching, durable remote-payment binding and
pending normalized notifications. Identical semantic updates coalesce; changed amount
observations remain distinct. Generated `Migration20261214105652` is not applied;
all payment-ledger migrations remain pending locally. No worker or payment/order
transitions. Crypto stays disabled, Docker forces inbox off. No keys/API calls or
merchant records touched. Next: provider-state reconciliation and orphan recovery,
then gated Medusa checkout integration. Requirements tracker updated accordingly.

### NOWPayments evidence reconciliation checkpoint

Added disabled-by-default scheduled worker and provider-state re-fetch processor:
bounded due batch, shared locks, persisted six-attempt transient retry/cooldown,
fixed safe diagnostic codes and immutable binding-checked observations. New migration
`Migration20261214110212` generated, not applied. No provider calls or DB migration
performed. `verified` notifications are evidence, not paid orders. Docker forces
worker off. Settlement policy, orphan recovery, full Medusa/storefront integration
and runtime/concurrency acceptance remain pending. Build/typecheck results belong
to this implementation checkpoint, not provider verification.

### Read-only merchant payment activity checkpoint

Added `/admin/payment-activity` and `/en/payments/activity`, `/ar/payments/activity`,
linked from Payments setup. Bounded read-only invoice/notification/reconciliation
view, safe allowlisted projection, explicit evidence-not-paid labels, bounded-history
warning and honest schema/backend-unavailable state. No new migration, payment
activation or merchant mutation. Existing pending ledger migrations are required for
records to load; UI/runtime/access/redaction acceptance remains pending. Workspace
typecheck passed; backend/dashboard build results reported at checkpoint.

### Guarded NOWPayments recovery checkpoint

Added default-disabled staff recovery API/form for an uncertain existing invoice,
with confirmation/revision/age guards, configured-account API verification and shared
creation/recovery locking. Reuses unique payment binding logic; records actor/time.
Generated additive `Migration20261214112521` not applied; five ledger migrations
pending. No replacement invoice, refund, activation or order-paid transition. Does
not discover invoices without known payment IDs; automatic orphan search pending.
No provider calls/merchant mutation. Runtime/security/concurrency/UI acceptance
remains deferred; compile/build checks reported separately.

### Exact crypto settlement classification checkpoint

Added pinned MIT lossless-json for provider JSON decimal precision and conservative
pure settlement policy: exact finished full quote/paid match yields candidate only;
partial/under/over/missing amounts require review, failed/expired/refunded block,
nonfinal waits. Worker persists versioned immutable decision/amount evidence; activity
displays translated reason and no-order-completion warning. Generated additive
Migration20261214113057 not applied; all six ledger migrations pending. Policy suite
authored but runtime execution deferred. No keys, provider calls, merchant mutation,
crypto activation or Medusa paid transition. Provider semantics/fees and production
commercial policy still require validation. Requirements register updated.

### Unregistered NOWPayments lifecycle adapter

Adapter source now covers initiation, signed ownership, fresh single-payment exact
settlement checks and Medusa lifecycle methods. Unsafe cancel/delete/refund operations
fail explicitly. Dependency/secret/trusted-context contracts are recorded in the
integration README. Mocked lifecycle tests authored but not run. No registration,
provider calls, migrations or storefront/order activation occurred. Next development
slice is gated storefront checkout/return flow; deployment acceptance remains separate.

### Gated storefront payment handoff / return

Added checkout server-action handoff and read-only bilingual payment-return route.
Checkout geometry/default-disabled state preserved; source release gate is false,
not merely an environment toggle. Handoff validates cart delivery/session/amount and
restricts redirect origin/path; return page never trusts query claims or completes
an order. Storefront build passed. Redirect-policy tests authored, not run. Backend
atomic creation/mutation coordination, live API response acceptance and actual order
completion remain separate unfinished work; this is not live end-to-end checkout.

### Durable checkout reservation and guarded backend handoff

Replaced split storefront payment writes with an independently source-gated backend
handoff. Added durable cart snapshot/provider/session reservation before workflow
creation, strict ready-only replay, no automatic timeout takeover and Store mutation
protection scaffold under a shared Redis write lock. Generated seventh ledger migration
20261214120227, unapplied. No credentials, flags, runtime tests or provider calls used.
The HTTP lock is not database fencing: native workflow lease-loss/disconnect/admin
mutation safety and transactional quote/tax checks still block activation. Source gates
remain false. Order-completion workflow and real confirmation remain unfinished.

### Persistent Store-write admission barrier

Guarded handoff and Store middleware now acquire a DB-unique singleton barrier in
addition to Redis queuing. Post-dispatch uncertainty retains occupancy with no timed
takeover; a Redis replacement cannot alone admit overlapping cooperating writes.
Added bounded read-only admin diagnostics and unapplied Migration20261214120801
(eight ledger migrations pending). Workspace typecheck/backend build passed. Mocked
barrier tests authored, NOT run. Source gates remain false; no deployment changes.
This is conservative admission exclusion, not universal Medusa DB fencing. Global
outage/DoS risk after disconnect/crash, recovery/retention, per-cart scope and admin/
background work still require development and acceptance. Order completion unfinished.

### Per-cart write-admission slice

Replaced global coordination with deterministic per-cart Redis/DB lanes. A stranded
cart no longer occupies an application-wide slot. Nested cart and linked collection
routes share that lane; collection relation is rechecked after admission. Ambiguous
paths fail closed; unrelated Store writes/new carts bypass existing-cart coordination.
Premature response close retains uncertain occupancy. Admin diagnostics v2 are bounded,
include soft-deleted occupancy and support optional cart filtering. Authored unapplied
Migration20261214121500 refuses occupied-slot upgrade/downgrade (nine ledger migrations
pending). Deferred tests updated/authored; typechecks/backend build passed. No live
activation. Broader writer coverage, rate limits/recovery/retention and runtime acceptance
remain; verified-payment order completion/real confirmation is the next separate slice.

### Verified-payment completion and real confirmation development checkpoint

Added gated fresh-provider verification before native Medusa completion, unique
durable completion dispatch record and conservative replay/review handling. Lookup
requires finished record and real cart/session/order linkage, returning only minimal
order summary. Return UI supports manual verification/finalization and cookie-derived
lookup after completion; query-string redirects never prove success. Generated unapplied
Migration20261214122353 (ten ledger migrations pending). Mocked lookup/gate tests authored,
not run. Both source gates remain false/provider unregistered. Native runtime fields,
workflow/stock/capture/compensation hooks, crash recovery and UI/provider acceptance
remain unverified; this is not an activated or production-accepted checkout.

### Completion diagnostics and order details

Added bounded read-only admin completion evidence and a bilingual merchant view linked
from Payments. Extended recorded-order projection with at most 100 native item rows and
native totals; missing detail data is unavailable, not invented. Return page explicitly
labels an order summary rather than tax invoice/shipment/refund evidence. Added draft
checkout recovery runbook; no unlock/retry/adoption endpoint. Deferred tests authored,
not run. No new migrations (ten pending), provider calls or source-gate changes.
Validation: workspace typechecking plus backend, dashboard and storefront production
builds passed. Populated runtime/UI/provider/security acceptance remains deferred.

### Configuration consistency and deployment safeguards

Added pure redacted payment configuration audit and bilingual merchant findings; no
readiness assertion or values/fingerprints returned. Backend/storefront startup now
reject attempted source-gated activation; shared source-gate constants prevent startup/
runtime drift. Public crypto env configuration/provider secrets in storefront rejected.
Expanded blank-secret examples and explicitly disabled coordination/storefront in Compose.
No credential/flag activation, provider calls or migrations; ten migrations remain pending.
Cross-service option/bridge parity and real provider/Redis/S3 acceptance remain unverified.
Deferred configuration/redaction fixtures authored, not run.
Validation: workspace typechecking, backend/storefront/dashboard production builds,
and static Compose syntax/disabled-flag/no-payment-credential wiring checks passed.
These checks do not establish runtime configuration equality or provider acceptance.

### Payment-slice review and malformed-response hardening

Added pure storefront payment-return schema projection for status/finalization, rejecting
malformed success and suppressing invalid details. Native display IDs/totals no longer
coerce null/booleans/empty input into order evidence; unknown order state remains review.
Deferred boundary fixtures authored, not executed. Added PAYMENT-SLICE-REVIEW.md with
explicit agent-side remaining work vs deployment acceptance. No gate/credentials/schema
changes; ten migrations pending. Overall M5 is not accepted or production-ready.

### Pre-invoice pricing boundary

Added rendered-price revision checks, guarded awaited native item/shipping/tax refresh
before first invoice, and review-on-reprice without invoice creation. New financial
fingerprint persisted for replay/post-session/completion; missing legacy evidence is
blocked. Generated unapplied Migration20261214130207 (eleven ledger migrations pending).
Deferred pricing/parity fixtures authored, not run. Both source gates remain false.
This is not universal transaction/fencing; admin/background/hook race acceptance remains.
Validation: workspace typechecking, backend/storefront builds and diff checks passed.
Missing native computed amounts fail closed rather than comparing undefined fields.
No runtime/provider/refresh workflow tests were executed.

### Native/admin writer audit

Reviewed installed native payment/order routes and framework authorization context
spread order. Added disabled/source-gated admin guard for mapped order/draft/edit,
payment and collection mutations, sharing cart admission and HTTP lifecycle helper
with Store. Blocks native NOW/manual-money and frozen-cart bypasses. Standalone/bulk
and frozen-order operations are intentionally restrictive, unaccepted M6 behavior.
Documented remaining secondary-resource/internal/background gaps. No schema/gate/
credentials changes; eleven migrations pending. Deferred fixtures authored, not run.
Validation: workspace typechecking, backend production build and diff checks passed;
no native/admin/provider/runtime operations or acceptance tests were performed.

### Secondary order-resource HTTP coverage

Extended the disabled native admin guard to claim/return/exchange/order-change parent
resolution through native order_cart, with rechecks after admission and supported
body-reference cart consistency checks. Added deferred mapping/relation fixtures; no
runtime native operations performed. This does not implement merchant M6 operations
or universal internal/background fencing. No new migrations; eleven remain pending.
Source gates stay false and no credentials/access are needed for continued development.
Validation: workspace typechecking, backend production build and diff checks passed.
New secondary-resource fixtures remain authored/unrun under runtime-test deferral.

### Combined local and production deployment guide

Added docs/DEPLOYMENT.md as primary deployment entry point with local Linux/WSL demo,
existing-data upgrade, database-only Docker alternative, and production rehearsal/
release/operations procedures. Production remains blocked pending explicit acceptance;
full-stack Compose is not a certified installer or localhost-HTTP profile. Updated
README, staging and Windows links/current crypto status; marked old M4 ZIP as lagging
current M5 source. No archive refresh, deployment, provisioning, migrations or credentials
used. Checked guide links/package-script references, eleven ledger migration files,
wrapper shell syntax and whitespace only; Docker/runtime/S3/CDN/restore acceptance deferred.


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


## Merchant auth email — Brevo source checkpoint

Merchant/dashboard-only AR/EN password recovery and mailbox verification implemented
behind disabled environment configuration. Native Medusa tokens, encrypted event delivery,
server-side Brevo transport, rate budgets, staff session fences and Cloudflare-preserving
setup guide added. Two merchantSecurity migrations generated, NOT applied; twelve pending
payment-ledger migrations unchanged. See [setup and pending acceptance](MERCHANT-AUTH-EMAIL.md).
No real delivery/DNS/credentials/migrations or server tests performed; no payment activation
or standalone ZIP update. M5 remains incomplete and real S3/CDN outstanding.

## Spreadsheet requirements + exact amount checks

Bulk spreadsheet product upload and dated/all-time performance spreadsheet export recorded
as planned in [spreadsheet scope](SPREADSHEET-IMPORT-EXPORT.md); neither is implemented.
Planned Turkish merchant localization applies to both. Payment handoff/session/completion
amount comparisons now use exact currency minor units instead of Number equality.
Workspace typecheck/backend build passed and 7/7 isolated pure amount/contract tests passed.
No database/provider/full journey test, migration application or payment activation occurred.
M5 remains incomplete; 13 payment-ledger + 2 merchantSecurity migrations still unapplied.

## Encrypted merchant payment connection draft

Owner-only AR/EN draft form and backend save now exist, disabled by default. Per-field
context-bound encryption, immutable version/audit evidence and transactional revision
checks implemented; native password step-up rejects incomplete MFA rather than bypassing.
Not provider validation or activation; checkout still uses earlier disabled env scaffold.
See [connection draft limits](PAYMENT-CONNECTION-DRAFT.md). One gatewaySettings migration
generated, not applied (13 payment-ledger + 2 merchantSecurity + 1 gatewaySettings pending).
Workspace typecheck/backend+dashboard builds and 13/13 isolated pure tests passed; no
DB/native auth/provider/browser/full-journey acceptance. No user credentials needed now.

### M5 connection draft disable and isolated SQL checkpoint

Owner-authenticated draft withdrawal now retains credentials and atomically records a
revisioned `draft_disabled` audit event. It is **not** a live-payment disable/drain control;
activation/provider validation and native checkout safety remain unfinished. Fresh
password/TOTP protects both save and disable. Disposable PostgreSQL repository tests
exercise competing saves/disable, rollback, evidence protection and persisted throttling.
See [connection draft scope and remaining acceptance](PAYMENT-CONNECTION-DRAFT.md).
Both gatewaySettings migrations remain unapplied to the existing merchant/demo database;
only a fresh synthetic scratch cluster received them. No real credentials/provider calls.


### M5 authenticated merchant-read probe checkpoint

A documented API-key merchant-currency read check is now implemented separately from
activation, behind `GATEWAY_SETTINGS_PROVIDER_PROBE_ENABLED=false`. It never validates
IPN/write permissions/eligibility or transitions to ready/enabled. Evidence is version/
revision bound, expires, and cannot survive replacement; external I/O holds no DB lock.
Provider-source references and limits: [merchant read check](NOWPAYMENTS-MERCHANT-READ-CHECK.md).
The focused suite reports 44 passing tests, including 15 disposable PostgreSQL cases plus
their parent and 28 pure/mock cases. Three gatewaySettings migrations remain unapplied to
existing merchant/demo databases. No real provider API/credential/invoice/funds used.


### M5 connection settings write/authentication checkpoint

All draft save/disable/check writes now enforce an exact configured HTTPS dashboard
origin, JSON media type and central bounded/strict commands. Next's authenticated
server-to-server calls remain supported without trusting Host/proxy/referrer headers.
Enabled draft startup requires `MERCHANT_DASHBOARD_ORIGIN` even when email is off.
Inspection found native session precedence could satisfy auth with a cookie while a
shape-only Bearer header was invalid. Owner access now independently verifies the actual
signed Bearer and binds actor/auth identity, rejecting reset-purpose or incomplete MFA.
The focused suite reports 57 passing tests, including seven direct route cases with native
JWT verification; user/auth modules and repository calls in those route tests are mocked.
Full Medusa HTTP/middleware/browser/native-MFA acceptance remains pending. Payment gates,
provider probe defaults, unapplied migrations and existing merchant/demo data are unchanged.


### iyzico plan and shared settings HTTP test checkpoint

Recorded [iyzico merchant-option implementation responsibilities](IYZICO-MERCHANT-INTEGRATION.md)
without adding an adapter, SDK, credentials or activation. Continued shared M5 security
acceptance with seven loopback HTTP harness cases using real native Medusa auth, Express
JSON parsing and compiled route handlers/configured body limits. Synthetic user/auth services
and repository writes remain mocked; full Medusa startup/browser/native-MFA and combined
journey are still pending. Focused suite now reports 65 passing tests (including parent
cases). Existing databases, payment gates and provider probe defaults are unchanged.


### M5 native schema and link-identity characterization

Executed a fresh isolated Medusa 2.23.2 migration/link setup plus all 13 paymentLedger
migrations in a disposable PostgreSQL cluster; existing merchant/demo databases were not
used or migrated. The shared catalog observer found all expected columns and custom
completion history indexes, but no unique native order-cart identity per cart.
PostgreSQL accepted two synthetic `order_cart` links with different order IDs for one
cart in a rolled-back fixture transaction. This is a reproduced persistence blocker,
not a duplicate native-order workflow test or an installed fix. No new guard/constraint
or activation was added. Reproducible command and exact scope:
[native persistence checkpoint](CHECKOUT-PERSISTENCE-BOUNDARY.md#disposable-native-schema-execution-checkpoint).

### M5 native order service identity/rollback follow-up

Extended the disposable native-schema command to invoke the real native order module.
Two calls with the same synthetic attempt metadata create distinct orders; metadata is
not idempotent admission. A late injected association failure after two parent INSERT
attempts leaves no new order/address/summary/item rows, proving the tested module-local
rollback boundary. A TypeScript fixture confirms the public create DTO cannot accept a
caller-reserved order ID. The easy reserved-ID/metadata-retry approaches are therefore
not accepted solutions. No undocumented cast/private API, production trigger or cutover.
See [native boundary evidence](CHECKOUT-PERSISTENCE-BOUNDARY.md#native-order-module-transaction-and-identity-follow-up).
Existing data/schema, payment gates and provider integration status are unchanged.

### M5 atomic native admission proof (scratch-only)

The actual native order fixture now demonstrates transactional reservation binding via a
scratch BEFORE INSERT guard and deferred FK, without unsupported caller IDs/private managers.
Concurrent native creates bind one order; a late native failure rolls back admission and
order together; committed identity can be read without replay. Protected link/identity
reassignment rejects and unrelated order creation works. No runtime migration/guard/cutover
was installed. This prototype checks identity/currency only; quote/settlement authorization,
writer fencing, inventory, outbox, least-privilege deployment and full crash/journey acceptance
remain incomplete. [Exact proof and explicit gaps](CHECKOUT-PERSISTENCE-BOUNDARY.md#atomic-admission-to-native-order-prototype--isolated-not-production-accepted).

### M5 deferred relational quote prototype follow-up

Extended the same scratch admission/native-service proof with commit-time relational
quote comparison across native order/header/address/selected summary pricing, item/quantity/
tax/adjustment, shipping/tax/adjustment and credit rows. Mismatched native creates and tested
raw financial mutations reject; quote/admission evidence and financial truncate are guarded;
matching nonempty quotes and a fulfillment-counter update pass. Expected evidence is still
a synthetic reference-order projection, **not** an authenticated cart/provider quote.
All DDL remains test-only; no source runtime/migration/cutover or full-journey acceptance.
See [scope and executed cases](CHECKOUT-PERSISTENCE-BOUNDARY.md#deferred-native-quotefinancial-child-prototype-extension).

### M5 native cart/payment writer and process-death proof

Disposable native fixture now rejects tested cart/payment graph mutations, relation
reassignments and shared collection ownership. Native cart/line/payment-collection methods
and raw child-row writes are exercised. A writer started before freeze cannot commit after
capture; stale capture rejects. Test-only global serialization/full scans are intentionally
not a deployable implementation, and payment/completion transitions currently over-freeze.

Actual separate Medusa worker processes are killed before native order commit and after
commit. Observed rollback permits retry; surviving bound identity permits lookup without
recreation. A blocked backend can outlive its client process: no retry is permitted merely
because a process died. Details and limits are in CHECKOUT-PERSISTENCE-BOUNDARY.md.
M5 still requires production admission/transition policies, coordinator/outbox/inventory,
least-privilege persistence and full isolated journey. Demo/runtime/gates unchanged.

Native freeze follow-up also rejects pre-existing shared collection capture and unsupported
repeatable-read capture/mutation. Hook inspection identified payment-compensation
registration before complete-cart's public validate hook; no hook was installed or claimed
to be a complete side-effect-free admission boundary. Production integration remains open.

### M5 cart-derived order quote comparison groundwork

Added a versioned, bounded, fail-closed semantic cart/order quote comparator in backend
source and six pure tests. The native disposable fixture now derives expected evidence
from a fully loaded frozen cart (not a reference order), including nonempty taxes,
discounts, shipping, credit and variant content, and matches a real native order.
Comparison is currently **post-create diagnostic only**, not an atomic commit guard or
authenticated cart/provider admission. Earlier deferred reference-order tests remain
separate; neither is a production coordinator. No migration, route activation or demo change.

### M5 cart-derived commit boundary (disposable extension)

Moved the frozen-cart native quote case beyond post-create diagnostics: test-only native
parent binding/deferred constraints now compare cart-derived content plus original/current
summary total before commit. Seven mismatched create cases roll back all twelve checked
native tables and the binding; concurrent matching creates produce one winner. Tested
subsequent financial/raw/summary edits and expected-evidence tampering reject. Full DTO
computed-total comparison remains post-create; SQL does not independently calculate every
computed subtotal. Runtime integration, authenticated admission, least privilege, inventory/
outbox, live transition/drain and full journey remain incomplete. No activation/demo change.

### M5 fresh settlement read evidence and adapter identity hardening

Added internal admission-settlement read evidence to the dormant adapter; no route consumes
it. Signed session/exact fiat context, deterministic attempt/reference/request configuration
and payment-binding identity are checked, with local state/binding rechecks after the fresh
provider GET. Changed state, bad/partial/overpaid/refunded results, failed/stale reads and
copied callback/cached evidence cannot issue verified read evidence. Ordinary lifecycle
responses do not expose the new record or secrets. Exact framework BigNumber/raw inputs
remain supported without sub-cent rounding. Twelve adapter tests plus completion tests now
run in the payment-connection suite (88 total). This is not durable admission: settings/
credential-version binding and transactionally locked evidence consumption remain open.
Source gates/demo/existing databases unchanged; no real provider calls. M5 remains incomplete.

### M5 admission connection-version locking groundwork

Added a source-level caller-transaction metadata lock/compare primitive for the NOWPayments
connection and immutable credential version. It reads no ciphertext/secrets, accepts only
enabled same-installation rows and refuses changed revision/credential, soft-delete, inactive/
draining state or unsupported transaction isolation. Disposable tests use the real settings
migrations and prove a competing disable UPDATE times out while the caller retains its lock;
after commit, disable succeeds and stale metadata refuses. Payment suite now 89 tests.
No activation API, credential-aware provider resolver or runtime coordinator integration was
added; attaching this metadata alone to existing settlement evidence would not authenticate
which key performed the provider read. Existing DBs and preview build assets unchanged.


### M5 version-aware vault/provider read follow-up

Added internal `readVersionedAdmissionSettlement`: lock enabled connection/credential
metadata, decrypt that immutable version's API key with vault AAD, release locks for the
provider GET, then re-lock/revalidate before returning a versioned read-evidence envelope.
There is no environment/caller API-key fallback or retry. A disposable real-migration/vault/
adapter/client-parser test with mocked GET verifies exact key selection and rejects failed
decryption, inactive states and disable/revision change during the GET. Suite now 90 tests.
This closes read-path key provenance, not final atomic admission; no coordinator/route calls
the helper, rotation/drain and immutable per-invoice settings remain open, and all gates stay
closed. No frontend rebuild or existing-database migration was performed.

### M5 locked settlement-read revalidation groundwork

Added process-local provenance checking (JSON/spread/fabricated evidence refuses) and a
caller-owned transaction validator for versioned connection, checkout snapshots, attempt,
all-history payment binding and exact/fresh settlement evidence. The DB clock is checked
after lock acquisition; soft-deleted extra bindings are not ignored. The expanded disposable
repository test now applies all thirteen real ledger migrations and reads real synthetic
ledger rows; competing state updates and a different-attempt binding INSERT time out until
caller commit. The latter uses a conservative global binding-table SHARE lock whose
production contention/compatibility is not accepted. Vault resolver options are allowlisted.
Payment suite remains 90 tests with expanded assertions. No coordinator integration, durable
admission journal, native cart/stock/outbox/compensation or activation acceptance is claimed.
No existing DB or frontend build changes; M5 remains incomplete.

### M5 durable reservation journal groundwork

Added SQL-only append-only `gateway_order_admission` migration and an internal caller-
transaction reservation helper. Canonical cart quote and versioned settlement/connection
metadata are retained after locked validation; all-history cart/session/attempt/payment
uniques reject duplicate reservations. Real disposable SQL tests prove rollback on injected
abort, one concurrent winner, immutability and downgrade refusal with evidence. No native
order binding/dispatch or runtime route integration exists yet. Not a generated service
CRUD model; `reserved` is the only state. Fourteen ledger migrations now exist and remain
unapplied on merchant/demo DB. Payment 90 tests, native-schema suite and typecheck pass.
No production coordinator/stock/outbox/drain/full journey acceptance; M5 remains incomplete.

### M5 native financial capture groundwork

Added direct caller-transaction native cart capture under temporary SHARE table locks with
raw/scalar consistency checks, bounded relation loads and pinned native total calculation.
A native fixture proves canonical quote/hash parity with real cart service for nonempty
financial rows, and competing child UPDATE/INSERT lock out. Added an internal native-capture
journal entry point, eliminating caller DTO substitution there. This is not authenticated
shopper capture or permanent per-cart freeze: table locks are global and vanish at commit,
full combined vault/native/journal journey and coordinator lock ordering remain unaccepted.
Payment 90 tests, native-schema suite, workspace typecheck pass. No migration/runtime route/
activation changes and no frontend rebuild; M5 remains incomplete.

### M5 combined native/vault/read/journal integration proof

Extended disposable Medusa harness to load real gateway-settings plus ledger modules.
A new scratch fixture now composes actual native cart/payment rows, encrypted draft save,
version-aware vault resolver, real ledger service, mocked provider GET through actual client
parser, native locked capture and immutable journal reservation in one container. Real native
cart change and connection disable after provider read refuse; injected caller abort rolls
back; matching capture commits one reservation and duplicate rejects. No order dispatch,
invoice/provider write, Redis connection or notification. This is not shopper/authenticated
full checkout, durable native freeze, payment graph fencing, stock/outbox or recovery proof.
Payment suite 90 tests, extended native-schema suite and typecheck pass. Existing DBs and
preview builds untouched; no new migrations in this checkpoint and M5 remains incomplete.

### M5 initial native payment graph validation

Native-capture reservation now checks collection/session/raw amounts, exclusive all-history
cart ownership, unpaid/pending state, unchanged signed session data and absence of existing
payment effects under temporary SHARE graph locks. The signed projection is retained
privately with fresh-read provenance, not exposed as signature-bearing journal evidence.
Eleven actual-native mismatch/history cases reject without journal rows; a competing native
session writer times out while caller retains locks. Initial path only: authorized/captured
states and existing payments refuse, not recovery/adoption. Table locks are not durable
freeze, production contention acceptance or transition policy. Payment 90 tests/typecheck
and extended native suite pass; no schema changes, activation or preview changes.

### M5 durable initial native financial freeze slice

Added fifteenth ledger migration for append-only journal-linked native freeze fingerprints,
plus explicit post-native-schema guard installation (no startup/deployment auto-install).
Native-capture reservation now atomically persists journal+freeze or rolls back. Installed
deferred checks reject tested conflicting native/payment writes after commit, including
from a separate Medusa worker. Disabled guard refuses reservation, unrelated cart edits pass,
and hash-only freeze evidence avoids copying signatures/customer data. Downgrade is fail-
closed; no unfreeze/transition bypass API exists. Conservative full-scan/advisory/table-lock
contention and role enforcement still need production acceptance. Native authorize/capture/
completion are intentionally blocked until the trusted transition coordinator is implemented.
This finishes the durable **initial freeze slice**, not M5: order binding/dispatch, shopper
ownership, inventory/outbox/compensation/recovery and full journey remain unfinished. Existing
DBs and previews unchanged. Payment suite 90 tests, native suite and typecheck pass.

### M5 integrated native order materialization (not completed checkout)

The combined native/vault/settlement/journal path now creates a real native order with
atomic generated identity binding and native cart/order link. Added sixteenth ledger
migration plus explicit post-native-schema guards and a source-gated internal materializer.
Injected late native failure rolls back order/binding/link while retaining reservation;
wrong content refuses; concurrent materializations produce one order and repeats read it.
Binding/native quote/link mutations reject. Native create's input mutation was isolated by
copying stored quote data. No live catalog re-pricing or generic committed-order deletion.
This moves past journal-only testing but is NOT checkout completion: stock, payment
accounting, cart completion, authentication, outbox/compensation/recovery remain unintegrated.
No route or live activation added. Existing databases and previews unchanged. Payment 90
suite, extended native-schema suite, workspace typecheck and diff checks pass.

- Initial inventory continuation: real catalog/channel/warehouse/stock in the combined checkout
  fixture; atomic native reservation/counter + append-only admission commitment, shortage and
  late-failure rollback, concurrent retry without double holding, initial hold mutation guards.
  All local payment/native/type checks pass. Activation remains closed; payment accounting/cart
  completion, shopper ownership/HTTP flow and recovery/release/outbox remain unfinished.

- Durable preparation continuation: atomic admission/freeze + warehouse work intent, leased
  one-job worker integrating native materialization and native stock reservation, atomic internal
  inventory stage fact, bounded retry count/backoff and review routing. Fault tests cover stage
  rollback, stale lease fencing, simulated abandoned lease recovery and concurrent one-result.
  Native integration, payment 90/90 and typecheck pass. New worker remains unrouted/unscheduled;
  paid native accounting, cart completion, shopper authorization and lifecycle recovery remain open.

- Storefront cart repair: add-to-cart now confirms inline with an explicit View cart link;
  mobile/RTL cart rows fit the viewport; embedded preview carts use opt-in host-restricted Secure
  partitioned cookies rather than losing their first-party Lax session in the iframe. Real TLS
  browser regression reproduces the old cookie failure and verifies quantity/reload/removal plus
  320–1280px layouts in EN/AR, with first-party and no-JavaScript coverage. No admin data/provider
  changes. See `STOREFRONT-CART-PREVIEW.md`; M5/payment gates remain unchanged.

- Cart follow-up after user still saw an empty basket: removed the embedded cookie policy's
  public-hostname assumption, isolated preview cookie namespace from legacy cookies, and added
  a separate browser-request item/session confirmation before showing success. Missing cookie
  and backend verification failure messages are distinct; storage-blocked previews offer a
  standalone tab without exposing cart IDs. Expanded EN/AR TLS regression covers two products,
  alternate preview hostname, legacy-cookie isolation and blocked-storage warning. Storefront
  build/typecheck, seven validation/policy tests and browser regression pass; exact user-device
  confirmation remains outstanding. Payment gates unchanged.


### Integrated native paid accounting continuation

The internal preparation worker now atomically commits stock, native payment/capture, collection
accounting, native order/payment link and capture-referenced order transaction, summary paid totals,
cart completion and append-only private stage facts. Exact before/after native graph guards replace
a blanket freeze exemption. Native public module services and query graph read back the paid data.
A late injected accounting failure rolls all these effects back while retaining the admitted
settlement and materialized order for bounded worker retry; repeated/concurrent calls and a separate
Medusa process reconcile the same identity. Payment 90/90, real-native suite and typecheck pass.

No provider operation, real credential, merchant DB migration, public route/scheduler activation,
email or fulfillment occurs. M5 remains incomplete: shopper ownership/HTTP journey, event delivery,
lifecycle/manual-review recovery, activation/drain and production acceptance remain outstanding.
The Arena embedded cart issue is explicitly parked at the user's request, not marked resolved.


### Ownership-gated HTTP admission and receipt continuation

The native checkout command now derives its own quote/session/amount from native rows, verifies
shopper capability ownership before the provider GET, rechecks it under admission locks and queues
the existing durable native worker. The companion status command returns only an allowlisted order
receipt after exact accounting validation. Old complete/status URLs alias these commands rather
than invoking the legacy compensating complete-cart workflow. The handoff route now also requires
ownership. All routes and the newly registered worker job remain behind the false source release gate.

A cryptographically random per-cart capability is stored only as a hash in the append-only backend
binding; frontend issuance/read/clear hooks use a separate HttpOnly cookie and server-to-server
headers, never query parameters, public configuration or browser form cart/actor IDs. Binding is
limited to new empty carts and pins the actual native customer (or guest). Native actor middleware
is configured; account/cart transfer and capability recovery are deliberately not auto-adopted.

The actual-native fixture now uses a real loopback HTTP adapter to issue concurrent guest admission
requests, then runs the actual native worker and fetches/replays the owned receipt. Wrong capability,
bridge, amount/body/actor spoof, customer mismatch and missing guards refuse; provider read is mocked
GET-only. Payment tests 92/92, native integration, workspace typecheck and storefront release-policy
test pass. The harness supplies the actual container but is not a deployed Medusa/Next browser/JWT
end-to-end test. No live merchant migration, provider operation, frontend rebuild or activation.

M5 remains incomplete: vault-backed invoice handoff/config drain, guest/customer cart transfer and
native cart API ownership cutover, full middleware/JWT/browser acceptance, public event delivery and
legitimate lifecycle/manual-review recovery still need completion. The Arena preview cookie issue
remains parked, not claimed resolved.

### Vault invoice/configuration drain foundation (inactive)

Added immutable per-session invoice configuration and credential-version reservation,
vault-backed issuance using the existing one-attempt POST journal, and conservative
internal drain start/finish commands. Owned submissions now require pinned options;
previously pinned invoices retain callbacks/signatures through config drift and draining.
Final admission rechecks request/amount/version. New reservations are blocked while draining;
finish requires every obligation durably accounted (no automatic failed/expired release).
Native scratch integration passed with a mocked provider POST/GET; payment policy/vault
suite and workspace typecheck passed. No live provider traffic or merchant migration.
This does NOT wire legacy handoff/native session creation or activate the provider.
Remaining: handoff integration/native amount derivation, legacy obligation reconciliation,
manual review/rotation acceptance, reliable event delivery, JWT/browser acceptance.

### Approved gateway reuse audit

Recorded the four-gateway merchant activation direction and inspected pinned source/registry
evidence in [PAYMENT-GATEWAY-REUSE-AUDIT.md](PAYMENT-GATEWAY-REUSE-AUDIT.md). Reuse installed
official Stripe; evaluate official Moyasar v2 source before extending the local adapter.
Moyasar's advertised npm package returned 404, but official source exists and already
underlies the local transport. iyzico community candidate has package/peer-version and
webhook trust gaps; not approved unchanged. NOWPayments SDK is not a Medusa adapter.
Next bounded implementation is an official-Stripe native reference slice, then minimal
dashboard credential integration. No runtime/provider/migration changes in this audit.

### Merchant gateway setup UX and official-provider reuse checks

Added bilingual four-gateway setup guides to Payments, with provider links, explicit
merchant account/domain/method responsibilities and developer integration responsibilities,
next steps and back navigation. Technical inventory is collapsed. Guide selection never
saves credentials or activates checkout; enable is explicitly unavailable.

Validation: guide SSR tests 4/4, payment regression 101/101 (including 8 new installed
official-Stripe SDK contract tests), workspace typecheck and dashboard build pass.
Pinned official Moyasar provider compiles against our installed Medusa 2.23.2 in ignored
scratch storage; not yet registered or sandbox-accepted. No provider calls, migrations,
credential writes or activation. All-four-gateways completion is NOT achieved; native
checkout wiring, runtime credential integration and per-gateway acceptance remain.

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


### iyzico Refund V2 checkpoint

Implemented the official payment-level Refund V2 API contract with bounded, signed
requests and strict success/identity/amount/currency verification. The first refund
(full or partial) uses a durable native-request reservation; only the same completed
request can replay, without another provider write. Different keys/amounts,
concurrency and uncertain outcomes fail closed. Further refunds/cancellation,
hosted shopper handoff/callback and merchant activation remain incomplete.

Verification: 145 payment/related tests; disposable native cart/order/auto-capture/
partial-refund/replay workflow suite with provider transport stubbed; typecheck.
No real gateway requests, merchant data migrations or activation. Source ledger
inventory is now 23 migrations, all acceptance here limited to scratch databases.


### Milestone reached — iyzico shopper-to-native-order test reference

Implemented bilingual required-buyer-details checkout, owner-bound new carts,
server-only sandbox handoff, fixed bounded callback/return, fresh verified
settlement and native order/receipt replay. Added explicit sandbox registration,
configuration/secret separation and a manual isolated-staging owner-guard installer.
Cart HTTP mutations and relevant admin writes share a durable write slot; uncertain
initialization remains blocked for reconciliation, not retried or replaced.

Acceptance: 150 payment/related tests; actual disposable native workflows and
loopback owned HTTP requests with signed synthetic API responses; isolated Chromium
Next fixture importing the real components/server actions/callback; repository
typecheck and storefront production build. Real provider requests, merchant/demo
migrations, parked preview debugging and live activation were not performed.
See [NATIVE-IYZICO-CHECKOUT.md](NATIVE-IYZICO-CHECKOUT.md). Overall project estimate
is now ~53% on the explicitly subjective whole-roadmap baseline, not release ready.
