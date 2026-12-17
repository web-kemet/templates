# Native Moyasar test checkout

## Status

Deployment-configured **test-only** reference path, not merchant saved-credential
activation or live checkout. No real provider credentials, browser payment or webhook
delivery were available. Do not mark gateway selection complete based on mock tests.

Backend enables `pp_moyasar_moyasar` only with
`MOYASAR_NATIVE_TEST_CHECKOUT_ENABLED=true`, matching `sk_test_`/`pk_test_` keys,
independent `MOYASAR_BINDING_SECRET` (32+ characters), independent
`MOYASAR_WEBHOOK_SECRET` (16+), and a fixed HTTPS `MOYASAR_CALLBACK_URL` ending
`/en/moyasar-return` or `/ar/moyasar-return` without query, fragment or credentials.
Storefront uses only the same boolean flag; never copy secret keys there.
The no-store public config publishes only test mode, provider ID, publishable key
and fixed callback. Follow repository deployment/origin configuration normally.

## Shopper path

Save delivery, review native cart totals, select the test method. Server checks cart
revision, address, shipping, eligibility, currency and native payment collection.
Official `moyasar-payment-form` 2.3.3 receives a validated intent projection,
server-generated payment UUID and native session metadata. Card and STC Pay are the
only currently configured methods. Apple Pay/Google Pay are not claimed enabled.
Return URLs do not authorize orders: completion re-fetches the native cart and
provider state. Query parameters are scrubbed, with no-referrer/noindex metadata.
Native Medusa order/capture/refund workflows retain accounting ownership.

## Merchant responsibilities and release gates

Merchant creates or connects their own [Moyasar account](https://dashboard.moyasar.com/)
and follows [Moyasar documentation](https://docs.moyasar.com/) for approval, domain
and wallet eligibility/configuration. Gateway approval and wallet activation are not
performed by this application. Saved merchant drafts do **not** power this path.

Before release: exercise test card and STC flows against a real test account,
configure the provider webhook with the independent secret, verify delivery,
success/failure/cancel/expiry, challenge/return, duplicate events, amount mismatch,
network uncertainty, capture and refund. Confirm the webhook route for the deployed
Medusa version (`/hooks/payment/moyasar_moyasar`) in staging. Remove neither secret
nor server re-fetch verification to make events pass. Live keys are rejected here.

Refunds deliberately allow only one provider refund and block another when already
refunded; uncertain write outcomes require reconciliation. Deletion refuses active
or unobservable payments. Amount changes require a new reconciled checkout.

## Evidence

`pnpm test:payment-connection` covers configuration, session tampering, callback
binding, raw-data exclusion, capture/refund binding and webhook re-fetch.
`pnpm test:checkout-native-schema` exercises real disposable native workflows with
Moyasar API I/O stubbed: unpaid completion rejected, authorized order, replay,
capture and partial refund. This proves workflow wiring, not provider availability.
