# Customer accounts continuation — 2026-12-09

> Shared backend auth quotas: [rollout and limits](AUTHENTICATION-ABUSE-PROTECTION.md).
>
> Restored full account/cart browser regression: [current scope and evidence](CUSTOMER-BROWSER-REGRESSION.md).
>
> Owned saved-address checkout follow-up: [behavior and evidence](SAVED-ADDRESS-CHECKOUT.md).
>
> Interrupted signup follow-up: [registration recovery](CUSTOMER-REGISTRATION-RECOVERY.md).
>
> Historical milestone below. Current recovery/session fencing and owner-bound detail/return
> behavior: [customer lifecycle setup](CUSTOMER-LIFECYCLE-SETUP.md). Current source gap
> classification: [pre-staging review](PRE-STAGING-GAP-REVIEW.md). Saved-address countries
> now follow the configured default market, not a fixed Saudi-only address book.
> The earlier no-recovery/no-detail statements below describe the original checkpoint,
> not current capabilities. Connected production/customer acceptance remains open.

Continues the user-requested Furni storefront work. No new UI framework, fetching library or external identity provider was added. Merchant dashboard operations remain a separate milestone.

## Delivered at `/ar/account` and `/en/account`

- Customer registration via Medusa email/password auth, customer-record creation and customer-bound sign-in.
- Sign-in with generic failure messages; passwords are never included in URLs, stored in browser storage or echoed back into rendered forms.
- HTTP-only, SameSite=Lax customer cookie, eight-hour browser lifetime, Secure on forwarded HTTPS or explicitly configured HTTPS deployments. Bearer tokens stay in server-only modules and cookies, not component props or localStorage.
- Invalid/expired sessions render the guest sign-in screen. Service outages are labelled unavailable rather than showing another user's information or fake account data.
- Signed-in profile editing for first name, last name and phone, saved through `/store/customers/me`. Email/password editing is deliberately not offered yet.
- Read-only customer order history from the authenticated `/store/orders` list, ten rows per page. No orders are invented. The development test accounts have no orders because payment/order completion is disabled. Non-empty history rendering and real purchase-to-history E2E remain unverified until order completion is implemented.
- Saved Saudi addresses: create, edit and confirmed removal, with server-side ownership checking as well as Medusa's customer-scoped endpoints. Existing non-Saudi addresses can be displayed/removed, but their editing is explicitly unavailable in this Saudi checkout slice.
- Guest cart transfer on sign-in/registration; cart-link failures are disclosed separately without falsely reporting failed authentication. New carts created while signed in receive the customer bearer context.
- Sign-out clears both customer and cart cookies to avoid exposing checkout details to the next person using that browser. The account UI states that behavior. This does not delete the backend cart or make it recoverable across devices.

The account uses the existing Furni containers/panels/buttons, the shared bubbles palette and Arabic/RTL typography. Saved addresses are currently managed in the address book; checkout still uses its existing manual address form, not an automatic saved-address picker.

## Security boundaries and remaining production work

`lib/customer.ts` is server-only. `lib/customer-actions.ts` validates allowed fields and derives the customer from the verified session, not a posted customer ID. It never accepts a posted price or admin token. Address IDs must belong to the authenticated account before mutations are sent. Next server actions retain their default same-origin checks. Personalized requests are no-store and rendered pages are private/non-cacheable.

`lib/auth-limit.ts` adds a bounded, per-process/per-email attempt guard (10 login / 5 registration attempts in 15 minutes, capped map). It is development/single-process protection only: shared multi-instance/IP-aware rate limiting, anti-abuse monitoring and trusted-proxy configuration are required before public production onboarding. Do not represent this as production-grade abuse prevention.

Logout removes browser access but does not revoke an already-issued stateless backend JWT. Token revocation/refresh policy and session hardening are release work. Password recovery, password/email changes, email verification and MFA flows are not implemented; no email is sent by the development notification sink. Registration is a multi-request Medusa flow; recovery from an identity created before customer-record creation fails remains a hardening concern. Production onboarding is not approved by these checks.

Order history uses the authenticated customer-scoped list endpoint. No public order-detail proxy was added: Medusa's stock single-order retrieval is intentionally unauthenticated, so any future detail page must explicitly check ownership rather than assuming that endpoint is private.

## Verification

- `pnpm typecheck`: four tasks passed.
- Storefront production build passed.
- `pnpm test:customer`: English/Arabic registration, rejected login, profile save/reload, address create/update/remove, cross-customer forged-address deletion rejected, empty order history, HTTP-only cookie/browser-storage checks, private/no-store response check, sign-out clearing cart/session, a stale profile form rejected after logout, no-JavaScript login, invalid-cookie guard, six responsive widths, WCAG A/AA axe and no captured page/hydration errors.
- The test creates uniquely named local development customers and soft-deletes only those customers in cleanup using the ignored local admin test account. Backend auth identities/audit entries and development carts can remain in the local test database; no real email or purchase occurs. Secrets and passwords are not printed or persisted by the test.
- `pnpm test:furni` and `pnpm test:browse` passed after account integration, preserving hover/plus and live cart/address/tax/shipping behavior.
- `pnpm test:contrast`, `pnpm test:locale` and `pnpm test:catalog` passed.
- Arabic signed-in account screenshot spot reviewed. Logs/screenshots remain ignored under `.local/customer-*` and `.local/ui-checks/customer-*`.

Historical visual acceptance is still **OPEN 61 / rounds exhausted**, unchanged and not reset. This is not full storefront milestone acceptance or a production-readiness claim.

## Merchant controls clarification

The custom merchant dashboard is still the InApp layout preview, not a working admin. The approved dashboard milestone includes authenticated product creation/editing/removal, publish/unpublish, variants/prices/images, stock adjustment, promotion/discount management, orders, customers and settings. Medusa is the commerce authority for these operations; there will not be a second local product/discount database.

Those controls must be implemented and permission/validation/error-state tested in the dashboard before claiming merchants can use them. The current storefront coupon field consumes an existing promotion; it is not a merchant promotion-creation tool. No merchant operations were silently enabled by this customer-account work.

## Subsequent merchant work

The next [merchant product-management slice](MERCHANT-PRODUCTS.md) replaces the dashboard's disconnected root with staff sign-in and live product creation/basic editing/publication/removal. Simple prices, draft variant/value creation/removal and location stock editing were added in the [variant/stock continuation](MERCHANT-VARIANTS-STOCK.md). Media and promotions remain pending. The earlier merchant clarification above records the state at account delivery.
