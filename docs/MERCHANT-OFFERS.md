# Merchant offers — simple percentage slice

## Implemented

`/[locale]/discounts` is a staff-protected, paginated Medusa-backed offer list/create/edit/status page in English and Arabic. It uses the existing custom dashboard shell, native server fetch, shared styles and server actions; no new dependency or separate promotions database.

Supported offers are standard, order-wide, across-allocation percentage reductions with no extra eligibility/target/buy rules, campaign, usage limit, currency restriction or tax-inclusive configuration. Code-based and automatic modes are supported. Creation always starts as a draft. Percentage is >0 and <=100 with at most two decimals. Codes/automatic identifiers are normalized uppercase, 3–40 ASCII letters/digits/underscores/hyphens, beginning alphanumeric.

Every mutation verifies staff. Updates re-fetch the offer, validate its ID and supported shape, and compare `updated_at` with the form snapshot. Code/percentage edits require a non-active offer; mode is immutable through this UI. Activation/deactivation requires both a checkbox and exact typed current code. Existing `WELCOME10` is listed without being modified by tests. More complex offers remain read-only, with explicit UI explanation rather than silently erasing their rules.

Status changes and supported updates are delegated to the Medusa Admin API. Automatic offers apply through Medusa; no client-side discount calculations are authoritative. Storefront code entry continues using the existing live cart update action.

## Boundaries

- No fixed-amount/free-shipping/buy-X-get-Y creation, product targeting, minimum spend, scheduled dates/campaigns, usage limits, customer eligibility, advanced rule editor or discount reporting.
- No delete control: deactivate to stop future application. Existing historical usage and engine records are retained.
- No exclusivity/stacking guarantee; multiple eligible offers may combine under Medusa. The UI warns about this. Verify combinations before enabling offers for customers.
- Deactivation was verified against **fresh carts**. This slice makes no claim to proactively remove previously calculated adjustments from every open cart or completed order. Cart recalculation behavior belongs to Medusa and needs a broader checkout/operations review.
- Snapshot checks are read-then-write, not atomic cross-process locking. Concurrent edits in that window need backend workflow hardening before production guarantees.
- Automatic offers are genuinely global while active. Test automatic offers are active briefly in the development catalog, then disabled/deleted. Do not run this integration suite against production or while testing unrelated discount totals.
- Existing per-process staff login limiter remains in place; repeated auth-heavy suites may require a fresh dashboard process or waiting for its window. It was not weakened for tests.

## Verification

- Production dashboard build passed, including the new protected route. Workspace typecheck passed.
- `pnpm test:offer-validation`: input ranges/normalization/modes plus read-only advanced-shape guards.
- `pnpm test:offers`: both locales, anonymous guard, manual and automatic draft creation/edit, wrong typed confirmation rejected, activation, stale edit after activation rejected, active edit disabled, exact 15% item-subtotal discount in real Store API carts, deactivate and verify fresh carts undiscounted, six widths and WCAG A/AA axe.
- Earlier merchant CRUD/auth/mobile/no-JS regression and shared two-app UI suite passed (`pnpm test:merchant`, `pnpm test:ui`). Arabic screenshot spot-reviewed. Test offers are removed via explicit IDs in cleanup; test carts remain in local DB. No order completion, charge or consumption of real promotional usage occurs.
- Ignored evidence: `.local/offers-{build,types,test,unit,merchant,ui}.log`, `.local/ui-checks/offers-*`.

The full merchant milestone and historical design gate remain unaccepted. Payment/order completion and ZATCA are not delivered by this work.
