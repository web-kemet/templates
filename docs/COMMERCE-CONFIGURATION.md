# Commerce configuration and product readiness

Milestone 3 core implementation and local acceptance are delivered. This is single-merchant, self-hosted software: agency provisioning, credentials, domain, database and media remain per installation. This release is **not** a production checkout/payment or tax-compliance certification. Payments and order placement remain disabled.

## Merchant workflow

Use the dashboard in English (`/en`) or Arabic (`/ar`):

1. **Markets & tax** (`/commerce`): inspect existing markets and supported currencies. Create a market only with currently unassigned ISO country codes. This interface never moves a country out of an existing market. Set the default storefront market explicitly; the matching currency becomes the store default without removing other supported currencies. No exchange conversion or product-price rewrite occurs.
2. Before switching a live market, prepare product base prices and shipping amounts in that market's currency. Draft product variants with simple pricing can add a price in another configured market/supported currency; existing currency prices are preserved. New products, new variants and first prices use the configured default currency, not a fixed SAR price. Amount precision follows the currency's Intl fraction digits (for example JPY 0, SAR 2, KWD 3). No automatic currency conversion.
3. **Shipping & delivery** (`/shipping`): create a shipping profile; inspect stock locations; explicitly add missing default-channel/manual-fulfillment links if necessary. Existing links are preserved. Create a shipping fulfillment set on a stock location, then country zones and manual flat rates. Country-only zone coverage is editable with confirmation; coverage changes affect all options using that zone. Advanced province/postcode/city zones are read-only here.
4. Flat rates are amounts in major currency units: SAR 15 means SAR 15.00. Zero means free shipping. A blank currency has no price, not a zero price. Rate currencies include configured markets and store-supported currencies, so rates can be prepared before changing the default market. Simple manual rates can be renamed, repriced or disabled. Calculated/carrier rates, conditional prices, return methods, price-list prices, advanced rules and unsupported currencies are read-only to avoid destructive flattening. Existing warehouse provisioning remains an agency/native-admin prerequisite; this is not an onboarding wizard.
5. **Products**: create a draft, enter content, upload an image, configure variant prices and stock at an eligible location, choose its shipping profile, and publish explicitly. The product's **Sales & shipping setup** panel reports content/image/publication/channel/market, variant price + stock eligibility and profile/configured shipping-option checks. No merchant product is automatically republished, repriced, stocked or assigned a profile by this upgrade.
6. Check the real storefront product/cart with the intended delivery address. A setup check is advisory, **not a delivery guarantee**: cart mix, address, market, provider, price conditions, discounts and reservations still affect eligibility. Untracked inventory and backorders do not confirm physical stock. The checkout's existing backend guard still blocks missing or mixed product shipping profiles and unsupported shipping methods. No split fulfillment was introduced.

Changes are live when saved. Forms require explicit confirmation. Stale revisions return a conflict and require reloading rather than automatic retry. Product profile changes affect current cart eligibility through the existing current-product resolver.

## Default market compatibility

The public `/store/commerce-settings` response is an explicit allowlist containing only `region_id` and `currency_code`. Catalog pricing and new carts resolve this configuration instead of selecting SAR in source code. A configured native `store.default_region_id` must match the store's default currency. For older installations without a default region, exactly one region matching the store's default currency is accepted without writing or migrating merchant data. Missing, ambiguous, deleted or mismatched defaults fail closed; choose the intended market in the dashboard. Existing carts keep their original region and currency rather than silently converting.

Deploy backend, dashboard and storefront together. No new schema migration or reseed is needed. Do not rerun demo seed to configure an existing merchant.

## Tax / optional VAT

Nothing changes merely by opening these controls. Merchant/accountant approval is required before saving live tax settings.

