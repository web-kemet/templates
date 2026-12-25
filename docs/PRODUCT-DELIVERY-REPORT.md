# Product delivery report and master checklist

Latest local security, install and source-export evidence: [predeployment checkpoint](PREDEPLOYMENT-CHECKPOINT.md). This does not close live/fiscal/target gates.

Review date: **2026-12-09**. Implementation checkpoint: **`b3199ae`**.
Planning-score reassessment baseline: **`aef21f0`** (score unchanged).
Scope: the agreed independent, self-hosted merchant product. This is the **single
current product-delivery ledger**. Earlier milestones are evidence, not competing
completion percentages or current deployment instructions.

## Current checkpoint — overall implementation and delivery reassessment

**Approximately 64% toward complete product handover; not production-ready.**
The unchanged-weight planning model now gives **63.5/100**, rounded to about 64%,
with an indicative **58–68% planning range**. The previous 60.7/~61% checkpoint is
superseded. This credits completed product behavior that the old factors understated;
it is not progress awarded for documentation, commits or test counts. It does not
mean 64% of measured engineering hours or 64% launch safety.

- **Source:** current through `b3199ae`, including the earlier content/preview,
  policy/import/export/tax/notification work plus dependency compatibility and
  Blog, content/media, customer and order-screen recovery corrections. Source
  delivery is not deployed acceptance; the latest bounded evidence is below.
- **Local connected evidence:** actual native backend/database and production
  frontends exercise customer/merchant post-purchase return/inspection/refund/status
  and lifecycle notices. Original payment/capture/shipment is fixture-prepared;
  external provider/Brevo HTTP is synthetic. This is not a browser-entered purchase.
- **Target evidence recorded previously:** application images, isolated PostgreSQL/
  Redis, native migrations/provisioning/merchant creation and CloudPanel staging
  sites/TLS/loopback application health were reported. This reassessment does not
  recheck the host. The last recorded running application is **e370e9a**; newer
  source is **not deployed**. Do not assume a Git push updates the VPS.
- **Standing boundary:** no redeployment or staging data changes until the agreed
  local corrections and post-staging plan are ready. No database reset/reseed,
  credential requests or new paid services. Additional staging spend remains $0.
- **Still unaccepted:** real provider sandbox purchases/refunds/webhooks, actual
  email inbox/event delivery, full connected target journeys, media/worker durability,
  backup/restore/upgrade/security/load, second install and applicable legal invoices.

## Latest local closeout and next steps

The latest completed slice is **order-screen recovery (`b3199ae`)**. It follows
customer-editor recovery (`0330aeb`) and content/media recovery (`b21f1a3`). These
improve existing functionality rather than introduce replacement subsystems.

- **Content/media:** bounded retained text/descriptions, conflict and uncertain-save
  guidance, optional-picker outage tolerance, read retries and image reselection.
- **Customers:** rejected/uncertain profile/address edits retain submitted text;
  duplicate-address warnings, country names, read retries and visible native-form
  deletion errors. Customer email changes remain prohibited.
- **Orders/shipping/returns/refunds:** read retries, focused conservative outcomes,
  pending controls, explicit restock feedback, bounded quantity/inspection
  preflight and native-form origin/privacy protections. Return, restock and refund
  remain separate; native paid discount/tax allocations and explicit shipping
  reimbursement are unchanged.
- **Latest verification:** dashboard typecheck, all three production builds,
  **78 regression tests** and the expanded **41-route production dashboard browser
  fixture** passed. The browser admin transport is synthetic. Native regressions
  include disposable PostgreSQL review intake, not a fresh full connected checkout/
  return run. See [order-screen evidence](ORDER-SCREEN-RECOVERY.md) for exact bounds.

### Merchant HTTP boundary follow-up — local only

[Security review and evidence](LOCAL-HTTP-ISOLATION-REVIEW.md): bounded streaming
login admission, duplicate-field refusal, strict policy-upload Origin checks,
expected spreadsheet download MIME checks/cancellation, shared private-response
headers and authenticated admin redirect refusal. Dashboard typecheck, three
production builds, 72/72 combined regressions (including 11 HTTP tests) and all
three updated browser fixtures pass. Browser upstream/auth remains synthetic;
this does not resolve the original VPS download defect. Configured public Origin
or verified trusted-edge header replacement is required. Broader backend ownership,
session/proxy, webhook and resource-budget review remains open; **F01/F04 and
63.5/100 are unchanged**. No deployment, provider or connector changes.

### Next execution order

1. **Broader local security/privacy/HTTP-isolation review.** Inspect authentication
   and single-merchant authorization, customer ownership/privacy, session/cookie/
   origin/cache boundaries, credential handling, uploads/downloads/exports,
   webhook admission and request limits. Fix established issues and add focused
   regressions. The last recorded zero-finding production dependency audit does
   not close application-security gate **F01**.
2. **Prepare the release and rollback candidate locally.** Pin the exact source,
   supported features/markets/providers and known exclusions; reconcile the
   existing install/upgrade documents; define data-preserving migration eligibility,
   backup/restore prerequisites, worker stop/start order, rollback checkpoints,
   failure stop conditions and operator/merchant click checks. No reset/reseed or
   arbitrary payment-history upgrade is assumed safe.
3. **Present the target-verification plan before requesting redeployment.** It
   must preserve unrelated VPS sites/services, require a restorable snapshot and
   keep additional staging spend at **$0**. No redeployment, host changes or staging
   data mutation is authorized by this report.
4. **After separate authorization, execute target/provider acceptance.** Recheck
   the deployed CSV/template download defect; actual Docker/HTTPS/media/Redis/
   worker behavior; connected checkout, shipping, return/refund and reporting
   reconciliation; sandbox webhooks and real inbox delivery; restore/restart,
   off-host recovery and measured capacity. Request provider setup only when
   needed for its real test, never secrets in chat. Live payments require separate
   approval; fiscal/legal obligations remain explicit external-review gates.

**Agent connector:** held unchanged at its current stage until the other work is
finished. No connector expansion or client onboarding is part of the immediate
steps above. **F01/F04 and the 63.5/100 planning score remain open/unchanged.**

The following local increments retain their own evidence boundaries; older test
counts are historical results, not additional completion credit.

**Subsequent local readiness increment:** the existing conventional test-checkout/
order paths now have an optional disabled-by-default CloudPanel overlay, strict
operator preflight, atomic **fresh-only** safeguard installation and read-only
installation checking before startup. Backend build, package checks, actual native
migration/install rollback/refusal checks and the normal native workflow regression
pass. A separate payment-off/unpaid-cart preservation upgrade and encrypted manual Moyasar test-webhook onboarding now also pass bounded local native/component checks. Arbitrary order/payment-history upgrades remain unsupported; actual Docker/edge/provider acceptance remains open. See [staging package](CONVENTIONAL-CHECKOUT-STAGING-PACKAGE.md). No deployment
or source release gate changed; the overall planning score remains about 64%.

**Additional local closeout evidence (not a score increase):**

- Backend and dashboard production builds pass.
- Six package/policy/CLI checks pass, including independent webhook gates, unique bounded body parsers and explicit upgrade confirmations.
- Actual disposable migrated native PostgreSQL checks pass for fresh guard installation, unpaid-cart/customer/catalog/nonzero-stock/store preservation, blocked payment history, late failure rollback and reinstall refusal.
- Moyasar challenge intake/replay/expiry/rotation/retention and unauthorized route refusal pass against the native schema; Chromium tests of the actual EN/AR/TR component pass with a synthetic action. No connected session/provider verification is claimed.
- Full native checkout regression and ten existing merchant-email/monitoring tests pass; provider transport remains synthetic where documented.
- No target changes. Actual Compose resolver/build/runtime remains blocked by this sandbox's missing Docker/Compose; target snapshot/restore/baseline and connected acceptance are still required. See [rollout plan](CONVENTIONAL-CHECKOUT-UPGRADE.md) and [Moyasar operator/merchant checkpoints](MOYASAR-WEBHOOK-ONBOARDING.md).

**Local restore follow-up:** a real cold disposable PostgreSQL/media/private-keyring backup and independent restoration now passes, including corruption refusal, original scratch-source deletion, migration rerun, preservation upgrade and database restart. Exact nonzero-stock/business/encrypted-draft snapshots survive. This is not target/off-host recovery, live Redis/scheduler restart or in-flight money/email replay acceptance; F02 remains open and the 63.5-point planning model is unchanged. See [local restore scope](LOCAL-RESTORE-REHEARSAL.md).

**Merchant UI follow-up:** [setup/shared-navigation polish](MERCHANT-SETUP-POLISH.md) is locally complete: discoverable setup, localized refresh and failure recovery, strict configuration-evidence states, brand-read outage fallback without bypassing auth, scrollable short-screen sidebar and semantic mobile destination links. Dashboard production build, shared UI typecheck and the existing 40-route production browser suite pass (synthetic admin adapter). This is not whole-product UI acceptance; F04 and the overall 63.5-point score remain unchanged.

