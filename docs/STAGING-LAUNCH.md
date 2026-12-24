# Connected staging launch checklist

> **Historical planning snapshot:** the early percentages and implementation/connection cells below are superseded by [current project status](PROJECT-STATUS.md) and the [master delivery report](PRODUCT-DELIVERY-REPORT.md). Do not use this old table to infer the current hosted release or missing implementation. No new deployment acceptance is recorded here.


**Current objective:** a real integrated staging product, not a frontend-only demo. Overall full-delivery progress is about 50% (planning range 45–60%), not production readiness; see the [master product report](PRODUCT-DELIVERY-REPORT.md). A native/local check does not change a deployed verification cell to passed.

Definitions: **Implemented** describes shipped code/configuration; **Connected** means actual required runtime services are configured/reachable; **Verified on deployment** requires evidence from the intended deployment, not fixtures or this editor workspace. “Not verified” is not a claim that something failed.

| Deliverable | Implemented | Connected | Verified on deployment |
|---|---|---|---|
| Matching backend/dashboard/storefront images and Compose | Candidate; Docker execution pending | Not on target host | Not verified |
| PostgreSQL + native schema/relationship migrations | Yes; new fresh-migration service | Isolated native PostgreSQL checked; target pending | Not verified |
| Bare installation without demo seeds | Operator provisioning implemented; native and actual backend HTTP checks passed | Target pending | Not verified |
| Single merchant protected first-run onboarding | Incomplete | Not applicable yet | Not verified |
| Redis cache/events/locks and shared backend workers | Configuration and scheduled jobs exist | Target pending | Not verified |
| Durable S3 media | Provider configuration exists | Target pending | Not verified |
| DNS/TLS, trusted proxies and real session cookies | Configuration candidate | Target pending | Not verified |
| Merchant/customer authentication and recovery | Existing implementation; first-run setup still open | Actual email/host pending | Not verified |
| Catalog/content/Blog and management | Implemented local slices; verify supported scope | Actual stack pending | Not verified |
| Discount management | Basic percentage editor; broader agreed scope incomplete | Native API integration exists; target pending | Not verified |
| Reports and meaningful analytics | Exports/accounting/movements implemented; full metrics incomplete | Native database projections exist; target pending | Not verified |
| Merchant shipping/returns/restocking/refunds | Bounded local implementations; staging installation gates | Target/provider pending | Not verified |
| Customer-facing order/return/refund lifecycle | Incomplete | Not applicable yet | Not verified |
| Brevo verification/recovery email | Adapter/auth rollout exists; wired in Compose | Actual service/sender pending | Not verified |
| Lifecycle notifications | Some existing events only; broader lifecycle incomplete; Compose flags off | Actual provider pending | Not verified |
| Stripe/iyzico/Moyasar/NOWPayments and eligible wallets | Bounded test paths; live activation and some release gates unfinished | Actual provider sandboxes pending | Not verified |
| Backup/restore, restart safety and second client install | Procedure candidates; acceptance open | Target pending | Not verified |

## Work order

1. Finish packaging/first-install and protected merchant onboarding; deploy the real stack and verify DB, storage, workers and HTTPS sessions.
2. Finish customer lifecycle, agreed discount scope and validated merchant analytics against real application paths.
3. At that point, configure actual provider sandboxes and Brevo using secure deployment settings; no credentials in chat.
4. Exercise UI/API journeys on deployment, including ownership rejection, payments/stock/refunds, restart and recovery. Maintain focused regressions, not a new demonstration framework.
5. Record actual evidence and residual defects here before live-release approval. No live activation merely by exchanging keys.

## Current concrete blockers

- Docker is unavailable in this workspace; no Docker image/Compose/Caddy runtime acceptance has occurred.
- No target-host/domain/S3/Redis/provider credentials have been supplied or requested for this step; do not invent a connected deployment.
- Fresh operator provisioning now works natively, but protected merchant onboarding and subsequent market/shipping setup are not yet a turnkey installer.
- Existing Compose intentionally omits payment activation settings and forces order-email flags off. Those need reviewed integration work; extra env lines alone do not connect them.

See [fresh installation](FRESH-INSTALLATION.md), [operator environment](OPERATOR-ENVIRONMENT.md) and [deployment](DEPLOYMENT.md). Update these states when actual work/evidence changes, not when another local suite passes.
