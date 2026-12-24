## Current checkpoint: shared-VPS staging and merchant usability corrections

**Overall completion: approximately 61% (planning range 55–65%), not production-ready.**
The updated weighted planning index is **60.7/100**. This is a reassessment of actual
staging progress offset by merchant usability gaps, not a reward for test counts.

Operator-reported target evidence: all three application images built; isolated
PostgreSQL/Redis healthy with no published database ports; migrations/link/search
synchronization passed after explicitly configuring the internal non-TLS database
URL; `bubbles`/TRY provisioned; one native merchant account created; backend/dashboard
healthy on loopback ports; three CloudPanel staging sites and certificates installed.
Merchant UI feedback confirms access but exposes material onboarding/content gaps.
Brevo configuration validation passed, **actual verification delivery is not accepted**.

Recent source work removes developer-only panels/links, adds product-creation image
upload, country selection, content-section guidance, media-library selection, policy
text import and clearer interaction affordances. These changes are **not deployed**
to the running e370e9a release. See [UX feedback and remaining work](MERCHANT-UX-STAGING-FEEDBACK.md).
Bounded Chromium/Next regression passed in EN/AR/TR for the updated choices,
content placement map, policy-text import, image selection, product-reference
submission and mobile overflow. Actual Next download BFF passed CSV/XLSX/TR,
401/400/error cases against synthetic authenticated upstream; deployed download
failure remains open. Dashboard/storefront final type checks passed.
The approved nine anatomy guides are now integrated in the content-editor source,
with section-specific field grouping, localized explanations, mobile stacking and
keyboard-accessible enlargement. They are not yet deployed or a live draft preview.
Do not reset its database, rerun provisioning or overwrite its private environment.

CSV audit increment: authenticated CSV/XLSX templates now use the configured store
currency instead of hardcoded USD/TRY; localized template instructions explain
sample replacement, required fields and image limitations. Backend build, 12 import
tests, dashboard typecheck, existing browser regression and disposable native
PostgreSQL integration passed. A separate read-only
[product-catalog CSV report](PRODUCT-CATALOG-EXPORT.md) is now implemented in source,
with native relation and authenticated browser-download checks; no re-import/update
or backup claim. Accounting/reference/results downloads remain distinct. The reported staging
CSV failure is not yet root-caused. **No redeployment until the outstanding agreed
implementation/local checks are resolved.** See [CSV audit](CSV-IMPORT-EXPORT-AUDIT.md).
Tax setup/calculation and PDF/DOCX import are not completed by this increment.

Market-tax source increment: guided single-country tax setup now auto-fills saved
settings (zero preserved) or explicitly unverified reference suggestions, requires
merchant review, and saves native country rate + automatic market mode/inclusion.
Unknown rates stay blank; advanced/multi-country configurations are not overwritten.
Backend/dashboard production builds, focused unit/regression checks and disposable
native calculation/refund suite and EN/AR/TR responsive browser checks passed;
33 focused tests passed. Details are recorded in the [tax audit](MARKET-TAX-SETUP-AUDIT.md). This is not global tax/legal automation or
staging acceptance. No deployment; the pre-redeployment completion gate remains.

Policy-document source increment: TXT, text-based PDF and Word DOCX now extract
privately into an editable review step, with explicit replacement confirmation
before the selected unsaved field changes. Save/publish remain separate. Size,
page, output, archive, worker deadline/concurrency and per-process request bounds
are enforced. Backend/dashboard production builds, 38 focused tests and extended
EN/AR/TR editor/BFF/real-parser browser checks passed. No real merchant corpus or
VPS/container-runtime acceptance yet; no deployment. Legacy DOC and scanned PDFs
remain unsupported. See [policy document contract](POLICY-DOCUMENT-IMPORT.md).

