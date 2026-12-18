# Bulk product upload v1 — local implementation and acceptance

**Implemented, locally verified, not production/deployment acceptance.** One merchant account, one linked shipping point. Whole-project delivery status: [current checklist](CURRENT-CHECKLIST.md). No user data, accounts, API keys, DNS or deployed database was changed.

## Merchant journey

Products → **Bulk upload**, in English or Arabic:

1. Download the version-1 XLSX or UTF-8 CSV template. A separate authenticated CSV lists enabled store currencies, the one shipping point, and the first 250 category and collection IDs (with an explicit truncation notice when applicable).
2. Fill one row per variant. Group variants by the same lowercase product handle and repeat identical product-level fields. Replace the example data with the merchant's own content. The workbook must contain exactly one worksheet (any name), with recognized headers in any order. Turkish templates and supplier headers are supported as described below.
3. Upload for validation. This creates an actor-owned preview/audit record, **not products**. The preview shows every submitted field, product/variant counts, updates fixed at zero, row-specific EN/AR explanations and stable error codes. Invalid workbooks cannot be confirmed.
4. Review titles, prices, categories, collection and the named shipping point. Explicitly confirm the unchanged preview to queue new draft creation. No file upload automatically starts catalog mutation. Previews expire after 24 hours; catalog/store references are checked again at confirmation and immediately before each product starts.
5. Refresh status as the worker processes up to five products per minute. Download validation/results as UTF-8 CSV at any stage. Each input record reports its validation errors, product outcome, native product ID when known and a stable result code.
6. Review created drafts through the existing product editor; add media/additional prices and publish separately. Stop skips unstarted products but does not delete created drafts, reverse stock or retract an in-flight operation.

The real server actions also work without JavaScript. No staff/roles, separate permission hierarchy or secondary merchant identity system was added.

## Version-1 data contract

Canonical legacy columns (recognized headers may be reordered):

```text
handle,title_en,title_ar,description_en,description_ar,option_name,option_value,sku,currency_code,price,stock_quantity,category_ids,collection_id
```

- Up to **256 KiB compressed/file input**, **200 variant rows**, **50 new products**, **20 variants per product**. XLSX decoded cell text is additionally capped at 512 KiB. Maximum **10 uploads per actor per rolling 24 hours**, including parse failures. Budgets commit before starting the parser.
- `handle`: lowercase ASCII letters/numbers separated by hyphens, max 100. Both EN/AR titles required unless a Turkish source title is supplied; max 200 each. Optional descriptions max 4,000 characters each. Text is preserved as merchant-supplied content, normalized to NFC; it is not translated or interpreted as HTML.
- One option axis per product: `option_name` max 80, `option_value` max 100. Values must be unique within the product. Product titles/descriptions, option name, categories and collection must agree across its variant rows.
- SKU: English/Turkish alphabet letters, numbers, underscore/hyphen, first character alphanumeric, max 100. Duplicate SKU comparisons in the file/reference checks are case-insensitive and fold dotted/dotless Turkish I. Existing handles and existing product/inventory SKUs, including retained deleted identities, are rejected rather than matched or revived. Native constraints remain authoritative under a concurrent catalog writer; uncertainty never authorizes overwrites.
- One enabled lowercase currency and decimal price **per variant**, price 0–1,000,000 with exact permitted currency precision. Prices are major currency units, not gateway minor units. No exchange-rate conversion or unlike-currency totals. Repeat-SKU multi-price rows are not supported; add extra currencies through the normal variant editor.
- Initial stock is a whole number from 0–1,000,000 at the installation's **single** shipping point, linked to its default sales channel. It is an absolute **initial** level for newly created inventory items, not an adjustment/reset of existing inventory. Stock is tracked and backorders are disabled, including when initial stock is zero.
- `category_ids`: optional existing native category IDs separated by `|`, maximum 10 distinct IDs. `collection_id`: optional existing collection ID. No categories/collections are silently created or matched by title.
- CSV uses UTF-8 (BOM allowed), commas or semicolons detected from the header and standard doubled quotes; quoted commas/newlines are supported. XLSX accepts plain string/number values only. Recognized Turkish header aliases are accepted; unknown or duplicate fields are rejected rather than guessed. This does not add Turkish dashboard localization.

## Turkish supplier lists