**Product/customer list follow-up:** [list recovery and localization polish](MERCHANT-LIST-POLISH.md) now passes locally: distinct empty/filter/page/read-error states, actionable reset/retry, filter-preserving pagination, localized ranges, keyboard table access and separate Turkish product-title display. Production build and the existing 40-route browser suite with added EN/AR/TR/no-JavaScript list cases pass using a synthetic admin adapter. No backend mutation, email-change permission, target rollout or whole-product F04 sign-off; the planning score remains unchanged.

**Product editor follow-up:** [save recovery and feedback](PRODUCT-EDITOR-RECOVERY.md) now passes locally: bounded in-place input preservation, linked field errors, image reselection/size refusal, pending controls, rejected versus unconfirmed outcomes, stale-success cleanup and corrected same-origin no-JavaScript product posts. Production build, 17 focused/regression tests and the existing 40-route browser suite with added EN/AR/TR create/edit/reopen/publish/withdraw cases pass; native transport is synthetic. This is not durable idempotency, native connected media/auth acceptance or a whole-product sign-off. No staging/score change.

**Discounts recovery follow-up:** [read recovery and native form access](DISCOUNT-RECOVERY.md) passes local typecheck/build, 20 regression tests and the full production fixture browser suite with added EN/AR/TR discounts empty/page/failure/retry/mobile/axe and no-JavaScript rejected-submission checks. Existing native promotion writes are unchanged; failed-save field retention was subsequently delivered, while C01 connected staging cart/schedule acceptance remains open. No deployment, backlog or score change.

**Earlier local batch (now followed by the recovery slices above):** discount failed-save retention is implemented with focused action/browser coverage. [AI connections](AI-CONNECTIONS-PROPOSAL.md) remains a disabled-by-default scoped catalog/proposal API and local MCP connector, not full autonomous management; it is on hold. [Dependency remediation](LOCAL-SECURITY-DEPENDENCIES.md) records the resolved tar/scheduler compatibility findings and the last zero-finding production dependency audit. [Local execution ledger](LOCAL-COMPLETION-WORKPLAN.md) tracks the remaining security/privacy/HTTP review and release planning. F01/F04 and connected acceptance remain open; no deployment or score increase.

**Dependency compatibility follow-up:** [remediation details](LOCAL-SECURITY-DEPENDENCIES.md) now records zero known production-dependency audit findings, scoped upgrades and maintained tar/scheduler API patches, with frozen installation, backend/dashboard/storefront builds and 25 functional regression checks passing. This supersedes the earlier 21-high/6-moderate audit snapshot, not F01 security acceptance. Actual Docker/target worker/replay gates remain open. The agent connector remains on hold without feature changes; no deployment/score change.

**Blog recovery follow-up:** [bounded save and list recovery](BLOG-SAVE-RECOVERY.md) preserves the native Blog implementation and revision/publication guards while adding bounded retained fields, conflict/unconfirmed guidance, linked validation/focus, native no-JavaScript posts and list/detail retry. Dashboard typecheck/build, 26 focused regressions and the expanded 41-route production fixture browser checks pass. Subsequent content/media and customer/order recovery slices are recorded below; broader security/release work, F01/F04 and connected acceptance remain open. Agent work is on hold; no deployment or score change.

**Content/media recovery follow-up:** [bounded recovery and evidence](CONTENT-MEDIA-RECOVERY.md) now passes dashboard typecheck, all three sequential production builds, 32 action/native-route/dependency regression checks and the expanded 41-route production browser fixture. Content/media conflict/unconfirmed state, localized read retry, optional-picker outage, image reselection and native no-JavaScript media recovery are covered. Native services/transport are synthetic except the real image optimizer; this is not deployed storage or whole-journey acceptance. Customer/order recovery subsequently passed as recorded below; broader security/release reviews remain. No staging/score change; agent connector held unchanged.

**Customer editor recovery follow-up:** [submitted-form recovery](CUSTOMER-EDITOR-RECOVERY.md) fixes discarded profile/address input, distinguishes conflicts and uncertain writes, warns against unchecked duplicate address creation, adds country names and read retries, and keeps rejected deletion feedback visible without JavaScript. Email/account permissions and native workflows remain unchanged. Dashboard typecheck, all three production builds, 44 focused/regression tests, the focused customer production browser fixture and the full dashboard production fixture pass. Browser transport and native route dependencies are synthetic where documented; no native customer PostgreSQL workflow/deployment acceptance is claimed. Order-screen recovery subsequently passed as recorded below; broader security and release reviews remain open. Agent connector stays on hold; no staging/spend/score change.

**Order screen recovery follow-up:** [review and evidence](ORDER-SCREEN-RECOVERY.md) covers existing order/shipping/review/return/restock/refund controls: actionable read retry, focused conservative outcomes, pending fieldsets, explicit restock feedback, bounded native-compatible quantity/inspection preflight and same-origin private native forms. Lost-response browser fixtures commit delivery/shipment/restock/refund state before failing the response; the UI reads current history without replay and uses status-only refund reconciliation. Dashboard typecheck, 3/3 production builds, 78 regression tests and the expanded 41-route production dashboard browser fixture pass. Browser transport is synthetic; the native regressions include disposable PostgreSQL review intake, not a rerun of the full connected checkout/return fixture. Broader security/privacy/HTTP review and release/rollback planning remain next. F01/F04, provider/target acceptance and 63.5/100 are unchanged; no staging/spend or agent-connector changes.

## 1. Executive assessment

**A substantial integrated commerce application exists. A turnkey,
production-approved product does not yet exist.** The remaining work mixes concrete
implementation gaps, installation engineering, external acceptance and unresolved
launch obligations. It is not a checkout rewrite, nor merely “add credentials and test”.

### What has actually been delivered

| Area                               | Current implemented behavior                                                                                                                                                                                                              | What this does not establish                                                                                                                   |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Storefront and merchant experience | EN/AR storefront; EN/AR/TR merchant UI; native browsing/cart, address/shipping/tax review, catalog/category/collection/media and Blog management                                                                                          | Complete final responsive/RTL/accessibility acceptance or browser-entered deployed paid purchase                                               |
| Merchant content editing           | Nine section anatomy guides, contextual controls/media selection, actual private unsaved storefront preview, explicit Save/Publish; safe exact-match historical starter-copy review                                                       | Automatic rewriting of merchant text, continuous keystroke-live editing or target-host acceptance                                              |
| Policies and presentation          | Reviewed TXT/text-PDF/DOCX extraction; neutral production copy; decorative footer illustration removed; upstream names removed from ordinary UI, legally required attribution retained behind Licenses                                    | OCR/legacy DOC support, legal policy approval or removal of required licenses/internal dependencies                                            |
| Import/export and tax              | Store-currency CSV/XLSX **templates**, bounded preview/confirmed create-only draft import, native price/stock integration, separate product CSV report; reviewed market tax defaults/reference suggestions and native calculations        | Export-to-import restoration, atomic bulk/tax writes, universal legal rates or resolution of the reported VPS CSV defect                       |
| Customers and orders               | Registration interruption recovery, verification/reset/password changes, durable session/abuse guards, owned saved addresses/order details and customer return intake; shared customer/merchant post-purchase browser journey             | Customer email changes (intentionally prohibited), unrestricted return eligibility or real inbox/edge acceptance                               |
| Shipping/returns/refunds           | Single-point selected/partial dispatch, independent return/inspection/restock/refund, original paid tax/discount allocations, explicit shipping reimbursement, deterministic fractional budgets, original-account money/recovery controls | Universal edited-order support, unlimited regional repetitions, actual bank settlement or provider approval                                    |
| Payments                           | Existing native Stripe/iyzico/Moyasar test start/return/completion paths, credential drafts/vault and merchant test selection; gated crypto groundwork                                                                                    | Actual Compose/runtime acceptance, connected Moyasar onboarding, live admission, approved wallets or actual-provider acceptance                |
| Discounts and reporting            | Simple percentage/code offers plus scheduling; bounded per-currency accounting/movement analytics, CSV/XLSX and private jobs                                                                                                              | Advanced promotions, unrestricted sales/profit/fiscal analytics, target reconciliation/load/worker recovery                                    |
| Notifications                      | Confidential auth senders, durable order/lifecycle notices and uncertain-send safeguards; authenticated Brevo event intake, sticky recipient suppression, guarded sends and EN/AR/TR monitoring/retention                                 | Inbox delivery, actual provider webhook rollout, automated unblock/retry, external alerting or a guarantee that an inactive webhook is healthy |
| Installation and operations        | Versioned Compose/CloudPanel candidates, protected offline single-merchant bootstrap, native non-demo provisioning, persistent local-media option and bounded image optimization                                                          | Completed clean install/upgrade/restore/capacity acceptance, second client install or current handover archive                                 |

