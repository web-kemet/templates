# Private background order-accounting exports

**Locally implemented and verified; not deployed acceptance or complete analytics.** Authoritative whole-product status: [Current checklist](CURRENT-CHECKLIST.md), **approximately 50% overall estimate, not production-ready**.

## Merchant journey

EN/AR/TR dashboard → Order reports → choose timezone/preset/custom dates → Review range → **Generate background report** (XLSX or CSV). Server action queues an owned job, then redirects to `/en/reports/jobs` or `/ar/reports/jobs`. Refresh displays queued/generating/ready/failed/canceled/expired state, selected local dates/timezone, file expiry and, after success, snapshot time and order count. Queued jobs can be canceled; running jobs cannot be canceled through this UI.

Completed files download through authenticated `/api/merchant/reports?job=rpt_…`, not a public object link. Tokens stay server-side. Range review and queue/cancel actions also work without JavaScript. Existing direct downloads remain available up to 5,000 orders or movement events.

## Contract and bounds

- Background jobs support up to **20,000 orders or movement events**, with at most **8 MiB** output. More rows or bytes fail the entire job, never silently truncate. All-time means all retained eligible history only when it fits those bounds; this is not unlimited-history processing.
- **One globally queued/running job**, **10 accepted jobs per rolling 24 hours per installation** (including subsequent failed/canceled jobs). **100 successful private downloads per actor per rolling 24 hours**. Queuing and budget decisions serialize with PostgreSQL advisory locks; a partial unique index independently enforces one active job.
- Relative date presets are resolved and pinned when queued. Native accounting is read at **worker execution**, not queue time or range-preview time. One repeatable-read snapshot with an eight-second statement timeout selects all bounded eligible order summaries or native movement records consistently. It does not use offset pagination across changing live data or retain a long-lived database cursor.
- The selected dataset is preserved in pinned filters, status and fixed download filenames. Legacy files/jobs without a dataset remain accounting. The new [movement contract](PAYMENT-MOVEMENT-REPORTS.md) recognizes native capture/refund events by record creation time; event counts are not order counts. Existing [accounting metric semantics](ORDER-ACCOUNTING-REPORTS.md) are unchanged: order-creation cohort, native current summary totals, exact decimal text, separate currencies. This is not cash movement during the interval, gross/net sales, profit, a tax report or a legal invoice. No customer contact/address or provider credential fields are selected.
- Formatting uses a worker thread with **256 MiB old-generation / 32 MiB young-generation limits**, **45-second deadline**, and an empty environment (no application credentials). The worker receives only the bounded snapshot and format. This is resource isolation, **not an OS security sandbox**. Failure/OOM/oversize/deadline yields failed, not partial-ready output.
- The complete result is stored privately as database `bytea`, with SHA-256 integrity hash, row count and snapshot timestamp. Repeated successful downloads return the same bytes rather than re-querying live accounting. Download checks hash, expiry, completed state, actor and random job ID before returning bytes; it records a download audit event.
- Downloads expire **24 hours after request creation**, not completion. Download rejection is immediate after expiry even before cleanup runs. The once-per-minute scheduler clears expired content and records expiry. Database backups may retain copies according to backup policy; worker cleanup does not erase old backups.

## Durable lifecycle and recovery

`queued → running → complete | failed`; queued jobs may become canceled. Expired active/completed jobs become expired and clear content. Claiming uses row locks / SKIP LOCKED, plus a fresh claim token. A file becomes ready only in the transaction that writes bytes/hash/count/snapshot and its completion audit.

A running job older than 15 minutes is failed/abandoned, with claim invalidated. It is **not automatically retried or taken over**. A late renderer cannot overwrite that terminal state because finalization compares state and claim token. Failed/abandoned jobs require a new explicit merchant request after checking limits; this may use a later accounting snapshot. No financial, product, inventory or email operations are replayed.

Audit events (`queued`, `started`, `complete`, `failed`, `abandoned`, `canceled`, `expired`, `download`) are append-only, with update/delete/truncate guards. Failed attempts do not expose native SQL/parser stacks or raw file bytes through status. Job metadata/history remains for reconciliation; broader audit/backup retention policy still needs operational approval.

## Installation

Additive migration `Migration20261209000100` creates only report jobs/audit tables, indexes and audit guards. It does not reseed or modify native order/payment data. Normal backup/migration procedures are required. Populated rollback deliberately refuses to drop report history. The native tests apply this migration only to a guarded disposable schema; no merchant database was migrated.

Backend APIs: authenticated `/admin/merchant-report-jobs`, `/:id`, `/:id/download`; POST bodies capped at 4 KiB. Native admin authentication/session fencing plus explicit user actor validation apply. Status/list/download are actor-owned; no caller-supplied actor ID, storage path, SQL or download filename is accepted. Backend job status excludes bytes, hash and claim token. BFF accepts only the fixed job ID grammar and fixed backend route, validates download media type, rejects redirects, caps bytes/time, and uses private/no-store/nosniff headers and fixed filenames.

Scheduler: `merchant-report-export`, once per minute, expiry plus one job per tick. Migration must be applied before starting the new backend. Production throughput, concurrent memory load with other application work and database storage/WAL/backup budgets still require target-hardware acceptance.

## Verification

- Focused job tests: actor rejection before services; actual isolated CSV/XLSX rendering at 5,001 rows; actual 20,000-row XLSX; rejection at 20,001. Broader reporting tests preserve exact money, currency separation, filters and formula safety.
- Disposable native schema: actual native summaries → owned queue → concurrent single claim → worker render → stable private download; wrong actor rejection; no bytes in status; corruption rejection; cancellation; render failure/no retry; stale claim/late-result discard; expiry/redaction; 10-job global budget; 100-download budget; append-only audit; populated rollback refusal; actual scheduler entrypoint.
- Browser: actual report pages/actions/BFF with synthetic admin/backend; EN/AR queue → status → cancel; ready private download; 320px/axe; no-JavaScript range preview and job request. These fixtures are not real deployed login/provider acceptance. A browser-fixture navigation race was fixed by awaiting cancellation navigation before changing synthetic worker state; the subsequent full run passes.
- Consolidated release-mode invocation: **all eight local suites passed**, **66 focused regressions**; release exit code **2** correctly indicates deployment blocked. See [full acceptance record](CONSOLIDATED-ACCEPTANCE.md).

## Remaining reporting work

Bounded dashboard analytics and Turkish reporting labels are implemented; see
[analytics closeout](MERCHANT-ANALYTICS.md). Operational retention/rate/load acceptance
and actual deployed HTTP/worker restart/storage/backup-restore checks remain open.
Larger-than-20,000-row processing and gross/tax/shipping/net-sales allocation models
are separate extensions. This is not an unlimited export engine or compliant invoice system.
