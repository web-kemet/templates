# Furni-first storefront port — 2026-12-09

Supersedes the storefront shell described in `TEMPLATE-REFRESH.md`. User explicitly requested a faithful Furni port before further cross-template mixing, including real commerce behavior. This is a scoped correction, not M2 visual-gate acceptance or completion of the full storefront milestone.

## Source and visual mapping

Inspected only selected Furni files (`index.html`, `shop.html`, `about.html`, `cart.html`, `css/style.css`) alongside the previously selected InApp/Nova/Chatdeck sources; no bulk template-directory scan.

- Furni container breakpoints (540/720/960/1140/1320 px), navbar spacing, dark brand-ground hero, 5/7 split, overflowing transparent couch image and dotted backdrop retained in scoped CSS.
- Hero desktop padding follows Furni's 98px top / 128px bottom; image offset -80px and 780px width. Bubbles colors/type and Arabic metrics are deliberate brand adaptations, not pixel-identical original typography.
- Home uses introduction + three products, four small service features beside photography, three-image overlapping collage, compact popular products, slider, journal cards and original floating footer chair/newsletter composition.
- Product cards retain Furni's 300ms image lift (-25px), expanding background (70%), circular 35px plus reveal and bottom slide. Keyboard focus receives the same treatment. On touch-sized layouts plus buttons remain visible. Reduced-motion preference removes animation.
- Shopping cart retains Furni's table-first composition, image/product/price/quantity/total/remove columns, coupon section and side totals. It now uses real Medusa data rather than original hardcoded rows.
- Checkout retains a two-column billing/order-panel composition. Address/tax/shipping are real; payment is explicitly unavailable.
- Original local Furni media are temporarily retained **as reference imagery**, with a disclosure on every page and explicit product-image alt text. These are chairs/interiors, not representations of soap. Replace them with approved bubbles photography before launch. No external image requests or generated imagery.
- Shared Nova-derived fonts/primitives and the existing Base UI component lab remain; all icons come from Lucide. No Bootstrap, tiny-slider, ApexCharts or alternate fetching library added. A small React slider replaces tiny-slider; its content is labelled editorial preview rather than fabricated testimonials.

## Routes (both `/en` and `/ar`)

| Route | Current behavior |
|---|---|
| `/` | Furni-first home, three live Medusa products |
| `/shop` | Live 12-product catalog; plus adds first priced variant |
| `/product?handle=…` | Live product details and explicit variant choices/add buttons |
| `/about` | About composition and honest pending brand/team content; no fictional staff |
| `/services` | Service feature layout and live product row; no invented shipping/support guarantees |
| `/blog`, `/article?story=…` | Editorial preview layouts; draft copy, not a connected CMS |
| `/contact` | Contact layout; placeholders and disabled sending until delivery is configured |
| `/cart` | Live persisted guest cart, increment/decrement/remove, coupons, API totals |
| `/checkout` | Live address save, Saudi shipping choices and tax recalculation; no payment completion |
| `/thankyou` | Guarded no-confirmed-order state; never invents a completed purchase |
| `/account` | Explicit sign-in-unavailable state; guest shopping works |
| `/dev/components` | Preserved independent component lab |

Marketing-page copy and team/testimonial sections intentionally avoid fictitious identities, claims or proof. Presence of a route is not a claim that contact delivery, subscriptions, customer accounts, CMS publishing or order confirmation is implemented. Those remain incomplete.

## Commerce implementation

`apps/storefront/lib/commerce.ts` uses server-only, no-store native fetch against Medusa Store API. `lib/actions.ts` implements server actions, using the HTTP-only same-site cart cookie rather than accepting a client-supplied cart ID. Prices, stock enforcement, discounts, taxes and shipping quotes come from Medusa, not browser calculations. Item ownership and mutation inputs are checked; actions show a localized failure message without exposing backend errors. Stale/deleted/completed carts can be replaced. Pending buttons disable duplicate UI submissions.

Set `MEDUSA_BACKEND_URL` and `MEDUSA_PUBLISHABLE_KEY` in the storefront server environment (`.env.example` supplied). The local ignored `.env.local` is configured with the seeded **publishable Store API key only**, not admin credentials. Browser-facing calls stay on the same origin. HTTPS forwarded requests enable Secure cookies; set `STOREFRONT_SECURE_COOKIES=true` for HTTPS deployments. The default region is Saudi Arabia/SAR and checkout currently supports Saudi addresses only. Other regional experiences remain future work.

No payment session, charge, webhook, completed order, email, ZATCA issuance or production compliance is claimed. The dashboard remains the previous InApp preview and is not changed into a live admin by this port.

## Verification

- Storefront production build passed; typecheck passed four workspace tasks.
- `pnpm test:contrast`: exact palette assertions plus 17 pairs passed. `pnpm test:locale`: three groups passed.
- `pnpm test:furni`: English/Arabic route checks and six widths (320/390/768/820/1024/1440); axe WCAG A/AA; exact -25px hover lift/visible plus; live add/quantity/coupon/reload persistence/remove; address save/tax/shipping; disabled payment; mobile menu; page/hydration-error checks.
- `pnpm test:shells`: runs the Furni suite plus the preserved merchant shell checks.
- `pnpm test:ui`: both independent component labs, forms, dialogs/focus, mobile drawers, locale detection/manual preference persistence and no-JavaScript headings passed after this port.
- Screenshot spot review: English desktop home and Arabic mobile home/menu. Cart screenshots are also captured. Ignored local evidence: `.local/furni-faithful-build.log`, `.local/furni-test-final.log`, `.local/furni-labs-final.log`, `.local/ui-checks/furni-*`.

Automated tests do not establish visual acceptance. Historical taste-skill **OPEN 61 / rounds exhausted** remains preserved, not reset or represented as a new pass. Full visual review, approved copy/media, remaining storefront flows, payments and production hardening are release blockers.

### Screenshot-driven correction

Cart screenshot review exposed that Medusa's default cart response omits per-line computed totals. The read now explicitly requests computed line totals and the item/shipping/discount subtotals; the summary no longer mixes tax-inclusive shipping with separate tax. Added regression assertions against `NaN`/undefined totals, localized product names from the live catalog, rebuilt, and reran the 12-route × two-language Furni suite successfully.

## Subsequent browsing work

See [storefront browsing continuation](STOREFRONT-BROWSING.md) for dedicated product/collection routes, URL-backed search/filter/sort/pagination and inventory-aware variant/quantity selection. The earlier route matrix remains the initial port record; the newer product routes supplement the legacy query-string route.
