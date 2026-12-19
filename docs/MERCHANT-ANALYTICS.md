# Merchant reports and analytics — closeout

Review: 2026-12-09. **Implemented and locally verified for the bounded reporting
scope below. Connected deployment/load acceptance remains open.** Overall product
progress remains approximately 50%, not a release readiness score.

## Merchant workflow

Dashboard → Reports (`/en/reports`, `/ar/reports`, `/tr/reports`). Select the calendar
timezone and preset or custom inclusive dates, then review the range. The same pinned
calendar selection feeds the dashboard and download links. No-JavaScript range review
and export actions are supported.

The dashboard shows:

- Eligible order count and native capture/refund event count.
- Per-currency order count, original/current order totals, paid/refunded to date.
- Per-currency capture/refund counts, amounts and captured minus refunded.
- Translated order-status distribution, including canceled orders.
- Daily order counts/current totals by local creation date and currency. The latest
  31 date/currency rows appear first; an accessible native disclosure reveals **all**
  older rows within the bounded result. Days with no orders are omitted, not zero-filled.
- Selected calendar timezone and both independent UTC snapshot timestamps.

### Metric definitions

The accounting view selects **orders created in the range**, then reads their current
native accounting. A refund later than the selected period can therefore change an old
order cohort's refunded-to-date total. Canceled orders stay included. This is deliberate,
not a historical as-of ledger or sales recognition model.

The movement view selects native capture/refund **records created in the range**, even
when their orders were created earlier. It excludes authorizations and unrecorded pending
refund commands. This is application-record time, not bank settlement time. Its snapshot
is separate from accounting; they are not advertised as one atomic combined snapshot.
Relative presets are resolved once to shared calendar dates, preventing a midnight
boundary from selecting different days between the two reads.

Amounts preserve native decimal precision and are aggregated without floating-point
money arithmetic. Currencies are never combined or converted. Order counts are not
capture counts; captured minus refunded is not profit. Neither dataset is a tax report,
legal invoice, gateway reconciliation, gross/net-sales statement or settlement promise.

## Exports, bounds and security

- [CSV/XLSX accounting contract](ORDER-ACCOUNTING-REPORTS.md).
- [CSV/XLSX movement contract](PAYMENT-MOVEMENT-REPORTS.md).
- [Private background job workflow and recovery](PRIVATE-REPORT-JOBS.md).

Direct analytics/downloads accept up to **5,000 orders and 5,000 movement events** per
selected dataset. Analytics is all-or-error if either read exceeds its bound or has
incomplete/ambiguous accounting: it never silently truncates or fills unknown money
with zero. Narrow the range. Background downloads support **20,000 rows / 8 MiB**,
with owned expiring files and explicit budgets; they do not remove the dashboard bound.

Only authenticated merchant user actors may access the backend routes. Customer actors
are rejected; the dashboard BFF keeps bearer tokens server-side. Responses are private,
no-store. No customer contact details or provider credentials enter reporting datasets.
CSV formula prefixes are neutralized; XLSX amounts are text to preserve precision.
Failed/abandoned background exports require a new explicit request, never money replay.

## Verification and deployment gate

- `pnpm test:reports`: accounting, calendar ranges, native-event aggregation, CSV/XLSX,
  private job/resource bounds, exact analytics/local days/DST and midnight pinning.
- Full disposable native schema suite: real Medusa accounting, customer/order ownership,
  exact per-currency analytics and owned background jobs/download lifecycle. External
  payment/email transport in this runner is synthetic, not provider acceptance.
- Production dashboard browser suite: populated analytics, translated statuses/timezone,
  older-row disclosure, EN/AR regressions, Turkish UI, narrow/wide layouts and automated
  accessibility. Admin responses are synthetic; this is not connected deployment proof.
- Whole-repository typecheck and backend build pass.

Before deployment sign-off, run the actual dashboard/backend/worker stack on the target
host with representative mixed paid/refunded/discounted orders. Reconcile native totals
and exports, verify real user/customer HTTP isolation and private download headers, then
exercise worker restart/expiry, backup/restore, concurrent load and disk/storage budgets.
The checks above establish local functional correctness, not target throughput.

## Deliberate limits

No unlimited history/export engine, currency conversion, profit/COGS, fiscal invoices,
provider settlement import, historical snapshots, or gross/tax/shipping/net-sales
allocation dashboard is claimed. These are separate extensions, not silently calculated
from the four native order totals. The remaining delivery gates are operational/connected
acceptance, not a claim that those wider accounting products have been implemented.
