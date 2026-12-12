# Merchant prices, variants and stock — continuation

Date: 2026-12-09. Extends the authenticated product-management slice in `MERCHANT-PRODUCTS.md`. This remains part of the merchant milestone, not its full acceptance.

## Now functional

In `/ar/products/[id]` and `/en/products/[id]`:

- Expand a variant to edit its display title, SKU and simple base prices in all currencies already present. All existing supported currency prices are sent by their server-derived IDs so an SAR edit does not remove TRY/USD prices. A confirmation checkbox is required.
- Price forms reject a changed price snapshot before overwriting newer values. This is a stale-form check, not a distributed transaction/locking guarantee.
- Add a value to an existing option dimension, then create a distinct variant with that combination. New variants start with one SAR price, managed inventory, no backorders and zero stock.
- Add/remove structure only while the product is a draft. Duplicate option combinations are rejected. Typed SKU confirmation is required for removal; the last variant and variants with observed reservations cannot be removed.
- View on-hand, reserved and available stock for a simple tracked variant, by existing stock location.
- Set the absolute on-hand count at a chosen location (not a delta); initialize a missing level. Counts must be whole numbers from 0 to 1,000,000, must not undercut current reservations and require confirmation.
- Stock actions re-read the inventory item immediately before mutation and reject stale timestamps, stock or reservation snapshots. Inventory IDs are derived from the server-fetched product/variant relationship, not accepted from a hidden posted inventory ID. Locations must exist in the authenticated admin API.
- Storefront price, variant choice and availability update from Medusa. The verified path now includes merchant draft creation → variant creation → stock entry → publication → adding the exact variant/quantity to a real guest cart.

Existing InApp structure, shared theme, Base UI drawer, Lucide, native server fetch and Arabic/RTL support remain. Titles/option-value inputs use automatic text direction; identifiers/currencies are isolated. No new runtime dependency or separate inventory database was added.

## Deliberate boundaries

- Editing prices is limited to simple, single-base-price-per-currency records. Tiered/conditional/duplicate-currency pricing is not editable here. Adding/removing currencies, advanced price-list management, scheduled prices and complex pricing need dedicated UI and validation. Advanced external price-list configurations need production review; this is not a claim of arbitrary Medusa pricing compatibility.
- Variant display-title edits do not change the underlying option values. Option dimensions cannot yet be created/renamed/removed; existing values are expanded through the product-scoped batch API. Unused values are not deleted automatically.
- Multi-inventory-item bundles, inventory tracking/backorder toggles, location creation, warehouse/channel/shipping setup, global inventory reporting and adjustment-history UI are not implemented. Stock editing requires exactly one linked inventory item with required quantity 1. The inventory item may be shared, so changing it can affect more than one product.
- The chosen warehouse must be linked to the relevant sales channel/fulfillment setup for stock to be purchasable. No linkage is silently fabricated by stock entry.
- Stock edits are absolute counts. The BFF freshness/reservation checks are **not atomic with the subsequent Medusa mutation**; concurrent changes in the read/write window still require a backend transactional compare-and-set/lock or dedicated workflow before production concurrency guarantees. Deletion checks have the same concurrency limitation. No custom immutable stock-adjustment ledger is claimed.
- Media uploads/reordering and discounts/promotions remain the next catalog slices. Orders/payment completion, notification delivery and ZATCA compliance remain incomplete.

## Verification

- Dashboard production build and workspace typecheck passed.
- `pnpm test:merchant-validation`: three groups, including stock integer/range validation, SKU constraints and advanced-price guards.
- `pnpm test:variants`: English/Arabic live Admin/Store API exercise. Creates only uniquely handled test products; adds test-only SAR/TRY/USD prices; edits SAR/USD while preserving TRY; checks stale-price rejection; creates a stock level; checks stale-stock rejection; creates a real development reservation and verifies the server rejects a lower stock count even after bypassing HTML min validation; releases that reservation; adds an option value and variant; rejects duplicate combinations; removes an unreserved draft variant; protects the last variant in UI; stocks/publishes the remaining variant; adds its selected quantity to the real cart; rejects cart quantity above available stock.
- Expanded variant/stock UI checked at 320/390/768/820/1024/1440, WCAG A/AA axe and no captured page/hydration errors. Arabic expanded-variant screenshot spot reviewed, then input text direction made explicit.
- `pnpm test:merchant` preserves the earlier auth, draft CRUD/publication/removal, customer-rejection, mobile/no-JS and storefront-visibility regression checks.
- Test products/reservations are cleaned up; existing catalog products are not edited. Test carts and soft-deleted inventory/option records may remain in the ignored local development database. No payment, completed order or actual customer reservation occurs.
- Local evidence: ignored `.local/variant-build.log`, `variant-types.log`, `variant-test.log`, `variant-unit.log` and `.local/ui-checks/variants-*`.

Historical design-gate acceptance remains **OPEN 61 / exhausted rounds**. No reset, waiver, full merchant acceptance, production-readiness or payment/compliance claim.


## Commerce configuration update

See `COMMERCE-CONFIGURATION.md` for the current default-market/currency, price precision, draft additional-currency prices, readiness/profile assignment, shipping and tax controls. Earlier SAR examples below/above describe the demo, not a fixed platform currency. No automatic price conversion or merchant-data reseed occurs. Payments/orders remain disabled.
