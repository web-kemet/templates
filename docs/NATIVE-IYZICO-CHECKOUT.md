# Milestone: locally verified iyzico hosted test checkout

## What this milestone means

A shopper-facing, native Medusa sandbox reference path now connects:
**owned cart → reviewed delivery/prices → buyer details → hosted handoff → fixed
callback/return → server-verified settlement → native order/receipt → native first
refund workflow**. Local browser and real native-workflow acceptance passed with
external provider I/O simulated. This is a concrete development milestone, **not**
real iyzico sandbox acceptance, live activation or completion of merchant gateway
selection/no-env setup.

## Isolated staging setup (not merchant installation acceptance)

1. Use a separate empty/disposable staging database. Apply normal Medusa migrations
   there; no automatic merchant migration, reseed or data replacement is provided.
2. Backend: enable `IYZICO_NATIVE_TEST_CHECKOUT_ENABLED=true`; set
   `IYZICO_ENVIRONMENT=test`, separate sandbox `IYZICO_API_KEY` / `IYZICO_SECRET_KEY`,
   independent `IYZICO_BINDING_SECRET` and `IYZICO_CHECKOUT_BRIDGE_SECRET` (32+ each),
   and fixed HTTPS `IYZICO_CALLBACK_URL=https://YOUR-STOREFRONT/api/iyzico-return`.
   Callback credentials/query/fragment are forbidden. Outbound API origin is fixed
   to iyzico sandbox regardless of supplied credentials; live mode is rejected.
3. Explicitly install post-native-schema owner guards, before any ownership rows:
   `IYZICO_TEST_GUARD_INSTALL_CONFIRM=isolated-staging-database pnpm --filter @bubbles/backend exec medusa exec ./src/scripts/install-native-iyzico-test-guards.ts`.
   This is a manual isolated-staging step, not an invitation to run against a
   merchant database. Existing/partial schemas fail closed; no automatic repair.
4. Storefront: enable the same test flag; configure only the independent bridge
   secret and `IYZICO_TRUSTED_IP_HEADER=x-real-ip` or `cf-connecting-ip`. The trusted
   reverse proxy must strip and overwrite that header on **every** client request.
   Do not enable if that guarantee is absent. No forwarded-for guessing, arbitrary
   form IP or invented fallback is accepted. API/binding secrets are backend-only.
5. Assign `pp_iyzico_iyzico` to the staging region through supported native setup;
   configure real test catalog/shipping/currency data. Supported currencies are
   TRY/USD/EUR/GBP, subject to the account's actual availability.
6. Start a new cart through the storefront. New empty server-returned carts are
   bound to an HttpOnly owner capability before items are added. Older carts are
   preserved, not silently adopted or cleared. A missing owner produces explicit
   guidance; changing a bound guest/customer identity is refused.

No merchant needs accounts with the other gateways. This reference path still uses
deployment sandbox configuration, not dashboard-saved merchant credential versions.

## Shopper experience and responsibilities

Save delivery and review prices before selecting iyzico. The bilingual form requires
buyer identity number and explicit same-as-delivery billing confirmation. Only use
iyzico's documented synthetic buyer/card details in sandbox. Details are sent to
iyzico but are not retained in the attempt ledger or returned in session output;
do not enable request-body logging at proxies/observability systems. Normal native
cart/order address persistence remains unchanged.

After handoff, the cart is frozen at the HTTP mutation boundary. Do not retry a
payment when the outcome is uncertain. Return pages provide pending/review text,
order verification, and checkout/cart navigation rather than fictional success.
The callback ignores all payment claims and tokens; it only returns a bounded POST
via fixed 303 to `/en/iyzico-return`. Shoppers may use the normal locale navigation
for Arabic. Receipt verification uses the current browser's owned native cart,
never callback/query cart/session IDs.

Merchants handle their own [iyzico account](https://merchant.iyzipay.com/) approval,
eligibility and enabled products. Separate [sandbox access and instructions](https://docs.iyzico.com/en/getting-started/preliminaries/sandbox)
are required. The dashboard gateway guide explains these responsibilities and links
back to settings. This implementation does not approve accounts or enable wallets.

## Safety and recovery boundaries

- Bridge authentication and native-authenticated customer identity plus durable owner
  capability protect bind/handoff/completion. Public setup projects no secrets.
- A unique durable database write slot admits one cart operation. iyzico rejects
  contention instead of depending on Redis lease takeover. HTTP cart/collection
  and relevant admin writes participate while this test mode is enabled.
- Server reconstructs native cart, selected region/provider, addresses, item/shipping
  totals and revisions. Buyer data is signed against the allocated native session.
  The provider independently verifies responses and bound amount/currency/token.
- Checkout/attempt reservations precede external form initialization. Ready handoff
  replays the same form; uncertainty retains a blocking slot/needs-review record.
  There is no generic retry, timed unlock, delete-and-recreate or automatic adoption.
- Pending/fraud-review returns perform no native complete-cart mutation. Only fresh
  verified settlement permits native completion; native Medusa still authorizes
  again and owns order/stock/accounting. Uncertain native completion stays blocked.
- First full-or-partial Refund V2 is durable/idempotency-bound; additional refunds
  and cancellation remain blocked. Native refund workflow acceptance is local;
  merchant HTTP admin operations on frozen carts are deliberately not opened.

These are HTTP-boundary reference safeguards, **not** a claim that all internal
workflows/background/admin integrations are fenced by a native database admission
protocol. Production catalog/shipping refresh races, stock/fulfillment, real refunds,
uncertain completion recovery, broader merchant operations and deployed concurrency
still need acceptance. Do not bypass existing NOWPayments pinned-admission safeguards
or lift its source release gate based on this test reference.

## Evidence actually run

- `pnpm test:payment-connection`: 150 tests including native config, public policy,
  actions, callback, projection, provider lifecycle and refund reservations.
- `pnpm test:checkout-native-schema`: disposable actual Medusa native workflows plus
  loopback HTTP tests: owner/bridge rejection, stale-price rejection, one hosted form,
  replay, frozen cart mutation refusal, unpaid pending, paid native order/receipt
  replay and uncertain form issuance blocking. Full signed API responses are
  synthetic; no external payment request is made.
- `node scripts/test-iyzico-browser.mjs`: isolated Next fixture importing the real
  components/server actions/callback, Chromium mobile/Arabic RTL, dirty-address
  blocking, required identity/consent, simulated provider redirect/callback and
  pending-to-receipt UI. Backend/provider page are simulated. It does not modify the
  merchant/demo preview or count as a real provider browser checkout.
- Repository typecheck and storefront production build.

## Remaining release gates

Real sandbox browser/challenge/expiry/cancel/refund and webhook testing; deployment
IP/proxy verification; fresh-price and stock races; privacy/access review; manual
reconciliation tools and fuller refund/cancellation support; merchant saved-account
activation without env/redeploy; shared production native admission acceptance;
independent-brand deployment. Keep live payments and all-gateway completion unclaimed.