### Evidence anchors and recent completed slices

| Change                                                           | Source checkpoint               | Evidence/contract                                                                                                                                                             |
| ---------------------------------------------------------------- | ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Shared native customer/merchant post-purchase journey            | `860562e`                       | [Order-to-refund integration](ORDER-TO-REFUND-INTEGRATION.md); real native auth/routes, fixture-prepared payment/shipment, synthetic external HTTP                            |
| Persistent local media and optimizer                             | `e370e9a`                       | [Local media staging](LOCAL-MEDIA-STAGING.md); last recorded staging application baseline, not acceptance of all later changes                                                |
| CSV templates, product report and native download path           | `e6b3e48`, `d1f0a02`, `8c45653` | [CSV audit](CSV-IMPORT-EXPORT-AUDIT.md), [catalog export](PRODUCT-CATALOG-EXPORT.md); deployed download defect remains open                                                   |
| Reviewed tax setup/calculation and private policy extraction     | `ea03033`, `d8604ed`            | [Tax audit](MARKET-TAX-SETUP-AUDIT.md), [document import](POLICY-DOCUMENT-IMPORT.md); local/native/browser evidence, not target/legal acceptance                              |
| Merchant-friendly shipping and actual unsaved storefront preview | `7587e70`, `0d1b95d`            | [Merchant feedback](MERCHANT-UX-STAGING-FEEDBACK.md), [preview contract](CONTENT-DRAFT-PREVIEW.md); production local fixtures and native preview checks                       |
| Safe starter-copy review and ordinary-UI branding cleanup        | `50ec4b0`, `abfa43fa2`          | [Starter-copy contract](CONTENT-STARTER-COPY.md), [third-party notices](../THIRD_PARTY_NOTICES.md); existing merchant text not migrated                                       |
| Bounce/suppression monitoring                                    | `aef21f0`                       | [Delivery monitoring](EMAIL-DELIVERY-MONITORING.md); backend build, dashboard typecheck, 25 focused/regression checks with isolated PostgreSQL and synthetic HTTP/UI adapters |

No whole-stack release gate or VPS/provider/inbox acceptance was rerun for this
document-only reassessment. Recorded successful checks are attributed to their
original slices, not represented as fresh global acceptance. The earlier informal
~73% estimate remains superseded; source capability alone is not complete handover.

## 2. What the final product is

A reusable, versioned software release that you can deploy for a client, with a working storefront and custom merchant dashboard. Each client gets an independent installation, database, media and credentials—not a shared multi-tenant merchant/payment account.

- Medusa v2 is the commerce authority; Next.js storefront/dashboard share packages in a pnpm/Turborepo repository.
- One merchant account and one shipping point. Authentication/recovery/access controls remain required; staff hierarchies and multi-warehouse features are out of scope.
- Merchant UI: EN/AR/TR. Storefront: EN/AR, including RTL and responsive behavior.
- Protected first-run account creation/claim and store setup; no public administrator registration or demo passwords.
- Optional third-party integrations clearly distinguish unconfigured, configured, verified and enabled. Missing payment/email credentials must not be disguised as working integrations.
- Merchant-owned payment accounts; required current focus includes Stripe, iyzico, Moyasar, NOWPayments and eligible gateway-supported Apple Pay/wallets. No locally hosted crypto infrastructure.
- Versioned deployable folder/archive, documented install/upgrade, secure configuration, persistence, backups, recovery and merchant/operator instructions.
- Earlier requirements for other named gateways, fiscal/ZATCA functionality and exact market coverage remain unresolved obligations where not superseded. They must be explicitly implemented or excluded by agreement; they are not silently marked done or removed here.

## 3. What all the Markdown files should represent

Documentation must describe the product—not manufacture progress. A document, test script or design proposal is not itself proof that the feature works on deployment.

| Document class                                                                           | Purpose                                                                                                    | Authority / maintenance rule                                                                                 |
| ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| This report                                                                              | Current scope, completion model, checklist, effort and blockers                                            | Single current delivery ledger; update when scope/code/evidence changes                                      |
| `CURRENT-CHECKLIST.md`, `PROJECT-STATUS.md`                                              | Short entry points                                                                                         | Point here; do not maintain independent percentages or stale feature claims                                  |
| `REQUIREMENTS-AND-ROADMAP.md`                                                            | Requirement IDs and acceptance obligations                                                                 | Records what was requested, including unresolved scope; not evidence of implementation                       |
| `ARCHITECTURE.md`                                                                        | System boundaries, ownership and design decisions                                                          | Separate durable decisions from dated milestone history; later approved corrections override historical text |
| Feature documents, e.g. `REGIONAL-PARTIAL-REFUNDS.md`                                    | Supported behavior, native data contracts, limitations, migrations, code paths and verification provenance | Specify exactly what a slice does; label native/synthetic/actual-provider/deployed evidence separately       |
| `DEPLOYMENT.md`, `DOCKER-STAGING.md`, `FRESH-INSTALLATION.md`, `OPERATOR-ENVIRONMENT.md` | Operator runbooks and safe setup                                                                           | Must match runnable commands; candidate procedures remain labelled unverified until exercised                |
| `STAGING-LAUNCH.md`                                                                      | Deployment-specific implementation/connection/verification tracking                                        | Supporting release gate, not another overall feature score                                                   |
| Acceptance documents                                                                     | What was actually checked, against which dependencies and with what result                                 | A local pass never means actual-provider/deployed acceptance                                                 |
| `docs/archive/`, dated milestone/incident records                                        | Traceability and lessons                                                                                   | Historical evidence, not current instructions or new requirements                                            |
| Licenses/notices                                                                         | Provenance and redistribution obligations                                                                  | Preserve required attribution and license terms in delivery                                                  |
| Package/module READMEs                                                                   | Local interfaces and maintenance instructions                                                              | Consistent with system requirements and current implementation                                               |

The documentation count is not a completion metric. Historical feature documents still contain milestone-relative statements. This report reconciles current delivery status and the evidence anchors above; it does **not** claim every sentence in every historical document has been re-audited.

Every maintained feature document should state: purpose; implementation paths; supported/unsupported behavior; prerequisites; verification actually performed; unresolved work; last relevant revision. Legacy references to “staff” must not be interpreted as approval to build a role hierarchy.

## 4. Status and effort vocabulary

- **Implemented locally:** executable code exists, with the stated local evidence. Not necessarily a complete feature or deployed acceptance.
- **Partial:** working functionality exists, but required behavior is missing.
- **Open:** required implementation or acceptance has not been delivered.
- **Connected:** real target dependencies configured/reachable; not implied by a mock or env example.
- **Deployment accepted:** actual target-host UI/API journey verified with the required dependencies and recorded evidence.

Effort below means **remaining engineering effort**, including integration and focused verification—not elapsed calendar time or a quoted delivery commitment:

| Label    | Approximate active engineering time                        | Meaning                                                       |
| -------- | ---------------------------------------------------------- | ------------------------------------------------------------- |
| S        | Up to 2 engineer-days                                      | Bounded configuration/UI or verification work                 |
| M        | 3–5 engineer-days                                          | A coherent workflow or integration task                       |
| L        | 6–10 engineer-days                                         | Several connected paths, failure handling and acceptance      |
| XL       | 11–20 engineer-days                                        | Cross-cutting implementation/integration                      |
| XXL      | More than 20 engineer-days, or not responsibly bounded yet | Large regulatory or provider-dependent work                   |
| External | Waiting/access/approval time, additional to engineering    | Provider eligibility, DNS, account approval, qualified review |

These are preliminary sizing bands, not estimates from a complete code audit. Do not add all row ranges: parent rows/subtasks overlap, and integration findings can change sizes. No aggregate completion date is justified yet.

## 5. Built functionality: checked implementation checklist

**A checked box below means the named implementation exists, NOT that its entire area is production-ready.** Remaining work follows in section 6.

### Platform, presentation and content

- [x] Three-application monorepo: Medusa backend, Next.js storefront and custom dashboard; shared UI/localization/reporting packages.
- [x] Furni-derived storefront and InApp-derived merchant layout using the shared styling stack.
- [x] EN/AR storefront and EN/AR/TR merchant UI; RTL, merchant locale negotiation/preferences and localized merchant-auth email routing.
- [x] Branding/settings, storefront content/navigation, product imagery/media-management; creation-image upload, merchant country pickers and production-appropriate default copy.
- [x] Actual private rendered unsaved content preview, section-specific anatomy guidance, safe per-field starter-copy review and neutral ordinary-UI branding with required licenses retained.
- [x] Reviewed TXT/text-PDF/DOCX policy extraction without implicit Save/Publish; scanned PDF/OCR and legacy DOC unsupported.
- [x] Blog CMS/editor/publication implementation with native and browser evidence.

### Commerce and merchant controls

