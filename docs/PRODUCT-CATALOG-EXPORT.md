# Merchant product catalog CSV report

## Scope

Implemented in source, not deployed. Products → **Export product catalog** →
**Download catalog CSV report**. EN/AR/TR instructions and responsive native details
explain scope and file use. Exports the whole catalog, independently of list-page
search, filters or pagination.

This is a **read-only report, not an import template, update mechanism or backup**.
The create-only importer intentionally rejects this report's headers. Existing
handles/SKUs still cannot be overwritten by import. For new products, download the
separate import template and review/confirm drafts.

## Limits and security

- Maximum 50 products, 200 variants, 4 MiB of CSV; over-limit catalogs fail, not
  silently truncate. Bounded product/variant preflight precedes graph expansion.
- Server-authenticated merchant endpoint `/admin/product-catalog-export`.
- Browser uses same-origin `/api/merchant/products/export`; never receives backend
  credentials. Both return private/no-store and nosniff headers.
- No query parameters, remote file URLs or user-controlled backend paths.
- BFF enforces CSV content type, 20-second fetch timeout, 4 MiB stream limit and
  refuses unexpected/upstream-error responses instead of returning partial CSV.
- UTF-8 BOM, quoted RFC-style cells and CRLF records. Formula-like leading text is
  neutralized with an apostrophe using the existing safe CSV serializer. Such
  neutralization is deliberate and another reason this is not a lossless backup.
- No product, inventory, price, media, order or import-job write calls.

## Row contract: product-catalog-report-v1.csv

One row per variant. A product without variants gets a row with blank variant
columns. Product-level data repeats for every variant; do not sum repeated data.
Lists occupy multiple lines within a quoted cell.

| Columns | Meaning |
| --- | --- |
| product_id, handle, status, title, description | Native product identity, state and primary supplied text |
| title_en/ar/tr, description_en/ar/tr | Supplied localization metadata; blanks stay blank, no translation synthesis |
| collection_id, categories | Native collection ID; category IDs and names |
| image_urls | Stored image references only, not downloaded/embedded image files |
| variant_id, sku, variant_title | Native variant identity and title |
| options | Each option name/value on a separate line; multiple options retained |
| manage_inventory, allow_backorder | Native inventory mode flags |
| prices | Each native price with currency and full-unit amount, price-list ID, quantity bounds and serialized native rule details; conditional prices are not presented as universal checkout prices |
| stock_levels | Inventory item, units required per variant, location, stocked and reserved quantities, separately for every linked item/location |

Stock quantities are **inventory-item units**, not a computed variant availability
or available-to-sell total. This matters for variants requiring multiple units.
Pricing records are stored prices, not a tax-inclusive checkout quote, currency
conversion or promotion calculation. Currency amounts are not minor-unit cents.

## Explicit exclusions

Arbitrary other metadata, downloaded media, product documents, complete pricing-list
and region definitions, promotions, tax rules, sales channels, shipping profiles,
customer/order data and store configuration are not included. Price-list IDs/rules
are diagnostic references, not a self-contained restorable pricing configuration.
The Medusa graph read is not a transactionally frozen database backup. Generate
while merchant catalog changes are paused; concurrent storefront orders can still
change reservations. Use proper database/media backups for recovery.

## Verification

- Backend and dashboard production builds passed.
- Export/import suites cover CSV escaping/Unicode, translations, multiple options,
  conditional/multi-currency prices, distinct stock/reservation quantities,
  zero-variant products, empty catalog, formula neutralization, import rejection,
  authenticated actor gates, rejected filters and preflight/output limits.
- Disposable native PostgreSQL/Medusa fixture resolves actual catalog graph
  relations and checks inventory rows are unchanged by export.
- Existing Next/Chromium regression extended with the real export component and
  BFF; synthetic upstream for download success/error/type/size/auth checks.
  Responsive EN/AR/TR coverage at 320/390/768/1440px; local-only, not VPS acceptance.

Outstanding staging CSV failure, market-tax workflow and PDF/DOCX policy import
remain separate work. No redeployment in this increment. Overall completion stays
approximately 61% (55–65% planning range).