Rendered content-preview source increment: the editor now renders current unsaved
content using the actual storefront renderer/styles in a private read-only modal,
with desktop/mobile widths, EN/AR content and EN/AR/TR controls. Save/publish stay
separate. Backend validation performs no persistence; the renderer skips customer
cart reads. Production native/shared-browser regression passed with real merchant
login/auth, unsaved heading/policy, actual starter images, mobile width, Arabic and
empty-policy handling, Escape/focus and unchanged saved revision/public content.
Both frontend production builds, their typechecks and two read-only validation
tests passed. The full production editor fixture also passed EN/AR/TR rendering,
error/retry and existing document/download/guidance/shipping regressions with
synthetic backend/session data. See [preview contract](CONTENT-DRAFT-PREVIEW.md).
No deployment.

Starter-copy source increment: remaining EN/AR pre-launch defaults now use neutral
storefront copy. The editor offers per-field review for exact known historical
starter text without rewriting stored merchant content, policies or custom edits.
Applying suggestions remains unsaved until the normal Save/Publish controls are
used. Backend build, dashboard/storefront typechecks, six focused tests and the
full EN/AR/TR production editor fixture passed. No staging content was changed;
unknown/custom merchant prose is not automatically audited or rewritten. See
[starter-copy contract](CONTENT-STARTER-COPY.md). Overall remains ~61%.

Payments and order-email deployment wiring, real sandbox purchase/refund/webhooks,
actual inbox acceptance, deployed content-preview and document acceptance, reporting/load,
backup/restore/upgrade, security and tax/compliance acceptance remain open. NOWPayments
is disabled pending usable sandbox access. Staging remains $0 additional spend.

Earlier checkpoints below are historical evidence; their VPS-pause statements have
been superseded by the operator's explicit staging authorization and execution.

## Latest milestone: shared-native-backend post-purchase browser acceptance

Closed the local customer-to-merchant browser gap: actual storefront customer login/request, dashboard merchant login/request recording/approval/inspection/refund and customer recorded status use one native backend/database. Production frontends retain their actual adapters; Medusa API loaders and password/bearer authentication are real. Payment and Brevo HTTP remain synthetic. Original checkout/capture/shipping are prepared through native services, not browser-entered.

Fixed inherited login referrer metadata that blocked the native login Origin check; cross-site login remains rejected. Added EN/AR/TR confirmation-rate notices without changing/bypassing the existing security budget. Verified one refund POST, unchanged stock/payment/captures and four actual lifecycle notifications for the browser-created records.

Opt-in full native/shared-browser run PASS, repository typecheck 4/4 PASS, focused tests 40/40 PASS, broader EN/AR/TR dashboard browser PASS. Reproduction, cooldown/runtime and remaining boundaries: [integration checkpoint](ORDER-TO-REFUND-INTEGRATION.md). Overall remains approximately **60%**, not a test-count score. Actual-provider/deployed acceptance, browser checkout/shipment entry and backup/rollback remain open; VPS paused.

## Latest local integration checkpoint: customer return/refund notices

The existing native order/return/refund fixture now consumes its actual events through the unified lifecycle worker, real Medusa notification module and synthetic Brevo HTTP. Fixed notification eligibility to require refund status `succeeded`; pending/failed/canceled refunds cannot emit a recorded-refund notice. No duplicate email worker was added.

Build, repository typechecks 4/4, focused notification/email/refund tests 36/36, full native suite and production dashboard browser suite PASS. These do **not** establish a single connected storefront/dashboard browser session against the same backend, actual provider acceptance or deployment readiness. See [the checkpoint and remaining acceptance](ORDER-TO-REFUND-INTEGRATION.md). Overall estimate remains about **60%**; VPS paused and backup/rollback unverified.

## Latest local increment: optional sequential Moyasar refunds

Explicit staging upgrade now permits up to 99 Moyasar commands against the original payment, only after all earlier commands have durable verified receipts and native accounting. Exact prefix/cumulative checks, original pinned credentials and one-shot dispatch remain mandatory. Lost acknowledgements remain review/no resend; iyzico stays one command. No host work or real-money activation.