- [x] Native product draft creation/edit/publication/removal; variants/options/prices and inventory-management slices.
- [x] Collection/category hierarchy, visibility and product assignment management.
- [x] Secure bounded bulk product import: store-currency CSV/XLSX templates, preview, explicit confirmation, create-only drafts; Turkish supplier text is not fabricated translation. Separate bounded native product CSV report implemented; not reimport/backup.
- [x] Guided single-country market-tax setup with explicit review, saved zero preservation, native calculation/refund evidence and unsupported advanced-configuration refusal; not tax/legal certification.
- [x] Live native catalog browsing, variant selection, cart and address/shipping/checkout groundwork.
- [x] Customer registration/sign-in, profile and scoped saved-address/order-history functionality. Address-book country choices now follow the configured default market; owned saved-address checkout is locally/native-browser verified; full paid purchase/deployment acceptance remains open.
- [x] Merchant customer directory, profile and saved-address editing.
- [x] Basic native promotions: order-wide percentage, manual-code/automatic, draft/edit/activate/deactivate and optional start/expiration scheduling.
- [x] Date/timezone-aware order-accounting and capture/refund movement exports; private bounded background downloads. Direct limit 5,000 records; background limit 20,000 records / 8 MiB.
- [x] Bounded merchant analytics finalized locally: exact per-currency accounting/payment summaries, order/event counts, translated statuses, local-day breakdowns and access to all daily rows. Relative presets pin the same calendar dates across independent snapshots, including midnight boundaries. Implemented at `5bde9f4`; [scope and closeout](MERCHANT-ANALYTICS.md). Deployment/load acceptance remains C03, not a missing analytics implementation.

### Orders, integrations and delivery groundwork

- [x] Guarded shipping, selected-item partial fulfillment and delivery confirmation for supported order/payment admission paths.
- [x] Review intake with withdrawal/escalation; these do not resolve uncertain money commands.
- [x] Physical return recording, inspection and explicit native restocking independent of refunds.
- [x] Supported full refunds/cancellations; inspected-unit partial refund execution for Stripe, iyzico and Moyasar in bounded test scope.
- [x] Original gateway/account binding, durable financial reservations, command receipts and native accounting/reconciliation paths.
- [x] Merchant credential vault/drafts and selected test checkout adapters; native reference paths and gated NOWPayments groundwork.
- [x] Brevo/optional SendGrid abstraction; customer/merchant auth messages, durable order/lifecycle notices and uncertain-send controls.
- [x] Authenticated Brevo delivery events, persistent bounce/complaint/unsubscribe suppression, auth/order/lifecycle send checks, localized merchant monitoring and event retention; disabled by default, actual webhook acceptance pending.
- [x] Shared native-backend paid post-purchase customer/merchant return/inspection/refund browser journey; original payment/shipment fixture-prepared, external HTTP synthetic.
- [x] Full-stack Docker/Compose candidate: apps, PostgreSQL, Redis, Caddy; shared backend server/worker configuration.
- [x] Operator env example and ownership guide; non-demo native fresh-install provisioning and fresh migration/link synchronization commands.

**Major boundaries:** refunds now support bounded exact native tax/discount allocations and once-only original shipping; mismatched grand totals/edited orders remain restricted; iyzico and the base Moyasar installation allow one command; optional explicitly installed Moyasar sequencing is locally verified. Receipt-less uncertain outcomes remain reserved/review. Tests do not establish live payment safety. Reports are accounting/movement datasets, not complete sales analytics or legal invoices.

**Email monitoring local completion:** authenticated bounded Brevo event intake, PostgreSQL deduplication/sticky suppression, shared auth/order/lifecycle send refusal, EN/AR/TR merchant activity and 90-day event retention are implemented. Backend build, dashboard typecheck and 25 local checks pass (isolated PostgreSQL and synthetic transport/UI adapters). See [Email delivery monitoring](EMAIL-DELIVERY-MONITORING.md) for rollout, privacy and recovery. Disabled by default; no provider/staging changes.

## 6. Remaining product and launch checklist

**Backlog interpretation:** Open rows include implementation **or** target acceptance; they are not a count of unbuilt features. B01/B03/C01/E02/E03 are predominantly connected/rollout acceptance for existing bounded behavior. D01/D02 and applicable G01 still contain concrete missing engineering. Effort bands are inherited preliminary planning bands, not newly audited estimates of remaining days.

**Backlog reconciliation:** [Implementation reconciliation](IMPLEMENTATION-RECONCILIATION.md) separates existing features, actual code/packaging gaps and external acceptance. Do not schedule a duplicate checkout or notification subsystem. Fresh-only packaging of existing conventional test checkout/order paths is now implemented locally; actual Docker/runtime acceptance, target upgrade assessment and connected provider onboarding remain. Payment-off/unpaid-cart preservation and manual Moyasar challenge onboarding are now implemented locally; arbitrary paid-history upgrades are not supported. No duplicate package or checkout should be scheduled.

**Open boxes remain open until their named acceptance is complete.** Completed implementation items stay checked for traceability; connected/deployment gates remain separate. “Existing” means code exists, not that the task is merely adding credentials.

