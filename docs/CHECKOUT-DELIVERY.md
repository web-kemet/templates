# Checkout: contact, address and delivery

This milestone stops before payment and order placement. Never enter card details. No payment session is created and no order is placed.

## What is implemented

- English/Arabic, RTL, guest and signed-in checkout using the current HTTP-only cart cookie, never a submitted cart ID.
- Field-level server validation with retained controlled input, focus on the invalid field, accessible notices and pending submissions. The server-action forms also work without JavaScript.
- Countries from the cart's Medusa region; required contact and delivery fields; optional apartment/address line 2 and phone; bounded strings; Saudi five-digit postcodes including Arabic numeral normalization. Billing copies delivery; separate billing is not in this slice.
- Medusa shipping-option discovery and calculation, selectable radio options, explicit confirmation, persisted selection and current-cart confirmation metadata. Quotes do not replace Medusa totals; applicable delivery tax is shown in order totals.
- Unsaved address changes disable confirmation when JavaScript is available. Server validation rechecks persisted address, cart revision and eligible option; stale/forged selections cannot replace a confirmed method through these actions.
- Saving an address invalidates the prior confirmation. Reload preserves saved details. Cart item/price/address/promotion changes invalidate the revision. Retry messaging distinguishes failed country/quote requests, unpriceable quotes and no returned options.
- Shared client-safe currency formatter; totals remain Medusa item subtotal, discount subtotal, shipping subtotal, tax total and total, not client arithmetic.

## Verification

With backend/storefront running locally and `.local/accounts.json` configured:

```sh
pnpm test:checkout-validation
pnpm test:checkout
pnpm test:cart
pnpm typecheck
pnpm --filter @bubbles/storefront build
```

Verified against local Medusa 2.23.2: four validator cases; English/Arabic guest and signed-in address failures and preservation; saved/billing details; Arabic postcodes; dirty/stale-cart guard; forged shipping ID rejection; selected-method persistence; real 10% promotion and Medusa formatted total; payment button disabled; no hydration errors; overflow at 320/390/768/1024/1440px; WCAG A/AA axe checks; English/Arabic JavaScript-disabled invalid/save/delivery flow. Cart regression also passes both languages.

The checkout integration test creates temporary products, a shipping profile and promotions (removed in `finally`) and persistent test carts. It uses the development storefront channel and existing manual shipping option; it does not restock or change merchant product data. Run against a development database, not production. Empty checkout is covered. Unsupported-profile and mixed-profile unavailable states are browser-tested in both languages; direct Store shipping-method requests are rejected without mutation. Provider failures, all-quotes-failed, and true no-eligible-zone scenarios have UI handling but are not fault-injection verified in this milestone.

## Important boundaries before production/order placement

- The installed Medusa option discovery can return an option for a different product shipping profile. The backend now resolves current product/profile links and the storefront filters quotes to that profile. A middleware on the native Store shipping-method POST rejects mismatched profiles and multiple-method payloads before attachment. Missing profile links, orphan/custom physical lines, empty/digital-only and mixed-profile carts fail closed: this checkout supports one physical shipping profile, not split fulfillment. All-digital checkout and split fulfillment require separate work. Existing merchant data is not automatically assigned a profile; the current local lavender record lacks a link and therefore correctly cannot confirm delivery until configured by the merchant.
- Coverage is a point-in-time backend check, not an atomic transaction with cart updates or future order completion. The native option list/calculation endpoints remain Medusa discovery APIs, not proof of whole-cart coverage. Stock/location coverage and final fulfillment/order validation still need checks when order placement is implemented.
- Revision checks are read-before-write, not an atomic lock against simultaneous tabs. Confirmation metadata is advisory and client-editable through the Store API, not authorization. Future order placement must revalidate address, inventory, prices, promotions, tax, fulfillment coverage and payment server-side.
- Address write, shipping attachment, tax recalculation and confirmation metadata are separate operations: failures can partially succeed. The UI discloses saved-address/tax failures or asks to reload/retry; it does not promise rollback.
- Only the seeded manual flat-rate provider was exercised. Carrier-calculated rates and external tax-provider outages need provider-specific integration tests.
- Payments, payment retries/webhooks, order placement, ZATCA and production authorization/hardening remain separate milestones. This is not a production-complete checkout.

## Shipping coverage implementation

`GET /store/carts/:id/delivery-coverage` exposes only a boolean and the single required profile ID (no contact data). Backend `deliveryCoverage` reads persisted cart lines and current `product_shipping_profile` links. Failed coverage lookup is an error, never permissive fallback. Storefront requires this endpoint; deploy backend and storefront together and restart the backend after installing the ZIP. Native shipping-method POST validation also handles direct API callers. Existing Medusa eligibility, pricing, stock and address checks still run after this additional guard; it does not replace them.


## Commerce configuration update

See `COMMERCE-CONFIGURATION.md` for the current default-market/currency, price precision, draft additional-currency prices, readiness/profile assignment, shipping and tax controls. Earlier SAR examples below/above describe the demo, not a fixed platform currency. No automatic price conversion or merchant-data reseed occurs. Payments/orders remain disabled.
