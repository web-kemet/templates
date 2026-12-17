# NOWPayments merchant-owned checkout and recovery

## Delivered scope and release boundary

The saved-account **isolated staging** path now composes the existing Medusa 2.23.2
invoice, immutable configuration, settlement, order admission, inventory and accounting
machinery into shopper checkout. The ordinary production source release gates remain
false. This is **not** production acceptance and **not** a NOWPayments sandbox: the
adapter calls `https://api.nowpayments.io/v1` when used with a real account.
All repository acceptance runs below use synthetic provider traffic, isolated native
Medusa and disposable PostgreSQL. No real credentials or crypto transactions were used.

## Merchant controls (no account environment edits/redeploy)

After the operator installs the staging capability:

1. Open Payments → NOWPayments account connection. Save the brand's own API key and
   IPN secret in the existing encrypted credential store, then run the account-read check.
2. Disable any currently selected conventional checkout gateway. Enable the saved
   crypto account within 15 minutes of the confirmed read, using owner password/MFA
   and explicit staging confirmation. No other gateway accounts are required.
3. Shopper checkout displays only the selected gateway. It verifies delivery/pricing,
   refreshes native prices/tax/shipping and redirects to the canonical hosted invoice.
4. **Stop NEW invoices / start drain** prevents new crypto invoices while keeping old
   invoices, callbacks, verification and receipts usable. A conventional gateway can
   then be selected without changing the earlier crypto account or invoice configuration.
5. Finish drain only after every pinned invoice has durably accounted settlement.
   Expired, failed, uncertain or otherwise unresolved invoices block final drain/account
   replacement. There is deliberately no blind clear/reset/delete/reissue button.

Read access does not establish legal eligibility, asset/network support, matching IPN
configuration or payment readiness. The merchant must separately complete provider
approval and configure IPN. Shipping to Türkiye is blocked by this integration's policy;
other countries require the operator's explicit approved list. No local crypto node or
wallet operator is introduced.

## Shopper completion and duplicate handling

- Handoff is authenticated using the original browser capability and server-only bridge.
  Provider/session/cart identity is reconstructed from native data, not a return URL.
- Native session initiation loads the saved enabled connection. Before invoice POST,
  immutable credential version, issuance revision, vault key, account namespace, callbacks,
  asset/network, fiat policy and exact amount are persisted. There is no deployment API-key
  fallback and no account replacement when a POST outcome is uncertain.
- Repeated handoff of the same ready native cart returns the original URL; it never creates
  a replacement invoice. Changed price/delivery requires review/reconfirmation first.
- IPN uses the invoice's pinned secret, not current deployment credentials. Authenticity
  only admits a deduplicated observation/payment binding, never an order or payment approval.
  Unknown/in-flight/mismatched notifications are rejected for retry/review, not acknowledged
  as successful payment.
- Browser return parameters are ignored as payment authority. Return/status is owner-bound;
  pending verification tells the shopper not to pay again.
- Completion obtains a **fresh server-side GET** using the pinned account. Only the existing
  exact-finished settlement policy can reserve order admission. Partial/overpayment, multiple
  payments, wrong invoice/reference/asset/currency and non-final states do not become orders.
- HTTP queues the existing durable preparation job. The worker materializes one native order
  and commits inventory, capture/accounting, cart link/completion and internal stage facts.
  Retry/lease recovery and immutable binding close the worker crash window. Receipt replay
  reads the accounted order, not a second provider charge/order.
- The version-aware reconciliation cron selects the pinned client per notification. It
  never treats callback arrival order as authoritative payment progression.

## Missed callbacks and uncertain creation

Payments → Activity shows a **Recover existing provider invoice/payment** form, including
ready invoices with missing callbacks. Owner password/MFA and explicit confirmation are
required for merchant recovery. Enter an existing payment ID from your own provider dashboard,
not an invoice ID or a new checkout destination.

The server loads the attempt's pinned account and GETs that payment. It must match reference,
invoice, exact fiat price/currency and exact asset/network before binding it. Recovery is
audited and does not mark an order paid. The shopper then uses normal fresh verification.
The immutable recovery record is an accepted recovery attempt; if the following binding
write fails, reload/review before retrying rather than assuming it succeeded.