Evidence: backend build, typecheck 4/4, focused 32/32, full native suite and EN/AR/TR production-dashboard browser suite PASS with synthetic providers/admin. Second-refund accounting-crash recovery and lost-response blocking are exercised. See [regional contract](REGIONAL-PARTIAL-REFUNDS.md). Overall estimate remains about **60% (55–65%; weighted 59.7)**, not a release score. Remaining work includes iyzico repeat refunds, broader edited orders, connected provider/UI acceptance, backup/rollback verification, deployment and handover. VPS paused.

# Product delivery report and master checklist

Review date: **2026-12-09**. Scope: current repository and agreed self-hosted merchant product. This is the **single current product-delivery checklist**; older milestone reports are evidence, not competing completion ledgers.

## 1. Executive assessment

**A substantial commerce application exists. A turnkey, connected, production-approved product does not yet exist.** Most remaining work is completing/integrating existing foundations, not rewriting the storefront, dashboard or commerce engine.

**Working estimate: approximately 61% of the full delivery goal, with a planning range of 55–65%.** The current weighting in section 7 produces 60.7%, rounded to about 61% to avoid false precision. This is a judgment-based planning index, not measured hours completed. No exact completion percentage is supportable without estimating every remaining task and validating the integrated deployment.

The previous **~73%** was an informal estimate concentrated on implemented local slices. It did not adequately weight turnkey installation, customer lifecycle, real-provider integration, production operations and fiscal requirements. **It is superseded, not evidence that code was lost or regressed.** Passing more local tests does not automatically increase this index.

- **Implemented:** substantial storefront/dashboard, native catalog/cart/account operations, content/Blog/media management, scheduled simple promotions, finalized bounded reports/analytics, shipping/returns/restocking/refunds and notification infrastructure.
- **Partially implemented:** complete customer lifecycle, connected discount/reporting acceptance, payment activation/recovery, customer identity lifecycle, end-to-end onboarding and operational tooling.
- **Not accepted:** full-stack target-host installation, actual provider sandbox and inbox acceptance, live operation, restore/upgrade/load/security acceptance and legal invoice compliance.
- **Immediate target:** a real connected staging installation; protected offline first-account creation and authenticated setup guidance now exist. No frontend-only demo project is planned.

### Latest coordinated implementation (local acceptance only)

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

There are currently about **79 top-level entries under `docs/`**, including directories. That count is not a completion metric. The main problem is overlapping/stale status claims. This update reconciles the main entry points; it does **not** claim every sentence across every feature/history document has been re-audited.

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
- [x] Branding/settings, storefront content/navigation, product imagery/media-management slices.
- [x] Blog CMS/editor/publication implementation with native and browser evidence.

### Commerce and merchant controls

- [x] Native product draft creation/edit/publication/removal; variants/options/prices and inventory-management slices.
- [x] Collection/category hierarchy, visibility and product assignment management.
- [x] Secure bounded bulk product import: preview, explicit confirmation, create-only drafts; Turkish supplier text is not fabricated translation.
- [x] Live native catalog browsing, variant selection, cart and address/shipping/checkout groundwork.
- [x] Customer registration/sign-in, profile and scoped saved-address/order-history functionality. Address-book country choices now follow the configured default market; full saved-address checkout acceptance remains open.
- [x] Merchant customer directory, profile and saved-address editing.
- [x] Basic native promotions: order-wide percentage, manual-code/automatic, draft/edit/activate/deactivate.
- [x] Date/timezone-aware order-accounting and capture/refund movement exports; private bounded background downloads. Direct limit 5,000 records; background limit 20,000 records / 8 MiB.
- [x] Bounded merchant analytics finalized locally: exact per-currency accounting/payment summaries, order/event counts, translated statuses, local-day breakdowns and access to all daily rows. Relative presets pin the same calendar dates across independent snapshots, including midnight boundaries. Implemented at `5bde9f4`; [scope and closeout](MERCHANT-ANALYTICS.md). Deployment/load acceptance remains C03, not a missing analytics implementation.

### Orders, integrations and delivery groundwork

