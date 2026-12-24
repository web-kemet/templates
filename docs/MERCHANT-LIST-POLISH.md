# Product and customer list polish

## Bounded UI/functionality corrections

This updates the existing product list and customer directory; it is not a replacement catalog, customer subsystem or whole-product UI sign-off.

- Separate states for **no records yet**, **no filter matches**, **an empty/out-of-range page**, and **a failed read**. An empty table no longer obscures the next action.
- Filtered empty states offer Clear filters. Empty pages offer First page while retaining the search and status/account filters. Failed reads offer an ordinary retry link; product retries retain the current page and filters, while customer retries use the first page with the current filters so malformed/stale paging cannot trap the merchant.
- The customer search form now also has a visible Clear filters action. Normal navigation/recovery uses GET forms and links and does not depend on JavaScript.
- Populated lists show a localized record range when returned counts are consistent. Existing result totals, native paging, bounds and customer-directory limit warnings are retained.
- The customer table's horizontal scroll region is labelled and keyboard-focusable, matching the product list behavior.
- Turkish product rows and their edit-link accessible names now use `title_tr` when present. The prior row display incorrectly selected `title_en` for Turkish. Missing/blank/non-string translations fall back to the native product title, not a different translated metadata field. No source titles or translations are rewritten.
- English, Arabic and independently written Turkish recovery guidance is included. Errors do not falsely claim an empty store or a successful mutation.

No backend mutation, query-authority change, data migration, customer-email editing, provider activation or deployment is introduced. Customer ownership/account restrictions and the prohibition on email changes remain unchanged.

## Verification

Dashboard production build, the existing 40-route production browser suite with the added list scenarios, and four combined title/setup parser tests pass locally. The browser adapter remains synthetic as described below.

Repeatable commands:

```sh
node --experimental-strip-types --test tests/product-display-title.test.mjs tests/setup-status.test.mjs
NODE_OPTIONS=--max-old-space-size=1536 node scripts/test-turkish-dashboard-browser.mjs
NODE_OPTIONS=--max-old-space-size=1536 pnpm --filter @bubbles/dashboard build
```

The existing production browser fixture uses the actual Next routes, components, styles and server actions, with a **synthetic native-admin adapter**. Added cases cover both resources in EN/AR/TR: empty/filtered states, clearing filters, nonfirst pages, URL-encoded search/status/account retention, out-of-range recovery, failed-read retry, visible ranges, narrow-screen overflow and automated accessibility. Turkish rows are checked against the separate source. Customer filter reset is also exercised without JavaScript.

The fixture waits for streamed page metadata before post-refresh accessibility analysis; it does not disable title checks. Existing populated-route and action regression checks remain included. The suite can take several minutes; use a background process rather than a short command timeout.

These checks do not prove deployed authentication, native persistence, the VPS download issue, real provider behavior, target performance or whole-application acceptance. No staging changes or overall progress-score increase are implied. F04 and connected acceptance remain open.
