# Consolidated acceptance — local passed, deployment blocked

Current delivery scope and blockers: [Current checklist](CURRENT-CHECKLIST.md). Overall **~67% estimate, not production-ready**.

## Repeatable commands

```sh
pnpm test:acceptance:local
# Same local checks, but exits 2 if local checks pass while deployment remains blocked:
pnpm test:acceptance:release
```

The runner does not deploy, activate gateways/email, install into a merchant database, load a deployment `.env`, request credentials or change DNS. It uses existing disposable/synthetic suites. Its inherited environment should be an isolated development environment, not production. Never point development fixtures at merchant data.

Each run creates private ignored `.local/acceptance-<uuid>/` logs and `report.json`, with per-check status, duration and exit code. Local and deployment status are separate fields. Any local failure returns 1; build/typecheck failure stops dependent checks so stale generated output cannot pass as current evidence. A successful local run returns 0 only in local mode; **deployment remains blocked**. Release mode returns 2 until actual deployment gates have evidence; this is intentional, not a bypass switch.

## Latest completed local run

Evidence directory: `.local/acceptance-6a8a778c-d827-4a26-ac9d-f3b94c5dc9f5/` (ignored; generated files are not a deployable artifact).

| Check | Result | Boundary |
|---|---|---|
| Workspace typecheck | PASS | Type/build contracts, not runtime authentication |
| Backend production build | PASS | No merchant schema migration implied |
| Focused regression suite | PASS — **84 tests** | Merchant locale/dictionary separation and parity, import, reporting, customer boundaries/projections, taxonomy payload/hierarchy/admission, merchant validation, order/refund/email/provider paths |
| Disposable native Medusa schema suite | PASS | Fresh guarded scratch PostgreSQL only; native orders/prices/stock/refunds, Turkish import, customer/address/customer-ID-only order reads, profile/address mutation workflows and preservation guards, guarded selected shipments/residual reservations and multi-shipment delivery with atomic replay/rollback, delivery-guard history-preserving upgrade, review withdrawal/escalation with guarded shipping unblocking and post-delivery full refund, native taxonomy workflows/assignments/bounds and private background accounting/movement exports; synthetic provider I/O |
| Import/report browser suite | PASS | Real components/actions/report BFF with synthetic admin/backend; EN/AR, mobile/RTL/axe/no-JS import/range preview/background job request and private dataset-specific job downloads |
| Blog browser suite | PASS | Real editor/public components with synthetic data/admin, not deployed publication |
| Customer browser suite | PASS | Real EN/AR directory/detail pages, synthetic authenticated admin, production-mode Next headers, search/paging, mobile/RTL/axe/no-JS, errors/empty and escaped content; EN/AR/TR customer editor CRUD/stale/deletion-confirmation and no-JS server actions; not deployed login |
| Turkish dashboard browser suite | PASS | Real production-mode dashboard/proxy/routes/components/actions/BFF; synthetic admin/auth upstream, 39 populated scenarios, open panels, Turkish glyphs, 320/390/1440px, axe, EN/AR, no-JS, preference/filter/token boundaries, taxonomy CRUD and product membership server actions, EN/AR/TR manual delivery and selected-item shipment actions with stale-tab/password rejection, second shipment, review escalation/withdrawal/history and no-JS submission |
| Dashboard production build | PASS | EN/AR/TR local build; not deployed authentication acceptance |
| Storefront production build | PASS | No live purchase/provider acceptance implied |

The latest run used `pnpm test:acceptance:release`: all ten local suites passed, and the command returned **2**, correctly refusing deployment/release approval. No external gate was marked passed.

An earlier run (`.local/acceptance-b6ef4c2e-5fee-43b0-af88-f6ad27e4ab18/`) failed the browser fixture due to a cancellation/navigation race in the synthetic state adapter. The fixture now awaits the cancellation result before simulating worker completion. The latest full run includes that fix; the earlier failure was not reclassified as a pass.

The first Turkish consolidated attempt (`.local/acceptance-740b5cbd-f3aa-49a6-b3b5-de1889ea42cb/`) exposed a stale refund source assertion expecting inline English/Arabic warnings. It was updated to verify only dictionary messages actually referenced by the refund controls; the warning contract remains checked. Subsequent complete runs passed.

A later change must rerun relevant checks; this record is evidence of the named run, not a permanent green status for future source.

## Deployment checks NOT run / not passed

- Docker executable/runtime was unavailable in this sandbox. Image builds, Compose startup, ingress/TLS, target storage and worker operation are unverified.
- No target host, controlled merchant staging dataset, approved provider keys/accounts or sender/domain configuration was supplied or activated.
- No real sandbox purchase/refund or email inbox test occurred. Apple Pay/method/domain and country/provider eligibility are not implied by synthetic adapters.
- No second-brand clean deployment, restored-copy upgrade, target load/failure testing, off-host backup restoration or production handover occurred.
- Turkish dashboard implementation is locally complete; target-host language/auth/email acceptance remains external. Complete performance analytics, wider merchant lifecycle and legal invoice/compliance implementation remain open functionality, not merely external test blockers.
- Fiscal signing/certificates/authority submission and qualified legal/tax review cannot be certified by a local build.

## Target acceptance execution plan

When the deferred prerequisites are available immediately before approved test deployment:

1. Freeze a versioned artifact; inventory additive migrations and source gates. Back up DB/media/notification journals/payment evidence. Use an independent restricted staging copy, never reseed merchant data.
2. Privately provision installation-specific secrets, gateway sandbox accounts, storage and sender/domain eligibility. Preserve existing mail routing; no credentials in chat/Git. Apply only approved provider-issued DNS changes.
3. Validate Docker config/images, startup/health, trusted HTTPS origins/session cookies, private backend/storage and shared-lock/worker behavior. Keep live payment and notice gates off unless the corresponding sandbox test explicitly requires them.
4. Exercise real authenticated merchant/customer HTTP ownership, recovery, product edit/publication, import/confirmation/status/download, reports, Blog publication and supported purchase/order/shipment/full-refund journeys. Test anonymous/cross-session rejection and EN/AR/TR only once complete localization exists.
5. Verify provider-side and inbox evidence, webhook idempotency/out-of-order events, unknown outcomes, no blind retries, stock reconciliation and invoice/credit-note semantics only where implemented and approved.
6. Run target-hardware load, crash/restart and restore rehearsals; compare order/payment/stock/mail/import histories and prove no replay or duplicate effects. Validate second merchant isolation and clean-install/upgrade preservation.
7. Record per-gate evidence and residual risks. Missing/failed evidence stays blocked. Test deployment acceptance and production launch are separate decisions.
