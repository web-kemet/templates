# Capture/refund movement reports

**Locally implemented and verified, not deployed/provider acceptance or complete sales analytics.** See [Current checklist](CURRENT-CHECKLIST.md) for whole-product delivery status.

## Why this is a separate dataset

The existing `order-accounting-v1` groups orders by **order creation date**, then reads their current native summaries. Its refund total is not refunds occurring during the selected period. Rather than relabel that total, the new **Capture/refund movements by recorded time** dataset uses actual native movement records and a separate `payment-movements-v1` contract.

Audit basis: pinned Medusa **2.23.2** order schema and native order-summary calculations. Stored `order_summary.totals` provides original/current order amounts and paid/refunded/transaction/credit/accounting totals; it does not directly persist all the item/shipping/discount/tax breakdowns shown by computed native order DTOs. This slice does not invent those missing component values or treat them as zero. Proper gross sales, discounts, shipping, tax, returns-adjusted net sales and dashboard reconciliation still need a separately validated native-component projection.

## Merchant journey and compatibility

EN/AR dashboard → Order reports → choose **Report dataset** → **Capture/refund movements by recorded time** → timezone and dates/preset → Review range → direct XLSX/CSV or private background job.

- Existing links/jobs without a dataset remain **order accounting**. Stored legacy accounting files are not regenerated or reinterpreted.
- New query/queue filter: `dataset=movements`; `dataset=accounting` explicitly selects the original dataset. Unknown/array/object values reject. The dataset is preserved in pinned links, queue filters and job status.
- Direct limit: **5,000 movement events**. Background limit: **20,000 movement events / 8 MiB**. These are event limits, not order limits; an order can have multiple captures/refunds. Oversized/ambiguous reports reject in full, never truncate.
- Same owned job lifecycle, shared global quotas, expiry, audit, hash verification, worker resource limits and private BFF download contract as [private report jobs](PRIVATE-REPORT-JOBS.md). No new migration or provider connection is required by this dataset.
- Fixed filenames identify the dataset: `payment-movements-v1.csv` / `.xlsx`. No arbitrary server filename is reflected into response headers.

## Recognition and source rules

One read-only repeatable-read snapshot selects committed, non-deleted native `capture` and `refund` rows, joined through live `payment` → `order_payment_collection` → non-deleted, non-draft native order. All eligible order statuses, including canceled, are included.

**Recognition time is the native capture/refund row's `created_at`.** Order creation time does not determine inclusion. Date ranges use the selected timezone's real local-day boundaries converted to UTC, with inclusive start/exclusive end, further bounded by snapshot cutoff. This is the time the application recorded a movement, not necessarily the provider's economic event or bank-settlement time.

- Authorizations, uncaptured payment amounts and pending custom refund requests without a native refund row are not counted as captures/refunds.
- Orphan/unlinked movements, soft-deleted events/payments/links/orders and draft orders are excluded. Exclusions and missing-history limitations are exported as metadata; this is not a provider-statement reconciliation or proof of complete bank history.
- Multiple live order associations for a selected payment collection, repeated `(kind, movement_id)`, currency mismatch or invalid/missing/negative decimal amount reject rather than double count or fill zero.
- Capture and refund IDs are separately namespaced by kind. Multiple distinct partial captures/refunds on the same payment count separately. A zero-amount native record, if retained, counts as one event with zero amount.
- No gateway API, customer name/email/address, payment credentials or provider payload is queried/exported. Native order and event IDs remain private business data.

## Metrics: `payment-movements-v1`

Per currency only, never combined across currencies:

| Column | Meaning |
|---|---|
| `capture_count` | Number of included native capture records, not paid-order count |
| `refund_count` | Number of included native refund records, not refunded-order count |
| `captured_amount` | Exact sum of included native capture amounts |
| `refunded_amount` | Exact sum of included native refund amounts |
| `net_recorded_amount` | Captured minus refunded in this selected period; may be negative |

Amounts use major currency units and exact decimal text, preferring native raw decimal values. No floating-point aggregation or FX conversion. This does **not** mean net sales, profit, fees, tax liability, provider acceptance, bank settlement or legal invoice issuance. Refunds for older orders may exceed captures within a selected period; the negative net is valid and must not be clamped to zero.

Details contain kind, movement ID, recorded UTC timestamp, order ID/display ID, currency and amount. XLSX sheets: `Metadata`, `Currency summary`, `Movements`; all values are explicit strings. CSV includes metadata and summary/detail blocks with the same formula-prefix neutralization as existing reports. No formula objects/macros/hyperlinks are generated.

## Evidence and remaining work

- **6 focused movement tests**: exact event counts/amounts, separate currencies, refund-only negative periods, empty results, invalid/missing/ambiguous/duplicate source rejection, strict dataset allowlist, event-time SQL filtering with Istanbul UTC boundaries, snapshot/limits, CSV injection protection, typed-string XLSX and isolated background rendering (5,001 and 20,000 events), rejection at 20,001.
- Disposable native suite: actual captured-payment records → movement queue → worker XLSX → owned private download; confirmed native full-refund/cancellation fixtures check that retained refund IDs are included in movement CSV. All provider traffic remains synthetic. No merchant database was touched.
- Real EN/AR report pages/actions/BFF with synthetic admin/backend: dataset survives review, pinned links and background request; ready private movement download receives the correct fixed filename; existing ownership/mobile/axe/no-JavaScript paths remain covered. Not deployed authentication acceptance.
- Consolidated release-mode run: **all eight local suites passed, 66 focused regressions**. Release exit **2** correctly indicates deployed acceptance is still blocked. [Acceptance evidence](CONSOLIDATED-ACCEPTANCE.md).

Still open: gross/discount/tax/shipping/returns-adjusted net-sales metrics, populated dashboard KPI reconciliation, beyond-limit processing/storage, Turkish merchant UI, target load/HTTP/backup/worker acceptance and real-provider/accountant reconciliation. Do not advertise this as complete financial reporting or certified accounting.
