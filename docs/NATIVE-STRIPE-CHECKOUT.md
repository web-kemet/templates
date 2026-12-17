# Native Stripe test checkout reference

## Implemented vertical slice

A Stripe test-checkout path now runs from the existing storefront delivery/price review,
through Medusa's native payment collection/session endpoints, Stripe's official Payment
Element, and native complete-cart. Redirect returns offer a server-side verification
button; return query parameters never select a cart, amount, provider or payment state.
The receipt is an allowlisted display ID/total/currency projection from native completion.

This is deliberately a **deployment-configured, test-mode reference**, not finished
merchant-draft activation or proof that the other gateways are integrated. Live Stripe
keys are rejected by its configuration boundary. Existing NOWPayments source gates and
ownership/accounting implementation are unchanged; this flow does not route cards through
that crypto-specific engine. Default storefront behavior remains payment-disabled.

## Test deployment setup (operator, not merchant self-service)

1. Configure backend-only `STRIPE_API_KEY=sk_test_...`, `STRIPE_WEBHOOK_SECRET=whsec_...`
   and matching `STRIPE_PUBLISHABLE_KEY=pk_test_...`. Secrets must not be in storefront env.
2. Set `STRIPE_NATIVE_TEST_CHECKOUT_ENABLED=true` in backend and storefront. Backend startup
   rejects malformed/missing/live-key configuration. No real values are included in Git.
3. Enable the existing official `pp_stripe_stripe` provider for the appropriate Medusa
   region using native administration. This implementation does not auto-change regions.
4. Configure the native Medusa Stripe webhook using the installed provider's supported
   endpoint `/hooks/payment/stripe_stripe` and the matching signing secret. Domain/HTTPS,
   provider event subscriptions and actual delivery must be checked in the test deployment.
5. Create a cart, save a valid address, confirm shipping and review native totals. Choose
   Stripe test checkout. Use provider test payment methods, never real cards.
6. Verify success, decline, authentication/redirect, abandoned return and native order
   completion. Native capture/refund remain native admin operations. This reference uses
   the official provider's manual-capture default; order placement does not mean captured.

Merchant credential drafts are explicitly labelled separate in the checkout UI. They are
not silently ignored while claiming account connection. Replacing env configuration or
moving to live mode is not a supported merchant activation method from this increment.

## Trust and implementation boundaries

- Only a fixed backend configuration endpoint exposes enabled/test/provider/publishable-key
  metadata. No secret key or webhook secret leaves backend configuration.
- Start action retrieves the cart from the server's HttpOnly cart cookie and customer token,
  validates saved address/shipping/revisions and region provider eligibility. Native Medusa
  derives amounts; shopper form amounts/cart/provider/session IDs are not forwarded.
- Existing sessions are reused. A known other-provider session/multiple sessions causes
  review, not replacement. Amount/currency changes do not release a stale client secret.
- Stripe.js handles card/wallet details. The application renders no raw card/CVV input.
  A client secret is a scoped checkout credential and is not persisted in localStorage.
- Completion reconstructs the current cart and provider, then invokes native complete-cart.
  A browser success response alone cannot produce an order receipt. Fixed failures never
  echo gateway errors or raw payment/order/customer data.
- Return page ignores query parameters and scrubs them from browser history on mount, sets
  no-referrer/noindex metadata. Stripe may include scoped return parameters in its redirect;
  deployment access logs must redact query strings rather than retain them.
- This uses standard native cart possession/customer authentication, not the additional
  custom NOWPayments owner capability. Full JWT/browser and guest/customer transfer
  acceptance remains outstanding. Test-only mode is not permission for production use.
- Session-creation contention and simultaneous cart mutation acceptance are not established
  by mocked action tests. No production multi-tab safety guarantee is claimed.

## Executed validation

`pnpm test:checkout-native-schema` now registers the **installed official Stripe provider**
with synthetic keys only in a disposable Medusa project. Only its SDK network methods are
stubbed. The fixture uses actual native product/cart/region/link/payment/order modules and
core workflows. Assertions cover:

- Native collection/session uses server total $22 and native session idempotency identity.
- Unpaid completion fails and leaves no active order/cart link. Native compensation retains
  soft-deleted history; the test intentionally distinguishes it from active orders.
- Server-retrieved `requires_capture` permits order creation and completion replay returns
  the same order without a new provider session.
- Native capture and partial refund workflows create their respective native records and
  forward provider idempotency keys.

The payment regression suite has 117 passes, including native Stripe action/configuration
contracts and 6 iyzico transport tests. Storefront production build, merchant UX tests and
workspace typecheck pass. No real Stripe API, middleware/JWT, 3DS browser or webhook delivery
acceptance occurred. Nothing was activated in merchant/demo data.

## Remaining overall integration work

Bind native sessions to saved merchant credential versions, implement accepted activation/
disable and routing for merchant settings, integrate official Moyasar managed checkout,
finish iyzico Medusa lifecycle/callback/refund flow, and finish NOWPayments native handoff.
Then perform provider-supported sandbox and browser acceptance per gateway. This document
must not be represented as all four gateways successfully integrated.
