# Current delivery checklist — authoritative status

Overall: **~67% engineering estimate; not production-ready**. This is a subjective whole-product estimate, not test coverage or release approval. This checklist supersedes older progress percentages and historical milestone tables. A passing local fixture is not deployed acceptance.

Status vocabulary: **local** = implemented with local evidence; **partial** = only the named slice exists; **open** = not completed; **external gate** = requires approved deployment, provider access, or qualified review. Detailed documents remain technical evidence, not competing overall status registers.

## Scope

- One self-hosted installation/database/media/credentials per merchant; demonstrate second-brand installation before release.
- One merchant account, with authentication/recovery/access protections. No staff hierarchy or roles project.
- One shipping point and simple mark-as-sent. No multi-warehouse project.
- Dashboard languages: EN/AR/TR locally implemented and accepted. Storefront language scope remains EN/AR.
- Payments stay at tested staging scope until separately approved activation. No substitute gateway accounts or eligibility assumptions.
- Accounts, keys, SDK acquisition requiring user involvement, DNS and approvals deferred until immediately before test deployment. Never request secrets in chat.

## Evidence-backed delivery register

| ID | Capability | Status | Evidence / exact unfinished acceptance |
|---|---|---|---|
| C01 | Branding/configuration | local | `PLATFORM-PROGRESS.md` historical implementation evidence; `BRAND-MEDIA.md`. Second-brand clean install and deployed persistence remain open. |
| C02 | Content, navigation, media | local | `STOREFRONT-CONTENT.md`, `MEDIA-LIBRARY.md`. Real private storage/CDN and restored media acceptance remain external gates. |
| C03 | Commerce setup / catalog readiness | local | `COMMERCE-CONFIGURATION.md`, `MERCHANT-PRODUCTS.md`, `MERCHANT-VARIANTS-STOCK.md`. Full management coverage and target deployment acceptance remain open. |
| C04 | Blog | local | `BLOG-CMS.md`; PostgreSQL lifecycle and synthetic EN/AR browser/editor acceptance. Real authenticated HTTP publication and deployed backup/restart remain open. Do not list the editor as unimplemented. |
| C05 | Bulk product upload / Turkish supplier lists | local | `BULK-PRODUCT-IMPORT.md`; 9 focused tests, disposable native and synthetic browser acceptance at commit 66ba956. Create-only drafts, not bulk update/translation/media import. Real HTTP, target load/restart/restore remain open. |
| C06 | Turkish dashboard | local | [Turkish localization](MERCHANT-TURKISH-LOCALIZATION.md): merchant-only `/tr`, 1,061 typed UI messages, developer room, language negotiation/saved preference, all form redirects, auth-email templates/encrypted locale routing, populated 39-scenario production browser fixture with mobile/axe/EN/AR/no-JS and real actions/BFF against synthetic adapters. Storefront stays EN/AR; merchant content/currencies unchanged. Deployed HTTP and real inbox delivery remain external gates. |
| C07 | Business reports / exports | partial | `ORDER-ACCOUNTING-REPORTS.md`: bounded native summary XLSX/CSV, exact currency-separated accounting, merchant-timezone presets/custom/all-retained history with exact UTC preview and pinned links, private downloads and bounded background jobs up to 20,000 orders / 8 MiB with expiry/audit/quotas. See `PRIVATE-REPORT-JOBS.md`; 19 report/calendar/job/movement tests plus native/browser verification; `PAYMENT-MOVEMENT-REPORTS.md` adds event-period capture/refund counts and exact amounts, separate from order-created cohorts. Full metric analytics and beyond-limit processing remain open. |
| C08 | Payments | partial | `PAYMENT-SLICE-REVIEW.md`, `NATIVE-STRIPE-CHECKOUT.md`, `NATIVE-MOYASAR-CHECKOUT.md`, `NATIVE-IYZICO-CHECKOUT.md`, `NOWPAYMENTS-MERCHANT-CHECKOUT.md`. Synthetic/native staging work exists. Real accounts, activation, gateway callbacks, wallet/domain eligibility and controlled real-provider sandbox acceptance remain external gates. |
| C09 | Orders / stock / refunds | partial | `PAID-ORDER-OPERATIONS.md`, `ORDER-REFUNDS.md`. Guarded mark-as-sent, [native delivery confirmation](ORDER-LIFECYCLE.md) and supported full refunds/cancellations have local acceptance, including a full refund after recorded delivery without restock. [Selected-item shipments](PARTIAL-FULFILLMENT.md) now preserve residual reservations for supported accounted admission orders, with multi-shipment delivery and native/browser acceptance. [Non-executing review decisions](ORDER-REVIEW-DECISIONS.md) add immutable withdrawal/escalation and guarded shipping unblocking, without clearing financial commands. General returns, partial refunds, conventional-payment partial fulfillment, customer-facing lifecycle and wider financial exception handling remain open. Audit unsupported operations before enabling them. |
| C10 | Email notifications | local | `NOTIFICATIONS-CLOSEOUT.md`: recovery/verification, paid receipts, shipment, supported full-refund/cancellation notices. Brevo/SendGrid abstraction, default-off gates, immutable unknown outcomes. Real delivery, DNS, quotas/bounces, operational restart/restore remain external gates. Bots/other channels have no completed acceptance. |
| C11 | Customer/discount/collection/category management | partial | [Native customer directory](MERCHANT-CUSTOMER-DIRECTORY.md) is locally verified read-only EN/AR/TR profile/address/customer-ID-linked orders, with bounded projections and native/browser tests. [Native collection/category management](MERCHANT-TAXONOMY.md) now supports bounded create/edit/hierarchy/visibility/empty-delete and product assignments through native workflows, with native/browser acceptance. [Customer profile and saved-address edits](MERCHANT-CUSTOMER-EDITOR.md) now have EN/AR/TR native/browser acceptance with stale-form and preservation guards. Identity/consent and advanced discount management remain open; external-writer/replica/deployment concurrency acceptance is not implied. |
| C12 | Legal invoices / ZATCA | open | `apps/backend/src/modules/zatca/README.md`: persistence scaffold only, no order issuance, signing, fiscal XML, authority validation or compliant credit notes. Requires jurisdiction-specific implementation and qualified tax/legal review. A receipt or accounting export is NOT a legal invoice. |
| C13 | Security/privacy | partial | Existing session fencing, ownership, input bounds, revision/idempotency protections are local evidence. Whole-system security/dependency review, retention, deployed TLS/session/rate limits and operational access controls remain open. No staff/RBAC requirement. |
| C14 | Deployment / onboarding | open | `DEPLOYMENT.md`, `DOCKER-STAGING.md`. Packaging candidate exists; Docker runtime, independent second-brand install, secrets, HTTPS/storage/worker monitoring and handover not accepted. |
| C15 | Upgrade / disaster recovery | open | Run migrations on a restored copy without reseeding. Prove backup/restore and restarts do not replay stock/payment/email effects. Target hardware load and off-host restoration remain open. |
| C16 | Consolidated acceptance | partial | `CONSOLIDATED-ACCEPTANCE.md`: all 10 local suites pass, including 84 focused regressions, disposable native, synthetic browser and all app builds. Actual deployment status is BLOCKED; Docker/provider/host/recovery evidence is missing. Local success must never make release mode green. |

## Release gates — all required, not a claim that they passed

- [ ] All required functionality above has defined supported/unsupported semantics and tests.
- [ ] Complete EN/AR/TR merchant UI and EN/AR storefront regression; no English fallback labeled Turkish.
- [ ] Authenticated HTTP checks: ownership, sessions, recovery, publication, exports and downloads.
- [ ] Provider-approved controlled sandbox purchases/refunds and real transactional inbox checks.
- [ ] Correct jurisdictional invoices/compliance with qualified approval where applicable.
- [ ] Clean second merchant installation and preserved restored-copy upgrade without demo reseeding.
- [ ] Docker/HTTPS/storage/worker startup, restart/failure/load and monitoring acceptance on target hardware.
- [ ] Off-host backup/restore and no-replay financial/inventory/notification reconciliation.
- [ ] Review residual risks and explicitly approve test deployment; production launch is separate.

## Autonomous execution rule

Continue all safe local implementation/testing without routine approval pauses. If a gate cannot run without user accounts, credentials, DNS, legal review or a target host, record the specific missing evidence and continue other work. Do not bypass authentication, activate real providers, invent fiscal compliance, or call a local synthetic run a deployment.