Download **Turkish CSV** or **Turkish XLSX** from Bulk upload. Supported common headers include `Ürün Adı`, `Açıklama`, `Stok Kodu`/`Ürün Kodu`, `Para Birimi`, `Fiyat`, and `Stok Miktarı`/`Adet`. Canonical `title_tr` and `description_tr` also work. Headers are accent/case/separator normalized, but arbitrary extra columns are not mapped. Remove unsupported columns or use the supplied template.

- A Turkish list needs SKU, explicit currency, price, stock, and Turkish title (or both EN/AR titles). Currency is never inferred from language: `TL`/`₺` normalize to `try`, which must be enabled in this installation.
- Semicolon CSV supports decimal `7,50` and grouped decimal `1.234,50`. Ambiguous text prices such as `1.234` are rejected; use `1234,00` or an actual numeric XLSX cell. Grouped whole stock `1.000` becomes 1000. Currency precision/limits still apply.
- If absent, handles are stable hashes of normalized SKU, so unrelated equal titles never merge. To group variants, supply one shared valid handle and distinct option values. Missing option fields default to `Seçenek` / `Standart`.
- Turkish titles/descriptions remain separate source metadata and appear in preview and the product editor; blank EN/AR translations stay blank. The dashboard publication action and content-readiness check require saved EN/AR titles for Turkish-source imports. This is not a global Medusa publication middleware, automatic translation, or Turkish storefront/dashboard locale.
- Existing 13-column templates and previously saved previews remain compatible. Same upload limits, explicit confirmation, create-only draft behavior and stock protections apply.

Verification includes a disposable native Turkish supplier import through parser/confirmation/native prices and stock; preserved Turkish SKU/source metadata, rejection of Unicode SKU collisions and disabled TRY; legacy preview compatibility; and synthetic EN/AR browser source-field and publication-control checks. No real provider or merchant database was used.

## Create-only safety and uncertainty

The backend pins the store currencies, default sales channel/profile and shipping point into the preview, with a canonical SHA-256 hash that survives PostgreSQL JSON key ordering. Confirmation requires the stored hash, an explicit boolean and the same authenticated actor. Cross-actor reads/confirmations/cancellation/downloads are rejected. A partial unique index admits at most one queued/running import globally; row locks prevent concurrent workers claiming the same item.

Each product gets a durable `running` marker **before** native workflows start. The worker uses Medusa's `createProductsWorkflow` and `createInventoryLevelsWorkflow`; it does not use SQL inserts into native catalog/stock records, update existing products, reset stock, alter reservations or publish anything. Every product is a draft with localized metadata, new native variants/prices/inventory, optional existing category/collection links and default channel/profile. Existing checkout/payment writer protections remain in place. The full native schema suite, including prior payment/refund/manual-dispatch paths, still passes.

A workbook is **not one atomic transaction** across modules. A product may exist while its stock stage failed. Such an item is retained as `review` (`uncertain_or_partial_do_not_retry`), with its product ID when acknowledged; other unstarted products may still complete. Pre-dispatch reference changes are rejected without a native create. Reconfirming an admitted job is read-only/idempotent. Pending/running/created/review states are not reset for retry.

After a worker crash, a retained running item is **not automatically taken over**, even if it may not have reached native creation. Inspect the handle/SKUs and import metadata in native records; a missing product ID in the job is not proof nothing was created. Stop can release unstarted work so another job can proceed, but the in-flight item may still finish. Never blindly re-upload unknown items or clear their journals. There is no automatic rollback/delete of created drafts and no automatic restart/retry API. This favors duplicate/overwrite avoidance over silently claiming an import succeeded.

## File and API security

- XLSX/CSV only; recognized bounded columns. No arbitrary objects, JSON product DTOs, dynamic paths, executable plugins, formulas, macros, rich-text/hyperlink cells, embedded remote media or automatic image-URL fetching.
- ExcelJS **4.4.0**, MIT, runs parsing in a resource-limited worker thread with an eight-second deadline, 192 MiB old-generation/32 MiB young-generation limits and a minimal environment without application credentials. This is resource isolation, **not an OS security sandbox**.
- Before ExcelJS parses XLSX, the importer checks ZIP central/local records, supported compression, entry count (100), single-entry expansion (2 MiB), total declared/actual expansion (4 MiB), paths, duplicate entries, ZIP64/encryption/multidisk/unsupported layouts CRC integrity and dangerous OOXML parts. The reader receives a fresh canonical stored ZIP built only from those scanned entries, not the original local records/descriptors, so hidden/unindexed members cannot bypass preflight. XML entity/doctype/external relationships and formula/hyperlink content fail closed. No archive is extracted to disk.
- Raw uploaded files are not stored on disk or served back. Only normalized bounded preview data, hashes, setup, outcomes and actor audit remain. Malformed/rejected files consume the upload budget without retaining their bytes. Expired unconfirmed preview data is redacted after 30 days; confirmed/review/canceled job evidence is retained for reconciliation/backups. Audit entries are append-only. No private external report links are generated.
- Native admin authentication/session fencing and explicit user-actor checks protect every API surface. Next server actions re-check the merchant, retain same-origin action protections, and never accept an actor ID from the file/form. Confirmation and cancellation are POST only. Download BFF paths are fixed/allowlisted, authenticated, no-store, nosniff, bounded to 1 MiB and reject redirects; tokens stay server-side.
- CSV downloads use fixed filenames, quoted cells and formula-prefix neutralization, including for existing category/collection names. No arbitrary user filename reaches response headers. React escapes preview content. Errors do not echo parser stacks, credentials, raw workbook XML or native workflow errors.

