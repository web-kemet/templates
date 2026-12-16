# Merchant spreadsheet import and performance export

Status: confirmed requirements, **planned — not implemented/accepted**. Covers the
merchant dashboard, including planned English/Arabic/Turkish localization. These are
not claims that existing native import/export endpoints deliver this full workflow.

## Bulk product/item upload

- [ ] Download a versioned `.xlsx` template with sample rows, required columns and
      instructions. Offer CSV compatibility with explicit UTF-8/delimiter rules; confirm
      final supported formats during implementation rather than accepting arbitrary files.
- [ ] Support products and variants, SKUs, merchant-provided localized content, currency
      prices, categories/collections and location-specific stock through Medusa workflows.
      Define row grouping and references explicitly. No invented content/prices/claims.
- [ ] Upload -> parse -> validate -> preview create/update/error counts and per-row issues
      -> explicit confirmation -> background import -> downloadable result/error report.
- [ ] Create-only default; updates require explicit mode and stable merchant-owned IDs/SKUs
      plus revision/conflict checks. Duplicate/missing identities reject; no silent matching
      by title, deletion of omitted products, inventory resets or publication by accident.
- [ ] Define inventory absolute-vs-adjustment semantics and location mapping before apply.
      Report partial success honestly with stable row/job identity, bounded batches, safe
      retry and audit; do not claim a multi-module workbook is one atomic transaction.
- [ ] Separate validate/import permissions, bounded file/uncompressed ZIP/row/cell sizes,
      malicious/corrupt workbook handling, no macros/formula execution or arbitrary remote
      image fetches. Review image handling and SSRF policy before adding URL-based imports.
- [ ] Respect active payment quote/inventory protections. Bulk uploads cannot bypass the
      same authoritative writer controls required for admin/native/background operations.
- [ ] Verify restored-copy upgrade/non-destructive behavior, duplicates, stale revisions,
      mixed currencies/variants, AR/TR characters, large jobs, cancellation and job access.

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

No library selected/installed yet. Choose a maintained parser/writer with appropriate
license/security review; do not add a conflicting UI stack or assume XLSX is safe because
it is “just a spreadsheet”. No merchant uploads, reports or data changes occurred here.