- [x] Guarded shipping, selected-item partial fulfillment and delivery confirmation for supported order/payment admission paths.
- [x] Review intake with withdrawal/escalation; these do not resolve uncertain money commands.
- [x] Physical return recording, inspection and explicit native restocking independent of refunds.
- [x] Supported full refunds/cancellations; inspected-unit partial refund execution for Stripe, iyzico and Moyasar in bounded test scope.
- [x] Original gateway/account binding, durable financial reservations, command receipts and native accounting/reconciliation paths.
- [x] Merchant credential vault/drafts and selected test checkout adapters; native reference paths and gated NOWPayments groundwork.
- [x] Brevo/optional SendGrid abstraction; merchant verification/recovery and selected receipt/shipment/full-refund/cancellation notice implementations.
- [x] Full-stack Docker/Compose candidate: apps, PostgreSQL, Redis, Caddy; shared backend server/worker configuration.
- [x] Operator env example and ownership guide; non-demo native fresh-install provisioning and fresh migration/link synchronization commands.

**Major boundaries:** refunds now support bounded exact native tax/discount allocations and once-only original shipping; mismatched grand totals/edited orders remain restricted; iyzico and the base Moyasar installation allow one command; optional explicitly installed Moyasar sequencing is locally verified. Receipt-less uncertain outcomes remain reserved/review. Tests do not establish live payment safety. Reports are accounting/movement datasets, not complete sales analytics or legal invoices.

**Email monitoring local completion:** authenticated bounded Brevo event intake, PostgreSQL deduplication/sticky suppression, shared auth/order/lifecycle send refusal, EN/AR/TR merchant activity and 90-day event retention are implemented. Backend build, dashboard typecheck and 25 local checks pass (isolated PostgreSQL and synthetic transport/UI adapters). See [Email delivery monitoring](EMAIL-DELIVERY-MONITORING.md) for rollout, privacy and recovery. Disabled by default; no provider/staging changes.

## 6. Remaining product and launch checklist

**Backlog reconciliation:** [Implementation reconciliation](IMPLEMENTATION-RECONCILIATION.md) separates existing features, actual code/packaging gaps and external acceptance. Do not schedule a duplicate checkout or notification subsystem. Next local engineering candidate: disabled-by-default packaging of the existing conventional merchant test-checkout/order paths, without deployment or activation.

**Open boxes remain open until their named acceptance is complete.** Completed implementation items stay checked for traceability; connected/deployment gates remain separate. “Existing” means code exists, not that the task is merely adding credentials.