| ID  | Remaining deliverable / acceptance                                                                                                                  | Current state                                                                                                                                                                                                                                                                                                                         | Effort                                   | Dependencies                                                                    |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- | ------------------------------------------------------------------------------- |
| A01 | [ ] Build and run all matching Docker images; validate Compose and Caddy on a clean host                                                            | All three images built on target; backend/dashboard health and isolated data services confirmed; full release/HTTPS functional smoke acceptance remains                                                                                                                                                                               | M                                        | Docker-capable target/build host                                                |
| A02 | [ ] Verify chosen persistent media (local VPS or opt-in S3), Redis and scheduled workers together                                                   | Configuration/code existing; target integration unverified                                                                                                                                                                                                                                                                            | M–L                                      | A01, chosen storage/Redis                                                       |
| A03 | [ ] Accept protected offline first-merchant creation and authenticated setup; verify actual inbox flow                                              | Native provisioning and first merchant creation succeeded on target; merchant email configuration valid; real verification inbox/UI acceptance pending                                                                                                                                                                                | L                                        | A01; no public admin shortcut                                                   |
| A04 | [ ] Complete clean-install market/currency/tax/shipping setup and useful empty-store/error states                                                   | Guided tax setup, localized country/shipping controls, creation media, content guidance/preview and policy extraction implemented locally; target acceptance and reported CSV failure remain                                                                                                                                          | M–L                                      | A03, actual install                                                             |
| A05 | [ ] Verify a second independently branded installation with no source fork/shared merchant data                                                     | Requirement open                                                                                                                                                                                                                                                                                                                      | M                                        | A01–A04                                                                         |
| B01 | [ ] Accept existing owned order details/status and shipment/return/refund visibility on the target                                                  | Implemented; shared native-backend paid post-purchase browser journey passed (fixture-prepared payment/shipment, synthetic provider/Brevo HTTP). Browser-entered purchase/shipment and deployed acceptance remain                                                                                                                     | L                                        | Real order paths; strict ownership                                              |
| B02 | [ ] Accept existing customer recovery/verification/password changes, registration recovery and shared abuse guards on the target (no email changes) | Customer reset/verification/fencing and registration interruption/replay implemented; shared backend quotas and signed-in password changes implemented; trusted edge/client-IP rollout and real inbox/HTTPS acceptance pending                                                                                                        | L                                        | Email integration; security review                                              |
| B03 | [ ] Accept existing synchronized customer/merchant return/refund journey on the target                                                              | Implemented; customer intake → merchant approval/inspection/partial refund → customer status passed on shared native backend. Deployment/provider acceptance and explicitly supported wider orders remain                                                                                                                             | L–XL                                     | B01; order/refund supported scope                                               |
| B04 | [ ] Reconcile required market/address/checkout behavior, saved-address use and populated purchase-to-history journeys                               | Market-aware address book and owned saved-address checkout locally implemented/native-browser checked; full purchase/history acceptance remains                                                                                                                                                                                       | M–L                                      | A04, B01, payment sandbox                                                       |
| C01 | [ ] Verify agreed simple percentage/code discounts plus start/expiration on connected staging carts                                                 | User narrowed scope to current percentages/codes plus scheduling; implemented/native tested; advanced offer types not required                                                                                                                                                                                                        | L–XL                                     | Exact launch subset must be traceable to requirements; native promotions engine |
| C02 | [x] Finalize bounded merchant reports/analytics and metric definitions (local implementation acceptance)                                            | Complete at `5bde9f4`: per-currency/day totals, localized statuses, all daily rows, CSV/XLSX and private jobs; 22 reporting tests plus native/browser checks pass                                                                                                                                                                     | Complete locally                         | Connected deployment/load acceptance tracked separately in C03                  |
| C03 | [ ] Accept reporting on target deployment with representative mixed orders/refunds/discounts, load and worker recovery                              | Local calculations/calendar/export/job checks pass; target-host reconciliation, throughput, restart/expiry and storage/backup checks remain                                                                                                                                                                                           | M–L                                      | A01/A02; actual database, workers and representative data                       |
| D01 | [ ] Connect and verify real Stripe, iyzico and Moyasar sandbox purchase/capture/refund/webhook journeys on deployment                               | Native and shared post-purchase browser evidence exists; external provider HTTP synthetic. Fresh-only opt-in overlay/atomic installer implemented; payment-off/unpaid-cart upgrade and manual encrypted Moyasar challenge onboarding pass local checks; actual Docker/runtime, target upgrade and provider/deployed acceptance remain | L–XL + External                          | Target HTTPS, sandbox accounts, callbacks; not just keys                        |
| D02 | [ ] Complete reviewed live-mode admission/configuration and merchant enable/disable experience for supported providers                              | Current bounded paths deliberately test-only                                                                                                                                                                                                                                                                                          | L–XL + External                          | D01; merchant approval/eligibility                                              |
| D03 | [ ] Handle required tax/discount/shipping refund allocations and operational recovery for unresolved outcomes                                       | Exact paid tax/discount components and explicit original shipping implemented/native-tested; mismatched totals/wider orders, regional repeat commands and connected recovery acceptance remain open                                                                                                                                   | L–XL                                     | Money/accounting review; provider evidence                                      |
| D04 | [ ] Assess/implement required repeated regional partial refunds without weakening command attribution                                               | Optional Moyasar sequencing locally verified; iyzico remains one-command/payment; actual-provider acceptance open                                                                                                                                                                                                                     | L + External                             | Provider capabilities; not assumed universally prohibited                       |
| D05 | [ ] Finish NOWPayments release integration and verify asset/network/market eligibility, quote/settlement exceptions and activation                  | Gated implementation; closed release gates and actual-provider acceptance pending                                                                                                                                                                                                                                                     | XL + External                            | Provider/account/legal eligibility; no local nodes                              |
| D06 | [ ] Verify eligible Apple Pay/wallet configuration and any remaining legacy named gateways                                                          | Account/domain-specific, not universally implemented or approved                                                                                                                                                                                                                                                                      | M–L per supported integration + External | Provider eligibility; explicit disposition of older gateway requirements        |
| E01 | [ ] Connect Brevo and demonstrate real verification/recovery inbox delivery                                                                         | Brevo key/sender/bridge configured privately and merchant configuration check passed; actual inbox verification/recovery acceptance pending                                                                                                                                                                                           | S–M + External                           | Sender/account, HTTPS, DNS                                                      |
| E02 | [ ] Accept existing lifecycle notices and deployment wiring, including shipment/returns/refunds                                                     | Lifecycle notices and independent Compose wiring implemented; actual provider and connected deployment acceptance pending                                                                                                                                                                                                             | M–L                                      | B01/B03, E01                                                                    |
| E03 | [ ] Activate and accept existing Brevo monitoring/suppression and operator recovery on the target                                                   | Local slice complete: authenticated Brevo events, durable sticky recipient suppression, guarded auth/order/lifecycle sends, EN/AR/TR Orders monitor and retention. Actual provider/HTTPS and operator rollout acceptance remain; see EMAIL-DELIVERY-MONITORING.md                                                                     | M + External                             | E01, operator monitoring                                                        |
| F01 | [ ] Whole-application security/dependency/privacy hardening and actual owner/customer HTTP isolation checks                                         | Local safeguards exist; no complete security acceptance                                                                                                                                                                                                                                                                               | L–XL                                     | Integrated stack; fixes may add scope                                           |
| F02 | [ ] Demonstrate backup/restore, upgrade without reseeding, restart without money/stock/email replay                                                 | Local same-binary cold DB/media/keyring restoration, preservation upgrade and database restart now pass on disposable fixtures; target/off-host/worker and in-flight replay acceptance remain open                                                                                                                                    | L                                        | Target storage, DB, keyring, providers                                          |
| F03 | [ ] Verify 2 CPU / 8 GB / 100 GB target capacity; logs, alerts and disk/worker health                                                               | Budgets configured; no capacity guarantee measured                                                                                                                                                                                                                                                                                    | M–L                                      | Actual representative deployment/load                                           |
| F04 | [ ] Complete responsive/RTL/accessibility/design and localized error-state acceptance across finished journeys                                      | Existing local coverage is substantial, not complete final UI acceptance                                                                                                                                                                                                                                                              | M–L                                      | Remaining feature UI, actual data                                               |
| F05 | [ ] Package current versioned application folder/archive and release notes; clean install, upgrade and client/operator handover                     | Repository exists; old standalone ZIP is stale                                                                                                                                                                                                                                                                                        | M                                        | A05, completed scope, release evidence                                          |
| G01 | [ ] Complete legally valid invoice/credit-note and ZATCA requirements where promised/applicable                                                     | Persistence scaffold only; no compliant issuance/signing/clearance                                                                                                                                                                                                                                                                    | XXL + External                           | Qualified jurisdiction-specific review, certificates, authority sandbox         |
| G02 | [ ] Resolve exact first-release exclusions, optional gateways/markets and compliance obligations explicitly                                         | Some old blueprint scope conflicts with later narrowing                                                                                                                                                                                                                                                                               | S–M + External                           | Preserve requirements until explicit disposition; do not silently omit          |

This is not a promise to add every possible e-commerce feature. In particular, D06/G02 require a bounded launch contract; C01 already uses the agreed simple percentage/code plus scheduling scope, not arbitrary expansion into a custom promotion engine or every historic gateway. The existing Medusa capabilities should be reused where appropriate.

## 7. Transparent progress model

Weights represent the importance/work of a **finished deliverable**, not file counts. Completion factors below are coarse engineering judgments based on current scope/evidence. They are not empirical measurements or independent security/provider certification.

| Area                                                    |  Weight | Estimated delivery completion | Weighted points |
| ------------------------------------------------------- | ------: | ----------------------------: | --------------: |
| Architecture/shared UI/localization foundations         |       8 |                           90% |             7.2 |
| Storefront/cart/checkout/customer shopping presentation |      10 |                           80% |             8.0 |
| Catalog/content/Blog/media/import/merchant controls     |      10 |                           80% |             8.0 |
| Customer account/lifecycle journeys                     |       8 |                           75% |             6.0 |
| Merchant order/shipping/returns/refunds                 |      10 |                           75% |             7.5 |
| Payments/wallet activation and provider correctness     |      12 |                           45% |             5.4 |
| Reports and analytics                                   |       6 |                           75% |             4.5 |
| Discounts                                               |       4 |                           75% |             3.0 |
| Notifications                                           |       5 |                           75% |            3.75 |
| Deployment and first-run onboarding                     |      10 |                           55% |             5.5 |
| Security/privacy                                        |       7 |                           45% |            3.15 |
| Upgrade/recovery/operations/release handover            |       5 |                           20% |             1.0 |
| Legal invoices/fiscal compliance obligations            |       5 |                           10% |             0.5 |
| **Total**                                               | **100** |      **63.5% planning index** |        **63.5** |

### Current reassessment — source baseline `aef21f0`

Weights and agreed scope are unchanged. Four factors previously understated
completed behavior. These corrections span several earlier slices; they are not
all new work performed during the latest email slice or this report update.

| Factor                            | Previous → current | Weighted change | Reason and remaining boundary                                                                                                                                                                                                                                                    |
| --------------------------------- | ------------------ | --------------: | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Catalog/content/merchant controls | 75% → 80%          |            +0.5 | Real unsaved storefront preview, PDF/DOCX policy review, currency-aware templates/catalog export, tax/shipping guidance and starter/branding cleanup resolve concrete source gaps. Only partial credit: old release and deployed CSV/content/media acceptance remain unresolved. |
| Customer lifecycle                | 65% → 75%          |            +0.8 | Existing password/abuse/recovery work and shared native customer/merchant return/refund/status browser evidence supersede old “unshipped-only” evidence. Actual inbox, trusted edge, browser-entered purchase and deployed acceptance remain.                                    |
| Merchant orders/returns/refunds   | 65% → 75%          |            +1.0 | Paid tax/discount/shipping/fractional allocations, original-account recovery, optional sequential Moyasar refunds and native/browser post-purchase integration are implemented. Real provider/deployment and supported-order/repetition constraints remain.                      |
| Notifications                     | 65% → 75%          |            +0.5 | Unified lifecycle delivery plus durable inbound events, suppression/send refusal, merchant monitoring and retention now exist. Actual sender/inbox/webhook, worker rollout and incident operation are not accepted.                                                              |

Arithmetic: **60.7 + 0.5 + 0.8 + 1.0 + 0.5 = 63.5**, reported as **about 64%**,
indicative planning range **58–68%**. This range is a judgment, not a statistical
confidence interval. No new hours estimate or completion date is inferred.

