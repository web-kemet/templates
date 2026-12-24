# CSV template, import and export audit

## Release gate

Source/local work only. **Do not redeploy yet.** No VPS access, staging catalog
changes, provisioning, migrations or credential changes are authorized by this
checkpoint. Finish the outstanding implementation/local checks before preparing
the next deployment. Overall readiness remains approximately **61% (55–65%)**.

## Findings and corrections

### Template currency mismatch — corrected in source

The English/Arabic example always used USD; the Turkish example always used TRY.
The importer correctly rejects currencies not enabled for the store, so a fresh
example could fail even without merchant edits. This is a confirmed source defect,
**not a proven explanation of the reported staging download failure**.

Both authenticated CSV/XLSX downloads now select the store's configured default
currency. A single enabled currency is accepted when no default is marked; multiple
currencies without a marked default fail rather than guessing. Missing stores,
unsupported currencies and missing configuration do not produce misleading files.
Language selects source headers/text, not currency. The generator checks example
price precision against the same amount validator as import. Template headers,
filenames and version remain compatible.

### Merchant instructions — corrected in source

Added EN/AR/TR guidance beside template downloads:

- Replace/delete the example while retaining the header row.
- Required identity/title, price/currency and initial-stock fields.
- Optional descriptions, categories and collection.
- Full currency amounts rather than minor units; zero stock means unavailable.
- Images are **not** spreadsheet-imported; add them in the product editor.

The English/Arabic template supports one variant per row, grouped by handle;
product-level fields must agree. The smaller Turkish-source template creates one
standard variant per SKU unless explicit recognized grouping/option columns are
provided. Turkish source text is not fabricated into translations.

### Import safety — existing behavior reviewed

- UTF-8 CSV (including BOM), commas/semicolons and bounded XLSX.
- Recognized headers only, duplicate/ambiguous columns rejected.
- 256 KiB, 200 variant rows, 50 products, 20 variants/product; 10 uploads/day.
- Unknown currencies, duplicate SKUs/handles and invalid references rejected.
- Preview before confirmation; invalid previews cannot be confirmed.
- Create-only native drafts, tracked initial stock at one shipping point; no
  overwrite of existing products and no implicit publication.
- Formula/macro/external-link/archive protections and authenticated ownership.

**Important correction to the earlier audit promise:** execution is not a single
all-or-nothing catalog transaction. Native workflows run product by product.
Failures/cancellation can leave already-created drafts; uncertain items are marked
for review and not automatically retried. Do not promise that runtime failures can
never partially create a batch. Invalid preview rows block confirmation before any
product creation. Existing result/status reporting must remain explicit about this.

### Product-catalog export — implemented in the subsequent source increment

The initial audit found import templates, category/currency reference CSV,
per-import results and accounting/payment reports—but no merchant catalog export.
A distinct read-only catalog report is now implemented; see
[contract and limits](PRODUCT-CATALOG-EXPORT.md). It retains native variant options,
all stored price records/conditions, image links, supplied translations, references
and separate stock/reservation quantities. It is deliberately not re-importable,
a product updater or a full backup. No staging deployment/acceptance is claimed.

## Verification for this source increment

- Backend build: PASS.
- Bulk-import tests: PASS, 12 tests. Includes real worker CSV/XLSX roundtrips,
  EN/AR and Turkish examples in TRY/USD/EUR/BHD, precision/Unicode/quoting,
  authenticated template-route currency selection and missing-configuration gates.
- Dashboard typecheck: PASS.
- Existing isolated Next/Chromium import/report browser regression: PASS after
  repairing a stale fixture dependency (missing merchant-analytics component).
  This uses synthetic authentication/adapters, not staging acceptance.
- Native disposable PostgreSQL/Medusa integration: PASS (`node
  scripts/test-checkout-native-schema.mjs`, exit 0), including existing real native
  catalog/inventory import checks. This is not the staging database.

## Still open before redeployment

1. Product-catalog report source implemented and locally checked; deployed
   acceptance remains pending. It does not add bulk updates or catalog restoration.
2. Root cause of reported staging CSV download failure. Local tests cannot prove
   the deployed route/auth/release behavior; no staging changes made in this pass.
3. Guided single-country market tax setup is now locally verified; broader tax
   applicability and staging checkout/refund acceptance remain open.
4. PDF/DOCX policy extraction/review is now locally verified; merchant-document
   and staging save/publish acceptance remain pending. See POLICY-DOCUMENT-IMPORT.md.
5. Remaining merchant-feedback acceptance checklist.

TXT means plain `.txt`, not Word `.docx`/`.doc` or PDF. Those features were not implemented by the original CSV increment; later source
work is documented in MARKET-TAX-SETUP-AUDIT.md and POLICY-DOCUMENT-IMPORT.md.

## Connected native merchant download verification

The existing shared-native production browser journey now also checks template
downloads through a real merchant password login, the server-issued login cookie,
production Next routing/BFF and native Medusa HTTP authentication/database. This
is additional evidence, not a staging fix or root-cause claim.

- EN/AR/TR import pages returned HTTP 200.
- Each page context fetched all four templates: CSV/XLSX and Turkish CSV/XLSX.
  All returned HTTP 200 with attachment and private/no-store headers; parsing
  with the actual importer and validating the first example row passed.
- Anonymous template download returned HTTP 401.
- An actual Chromium click downloaded `products-v1.csv`; filename, completed
  stream and first-row importer validation passed.
- Existing connected customer-return/merchant-refund journey also passed.
- `CHECKOUT_SHARED_BROWSER=true node scripts/test-checkout-native-schema.mjs`
  exited 0, including fresh disposable PostgreSQL/native Medusa regressions and
  both frontend production builds. Evidence: private local
  `.local/checkout-native-schema-merchant-selection.log` and
  `.local/shared-order-browser.log`.

No injected authentication cookie or route mocks were used for these download
checks. External payment/email transport elsewhere in the suite remains
synthetic. The original deployed download failure remains open: this run cannot
identify its cause or certify the old VPS release. No staging writes/deployment.