Uncertain invoice POSTs retain their one-attempt record. The existing ten-minute, revisioned
identity-recovery procedure can restore provider invoice identity without another POST.
It does **not** reconstruct a compensated/deleted native session or automatically unlock
an uncertain cart write barrier. Those cases remain operator reconciliation; no replacement,
refund, forced paid state or destructive reset is offered. This conservative review path is
intentional and must not be represented as automatic recovery of every failure.

## One-time operator installation

Use a **fresh isolated staging database**, not a migration of active production payment data.
Keep the existing credential vault/owner settings and conventional merchant installation.
Add these installation-wide values to the backend (none are merchant API credentials):

- `NOWPAYMENTS_MERCHANT_CHECKOUT_ENABLED=true`
- `PAYMENT_CHECKOUT_STAGE=isolated-staging`
- Existing `MERCHANT_TEST_CHECKOUT_ENABLED=true`, shared server bridge, vault and owner access.
- `PAYMENT_BACKEND_ORIGIN`: exact HTTPS backend origin.
- `PAYMENT_CRYPTO_ASSET`: one explicitly approved provider asset/network ticker.
- `PAYMENT_CRYPTO_FIAT_CURRENCIES`: supported lowercase fiat currencies, comma-separated.
- `NOWPAYMENTS_APPROVED_SHIPPING_COUNTRIES`: approved lowercase country codes, excluding `tr`.
- `NOWPAYMENTS_CHECKOUT_STOCK_LOCATION_ID`: the installation's inventory location.
- `REDIS_URL`: shared Redis; configure Medusa's existing Redis locking provider.

Backend startup rejects deployment NOWPayments API-key/IPN-secret/account-hash fallbacks.
Do not turn on the old production `NOWPAYMENTS_CHECKOUT_COORDINATION_ENABLED` flag: it remains
blocked by the unchanged production source gate.

Run normal migrations, then the explicit one-time operator command:

```sh
NOWPAYMENTS_STAGING_GUARD_INSTALL_CONFIRM=fresh-isolated-staging-database \
  pnpm --filter @bubbles/backend exec medusa exec ./src/scripts/install-nowpayments-staging-guards.ts
```

It installs native order, cart/payment freeze, inventory, accounting and owner guards in
one transaction and refuses existing payment/owner/admission history. It is not an automatic
startup migration. Activation and invoice initiation also check that the staging guard set
is present/enabled; a missing/disabled guard blocks issuance.

Associate `pp_nowpayments_nowpayments` with approved test regions through Medusa settings.
Configure real catalog prices, shipping prices, region taxes, stock and sales-channel/location
links. Selection does not silently alter catalog, currency or delivery rules.

Storefront needs the matching merchant/crypto installation flags, staging marker, shared
server bridge and approved shipping-country list. Provider/vault credentials stay backend-only.
Set the provider IPN destination to the fixed HTTPS `/integrations/nowpayments/ipn` endpoint.
Retain retired vault keys/configuration for all obligations. Account entry and activation after
installation use the dashboard and need no account-key environment edits or redeployment.

## Evidence and remaining gates

- `pnpm test:checkout-native-schema`: actual native module registration, merchant save/read/
  activation, refreshed hosted handoff/replay, native session pin, missing-guard rejection,
  callback signature rejection/deduplication, missed-callback recovery, versioned reconciliation,
  drain/new-invoice denial, switching to Stripe while the original crypto invoice settles,
  pinned configuration surviving drift, fresh settlement, worker accounting and one-order receipt.
- `pnpm test:nowpayments-browser`: Chromium imports real Next shopper forms, actions and return
  page; dirty-address blocking, canonical provider redirect, spoofed return claims remaining
  pending, verification to receipt, Arabic RTL/mobile. Backend/provider responses are synthetic.
- `pnpm test:payment-connection`: installation policy and unauthenticated activation/recovery
  refusal plus existing invoice, callback, settlement, recovery and disposable-PostgreSQL tests.
- `pnpm test:payment-gateway-ux`: localized staging controls and confirmed revisioned actions.

The native fixture deliberately uses in-memory locking with a synthetic Redis URL; it does not
prove real multi-process Redis/failover operation. Real-provider credentials, real HTTPS callback
and browser flows, network/failure acceptance and production operations are still unverified.
The inherited native admission locks are globally conservative, and the initial paid inventory/
accounting guards deliberately do not permit a complete fulfillment/refund lifecycle yet. Those
limitations, production deployment review and real-provider evidence must close before opening
production release gates. The embedded-preview debugging remains parked.
