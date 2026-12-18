# Bounded order-accounting exports

**Locally verified slice, not complete business analytics, legal invoices or deployment acceptance.** Current whole-project status lives in [Current checklist](CURRENT-CHECKLIST.md).

## Merchant path

Authenticated dashboard → **Order reports**, `/en/reports` or `/ar/reports`. Choose an inclusive UTC date range and XLSX/CSV, or use the separate all-retained-history links. Actual download passes through the authenticated fixed-path Next BFF `/api/merchant/reports` to `/admin/merchant-reports`. It never exposes the bearer token to browser JavaScript or a public object URL. No external provider is called.

- Maximum **5,000 orders** per report; 5,001 results reject the entire report. This is NOT unlimited all-time processing. Narrow the date range when rejected.
- One UTC repeatable-read, read-only PostgreSQL snapshot; eight-second SQL statement timeout. Snapshot timestamp is exported. Order creation range is `[from 00:00 UTC, day after to 00:00 UTC)`, also bounded by snapshot cutoff.
- Canonical `YYYY-MM-DD` dates only, both required together; invalid/reversed dates, unsupported query keys/formats and repeated BFF parameters reject. No caller-provided SQL/table/path/filename.
- Exclude native draft orders and soft-deleted orders; include other statuses, including canceled. Join each order's live summary at its current version. Missing summary/value, invalid currency, duplicate joined order or unsupported numeric representation rejects; never turn missing accounting into zero.
- No customer names, emails, addresses, IPs, payment identifiers, tokens or provider credentials are selected. Order IDs/display IDs are included for merchant reconciliation and remain private business data.

## Metric contract: `order-accounting-v1`

Each detail row exports native `original_order_total`, `current_order_total`, `paid_total`, `refunded_total`, alongside order ID/display ID, creation time, status and currency. Prefer native raw decimal values where present, falling back to native summary decimal serialization. Exact decimal text is preserved (up to 30 integer/20 fractional digits per input). Aggregation uses BigInt-backed decimal arithmetic, not JavaScript floating point.

**Recognition:** current summary accounting at snapshot for orders CREATED in range. This is not payments captured/refunded DURING the date range. Do not label it gross sales, net sales, cash flow, tax liability, revenue recognition or profit. A canceled/refunded order remains in its creation cohort; native summary semantics remain authoritative.

- XLSX: `Metadata`, `Currency summary`, `Orders`; summaries never combine currencies. Amounts are explicit text to avoid Excel precision loss. Convert to numeric for spreadsheet analysis only with awareness of Excel's precision limits.
- CSV: metadata block, currency-summary block, detail block; UTF-8 BOM, quoted and formula-prefix-neutralized cells. Not a single flat table importer format.
- No formula objects, active hyperlinks, remote media or macros are written. XLSX text beginning `=` remains a string, not a formula. CSV untrusted formula prefixes receive a protective apostrophe.
- Metadata records version, UTC cutoff/range, exclusions, currency/decimal rules, row count and missing-history limitations. Deleted/expired historical data cannot be reconstructed by this export.

## Security and failure behavior

Native admin authentication/session fencing remains in force; the route additionally requires a user actor with a valid user ID before resolving services. BFF has a fixed allowlisted backend path, forwards token server-side, refuses redirects, uses a 20-second timeout and eight-MiB response cap, sets private/no-store/nosniff and fixed attachment filenames. Failures expose generic guidance, not database errors. No stored report files/jobs/download URLs or financial mutations are created.

This bounded synchronous slice has no durable export audit, job queue, per-day budget, private expiring download store or large-history scheduler. Those are outstanding requirements before calling the full reporting feature complete; production concurrency/rate controls also require target acceptance.

## Evidence

- `tests/merchant-reports.test.cjs`: **5 tests** for strict dates, exact arithmetic, currency separation, missing/ambiguous/oversize rejection, CSV formula neutralization, typed-string XLSX, metadata and pre-service actor rejection.
- `scripts/fixtures/native-order-boundary.cjs`: actual disposable Medusa order summaries → populated CSV/XLSX, expected `10.01` amount and empty UTC historical range. Provider traffic in the encompassing native suite remains synthetic.
- `scripts/test-bulk-import-browser.mjs`: actual EN/AR report page and BFF with synthetic admin/backend; 320px/axe, anonymous rejection, duplicate-filter rejection, private authenticated download. Not deployed login acceptance.
- Consolidated local runner passes; see [acceptance scope/results](CONSOLIDATED-ACCEPTANCE.md).

## Still open

Full gross/discount/tax/shipping/net-sales metric contracts and UI reconciliation; merchant-local timezone and DST-aware presets; background pagination/snapshot policy for large/all-time history; durable audit/progress/retention/private expiring downloads; Turkish labels with the whole-dashboard localization; target HTTP/load/recovery acceptance. Do not issue fiscal documents from this export.
