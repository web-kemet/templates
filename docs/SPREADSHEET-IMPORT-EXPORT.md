# Merchant spreadsheet import and performance export

**Current status:** bounded create-only bulk product upload v1 is implemented and locally verified in EN/AR, including Turkish supplier XLSX/CSV lists. Bounded native order-accounting and event-period capture/refund XLSX/CSV exports are now locally verified; complete performance analytics, beyond-20,000-history processing and Turkish dashboard localization remain unfinished; merchant-timezone presets and range review are locally verified. No real merchant data or deployment was changed. Whole-project delivery status: [current checklist](CURRENT-CHECKLIST.md).

## Bulk product/item upload — locally implemented v1

See [implementation, security limits and verification](BULK-PRODUCT-IMPORT.md) for the authoritative contract.

- [x] Turkish headers/source fields, reordered recognized columns, semicolon CSV, decimal-comma prices, Unicode Turkish SKUs and preserved untranslated source; no automatic translation or publication.
- [x] Versioned XLSX/UTF-8 CSV templates and authenticated store/category/collection reference CSV.
- [x] New draft products and variants, merchant-supplied EN/AR content, unique handles/SKUs, one enabled currency/price per variant, existing category/collection links, and tracked initial stock at the one linked shipping point.
- [x] Upload → bounded parser → row validation → complete-field preview → explicit unchanged-preview confirmation → durable background job → downloadable per-row CSV validation/results.
- [x] Create-only, no update mode or title matching, no publication, stock resets, silent deletions, backorders or remote media fetches. Multi-option-axis mapping and multiple price rows per SKU are deliberately unsupported in v1.
- [x] Same authenticated merchant owns every preview/job/action/download. No staff or role hierarchy. File/ZIP/cell/row/product limits, upload budgets, resource-limited parser, formula-safe CSV, canonical hashes and append-only audit.
- [x] Duplicate/expired/stale preview and catalog change checks; concurrent confirmation/workers, cancellation, crash/no-takeover, honest partial failure and independent product outcomes. Native workflows create new entities without bypassing existing checkout/payment protections.
- [x] Local parser/security tests, actual disposable native catalog/stock/schema acceptance and isolated populated EN/AR browser/action, mobile/RTL/axe/no-JavaScript checks.
- [ ] Real authenticated deployed HTTP, worker restart/reconciliation, target-server load, and restored-copy upgrade/backup acceptance. These are deferred deployment checks, not additional spreadsheet scope.
- [ ] Turkish merchant UI: remains its own planned localization slice; no partially translated route is exposed.

## Bounded order-accounting extract — locally verified, partial reporting delivery

See [contract, security and evidence](ORDER-ACCOUNTING-REPORTS.md). Authenticated EN/AR reports download actual native summaries as XLSX/CSV, with exact currency-separated current accounting totals and named-timezone presets/custom/all-retained-history ranges, with exact UTC boundary preview. Direct downloads exceeding 5,000 orders reject instead of truncating. Owned background jobs now support up to 20,000 orders / 8 MiB, with stable private files, status, expiry, budgets and durable audit; larger or incomplete/ambiguous reports still reject. See [private jobs](PRIVATE-REPORT-JOBS.md). No customer contact/address data is selected. This is not gross/net sales, profit, movement-period reporting or a legal invoice.

- [x] Actual native current-accounting records, structured XLSX/CSV, metadata/cutoff, separate currency totals and exact decimal text.
- [x] Authenticated private bounded downloads, CSV formula neutralization, typed-string XLSX and generic errors.
- [x] Focused tests, actual disposable native summaries, and EN/AR populated synthetic report-page/BFF mobile/axe acceptance.
- [x] Bounded background queue/status/cancel/private downloads, fixed snapshot files, expiry/redaction, budgets, audit and resource-limited rendering up to 20,000 orders.
- [ ] Full performance-report contract below remains open; the extract is not completion of that broader requirement.

## Capture/refund movement dataset — locally verified

See [metric/source contract and evidence](PAYMENT-MOVEMENT-REPORTS.md). The dataset recognizes native capture/refund rows by **event record creation time**, not order creation date, with separate currency totals, event counts and exact captured-minus-refunded amount (including refund-only negative periods). It supports the same reviewed timezone ranges, direct/private background downloads and bounds. This closes the movement-period distinction, not gross/net sales, provider/bank reconciliation or full analytics.

## Full business-performance reporting — remaining requirements

- [ ] Provide `.xlsx` report downloads; consider CSV for individual datasets. Do not export
      a screenshot/chart image in place of structured data. Use actual Medusa records.
- [x] Bounded accounting export date presets: today, yesterday, last 7 days, last 30 days, this month, previous month,
      year-to-date, custom from/to and **all-time**. Display exact range and timezone before
      download; all-time means all retained accessible history, not fabricated missing data.
- [x] Bounded accounting export defines inclusive merchant-local dates converted to UTC half-open intervals;
      test DST/month/year boundaries, invalid/reversed ranges and empty results. All-time
      has no artificial start date, but direct exports reject over 5,000 and background exports over 20,000 orders; beyond-limit history processing remains open.
- [ ] Define metric contracts: orders, gross sales, discounts, tax, shipping, refunds and
      net sales with explicit status/date recognition rules. Do not imply profit/margin
      when product costs/fees are unavailable. Distinguish refunded amount vs refund count.
- [ ] Separate currency sheets/totals; never sum unlike currencies or invent FX conversions.
      Include report generation time, timezone, applied filters, currency, schema/metric
      version and incomplete-retention limitations. Reconcile totals with dashboard views.
- [ ] Permissioned, audited background generation/pagination for large/all-time datasets,
      consistent data cutoff, progress/errors, expiring private download links, retention
      cleanup and repeatable reconciliation. Do not expose public report URLs.
- [ ] Minimize personal data by default and separate financial export from customer PII
      permission. Neutralize spreadsheet-formula injection in all untrusted text (including
      titles/SKUs and CSV cells beginning with =,+,-,@); write explicit cell types.
- [ ] Verify authorization/cross-job access, signed-link expiry, formula injection, statuses,
      refunds, multicurrency, missing history, empty/all-time/large reports and AR/EN/TR labels.

ExcelJS 4.4.0 (MIT) is selected for the import templates/reader, with bounded parsing and scoped patched transitive overrides documented in `BULK-PRODUCT-IMPORT.md`. It is also used for the bounded accounting writer. Beyond-limit history processing remains unimplemented. No existing merchant uploads or business reports were run.
