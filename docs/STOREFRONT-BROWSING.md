# Storefront browsing continuation — 2026-12-09

Scoped continuation of the user-authorized Furni storefront work. The home composition, hover lift, plus reveal, cart layout and six-color palette are preserved. This does not complete M2 visual acceptance or the full storefront/account milestone.

## Implemented

- Server-rendered `/[locale]/shop` search over live product Arabic/English titles, descriptions and SKU. Arabic search tolerates diacritics and alif variants. Search length is capped at 100 characters.
- URL-backed collection, in-stock and name/price sorting; reset action; six products per page. Query state survives reloads, page links and language switching. Invalid page numbers are normalized/clamped, and filter submissions start at page one.
- `/[locale]/collections/[handle]` with localized collection heading, active collection navigation and product listing. Seed collection English labels are supplied in the frontend when missing in source metadata; merchant metadata takes precedence.
- `/[locale]/products/[handle]` with localized title/description, breadcrumb, size selector, selected price/SKU, availability, quantity input and real selected-variant cart submission. Existing `/product?handle=…` URLs continue working.
- Unknown products/collections return 404 when Medusa is reachable; upstream failures remain a disclosed unavailable state instead of being misreported as missing products.
- Card plus actions choose the cheapest available priced variant; product pages expose explicit variant choice. Unavailable or unpriced variants cannot be purchased through enabled controls. Unmanaged stock and backorders are handled separately; missing stock data is treated conservatively. Medusa remains the authority for inventory and pricing at mutation time.
- Add actions accept validated integer quantities from 1–100. The server still derives the cart from its HTTP-only cookie and lets Medusa enforce real inventory limits. No client-submitted prices are trusted.
- LTR isolation for weight labels, cart variant text and identifiers in Arabic layouts.

## Architecture

`lib/catalog-view.ts` contains pure search/sort/pagination/availability helpers; `components/product-options.tsx` is the small interactive variant selector. No new dependency or fetching system added. `lib/commerce.ts` explicitly requests inventory/collection fields, reads catalog pages in batches of 100 rather than silently dropping products after the first batch, and memoizes catalog work within the React server-render request.

Filtering currently runs server-side over the fetched catalog, appropriate for the seeded development shop. Large production catalogs need indexed multilingual search and backend pagination/faceting rather than loading the complete catalog per request. Current shopping currency/checkout remain Saudi Arabia/SAR. No actual product-photo gallery is claimed: the single Furni reference image is explicitly labelled, and final soap photography is still pending.

## Verification

- Production storefront build passed, including the new product/collection routes.
- Workspace typecheck passed four tasks.
- `pnpm test:catalog`: three unit-test groups cover missing/zero stock, backorders, unmanaged inventory, zero/missing prices, preferred variant, Arabic diacritics, case/SKU search, composed filters, sorting and malformed/out-of-range pages. Node emits a harmless module-type inference warning for this standalone TS test; no application module configuration was changed to hide it.
- `pnpm test:browse`: English/Arabic shop, collection, product and no-results routes at 320/390/768/820/1024/1440; desktop WCAG A/AA axe checks; search and reload persistence, pagination, collection/in-stock/sort URLs, 150g × 2 to the live cart, real variant title, numeric totals, 404s, no-JavaScript search and no captured page/hydration errors.
- `pnpm test:furni`: the existing 12-route × both-language × six-width suite passed, including exact hover lift/plus reveal and live cart/coupon/address/tax/shipping/remove operations.
- `pnpm test:contrast`: 17 pairs passed.
- Screenshot spot review: Arabic product page. Weight-label direction was then explicitly isolated for RTL. Local evidence lives under ignored `.local/browse-*` and `.local/ui-checks/browse-*`.

## Still open

Customer authentication/profile/orders/addresses, payment completion, real order confirmation, contact/newsletter delivery, approved media/content and production hardening. The dashboard remains the InApp preview. Historical taste-skill OPEN 61 / exhausted rounds is preserved; no new gate pass or acceptance claimed.

## Subsequent account work

The later [customer-account continuation](CUSTOMER-ACCOUNTS.md) implements registration/sign-in, profile, saved-address management and authenticated order-history reads. Account recovery/verification, payment completion and production hardening remain open.
