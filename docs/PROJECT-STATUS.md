# Project status

Current assessment, scope, evidence and effort-labelled tasks live in the **[product delivery report and master checklist](PRODUCT-DELIVERY-REPORT.md)**.

**About 64% toward complete product handover, planning range 58–68%; not production-ready.** The current master report supersedes the prior ~60–61% checkpoints and the earlier informal 67–73% estimates. Its 63.5-point model is a planning judgment, not remaining-hour measurement.

Existing checkout, customer/order/refund, content and notification behavior should
not be rebuilt. The default fresh-only disabled-by-default conventional test-payment/order package is now
implemented locally, including atomic guard setup and startup verification.
A separate bounded payment-off upgrade preserves unpaid carts/customer/catalog data; manual encrypted Moyasar test-webhook onboarding now also passes local checks. Paid/order-history upgrades remain unsupported. Actual Docker/edge/provider acceptance, target upgrade rehearsal and live-admission engineering still need completion. Actual provider,
inbox, deployed journeys, security/operations and applicable compliance remain open.
Partial target-host staging was recorded; the last recorded running application is
e370e9a; the current source is newer. No new deployment or staging changes are
approved by this status update.

Use [requirements](../REQUIREMENTS-AND-ROADMAP.md) for obligations, [staging launch](STAGING-LAUNCH.md) for deployed connection/verification states, and feature documents for exact supported behavior and evidence. Historical milestone descriptions are not current status. No independent duplicated status table is maintained here.

Local implementation details and planned, not-yet-authorized rollout: [preservation upgrade](CONVENTIONAL-CHECKOUT-UPGRADE.md) and [Moyasar onboarding](MOYASAR-WEBHOOK-ONBOARDING.md). No score increase from isolated checks.

[Local cold restore rehearsal](LOCAL-RESTORE-REHEARSAL.md) now passes for disposable DB/media/keyring data, migration rerun, preservation upgrade and database restart. This is not target/off-host/worker replay acceptance; no deployment or progress-score change.

[Merchant setup/shared-navigation polish](MERCHANT-SETUP-POLISH.md) now passes locally, including EN/AR/TR refresh/failure states and production browser coverage. This is a bounded UI correction, not a whole-product screen-by-screen sign-off. F04 remains open; no deployment or score change.

[Product/customer list polish](MERCHANT-LIST-POLISH.md) now passes local build/browser checks: actionable empty/filter/page/load states, preserved filters and corrected Turkish product-title display. No backend/account-rule or deployment change; whole-product acceptance remains open.

[Product editor save recovery](PRODUCT-EDITOR-RECOVERY.md) now passes local build/browser/action checks, including preserved input, uncertain-save guidance, pending controls and no-JavaScript rejected edits. Native connected/deployment acceptance and whole-product sign-off remain open; no score or staging change.

[Discounts read recovery and native form access](DISCOUNT-RECOVERY.md) now passes local typecheck/build/browser and 20 regression tests. It adds localized retry/empty/page states, read-failure creation gating and honest unconfirmed-save wording without replacing promotion writes. Discount field retention and C01 connected cart/schedule acceptance remain open; no staging/score change.

Current local batch: [discount form retention](DISCOUNT-RECOVERY.md), [limited AI catalog/proposal connections](AI-CONNECTIONS-PROPOSAL.md) and [dependency remediation with unresolved findings](LOCAL-SECURITY-DEPENDENCIES.md). See the [local completion execution ledger](LOCAL-COMPLETION-WORKPLAN.md) for unfinished locally feasible work. This batch does not complete the local backlog or authorize redeployment; overall score remains unchanged.

Dependency compatibility follow-up: tracked tar/scheduler API patches and scoped updates now pass local archive/scheduler/optimizer checks, backend/dashboard/storefront builds and frozen installation. The production dependency audit reports zero known findings; whole-app F01 and actual Docker/target acceptance remain open. The agent connector is on hold, unchanged.

[Blog save/list recovery](BLOG-SAVE-RECOVERY.md) now passes local typecheck/build, native PostgreSQL/action regressions and the expanded production fixture browser scenarios. Storefront-content/media and customer/order reviews remain; no staging/score change. The agent feature stays on hold.

**Content/media recovery follow-up:** [bounded recovery and evidence](CONTENT-MEDIA-RECOVERY.md) now passes dashboard typecheck, all three sequential production builds, 32 action/native-route/dependency regression checks and the expanded 41-route production browser fixture. Content/media conflict/unconfirmed state, localized read retry, optional-picker outage, image reselection and native no-JavaScript media recovery are covered. Native services/transport are synthetic except the real image optimizer; this is not deployed storage or whole-journey acceptance. Customer/order/shipping/return/refund and broader security/release reviews remain. No staging/score change; agent connector held unchanged.

**Customer editor recovery follow-up:** [submitted-form recovery](CUSTOMER-EDITOR-RECOVERY.md) fixes discarded profile/address input, distinguishes conflicts and uncertain writes, warns against unchecked duplicate address creation, adds country names and read retries, and keeps rejected deletion feedback visible without JavaScript. Email/account permissions and native workflows remain unchanged. Dashboard typecheck, all three production builds, 44 focused/regression tests, the focused customer production browser fixture and the full dashboard production fixture pass. Browser transport and native route dependencies are synthetic where documented; no native customer PostgreSQL workflow/deployment acceptance is claimed. Order/shipping/return/refund, broader security and release reviews remain open. Agent connector stays on hold; no staging/spend/score change.

**Order screen recovery follow-up:** [review and evidence](ORDER-SCREEN-RECOVERY.md) covers existing order/shipping/review/return/restock/refund controls: actionable read retry, focused conservative outcomes, pending fieldsets, explicit restock feedback, bounded native-compatible quantity/inspection preflight and same-origin private native forms. Lost-response browser fixtures commit delivery/shipment/restock/refund state before failing the response; the UI reads current history without replay and uses status-only refund reconciliation. Dashboard typecheck, 3/3 production builds, 78 regression tests and the expanded 41-route production dashboard browser fixture pass. Browser transport is synthetic; the native regressions include disposable PostgreSQL review intake, not a rerun of the full connected checkout/return fixture. Broader security/privacy/HTTP review and release/rollback planning remain next. F01/F04, provider/target acceptance and 63.5/100 are unchanged; no staging/spend or agent-connector changes.