### Dependency review

ExcelJS was chosen for its established buffer-based XLSX reader/writer and MIT license; no new UI stack was added. The registry audit identified vulnerable historical transitive defaults. Scoped overrides pin ExcelJS's `unzipper` to **0.12.5**, `uuid` to **11.1.1**, and `archiver-utils`'s `glob` to **14.0.6**. Buffer template/read roundtrips and browser/native tests pass with these overrides. The recorded production audit reports **no advisories on ExcelJS dependency paths after overrides**; the repository still has pre-existing advisories elsewhere. This is not a clean-repository security audit or production release approval. Re-audit on dependency updates; directory/glob/archive extraction APIs are not used by this feature.

## Implementation and verification

- Additive migration `Migration20261219170100`: job/item journals, one-active-job index, indexed upload budgets/expiry/redaction and append-only audit. A populated rollback refuses to drop import history. Normal migration/backup procedures are required; never reseed an installation.
- API: `/admin/product-imports`, `/template`, `/reference`, `/:id`, `/:id/results`. No public/storefront import endpoints or generic backend proxy.
- Dashboard: `/en/products/import`, `/ar/products/import`; reachable from Products. Background job: `bulk-product-import`, once per minute, at most five products per tick.
- `pnpm test:bulk-import`: backend build, **9 focused tests**, full disposable native Medusa schema suite, and isolated EN/AR populated browser/action tests.
- Focused coverage: actual parser worker CSV/XLSX roundtrips; UTF-8/Arabic/Turkish and quoted multiline CSV; strict schemas/limits; invalid encodings; formulas/hyperlinks/rich text/dates; malformed/expanding/encrypted/traversal/external XML ZIPs; unsafe/ambiguous rows and precision; formula-safe CSV; canonical hashes; anonymous/customer/machine rejection before services.
- Native acceptance: real templates/parser, actor isolation, no products during preview, explicit/stale confirmation, concurrent confirmation/workers, native draft variants/prices/category/collection/stock (including zero), replay, duplicate identities, expiry, cancel-before-start, crash/no-takeover, partial stock failure plus independent successful product, catalog changes before dispatch, invalid-file daily budget append-only audit, the actual scheduler expiry/redaction path, protected results download and refusal to roll back populated history. No existing merchant database was used.
- Browser fixture: actual component/server actions with a **synthetic authenticated admin adapter**, upload → complete-field preview → explicit confirmation, escaping, 320/390/768/1440px, RTL, axe, no page errors and no-JavaScript upload/confirmation. It is not real deployed authentication or HTTP acceptance.

## Boundaries and deferred acceptance

This closes the **create-only bounded v1 upload slice**, not every spreadsheet/reporting requirement. Updates, multi-option-axis mapping, multi-currency prices on one SKU, image imports, arbitrary workbook formats and very large datasets are deliberately unsupported and require separately reviewed semantics. Business-performance/stats spreadsheet downloads remain a separate unimplemented slice.

Before approved test deployment: back up/apply the migration, verify actual merchant authentication/session and cross-job access through HTTP, run controlled real spreadsheet jobs with workers/restarts, verify status/downloads, review partial/unknown reconciliation, check staging resource limits and background throughput on target hardware, and test upgrade/backup/restore without replay or accidental publication. No user action is requested now. Do not describe synthetic checks or successful builds as production acceptance.

Final broader regression pass: **47 tests** across import, order operations/refunds and existing notification/recovery/provider paths; workspace typecheck and backend/dashboard production builds passed. Real deployment acceptance is still deferred.
