# Merchant milestone — authenticated product-management slice

Date: 2026-12-09. Continues the user's request for real merchant controls. This replaces the **disconnected root** of the InApp dashboard with authenticated catalog functionality. It is not completion of the full merchant milestone or design-gate acceptance.

## Functional now

- `/ar/login`, `/en/login`: sign in using a Medusa **staff/user** account, not a customer account. No admin password or token is embedded in frontend source or environment configuration.
- Protected overview with a real Medusa product count. Revenue/order/inventory summaries remain explicitly unconnected, not fabricated figures.
- `/[locale]/products`: live Medusa product table, primary-title search, status filter and 20-row server pagination. Search is Medusa's primary title search, not an assertion of multilingual metadata indexing.
- `/[locale]/products/new`: create a draft with Arabic/English names/descriptions, validated handle/SKU and initial SAR price. Uses the store's default sales channel and default shipping profile.
- New products have one `Default` variant with managed inventory enabled, backorders off and no stock. Publishing does not invent stock or make unstocked goods purchasable. Stock entry was added in the [variant/stock continuation](MERCHANT-VARIANTS-STOCK.md).
- `/[locale]/products/[id]`: edit names/descriptions/handle while preserving unrelated metadata; read variant/SKU/prices/inventory-tracking state; publish/unpublish with explicit confirmation; remove via Medusa deletion only after typing the exact current handle.
- Successful edits/publication are reflected in the existing server-fetched storefront. Drafts are absent from its catalog; published zero-stock products are visible but cannot be added to cart.
- Sign out removes the merchant cookie; stale edit forms lose access immediately. Invalid product IDs are rejected before being interpolated into privileged API paths. Missing products render 404; upstream/permission failures are disclosed, not rendered as fake empty records.

## Preserved design and architecture

The InApp-derived desktop sidebar, topbar, overview summary positions and inventory-style table remain, with shared bubbles tokens, Latin/Arabic fonts, logical spacing, Lucide and Base UI mobile drawer. No Bootstrap, ApexCharts, alternate UI library or second fetching system was added. Both app component labs remain independent and publicly reachable development pages, not authenticated-data surfaces.

Native server-only fetch in `apps/dashboard/lib/medusa-admin.ts` uses the signed-in user's bearer token from an HTTP-only, SameSite=Lax cookie (four-hour browser lifetime, Secure on forwarded HTTPS or explicit configuration). Customer cookies are not accepted as merchant authentication. The backend's permissions remain authoritative; this slice does not create a separate product database or custom role system. All data routes and all mutations verify the staff session server-side.

Configure only `MEDUSA_BACKEND_URL` in the dashboard server environment (`.env.example` provided). `MERCHANT_SECURE_COOKIES=true` should be set for HTTPS deployment. The ignored local `.env.local` contains only the local backend address. Local staff provisioning remains the existing development helper, `pnpm dev:accounts`; local credentials stay in ignored `.local/accounts.json`, never client code.

## Not implemented in this slice

- Image upload/removal; advanced pricing, additional currency and option-dimension management. Simple prices, draft variant/value addition/removal and stock edits were added in the [variant/stock continuation](MERCHANT-VARIANTS-STOCK.md).
- Creating/managing promotions and discount rules. The navigation labels these as planned, not functional controls.
- Order operations, customers, refunds, fulfillment, reports and operational settings.
- Production staff onboarding, password recovery, MFA UI, shared deployment rate limiting and comprehensive restricted-role E2E.

A bounded per-process hashed-email sign-in attempt guard (10 attempts / 15 minutes) is development protection only, not distributed anti-abuse infrastructure. Next server actions retain default origin checks, requests are no-store and personalized page responses are private/non-cacheable. Sign-out removes browser access but does not revoke an already-issued stateless Medusa JWT; session revocation/expiry policy, trusted proxy config and production access-control review remain release work. Single-instance/single-store development assumptions are not multi-tenant authorization.

## Verification

- `pnpm typecheck`: four tasks passed.
- Dashboard production build passed with login, product list/new/detail routes.
- `pnpm test:merchant-validation`: required bilingual fields, handle constraints, length limits and numeric/zero/invalid price handling (two test groups).
- `pnpm test:merchant`: both languages, six widths (320/390/768/820/1024/1440), WCAG A/AA axe scans on login/overview/list/new/edit, customer credentials rejected, HTTP-only cookie and private-page checks, create draft, update information, publish reflected in storefront, zero-stock purchase disabled, wrong delete confirmation rejected, unpublish hidden from storefront, correctly confirmed removal, search, stale form blocked after logout, mobile drawer, no-JavaScript staff login and no captured hydration/page errors.
- Tests create uniquely handled local products, exercise only those products and remove them through the UI or final cleanup. Existing catalog items are not edited or deleted. No order or payment occurs.
- `pnpm test:ui`: both component labs and locale persistence passed; dashboard root checks now correctly follow its sign-in redirect.
- `pnpm test:shells`: existing Furni/cart regression plus anonymous merchant route guards/sign-in/responsive/accessibility checks passed. Authenticated CRUD has its own `test:merchant` suite rather than being mislabeled as a public shell check.
- Screenshot spot review: Arabic product-edit workspace. A 320px overflow caused by absolute accessible labels escaping the table scroll was found and fixed by containing the scroll region.
- Local ignored evidence: `.local/merchant-build.log`, `merchant-types.log`, `merchant-test.log`, `merchant-unit.log`, `merchant-lab-regression.log`, `merchant-shell-regression.log`, and `.local/ui-checks/merchant-edit-*`.

Historical taste-skill acceptance remains **OPEN 61 / rounds exhausted**, not reset or waived. Production readiness, full merchant acceptance, media/content approval, payment completion and ZATCA issuance/compliance remain open.

## Subsequent continuation

The earlier read-only variant section is now replaced by working price/SKU/variant and location stock controls. See [MERCHANT-VARIANTS-STOCK.md](MERCHANT-VARIANTS-STOCK.md) for current supported operations, tests and non-atomic concurrency limitations.

Product images are now implemented in the [media continuation](MERCHANT-MEDIA.md); its delivery supersedes the earlier deferred-image scope.


## Commerce configuration update

See `COMMERCE-CONFIGURATION.md` for the current default-market/currency, price precision, draft additional-currency prices, readiness/profile assignment, shipping and tax controls. Earlier SAR examples below/above describe the demo, not a fixed platform currency. No automatic price conversion or merchant-data reseed occurs. Payments/orders remain disabled.