No increase is assigned to payment readiness, target deployment, security,
operations or compliance merely because adjacent local code/tests exist. The roughly
36% remaining index includes real missing engineering and integration/acceptance,
not just paperwork or keys. Unresolved compliance/provider scope may materially
change the estimate; obligations have not been silently dropped to raise the score.

### Historical reassessment after target-host staging and merchant feedback

Unchanged weights. Deployment/onboarding rises **35% → 55%** (+2.0 weighted
points) for actual image builds, isolated data services, migrations, provisioning,
merchant bootstrap, CloudPanel TLS and application health. It is not 100%: full
first-run UI, actual email/provider paths and handover acceptance are open.
Catalog/content/merchant controls is revised **85% → 75%** (−1.0 point) because
merchant testing exposed missing creation media, inaccessible controls, download
failure and incomplete visual/sample-content editing. At that checkpoint source corrections had not yet been credited. The current
reassessment above now grants partial source-delivery credit, not deployed acceptance.

Arithmetic: **59.7 + 2.0 − 1.0 = 60.7**, rounded to **about 61%**, planning range
**55–65%**. Other factors are unchanged. No external-provider or operational gate
is closed by this reassessment.

### Historical reassessment after customer/onboarding delivery

The table below describes the factors/evidence **at that older checkpoint**, not
current gaps. Later sections/contracts supersede milestone-relative pending claims.

The previous **about 50% / 53.4-point** checkpoint was held unchanged for too long.
Several area factors still described the code before the coordinated customer,
scheduling, notification and onboarding implementation. This reassessment credits
those delivered changes without changing weights or removing unresolved obligations.
It is not a claim that this browser-test turn alone delivered 6.3 points of new features.

| Area adjusted         | Previous → current | Evidence/reason; what prevents 100%                                                                                                                                                                                                               |
| --------------------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Shopping presentation | 70% → 80%          | Market-aware address book, owned saved-address checkout and restored real native EN/AR cart-transfer/account regression; full payment purchase/market/UI acceptance remains.                                                                      |
| Customer lifecycle    | 45% → 65%          | Verification/reset/fencing, interruption recovery, owned order detail, review-only return intake, populated native browser history/detail and isolation; shipment/return/refund UI, account changes, real email and shared abuse controls remain. |
| Discounts             | 35% → 75%          | Agreed simple percentage/code scope plus native start/expiration is implemented and locally exercised; advanced offer types are not required. Connected cart/concurrency/partial-write operational acceptance remains.                            |
| Notifications         | 50% → 65%          | Customer/merchant auth delivery, durable lifecycle attempts, activity and Compose wiring existed then; inbound monitoring and actual-provider acceptance were still pending at that historical checkpoint.                                        |
| Deployment/onboarding | 25% → 35%          | Native empty provisioning, protected offline first merchant and setup checklist verified locally; CloudPanel candidate added; Docker/Nginx/HTTPS/Redis/S3 and actual operator handoff acceptance remain.                                          |
| Security/privacy      | 40% → 45%          | Native-identity binding, reset fencing, conservative registration retry and actual owner/cross-customer browser checks; shared rate limits and complete deployment/security/privacy review remain.                                                |

Reports remain at 75%; payment correctness/live admission, operations and fiscal factors
are unchanged. No deployment/provider/compliance gate is checked merely to increase the
number. Arithmetic: previous 53.4 + 1.0 + 1.6 + 1.6 + 0.75 + 1.0 + 0.35 = **59.7**.

Historical headline at that checkpoint: **about 60% toward complete product handover**, not 59.7% precisely.
Planning range: **55–65%**. These are engineering planning judgments, not measured
hours or a release score. Rebaseline openly if scope changes; do not count deferred
obligations as complete.

There is still **no full-stack functional/production acceptance**. Authorized staging
is now running in part, as recorded at the current checkpoint above. The remaining
roughly 36% of the current planning index includes implementation and integration/provider/security/operations
acceptance; it is not just adding keys.

## 8. Verification provenance at this checkpoint

**This reassessment is documentation-only.** Repository history, current source
contracts and recorded local/target evidence were reconciled. No new provider,
mailbox, server, release gate, load test or deployment acceptance was executed.
The latest implementation checks belong to `aef21f0`: production backend build,
dashboard typecheck and 25 email/monitoring regressions passed. Other slices retain
their own evidence; successful historical tests are not a current all-tests pass.

The shared native-backend post-purchase browser milestone supersedes the earlier
unshipped/populated-order-only boundary below. See
[ORDER-TO-REFUND-INTEGRATION.md](ORDER-TO-REFUND-INTEGRATION.md). CSV template
native HTTP/download, tax/native refund, policy extraction, actual rendered preview
and starter review evidence are recorded in the section 1 contracts. External
HTTP is synthetic wherever stated. Actual inbox, deployed CSV and provider gates
remain open.

### Preserved milestone evidence (historical)

Earlier entries below describe their own execution boundary, not today's full
implementation status. “VPS paused”, old percentages and “not implemented” in these
milestones must not override the current checkpoint or the backlog in section 6.

### Populated customer order browser checkpoint

- Production storefront + disposable native Medusa/PostgreSQL: two native fixture orders
  tested in both EN/AR, history link → exact owned detail/totals, cross-customer history
  exclusion/detail rejection, anonymous redirect, no-JavaScript login/detail, three
  widths and automated accessibility passed.
- Unshipped, unenrolled fixture orders expose no return submission form. No claim of
  shipment/return/refund execution or successful payment: orders were created through
  native order service explicitly as test fixtures, with notifications disabled.
- Full existing customer account/cart regression also passed in the same run.
- Maintained script: `scripts/test-customer-order-browser.mjs`; private fixture file via
  `CUSTOMER_ORDER_TEST_FIXTURE`. Evidence: `.local/populated-customer-browser.log`.

### Latest reports/analytics checkpoint — `5bde9f4`

- `pnpm test:reports`: **22/22 passed at reporting closeout**, including exact decimal/currency aggregation,
  local calendar/DST boundaries, midnight date pinning, CSV/XLSX and private job bounds.
- Full disposable native Medusa schema/workflow suite passed after the reporting changes;
  covers real native accounting, analytics and owned background export lifecycle.
- Production dashboard browser suite passed with populated analytics, translated statuses,
  timezone display and disclosure of earlier daily rows, responsive/automated accessibility
  checks and EN/AR regressions. Admin responses are synthetic, not deployed acceptance.
- Backend build and whole-repository typecheck passed. Local evidence:
  `.local/reports-final-{build,tests,typecheck,native,browser}.log`.
- These focused checks do not constitute a rerun of the entire release gate, actual
  provider acceptance or target-host capacity/restart/backup acceptance.

### First-run onboarding implementation (local evidence)

- Private-file offline first merchant command added; refuses existing user/auth/invite
  records and repeat runs. No public claim endpoint, demo password or payment activation.
- Authenticated EN/AR/TR setup page links to existing brand, market/tax, shipping and
  catalog controls; states are derived from native settings and do not certify launch readiness.
- Actual fresh native migrations/provisioning, first merchant creation, repeat refusal,
  real HTTP login/setup and customer rejection passed. Whole-repo typecheck/backend build
  and private credential-file checks passed. Production dashboard browser checks also passed, including setup configuration/missing/unavailable states and responsive/accessibility coverage using the synthetic admin adapter. Local evidence: `.local/onboarding-*.log`.
- All-history analytics regression found by the actual HTTP rerun was fixed: absent
  optional dates are omitted rather than forwarded as undefined. Focused regression added.
- Docker, S3, Redis, target HTTPS and actual email/payment acceptance remain open. No
  overall percentage increase is claimed for this local implementation checkpoint.

### Earlier provisioning/release checkpoints

- Last recorded full release suite before the new provisioning changes: **10 local gates passed / 94 focused tests**; expected release exit 2 because deployment acceptance was blocked. Report: `.local/acceptance-1b36cfad-cdd8-4e2e-91ce-1ab463f7d6ff/report.json` (private local evidence, not a release artifact).
- Payment-provider HTTP in that local suite was synthetic. Browser coverage often used synthetic admin adapters. Those results are valuable regressions, not proof of actual settlement, deployed sessions or inbox delivery.
- New provisioning work: backend build/typecheck and actual Medusa/PostgreSQL fresh migrations, default data/provisioning, empty commerce/account tables and repeat refusal passed.
- Actual backend HTTP also checked: native health; empty Store API catalog using provisioned publishable key; anonymous admin rejection. Log: `.local/provision-verification.log`.
- Those provisioning checks did not exercise Docker, S3 requests, Redis, Caddy, frontend UI, actual providers or production onboarding.
- The full release suite has **not** been rerun after the provisioning changes. The 94-test checkpoint must not be attributed to the current changes.
- Current coordinated implementation is committed in `377780f`; reporting closeout is committed in `5bde9f4`. Neither is a deployed release acceptance record. Git history determines release contents.