| ID  | Remaining deliverable / acceptance                                                                                                          | Current state                                                                                                                                                                                                    | Effort                                   | Dependencies                                                                    |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- | ------------------------------------------------------------------------------- |
| A01 | [ ] Build and run all matching Docker images; validate Compose and Caddy on a clean host                                                    | All three images built on target; backend/dashboard health and isolated data services confirmed; full release/HTTPS functional smoke acceptance remains                                                                                                                                                 | M                                        | Docker-capable target/build host                                                |
| A02 | [ ] Verify durable S3 media, Redis cache/events/locks and scheduled import/report/notification workers together                             | Configuration/code existing; target integration unverified                                                                                                                                                       | M–L                                      | A01, storage/Redis                                                              |
| A03 | [ ] Complete protected one-time merchant account creation/claim and setup flow                                                              | Native provisioning and first merchant creation succeeded on target; merchant email configuration valid; real verification inbox/UI acceptance pending                                                                               | L                                        | A01; no public admin shortcut                                                   |
| A04 | [ ] Complete clean-install market/currency/tax/shipping setup and useful empty-store/error states                                           | Merchant testing exposed confusing market/tax/content controls; source correction passes underway, target acceptance open                                                                                                                                              | M–L                                      | A03, actual install                                                             |
| A05 | [ ] Verify a second independently branded installation with no source fork/shared merchant data                                             | Requirement open                                                                                                                                                                                                 | M                                        | A01–A04                                                                         |
| B01 | [ ] Finish owned customer order details/status timeline, partial shipment/return/refund visibility                                          | Implemented; shared native-backend paid post-purchase browser journey passed (fixture-prepared payment/shipment, synthetic provider/Brevo HTTP). Browser-entered purchase/shipment and deployed acceptance remain                                                                 | L                                        | Real order paths; strict ownership                                              |
| B02 | [ ] Complete customer recovery/verification and password changes (no customer email changes); fix registration partial-failure/session/abuse handling | Customer reset/verification/fencing and registration interruption/replay implemented; shared backend quotas and signed-in password changes implemented; trusted edge/client-IP rollout and real inbox/HTTPS acceptance pending | L                                        | Email integration; security review                                              |
| B03 | [ ] Finish customer-facing return/refund journey and synchronized merchant/customer states                                                  | Implemented; customer intake → merchant approval/inspection/partial refund → customer status passed on shared native backend. Deployment/provider acceptance and explicitly supported wider orders remain                                                                                             | L–XL                                     | B01; order/refund supported scope                                               |
| B04 | [ ] Reconcile required market/address/checkout behavior, saved-address use and populated purchase-to-history journeys                       | Market-aware address book and owned saved-address checkout locally implemented/native-browser checked; full purchase/history acceptance remains                                                                  | M–L                                      | A04, B01, payment sandbox                                                       |
| C01 | [ ] Verify agreed simple percentage/code discounts plus start/expiration on connected staging carts                                         | User narrowed scope to current percentages/codes plus scheduling; implemented/native tested; advanced offer types not required                                                                                   | L–XL                                     | Exact launch subset must be traceable to requirements; native promotions engine |
| C02 | [x] Finalize bounded merchant reports/analytics and metric definitions (local implementation acceptance)                                    | Complete at `5bde9f4`: per-currency/day totals, localized statuses, all daily rows, CSV/XLSX and private jobs; 22 reporting tests plus native/browser checks pass                                                | Complete locally                         | Connected deployment/load acceptance tracked separately in C03                  |
| C03 | [ ] Accept reporting on target deployment with representative mixed orders/refunds/discounts, load and worker recovery                      | Local calculations/calendar/export/job checks pass; target-host reconciliation, throughput, restart/expiry and storage/backup checks remain                                                                      | M–L                                      | A01/A02; actual database, workers and representative data                       |
| D01 | [ ] Connect and verify real Stripe, iyzico and Moyasar sandbox purchase/capture/refund/webhook journeys on deployment                       | Native and shared post-purchase browser evidence exists; external provider HTTP synthetic. Opt-in deployment wiring and Moyasar webhook onboarding incomplete; actual provider/deployed acceptance remains                                                                                                                                             | L–XL + External                          | Target HTTPS, sandbox accounts, callbacks; not just keys                        |
| D02 | [ ] Complete reviewed live-mode admission/configuration and merchant enable/disable experience for supported providers                      | Current bounded paths deliberately test-only                                                                                                                                                                     | L–XL + External                          | D01; merchant approval/eligibility                                              |
| D03 | [ ] Handle required tax/discount/shipping refund allocations and operational recovery for unresolved outcomes                               | Exact paid tax/discount components and explicit original shipping implemented/native-tested; mismatched totals/wider orders, regional repeat commands and connected recovery acceptance remain open                                                                                                                                        | L–XL                                     | Money/accounting review; provider evidence                                      |
| D04 | [ ] Assess/implement required repeated regional partial refunds without weakening command attribution                                       | Optional Moyasar sequencing locally verified; iyzico remains one-command/payment; actual-provider acceptance open                                                                                                                                                       | L + External                             | Provider capabilities; not assumed universally prohibited                       |
| D05 | [ ] Finish NOWPayments release integration and verify asset/network/market eligibility, quote/settlement exceptions and activation          | Gated implementation; closed release gates and actual-provider acceptance pending                                                                                                                                | XL + External                            | Provider/account/legal eligibility; no local nodes                              |
| D06 | [ ] Verify eligible Apple Pay/wallet configuration and any remaining legacy named gateways                                                  | Account/domain-specific, not universally implemented or approved                                                                                                                                                 | M–L per supported integration + External | Provider eligibility; explicit disposition of older gateway requirements        |
| E01 | [ ] Connect Brevo and demonstrate real verification/recovery inbox delivery                                                                 | Brevo key/sender/bridge configured privately and merchant configuration check passed; actual inbox verification/recovery acceptance pending                                                                                                                                         | S–M + External                           | Sender/account, HTTPS, DNS                                                      |
| E02 | [ ] Finish lifecycle notice coverage and deployment wiring, including customer-facing partial shipment/returns/refunds                      | Lifecycle notices and independent Compose wiring implemented; actual provider and connected deployment acceptance pending                                                                                        | M–L                                      | B01/B03, E01                                                                    |
| E03 | [ ] Establish usable notification failure/bounce/suppression monitoring and safe uncertain-send procedures                                  | Local slice complete: authenticated Brevo events, durable sticky recipient suppression, guarded auth/order/lifecycle sends, EN/AR/TR Orders monitor and retention. Actual provider/HTTPS and operator rollout acceptance remain; see EMAIL-DELIVERY-MONITORING.md                                                                                            | M + External                             | E01, operator monitoring                                                        |
| F01 | [ ] Whole-application security/dependency/privacy hardening and actual owner/customer HTTP isolation checks                                 | Local safeguards exist; no complete security acceptance                                                                                                                                                          | L–XL                                     | Integrated stack; fixes may add scope                                           |
| F02 | [ ] Demonstrate backup/restore, upgrade without reseeding, restart without money/stock/email replay                                         | Procedures/candidate controls exist; operational acceptance absent                                                                                                                                               | L                                        | Target storage, DB, keyring, providers                                          |
| F03 | [ ] Verify 2 CPU / 8 GB / 100 GB target capacity; logs, alerts and disk/worker health                                                       | Budgets configured; no capacity guarantee measured                                                                                                                                                               | M–L                                      | Actual representative deployment/load                                           |
| F04 | [ ] Complete responsive/RTL/accessibility/design and localized error-state acceptance across finished journeys                              | Existing local coverage is substantial, not complete final UI acceptance                                                                                                                                         | M–L                                      | Remaining feature UI, actual data                                               |
| F05 | [ ] Package current versioned application folder/archive and release notes; clean install, upgrade and client/operator handover             | Repository exists; old standalone ZIP is stale                                                                                                                                                                   | M                                        | A05, completed scope, release evidence                                          |
| G01 | [ ] Complete legally valid invoice/credit-note and ZATCA requirements where promised/applicable                                             | Persistence scaffold only; no compliant issuance/signing/clearance                                                                                                                                               | XXL + External                           | Qualified jurisdiction-specific review, certificates, authority sandbox         |
| G02 | [ ] Resolve exact first-release exclusions, optional gateways/markets and compliance obligations explicitly                                 | Some old blueprint scope conflicts with later narrowing                                                                                                                                                          | S–M + External                           | Preserve requirements until explicit disposition; do not silently omit          |

