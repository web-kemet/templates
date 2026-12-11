# Cart milestone

## Scope

Real Medusa cart operations, without checkout/payment expansion. Keep the approved Furni table, plus/minus controls, totals and two-column coupon/summary geometry. Add only useful inline feedback and a removable applied-code row. Existing shared type, color, icon and form-submit components remain in use; no new UI framework or ornamental components.

## Behavior

- Add, change quantities and remove lines using Medusa; persist the HTTPOnly cart cookie for seven days.
- Validate whole quantities 1–100 server-side. Adding again cannot intentionally push an existing variant over the same limit. Medusa remains authoritative for available inventory; there is no client-only stock guarantee or checkout reservation.
- Disable increment at 100. Decrement at one removes that line.
- Reject unknown cart line IDs. Stale/missing carts and backend failures produce feedback rather than fabricated success.
- Verify the coupon exists among the returned nonautomatic promotions, not merely that the API returned HTTP 200. Show applied manual code and offer an explicit remove action. Automatic promotions are not represented as manually removable codes.
- A failed code application may cause Medusa to recalculate/remove a previously supplied manual code: display the returned current cart and tell the customer to review totals. No claim of rollback is made.
- Distinct English/Arabic messages for add, remove, quantity, coupon application/removal and failures. Never display raw backend errors or arbitrary query-string content.
- Totals are Medusa values; shipping/taxes remain provisional until address/shipping selection. Payment stays disabled.

## Verification

`pnpm test:cart-validation`: quantity boundaries/malformed inputs, coupon controls/length/acceptance, localized feedback.

`pnpm test:cart`: requires running seeded backend and freshly built/running storefront. Creates a dedicated stocked product (3 units) on the seeded channel/location and a temporary 15% promotion, then exercises real browser/server actions for English and Arabic:

1. Empty cart → product variant add → quantity increment.
2. Cart cookie survives full reload; server and rendered quantity agree.
3. Forged quantity 101 rejected; valid quantity 4 rejected by Medusa inventory with 3 units available; quantity remains 2.
4. Unknown code rejected (including an API-success-with-no-promotion response).
5. Temporary 15% code produces the exact pre-tax discount subtotal, survives reload, and can be removed. Tax-inclusive discount totals remain calculated by Medusa.
6. Line removal returns to empty cart and empty server line list.
7. JavaScript-disabled product add and cart removal work in both languages.
8. No document overflow at 320, 390, 768, 1024 and 1440 pixels; zero axe WCAG A/AA violations on populated cart and no hydration/runtime errors.

Fixtures are removed after browser tests. Test carts are left as development data. Setup expects the seed's channel, stock location and SAR region. Fixture initialization failures require manual cleanup of any partially created test product.

Production storefront build and workspace typecheck also passed in the sandbox. This is not a claim of running tests on the user's Windows machine, nor a concurrency/load test. Concurrent requests may still race; Medusa is the inventory authority, and the 100-item cap is not an atomic database constraint. No checkout, payment, fulfillment or order completion is newly implemented here.