<details>
<summary>Earlier implementation notes — historical, superseded status claims</summary>

These notes preserve the original evidence. Relative pending statements and
percentages are not current tasks; consult sections 1, 6 and 7 above.

### Coordinated implementation checkpoint (historical, local acceptance only)

- **Discounts:** optional UTC start/end on native campaigns, manual activation retained;
  future/current/expired eligibility exercised against native Medusa. No scheduler or
  complex promotion engine added. Edit only while inactive; campaign/promotion writes
  are separate, so an error can leave partial changes or an unattached campaign.
  Reload/review before retrying or activating; no atomic-save guarantee.
- **Analytics:** populated merchant dashboard with exact per-currency totals and separate
  accounting/event-movement views, local-day ranges and bounded reads. Not profit,
  provider settlement or an unlimited data warehouse.
- **Customer lifecycle:** verification/reset, durable session fencing, owned order detail,
  review-only customer return intake and merchant handoff implemented. Returns remain
  limited to the supported enrolled staging workflow; no unrestricted self-service
  money/stock changes. Connected signed-in storefront browser acceptance still open.
- **Notifications:** shared provider configuration, confidential auth delivery and durable
  shipment/delivery/return/refund lifecycle attempts implemented. Ambiguous attempts
  are never automatically resent; operator recovery is manual. Real inbox acceptance open.
- **Evidence:** backend build, full native schema/regional workflows, whole-repo typecheck,
  populated Turkish dashboard production browser suite, actual backend HTTP ownership/
  analytics/scheduled-offer checks passed. Storefront production build and focused EN/AR
  disabled-mail recovery/anonymous-detail browser checks passed. The previously blocked cart-coupled
  customer browser regression is now repaired and passes in EN/AR against disposable
  native Medusa; see the account/cart checkpoint below.
- **Still blocked on deployment/provider acceptance:** real Brevo account/sender/API key,
  Redis, HTTPS, Docker/target host, actual inboxes and full connected customer journey.
  See [operator/Brevo setup](CUSTOMER-LIFECYCLE-SETUP.md). Templates contain placeholders,
  not fabricated credentials. These changes do not raise the overall estimate merely
  because additional local tests pass.

Reporting closeout: [MERCHANT-ANALYTICS.md](MERCHANT-ANALYTICS.md) defines the finalized
bounded native-accounting/movement scope, verified behavior and operational gates.
Midnight calendar pinning is fixed; all daily rows can be inspected, and statuses are
translated. Unlimited history, profit/fiscal and gross/net-sales allocation models are
not claimed as part of these native-accounting metrics.

### Shipment → return → refund integration follow-up (local)

- Customer owned order detail now labels not/partially/fully shipped orders, shows
  per-line merchant return decisions and inspection quantities, and bounds the intake
  form to remaining eligible shipped units. Existing customer requests, active merchant
  returns, version changes and full refund commands no longer leave a misleading form.
- Pending full refund/cancellation commands are now visible alongside pending partial
  refunds. Processing, uncertain/review-required, provider-confirmed/accounting-pending,
  and native-recorded refunds remain distinct. Pending outcomes explicitly discourage
  resubmission; recorded does not promise bank settlement. EN/AR text implemented.
- Native Medusa/PostgreSQL lifecycle suite passed: selected partial/full shipments,
  customer intake → merchant review/inspection → refund, lost-response review, accounting
  crash/reconciliation, one provider POST and unchanged protected stock/payment/capture
  records. Provider HTTP is synthetic; no actual gateway acceptance is implied.
- Backend and production storefront builds, whole-project typecheck, and existing EN/AR
  account/cart/saved-checkout/populated-owned-order browser regressions passed. Browser
  fixtures remain unshipped orders: the new paid return/refund states were asserted via
  native integration, not a complete cross-UI paid purchase/return browser acceptance.
- Evidence: `.local/lifecycle-{build,native,storefront-build,browser}.log` and
  `.local/customer-lifecycle-typecheck.log`. No new framework or refund execution path.
  Wider tax/discount/shipping allocations remain restricted; VPS is still paused.
  Overall estimate stays **about 60%** until a substantive delivery reassessment.

### Fractional refund component follow-up (local)

- Original item/shipping components may now contain fractions of a cent when their
  raw sum equals the exact original quote/capture. Largest-remainder allocation with
  stable native-ID/C-collation ties gives each component a fixed integer budget;
  cumulative unit refunds consume it without reassigning pennies on later requests.
- New immutable command baselines preserve the policy, original fractions, assigned
  budgets and rounding deltas. Preview displays an EN/AR/TR rounding notice; no money
  override, payment-total rounding or provider retry path is introduced.
- Full native suite passed: native cart 21.775 item + 0.225 shipping = 22.00 capture →
  fixed 21.78 / 0.22 budgets → 11.11 refund including shipping + 10.89 remaining.
  Lost response/commit failure recovery, reserved shipping, immutable audit evidence,
  deterministic ties/order reversal and unsafe/mismatched inputs were checked.
- Backend build, typecheck, 25 focused tests and production EN/AR/TR dashboard fixture
  regressions passed. Provider/admin HTTP is synthetic. Details and rollout migration
  `Migration20261224010200`: [paid allocations](REFUND-PAID-ALLOCATIONS.md).
- Mismatched/fractional grand totals, edited orders, repeated regional commands and
  real-provider/deployment acceptance remain open. The older component-precision
  restriction below is superseded by this bounded extension, not a general rounding
  or wider checkout claim. VPS remains paused. Overall estimate remains **about 60%**.

### Paid refund allocation follow-up (local, bounded)

- Shared SQL now prices preview/admission from native item-allocated discounts and
  inclusive/exclusive taxes, with exact paid-component/capture reconciliation and
  cumulative unit rounding. Original paid shipping is an explicit all-or-none choice,
  reserved at most once; no caller-entered monetary overrides or new provider path.
- Deferred original-evidence guards now cover item tax/discount and shipping records.
  Full native suite passed with an actual native taxed/discounted cart: 22.00 capture →
  10.80 unit + explicit 0.40 shipping → remaining 10.80; forced lost response/accounting
  crash recovery, duplicate shipping and quote tampering checks passed. Provider HTTP
  is synthetic, and the new allocated execution fixture is Stripe.
- Backend build/typecheck, 25 focused tests and production EN/AR/TR dashboard fixture
  checks passed, including shipping-choice recalculation. Browser admin responses are
  synthetic, not connected paid UI acceptance. See [scope/evidence](REFUND-PAID-ALLOCATIONS.md).
- Component fractions are now handled by the later follow-up above; mismatched or
  fractional grand totals, wider edited orders, regional repeated refunds and actual provider/target acceptance
  remain open. This is meaningful implementation, not completion of all refund scope.
  Apply `Migration20261224010100` before matching app deployment. VPS remains paused;
  overall delivery remains **about 60%** without a new weighted reassessment.

### Password changes and confirmed scope (local)

- Customer account email changes are **out of scope by explicit user decision**;
  customer and single merchant password changes are required. The initial merchant
  account remains operator-created; no staff/invitation/public merchant signup system.
- Signed-in customer EN/AR and merchant EN/AR/TR password forms now call authenticated
  native-backed endpoints. Current password and existing enabled TOTP are required;
  posted email/actor IDs are refused. Existing merchant verification/recovery UI remains.
- Independent durable auth protection and the respective session-security flag are
  required. Password change does not require Brevo or email-enabled flags. Existing
  database migrations, `AUTH_RATE_LIMIT_ENABLED=true`, independent `AUTH_RATE_LIMIT_SECRET`,
  and `CUSTOMER_AUTH_SECURITY_ENABLED=true` / `MERCHANT_AUTH_SECURITY_ENABLED=true` must
  be configured before rollout. Do not disable session fencing after issuing sessions.
- Shared per-account/global attempt budgets, serialized identity mutations, stale-session
  recheck, native identity-bound reauthentication and committed revocation before/after
  credential mutation. No replacement token is minted. Browser cookie cleared after
  submission; failures disclose uncertainty and tell the user to sign in/recover, not
  blindly retry. Newly issued JWTs in the revocation second can also require a retry.
- Backend/storefront/dashboard builds, project typecheck, 7 focused input/MFA tests,
  full native schema suite and actual native production-browser flows passed. Browser
  tested customer EN/AR and merchant EN/TR/AR without JavaScript: form submission,
  cleared cookies, revoked old JWTs and login with the new password. Existing account,
  checkout and owned-order regressions also passed. Security page alone uses same-origin
  referrer policy so no-JavaScript Server Actions retain native Origin protection;
  no CSRF/origin check is bypassed. Evidence: `.local/password-*.log`.