This is not a promise to add every possible e-commerce feature. In particular, D06/G02 require a bounded launch contract; C01 already uses the agreed simple percentage/code plus scheduling scope, not arbitrary expansion into a custom promotion engine or every historic gateway. The existing Medusa capabilities should be reused where appropriate.

## 7. Transparent progress model

Weights represent the importance/work of a **finished deliverable**, not file counts. Completion factors below are coarse engineering judgments based on current scope/evidence. They are not empirical measurements or independent security/provider certification.

| Area                                                    |  Weight | Estimated delivery completion | Weighted points |
| ------------------------------------------------------- | ------: | ----------------------------: | --------------: |
| Architecture/shared UI/localization foundations         |       8 |                           90% |             7.2 |
| Storefront/cart/checkout/customer shopping presentation |      10 |                           80% |             8.0 |
| Catalog/content/Blog/media/import/merchant controls     |      10 |                           75% |             7.5 |
| Customer account/lifecycle journeys                     |       8 |                           65% |             5.2 |
| Merchant order/shipping/returns/refunds                 |      10 |                           65% |             6.5 |
| Payments/wallet activation and provider correctness     |      12 |                           45% |             5.4 |
| Reports and analytics                                   |       6 |                           75% |             4.5 |
| Discounts                                               |       4 |                           75% |             3.0 |
| Notifications                                           |       5 |                           65% |            3.25 |
| Deployment and first-run onboarding                     |      10 |                           55% |             5.5 |
| Security/privacy                                        |       7 |                           45% |            3.15 |
| Upgrade/recovery/operations/release handover            |       5 |                           20% |             1.0 |
| Legal invoices/fiscal compliance obligations            |       5 |                           10% |             0.5 |
| **Total**                                               | **100** |      **60.7% planning index** |        **60.7** |

