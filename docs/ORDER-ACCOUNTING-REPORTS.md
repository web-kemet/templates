# Bounded order-accounting exports

**Locally verified slice, not complete business analytics, legal invoices or deployment acceptance.** Current whole-project status lives in [Current checklist](CURRENT-CHECKLIST.md).

A separate [capture/refund movement dataset](PAYMENT-MOVEMENT-REPORTS.md) is now available for native events recorded during the selected period. It does not change the order-creation-cohort meaning of this original report. Legacy links/jobs remain compatible.

## Merchant path

Authenticated dashboard → **Order reports**, `/en/reports`, `/ar/reports` or `/tr/reports`. Choose a named merchant timezone and date preset or inclusive custom dates, review the exact local/UTC boundaries, then download XLSX/CSV. All-retained-history remains subject to the same row limit. Actual download passes through the authenticated fixed-path Next BFF `/api/merchant/reports` to `/admin/merchant-reports`. It never exposes the bearer token to browser JavaScript or a public object URL. No external provider is called.

- Direct download maximum **5,000 orders**; [private background exports](PRIVATE-REPORT-JOBS.md) support **20,000 orders / 8 MiB**. For direct downloads, 5,001 results reject the entire report. This is NOT unlimited all-time processing. Narrow the date range when rejected.
- One UTC repeatable-read, read-only PostgreSQL snapshot; eight-second SQL statement timeout. Snapshot timestamp is exported. Order creation range is `[start of selected local day, start of local day after through-date)`, converted to UTC with actual timezone rules and also bounded by snapshot cutoff. DST days are not assumed to be 24 hours.
- Presets: today, yesterday, last 7/30 calendar days including today, this month, previous month, year-to-date, custom, all. Canonical `YYYY-MM-DD` custom dates only, both required together; invalid/reversed/skipped dates, conflicting preset+date filters, invalid timezones, unsupported query keys/formats and repeated BFF parameters reject. Blank date inputs are allowed for presets. UTC is the default; a chosen timezone does not change currency, prices, tax or provider eligibility. No caller-provided SQL/table/path/filename.
- Exclude native draft orders and soft-deleted orders; include other statuses, including canceled. Join each order's live summary at its current version. Missing summary/value, invalid currency, duplicate joined order or unsupported numeric representation rejects; never turn missing accounting into zero.
- Range preview works without JavaScript. Download links pin the previewed calendar dates as custom filters so midnight cannot silently move a preset. Direct API relative presets are evaluated against the database snapshot time. Preview is not a saved accounting snapshot; records are read at file generation.
- No customer names, emails, addresses, IPs, payment identifiers, tokens or provider credentials are selected. Order IDs/display IDs are included for merchant reconciliation and remain private business data.

## Metric contract: `order-accounting-v1`

Each detail row exports native `original_order_total`, `current_order_total`, `paid_total`, `refunded_total`, alongside order ID/display ID, creation time, status and currency. Prefer native raw decimal values where present, falling back to native summary decimal serialization. Exact decimal text is preserved (up to 30 integer/20 fractional digits per input). Aggregation uses BigInt-backed decimal arithmetic, not JavaScript floating point.

**Recognition:** current summary accounting at snapshot for orders CREATED in range. This is not payments captured/refunded DURING the date range. Do not label it gross sales, net sales, cash flow, tax liability, revenue recognition or profit. A canceled/refunded order remains in its creation cohort; native summary semantics remain authoritative.

- XLSX: `Metadata`, `Currency summary`, `Orders`; summaries never combine currencies. Amounts are explicit text to avoid Excel precision loss. Convert to numeric for spreadsheet analysis only with awareness of Excel's precision limits.
- CSV: metadata block, currency-summary block, detail block; UTF-8 BOM, quoted and formula-prefix-neutralized cells. Not a single flat table importer format.
- No formula objects, active hyperlinks, remote media or macros are written. XLSX text beginning `=` remains a string, not a formula. CSV untrusted formula prefixes receive a protective apostrophe.
- Metadata records version, selected timezone, local date range and exact UTC inclusive-start/exclusive-end boundaries, along with snapshot cutoff, exclusions, currency/decimal rules, row count and missing-history limitations. Deleted/expired historical data cannot be reconstructed by this export.

## Security and failure behavior

Native admin authentication/session fencing remains in force; the route additionally requires a user actor with a valid user ID before resolving services. BFF has a fixed allowlisted backend path, forwards token server-side, refuses redirects, uses a 20-second timeout and eight-MiB response cap, sets private/no-store/nosniff and fixed attachment filenames. Failures expose generic guidance, not database errors. The direct path creates no stored files/jobs. The separate [background path](PRIVATE-REPORT-JOBS.md) stores owned expiring files with audit/budgets. Neither mutates native financial records.

The direct synchronous path remains bounded at 5,000 and has no persisted result. The separate background path now provides owned jobs, stable private files, durable audit, budgets and expiry at up to 20,000 orders; see its contract. Neither path is unlimited-history processing or production load acceptance.

## Evidence

- `tests/merchant-reports.test.cjs`: **5 tests**, plus **6 calendar-range tests** for strict dates, exact arithmetic, currency separation, missing/ambiguous/oversize rejection, CSV formula neutralization, typed-string XLSX, metadata and pre-service actor rejection.
- `scripts/fixtures/native-order-boundary.cjs`: actual disposable Medusa order summaries → populated CSV/XLSX, expected `10.01` amount, empty historical range and actual Istanbul-local-day inclusion. Provider traffic in the encompassing native suite remains synthetic.
- `scripts/test-bulk-import-browser.mjs`: actual EN/AR report page and BFF with synthetic admin/backend; 320px/axe, Istanbul range preview/UTC boundaries, pinned links and no-JavaScript preview, anonymous rejection, duplicate-filter rejection, private authenticated download. Not deployed login acceptance.
- Consolidated local runner passes; see [acceptance scope/results](CONSOLIDATED-ACCEPTANCE.md).

## Still open

Connected deployment/load/recovery acceptance and operational retention/throughput remain open.
The bounded analytics dashboard is now implemented; see [analytics closeout](MERCHANT-ANALYTICS.md).
Unlimited history and gross/discount/tax/shipping/net-sales allocation models are separate
extensions, not claims of this native-accounting report. Do not issue fiscal documents from it.

## Calendar dependency review

`@bubbles/reporting` is a small shared server-side package used by both range preview and backend filtering, avoiding two competing date implementations. It uses pinned `@js-temporal/polyfill` **0.5.1** (ISC license) and transitive `jsbi` **4.3.2** (Apache-2.0). License notices are in `docs/licenses/`. Timezone rules come from Node/Intl; keep runtime ICU/tzdata current. Next externalizes these server dependencies to preserve their CommonJS interop; there is no client-side Temporal bundle.

The current production-dependency registry audit found no advisory entries naming Temporal polyfill or JSBI. The whole dependency tree still reports **2 low, 24 moderate, 32 high and 10 critical** advisories; those require separate review/remediation and are not release approval. Audit output is ignored `.local/ranges-dependency-audit.json`. This is not a clean-tree security claim.
