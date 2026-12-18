# Consolidated acceptance — local passed, deployment blocked

Current delivery scope and blockers: [Current checklist](CURRENT-CHECKLIST.md). Overall **~60% estimate, not production-ready**.

## Repeatable commands

```sh
pnpm test:acceptance:local
# Same local checks, but exits 2 if local checks pass while deployment remains blocked:
pnpm test:acceptance:release
```

The runner does not deploy, activate gateways/email, install into a merchant database, load a deployment `.env`, request credentials or change DNS. It uses existing disposable/synthetic suites. Its inherited environment should be an isolated development environment, not production. Never point development fixtures at merchant data.

Each run creates private ignored `.local/acceptance-<uuid>/` logs and `report.json`, with per-check status, duration and exit code. Local and deployment status are separate fields. Any local failure returns 1; build/typecheck failure stops dependent checks so stale generated output cannot pass as current evidence. A successful local run returns 0 only in local mode; **deployment remains blocked**. Release mode returns 2 until actual deployment gates have evidence; this is intentional, not a bypass switch.

## Latest completed local run

Evidence directory: `.local/acceptance-8a816ac4-7d03-45cb-8101-89489878979c/` (ignored; generated files are not a deployable artifact).

| Check | Result | Boundary |
|---|---|---|
| Workspace typecheck | PASS | Type/build contracts, not runtime authentication |
| Backend production build | PASS | No merchant schema migration implied |
| Focused regression suite | PASS — **58 tests** | Import, reporting, merchant validation, order/refund/email/provider paths |
| Disposable native Medusa schema suite | PASS | Fresh guarded scratch PostgreSQL only; native orders/prices/stock/refunds, Turkish import and accounting exports; synthetic provider I/O |
| Import/report browser suite | PASS | Real components/actions/report BFF with synthetic admin/backend; EN/AR, mobile/RTL/axe/no-JS import and timezone-range preview |
| Blog browser suite | PASS | Real editor/public components with synthetic data/admin, not deployed publication |
| Dashboard production build | PASS | No Turkish dashboard completion implied |
| Storefront production build | PASS | No live purchase/provider acceptance implied |

The preceding baseline release-mode run (`.local/acceptance-bf6cf4b8-7063-4779-a6fd-adcd2f4cfb77/`) also exercised `pnpm test:acceptance:release`: all eight local checks passed and the command returned **2**, correctly refusing release/deployment acceptance. No failure was reclassified as a deployment pass.

A later change must rerun relevant checks; this record is evidence of the named run, not a permanent green status for future source.

## Deployment checks NOT run / not passed

- Docker executable/runtime was unavailable in this sandbox. Image builds, Compose startup, ingress/TLS, target storage and worker operation are unverified.
- No target host, controlled merchant staging dataset, approved provider keys/accounts or sender/domain configuration was supplied or activated.
- No real sandbox purchase/refund or email inbox test occurred. Apple Pay/method/domain and country/provider eligibility are not implied by synthetic adapters.
- No second-brand clean deployment, restored-copy upgrade, target load/failure testing, off-host backup restoration or production handover occurred.
- Turkish dashboard, complete performance analytics and legal invoice/compliance implementation are still open functionality, not merely external test blockers.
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