- **Market automatic taxes** controls whether Medusa computes configured tax lines for that market. It is separate from country rates.
- **Base-price tax inclusion by currency** controls ordinary base product and shipping prices in that currency, across every market using it. Unchecked means tax is added to entered prices; checked means applicable tax is included in entered prices. This does not rewrite stored amounts or guarantee repricing existing cart line-item flags. Inspect fresh and existing carts after changes.
- **Region-specific price inclusion** controls only prices with a matching region price rule. This is a Medusa distinction: a region inclusion preference does **not** make ordinary currency base prices tax-inclusive. Advanced region-specific product pricing is managed through native administration, not the simple base-price editor.
- **Country default tax / VAT** creates/updates one simple default tax using the native system provider. For Saudi VAT, choose SA and enter 15 only if applicable; VAT is not silently enabled by this upgrade. Entering 0 creates/updates a 0% default rate, not a legal exemption declaration. Labels/codes are explicit merchant input. Existing country defaults may be replaced only after both commercial and tax confirmations.
- Province overrides, conditional/combinable/multiple tax rates and third-party providers are deliberately read-only here. Existing settings are not flattened. Use qualified native administration for these cases.
- This is not VAT registration, invoice issuance, ZATCA integration, legal advice or certification. ZATCA and actual payment/order adapters remain later milestones.

Local calculation acceptance uses isolated EUR/Canada fixtures with explicit 15% test tax, not merchant tax decisions. For a 100 base product plus 5 base shipping: exclusive calculation totals 120.75 with 15.75 tax; inclusive calculation totals 105 with tax `105 * 15 / 115` (native precision, formatted by currency); automatic taxes off totals 105 with zero tax. This verifies the engine path, not jurisdictional invoice rounding/compliance.

## Persistence, access and safety boundaries

Shipping, market, price preferences and tax settings use native Medusa modules/workflows and database persistence. No secrets are accepted in public settings. Custom admin routes reuse Medusa administrator authentication and merchant dashboard guards; all current administrators have these powers. Granular agency/merchant RBAC, audit trail and production MFA are not implemented yet.

Custom shipping operations serialize under `platform-shipping-setup`, commercial settings under `platform-commerce-settings`, and product-profile assignments under a per-product key, with state revisions. Local locking is in-memory. Configure a shared locking provider for multi-process deployments. Native admin edits do not participate in these custom locks/revision checks, so do not edit the same resource concurrently through another writer. Cross-resource operations are not a single global transaction; test the final real cart after setup.

The archive contains source/assets/guides only—not live products/settings, uploads, accounts, credentials or database. Preserve database + media when upgrading. Production S3/CDN verification and deployed backup/restore drills remain release gates.

## Local verification

Run only on a disposable/local development installation, never a client production store. API on 9000, dashboard 3001, storefront 3000, and ignored `.local/accounts.json` are required. Tests temporarily change default market/configuration, create their own records and restore/remove fixtures in `finally`; they must run sequentially, without other editors.

```sh
pnpm typecheck
pnpm test:merchant-validation
pnpm test:product-readiness
pnpm test:shipping-setup
pnpm test:commerce-settings
pnpm test:milestone-three
pnpm test:variants
pnpm test:initial-price
pnpm test:checkout
pnpm test:cart
```

Coverage: admin authentication, confirmation/stale guards, invalid profiles/countries/amounts, additive channel/provider linking with unrelated links preserved, profile/set/zone/rate creation, country-zone editing, advanced shipping/tax protection, price preservation, explicit tax settings and real calculations, default-market selection, EUR storefront/catalog/cart, dashboard draft-to-purchasable/deliverable product, English/Arabic at 320/390/768/1440px, axe checks, JavaScript-disabled shipping-profile save. Existing variant stock/reservation and fail-closed missing/mixed-profile checkout regressions remain enabled. Branding/content/media/hero regressions also pass.

**Untested / needs your action before launch:** accountant/jurisdiction-specific tax verification, actual carrier/provider services, payment/order completion (intentionally disabled), real S3 bucket/CDN access, deployed DB + object-storage restore, multi-process shared locking, production access/security review and clean second-install onboarding. Local fixtures are not a production-readiness claim.
