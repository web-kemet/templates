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
- `STOREFRONT_EMBEDDED_PREVIEW=true` enables Secure, SameSite=None, Partitioned cookies **only**
  when the request host or forwarded host is an `.e2b.app` subdomain. It is enabled in this sandbox's
  ignored local storefront environment. Deployed first-party merchant domains retain Lax cookies;
  this option does not disable Next's server-action Origin validation or expose cart cookies to JS.
  Custom embedded hostnames are not automatically supported. Auth/customer cookies are unchanged.

## Verification

`pnpm test:cart-preview` requires a running storefront/backend and the preview flag above. It makes
only ephemeral browser carts; no admin catalog, stock, settings, credential or order mutations.
It reproduces the failure by downgrading the response cookie to the old Lax policy, then tests the
fixed TLS iframe in English and Arabic: inline add, cart navigation, plus/minus, reload persistence,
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
