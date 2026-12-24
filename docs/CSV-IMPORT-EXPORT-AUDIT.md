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

### Product-catalog export — open implementation gap

The reviewed merchant interface has import templates, category/currency reference
CSV, per-import result CSV, and accounting/payment report exports. These are **not
product-catalog export**. No complete merchant catalog export/reimport contract was
found in the reviewed application routes/UI. Do not label export complete on the
basis of these other downloads or Medusa's generic admin capabilities.

Before implementing catalog export, explicitly preserve native prices, variants,
initial-stock semantics, multilingual source metadata and category/collection
references. Existing handles/SKUs must still be rejected by create-only import;
export cannot be advertised as an update/restore mechanism. Any omitted or
unsupported fields (images, multiple options/currencies, reserved stock) must be
clearly disclosed, never silently flattened into a supposedly lossless file.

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

1. Product-catalog export implementation and explicit compatibility/limits.
2. Root cause of reported staging CSV download failure. Local tests cannot prove
   the deployed route/auth/release behavior; no staging changes made in this pass.
3. Automatic market-based tax setup and verified checkout/refund calculations.
4. PDF/DOCX policy extraction with bounded parsing and preview/confirmation.
5. Remaining merchant-feedback acceptance checklist.

TXT means plain `.txt`, not Word `.docx`/`.doc` or PDF. No claim that document import
or automatic tax setup was implemented by this CSV increment.