### Current reassessment after target-host staging and merchant feedback

Unchanged weights. Deployment/onboarding rises **35% → 55%** (+2.0 weighted
points) for actual image builds, isolated data services, migrations, provisioning,
merchant bootstrap, CloudPanel TLS and application health. It is not 100%: full
first-run UI, actual email/provider paths and handover acceptance are open.
Catalog/content/merchant controls is revised **85% → 75%** (−1.0 point) because
merchant testing exposed missing creation media, inaccessible controls, download
failure and incomplete visual/sample-content editing. Source corrections do not
automatically restore that score before deployed acceptance.

Arithmetic: **59.7 + 2.0 − 1.0 = 60.7**, rounded to **about 61%**, planning range
**55–65%**. Other factors are unchanged. No external-provider or operational gate
is closed by this reassessment.

### Historical reassessment after customer/onboarding delivery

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
| Notifications         | 50% → 65%          | Customer/merchant auth delivery, durable lifecycle attempts, activity and Compose wiring exist; bounce/suppression intake, send checks and merchant monitoring now implemented locally; actual inbox/webhook and operator rollout acceptance remain.                                                                         |
| Deployment/onboarding | 25% → 35%          | Native empty provisioning, protected offline first merchant and setup checklist verified locally; CloudPanel candidate added; Docker/Nginx/HTTPS/Redis/S3 and actual operator handoff acceptance remain.                                                                   |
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
roughly 39% includes implementation and integration/provider/security/operations
acceptance; it is not just adding keys.

## 8. Verification provenance at this checkpoint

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

## 9. Execution order and definition of done

1. **Runnable actual stack:** A01–A04, with the infrastructure portions of F01. Prove persistent media, required workers and real authenticated UI/API requests. Finish merchant claiming, not a demo bypass.
2. **Missing product journeys:** B01–B04, C01/C03, E02 and required order/refund completion. C02 is locally complete; do not rebuild the bounded analytics scope. Use actual native integration paths and focused regressions alongside feature work.
3. **Actual external connections:** E01 and D01 as soon as target readiness allows; then D02–D06 within approved scope. Credentials go into secure settings, never chat.
4. **Release hardening:** F01–F04, G01/G02 as applicable, operational monitoring and second independent install.
5. **Handover:** F05 with matching release/images/archive, setup and upgrade instructions, known limitations and acceptance results. No stale M4 ZIP or silent unresolved deliverables.

The immediate next priority is **locally actionable customer journey gaps from the pre-staging review**, followed by connected integration acceptance. VPS modifications remain paused; this is not final release staging. A remote token-claim UI is not implemented; setup currently uses a protected operator-assisted native account creation command. The report does not reset the project into a new planning-only phase.

**Completion rule:** the agreed first-release feature set is implemented; actual UI/API journeys pass on the target deployment; integrations are connected and verified at the approved mode; backups/upgrades/restarts/security are accepted; exclusions are explicit; the client can operate it from the handover instructions without undocumented developer intervention.

### Connected CSV-template evidence update

The existing disposable shared-native browser regression now passes actual
merchant password-login/cookie-authenticated template downloads through production
Next and native Medusa HTTP routes: EN/AR/TR pages, four CSV/XLSX variants,
anonymous rejection and a real Chromium download parsed by the importer.
Full opt-in native suite exited 0, including both frontend production builds and
the existing connected return/refund journey. External payment/email remains
synthetic; no staging/deployment acceptance is inferred. The original VPS CSV
failure remains open. See CSV-IMPORT-EXPORT-AUDIT.md. Overall remains ~61%.
