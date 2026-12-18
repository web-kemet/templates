# Merchant spreadsheet import and performance export

**Current status:** bounded create-only bulk product upload v1 is implemented and locally verified in EN/AR, including Turkish supplier XLSX/CSV lists. Business-performance/statistics spreadsheet exports and Turkish dashboard localization remain planned, not implemented. No real merchant data or deployment was changed. Overall ~53%, not production-ready.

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

## Download business-performance data as spreadsheets

- [ ] Provide `.xlsx` report downloads; consider CSV for individual datasets. Do not export
      a screenshot/chart image in place of structured data. Use actual Medusa records.
- [ ] Date presets: today, yesterday, last 7 days, last 30 days, this month, previous month,
      year-to-date, custom from/to and **all-time**. Display exact range and timezone before
      download; all-time means all retained accessible history, not fabricated missing data.
- [ ] Define inclusive merchant-local date inputs converted to UTC half-open intervals;
      test DST/month/year boundaries, invalid/reversed ranges and empty results. All-time
      has no artificial start date but still uses bounded background processing.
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

ExcelJS 4.4.0 (MIT) is selected for the import templates/reader, with bounded parsing and scoped patched transitive overrides documented in `BULK-PRODUCT-IMPORT.md`. This is not a selection/implementation of the planned reporting engine. No existing merchant uploads or business reports were run.
