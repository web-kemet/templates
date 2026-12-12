# Six-product catalog reconciliation

## Approved product identities

| Handle | Product |
| --- | --- |
| bubbles-aloe-vera | Aloe vera |
| bubbles-lavender | Lavender |
| bubbles-strawberry | Strawberry |
| bubbles-coffee | Coffee |
| bubbles-honey | Honey + musk |
| bubbles-musk-charcoal | Charcoal + musk |

Existing products at those handles are preserved unchanged: title/translations, descriptions, status, variants, prices, inventory, media and IDs. In particular the existing honey display name is not forcibly renamed if the merchant has edited it. Confirm its customer-facing wording in the dashboard as needed. No matching by fuzzy names is attempted; custom handles require manual review of the preview.

## Apply on Windows/WSL

Update your source from the branch or root ZIP while preserving `.local/` and all existing environment files. Keep your local database and backend running. From the project root in Ubuntu:

```bash
pnpm catalog:reconcile
```

This logs the planned handle lists but does not write anything. Inspect them, then explicitly apply:

```bash
pnpm catalog:reconcile --apply
```

Restart the dashboard after updating its code. Reload the shop and merchant product list. The sandbox changes do not update your Windows database automatically.

The tool refuses production mode and non-loopback configured databases, authenticates with the existing ignored local staff account, and calls only `http://127.0.0.1:9000`. Run only against your own local development backend. No secrets are printed or included in the source ZIP. Do not run concurrent reconciliation/merchant edits: update timestamps catch changes to withdrawal candidates, but this is not a transactional migration or distributed lock.

## What changes

- Missing approved products become **drafts**, with supplied cutout media, default shipping profile and the seeded storefront channel.
- A single **Standard / قياسي** option/variant is a placeholder, not a claimed weight. There is no inferred price, stock, size, description or ingredient/benefit claim. New drafts stay unpurchasable until reviewed.
- Known obsolete demo handles only (`olive`, `rose`, `oat`, `coconut`, `lemon`, `mint`, `almond`, `cedar`, `orange`, `unscented`, all prefixed `bubbles-`) are withdrawn **only if metadata.demo is true**.
- Medusa has no archived product status. Withdrawal means `draft` plus `metadata.bubbles_catalog_withdrawn=true`, shown as **Withdrawn demo / منتج تجريبي مسحوب** in the merchant list. No records, variants, galleries, inventory or order references are deleted.
- Unknown/custom products are untouched even if their names look similar. This tool deliberately does not enforce a storefront-wide allowlist or delete user-created products.
- New cutouts are attached only to empty records created by this tool; existing merchant images are not replaced.

Before writes, a private status/metadata recovery journal is saved under `.local/catalog-reconciliation/`. Each created product ID is appended as work proceeds. This is a partial-operation journal, **not a database backup or automatic rollback**. Uploaded files can remain orphaned if attachment fails. On failure, inspect the journal and preview again; successful creates/withdrawals are skipped on rerun. To undo withdrawal, use the recorded IDs to restore the original status and metadata through the Admin API after reviewing intervening edits. New drafts can remain unpublished while deciding whether to retain them. Never restore entire old snapshots over newer merchant edits without review.

The development seed still supplies its historical twelve-product test fixture on a fresh DB. Reconciliation is the explicit opt-in transition from that fixture to the approved brand catalog. The seed no longer republishes existing drafts and assigns initial demo stock only to products created by that particular seed invocation; rerunning it does not restock reconciled or merchant-created variants. It does not repair partially initialized inventory automatically.

## Finish the new drafts

For each of the four missing products on the original demo DB:

1. Review the product information and real option/variant specifications.
2. Under Variants, check **Set the first SAR price for this variant**, enter the approved amount, check confirmation, and save. There is no default price. Leaving the initialization checkbox unchecked preserves the unpriced state while allowing title/SKU edits.
3. Add real stock at the appropriate location, review shipping/tax configuration and check the storefront region/currency.
4. Publish only when ready. No TRY/USD prices are inferred; other markets require approved pricing separately.

First-price initialization is restricted to unpriced **draft** variants. A stale initialization request is rejected if a price now exists or the product is published. Existing simple-price editing still preserves other currencies. This is a read-before-write guard, not atomic compare-and-swap against concurrent administrators.

## Verification and limits

- `pnpm test:catalog-reconciliation`: five pure planning tests (six identities, preservation, strict legacy eligibility, idempotence, ambiguous-handle rejection).
- `pnpm test:catalog-reconciliation:local`: **mutates local data** via the tool. Preview remains read-only; existing real product responses compare unchanged; missing products get no prices/stock; withdrawal preserves title; withdrawn/draft IDs are absent from the Store API; rerun makes no product changes. Journals are kept.
- `pnpm test:initial-price`: isolated temporary draft browser checks in English/Arabic; title-only edits do not initialize pricing; confirmed first SAR amount persists; stock/publication stay unchanged; repeated initialization is rejected; axe A/AA checks pass.
- Actual sandbox transition: preserved lavender/honey; created four drafts with images; withdrew ten demos. Repeated apply and a development seed rerun were verified not to republish/restock those records.
- Cart integration tests passed using a dedicated temporary stocked fixture. Dashboard production build and workspace typecheck passed.

Historical `test:browse`, `test:smoke`, `test:seed` and some Furni/customer tests assume the original published twelve-product fixture (including olive). They require a separate freshly seeded test database and are not acceptance tests for a reconciled merchant database. Do not reseed, republish or delete real data just to satisfy their old fixture counts. They were not claimed as passing on the reconciled dataset.

Checkout completion and live payments are not part of this milestone.
