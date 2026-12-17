# Storefront cart interaction repair

- Product cards and product-details forms now use an inline server-action result instead of
  redirecting immediately to the cart. Successful adds update the header count and show a
  localized “View cart” link. Server-side availability/quantity validation remains authoritative.
  Progressive enhancement also works with JavaScript disabled.
- At widths up to 991px, cart rows stack into image/title/remove and labeled price/quantity/total
  sections. Desktop retains the table. Mobile has no 760px minimum width or internal horizontal
  scroll. Existing styling and Arabic RTL are preserved.
- The previous HttpOnly SameSite=Lax cart cookie was lost on requests inside a cross-site preview
  iframe, making a newly added cart appear empty on later navigation/quantity requests. This was
  reproduced using real local TLS, hostnames mapped to loopback, and an Arena-like parent/iframe.
- `STOREFRONT_EMBEDDED_PREVIEW=true` explicitly selects Secure, SameSite=None, Partitioned
  cookies. This mode requires HTTPS in the browser, even when proxy-to-Next traffic is HTTP.
  It no longer depends on an `.e2b.app` host suffix: alternate preview domains or rewritten
  Host/forwarded headers must not silently select the wrong policy. The opt-in is enabled in
  this sandbox's ignored local storefront environment; normal merchant deployments leave it
  false and retain first-party Lax cookies. Next server-action Origin validation is unchanged.
- Embedded mode uses `bubbles-cart-preview`; ordinary mode retains `bubbles-cart`. A legacy
  unpartitioned cookie with the old name cannot shadow the new partitioned session. Existing
  browser carts are not silently adopted across those namespaces. Logout expires the active
  cookie using its matching Secure/Partitioned attributes. Customer auth cookies are unchanged.
- After an add mutation, a **separate** server-action request verifies that the browser returns
  the cart cookie and the added variant is actually present. Only then does JS-enabled UI show
  “Item added” and View cart. Mutation response Set-Cookie alone is not accepted as proof.
  Missing cookies show a localized storage warning and a standalone-tab link; backend/network
  verification failures show a separate unable-to-verify message, not an invented stock error.
  No cart ID is put in a URL/localStorage and no cart cookie is exposed to JavaScript. For no-JS
  users, the server-rendered response offers an explicit link to check the cart, not a false
  persistence confirmation.

## Verification

`pnpm test:cart-preview` requires a running storefront/backend and the preview flag above. It makes
only ephemeral browser carts; no admin catalog, stock, settings, credential or order mutations.
It reproduces the failure by downgrading the response cookie to the old Lax policy and verifies
that this now raises a persistence warning instead of reporting success. It then tests the fixed
TLS iframe in English and Arabic (including a non-e2b hostname and proxy-rewritten HTTP proto):
two distinct product adds before cart navigation, obsolete-cookie isolation, plus/minus, reload persistence,
invalid-quantity preservation, header count, remove, and no document/cart overflow at 320, 390,
768 and 1280px. First-party product details and JavaScript-disabled add/remove also pass.
The simulated iframe uses actual requests, not mocked commerce responses.

`pnpm test:cart-validation` covers quantity/coupon validation and cart-cookie policy. Storefront
build, typecheck and diff checks pass. The existing cart/browse/Furni scripts now follow the
explicit View cart link rather than expecting the removed automatic redirect. Their broader
admin-fixture suites were not rerun for this repair. Actual user-device/browser verification
remains distinct from the local Chromium iframe proof; browsers that reject all embedded storage
may still require opening the storefront in its own tab.

Payment release gates and the unfinished M5 checkout implementation are unchanged.

Follow-up boundary: the initial hostname-restricted patch did not resolve the user's browser
report. The expanded local test verifies the corrected proxy-independent policy and fail-closed
confirmation, but is not a claim that the user's exact mobile browser/privacy settings have been
observed. That browser can still reject all embedded storage; the fallback explicitly says to
open a separate tab and add items there. Lost pre-repair carts are not recoverable without a
returned session cookie; do not guess ownership or expose cart identifiers to work around it.