- Broader full/partial refund allocations for discounts, applicable taxes and explicit
  shipping reimbursement are **agreed implementation scope**. The bounded paid-allocation follow-up above
  now covers exact original components; broader allocation/precision cases remain open.
- VPS remains paused; backup/restore readiness is unverified. No credentials needed for
  this local work. Overall estimate remains **about 60%**, not development-complete.

### Customer registration recovery follow-up

Identity-created interruptions can now resume through native password authentication
and an identity-checked completion endpoint. Completion retries are serialized and
idempotent once bound; existing names are never overwritten. A durable started marker
without a confirmed binding stops for manual review; no email-based adoption/deletion
or blind workflow replay. [Behavior, evidence and recovery limits](CUSTOMER-REGISTRATION-RECOVERY.md).

Full native suite and real HTTP checks passed; EN/AR production-storefront browser tests
against disposable Medusa passed for interrupted retry, wrong password and duplicate/
profile protection. This addresses one B02 gap, not shared abuse prevention, account
changes or the full customer purchase journey. Overall estimate at that checkpoint stayed about 50%; see the updated model in section 7.

### Saved-address checkout follow-up

The checkout now offers owned saved addresses from the cart's market, with explicit
replace confirmation. The server reloads customer/cart/address ownership and region
countries, uses standard checkout validation, recalculates tax and clears delivery
confirmation. Tax failure after a write is disclosed. No automatic shipping/payment
or order creation is introduced. [Contract and evidence](SAVED-ADDRESS-CHECKOUT.md).

EN/AR production storefront checks against disposable native Medusa passed for owned
application, refreshed manual fields, tax calculation, delivery invalidation and forged
cross-customer rejection without cart-address mutation. Typecheck, production build and
focused validation regressions passed. Full purchase/history/returns browser acceptance
and shared auth abuse protection remain open; VPS changes remain paused.

### Full existing customer account/cart regression restored

`scripts/test-customer.mjs` now discovers/requires an eligible real product and follows
the current verified add-to-cart feedback rather than assuming a removed redirect.
The existing EN/AR regression passed against production Next.js + disposable native
Medusa with cart transfer/item retention, profile/address CRUD, forged cross-customer
rejection, saved-address checkout/native cart checks, cookie/logout/stale-form guards,
no-JavaScript login, six widths and automated accessibility. No original ownership/cart
checks were removed. [Scope, execution options and evidence](CUSTOMER-BROWSER-REGRESSION.md).

New accounts genuinely have empty history. Populated order detail/returns browser and
actual sandbox purchase-to-history are still open; this is not paid-purchase acceptance.
Shared auth abuse protection and VPS pause remain unchanged. Overall estimate at that checkpoint stayed about 50%; see the updated model in section 7.

### Shared authentication backend protection follow-up

Shared PostgreSQL-backed budgets now protect native customer/merchant POST password
login, customer identity registration and both native/custom customer completion.
Direct backend traffic is covered; alternate emailpass GET/callback/unknown-actor and
public merchant creation paths are closed when enabled. Atomic counters expire without
permanent account locks; failures are generic 429/503 and DB outages fail closed.
[Scope, rollout and proxy limitations](AUTHENTICATION-ABUSE-PROTECTION.md).

Actual two-process backend quota sharing and enabled-guard EN/AR native browser
regressions passed, along with full native counter concurrency/expiry checks. Rollout
is explicit/off in templates pending private secret + migrations. Source limits use
socket peers, not untrusted forwarded headers; CloudPanel per-client-IP edge limits,
ingress isolation and deployment/load acceptance remain open. This does not close F01
or the full B02 account-change/production-abuse gate. Overall estimate remains about 60%.

### CloudPanel packaging follow-up (local configuration only)

- Standalone `deploy/compose.cloudpanel.yaml` reuses existing services without Caddy,
  exposing backend/storefront/dashboard only on explicit IPv4 loopback ports. Data
  services remain unpublished; migration/provisioning tools remain explicit profiles.
- `scripts/compose-cloudpanel.sh` selects only this topology. Panel-managed HTTPS
  snippets overwrite forwarded headers, disable proxy caching, apply initial edge
  request/write/connection limits and deny all until an operator allowlist is installed.
- YAML/service/loopback/tool-profile/volume checks, example-input parity, shell syntax,
  mocked wrapper argument forwarding and Docker-missing refusal passed. Docker Compose
  resolution, image builds, Nginx syntax/effective configuration, firewall isolation,
  real HTTPS sessions and target capacity were **not** tested; neither tool is installed.
- [Operator procedure](CLOUDPANEL-STAGING.md) requires backup/rollback and explicit host
  change approval first. No VPS access, package install, reload or credential request.
  Existing payment/email gates are unchanged. Overall delivery remains about **60%**.

### Pre-staging gap review

The [repository-backed gap review](PRE-STAGING-GAP-REVIEW.md) classifies every master
item as missing code, integration verification, external setup and/or scope decision.
**VPS changes are paused. Current staging preparation is integration work, not final
release acceptance.** CloudPanel-compatible Compose/proxy configuration is now an additive local candidate;
Docker/Nginx execution and target acceptance remain open. Existing websites and Redis
must remain untouched. See [CloudPanel staging](CLOUDPANEL-STAGING.md).

A concrete B04 gap found in source is addressed in this change: customer saved-address
writes no longer force Saudi Arabia; choices come from the configured default market
and are revalidated server-side. Remaining B04 full purchase
journeys and B02 shared abuse/account-change work stay open. Owned saved-address checkout is now implemented; see its follow-up above. Interrupted registration now has identity-bound completion/replay; ambiguous workflow recovery remains manual.
Focused EN/AR production-browser checks against the local native backend passed for
configured-country create/edit/remove, tampered-country rejection and automated
accessibility. This is not the full cart/purchase regression or multi-market deployment
acceptance. Typecheck, storefront build and focused input-validation tests passed.
No percentage increase is claimed for this review or this limited address-book fix.

</details>

## 9. Execution order and definition of done

1. **Completed local readiness package:** the fresh-only conventional merchant test
   checkout/order overlay, preflight, atomic guard installer and startup guard
   verifier now exist. The separate payment-off/unpaid-cart preservation upgrade also passes disposable native checks; arbitrary paid-history upgrades remain unsupported. Do not rebuild them. Next packaging work is actual
   Compose/runtime acceptance and target baseline/restore rehearsal; neither authorizes redeployment/reset of the current VPS. Reuse
   CloudPanel and prepaid media; keep live/crypto gates closed.
2. **Resolve concrete code gaps:** Moyasar manual test-webhook challenge receipt/reveal now passes local checks; provider-dashboard verification and payment-event acceptance remain unverified. Production live-mode admission/rotation/drain remains
   missing. Keep live activation separate from sandbox engineering and require
   separate approval for live money. Do not reopen source-complete E03 monitoring.
3. **Assemble the authorized post-staging acceptance plan before redeployment:**
   preserve a restorable project snapshot and other VPS services. Cover the
   reported CSV issue, current tax/media/policy/content/preview/branding corrections,
   trusted edge, workers and known rollback boundaries. Existing merchant data and
   custom text must survive; no reseeding/reset or silent content migrations.
4. **Connected/provider acceptance when prerequisites permit:** browser-entered
   purchase/return/history plus merchant shipment entry; actual provider sandbox
   purchase/capture/refund/webhooks; actual inbox and Brevo event/suppression rollout;
   reporting/discount reconciliation. Credentials remain private and are requested
   only immediately before the relevant approved connection test.
5. **Operational/compliance completion and handover:** F01–F05/A05 and applicable
   G01/G02: security/privacy, restore/upgrade/restart without money/stock/email replay,
   capacity/monitoring, second independent install, explicit launch obligations and
   matching versioned application archive/operator and merchant instructions.

### Requirements whose disposition must remain visible

- Keep the **CSV template**, import and separate product/accounting exports in scope;
  source/native download success does not close the original deployed failure.
- Single merchant, one shipping point; no staff hierarchy/invitations or multiwarehouse.
  Customer password changes are built; customer email changes are prohibited.
- The contact form and newsletter are visibly disabled in source. They are not
  working integrations; resolve whether they belong in the agreed release rather
  than silently promising them or expanding into a marketing platform.
- Optional legacy gateways/wallets, repeated iyzico refunds, edited-order support,
  tax applicability and legal invoices/ZATCA remain explicit supported-contract/
  compliance questions. Conditional does not mean removed or complete.
- Local persistent VPS media is the accepted no-extra-spend staging path; S3 is
  opt-in. Off-host backup is not verified. No paid storage/account/credit-card route
  is assumed as a prerequisite.

**Completion rule:** the agreed first-release feature set is implemented; actual
UI/API journeys pass on the target; integrations are connected/verified in the
approved mode; backups/upgrades/restarts/security are accepted; exclusions are
explicit; a client can operate from the matching handover without undocumented
developer intervention. Until then this remains an incomplete product delivery,
not a production launch recommendation.
