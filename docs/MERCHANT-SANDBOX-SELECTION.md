# Merchant-owned sandbox gateway selection

## Status — experimental staging, not the completed four-gateway milestone

Stripe, iyzico and Moyasar have a merchant-owned **test-only** selection path.
NOWPayments now has a separate [isolated-staging checkout/recovery path](NOWPAYMENTS-MERCHANT-CHECKOUT.md).
Its ordinary production release gate remains closed. Live credentials remain encrypted drafts, never admitted by this path.
No actual provider account, transaction, wallet or webhook delivery was verified.

This does not establish production readiness. Existing native completion uncertainty/
compensation review gates remain; the new tests do not prove exactly-once order
completion after process failure. Do not migrate an existing production payment
installation by simply toggling this feature.

## Merchant journey

On the existing EN/AR Payments → gateway setup page:

1. Follow account/provider prerequisites and create/use the brand's own account.
2. Save **test** credentials with owner password/MFA confirmation.
3. Use **Verify account read**. This is a bounded authenticated API read, not a
   payment, matching secret/public-key check, wallet approval or webhook setup.
4. Within 15 minutes, explicitly confirm and enable that sandbox gateway.
5. Disable new merchant checkouts or select another verified saved account as needed.

Only one conventional gateway is selected for new sessions per installation.
Accounts do not need to be created for the other gateways. Wallets use the existing
gateway experience and eligibility rules. Apple Pay/Google Pay require provider,
account and domain approval; no readiness claim is inferred from an API read.
Moyasar currently exposes creditcard/STC Pay only through this staging path. NOWPayments
uses separate account activation and obligation-draining controls, not this test-account form.

Saving, replacing, or disabling a credential **draft** never silently changes the
selected checkout account. Use the separate checkout selection controls to disable
new sessions. Existing payments/refunds are not cancelled by either action.

## One-time operator installation (not merchant account configuration)

Use a fresh isolated HTTPS staging installation with the normal Medusa migrations,
`gatewaySettings` + `paymentLedger`, owner access/step-up and the credential vault.
Install native owner guards using the existing explicit staging guard installer.
Associate the desired provider IDs with the test region using Medusa settings:
`pp_stripe_stripe`, `pp_iyzico_iyzico`, `pp_moyasar_moyasar`. Selection does not
silently change region currencies, countries, inventory or shipping rules.

Backend installation configuration:

- `MERCHANT_TEST_CHECKOUT_ENABLED=true`
- Existing `GATEWAY_SETTINGS_DRAFT_ENABLED`, owner IDs and vault configuration.
- `PAYMENT_STOREFRONT_ORIGIN`: exact HTTPS storefront origin (no path/query).
- `PAYMENT_CHECKOUT_BRIDGE_SECRET`: independent random server-only shared secret.
- Optional `PAYMENT_REFUND_REQUEST_IP`: operator-controlled valid IP used by iyzico
  refunds, pinned per session. Missing configuration means refunds fail closed.

Storefront installation configuration:

- `MERCHANT_TEST_CHECKOUT_ENABLED=true`
- Matching server-only `PAYMENT_CHECKOUT_BRIDGE_SECRET`.
- Existing explicitly trusted `IYZICO_TRUSTED_IP_HEADER` ingress configuration.

Do not combine with deployment-account native test flags or `STRIPE_API_KEY`.
Never put vault keys or provider secret credentials in the storefront environment.
Keep vault keys and retired credential versions for outstanding payment obligations.
After this one-time installation, merchant credential entry, verification and
selection use the dashboard; they require no merchant environment edits or redeploy.
The embedded-preview issue remains intentionally untouched.

## Ownership and persistence

- Selection and audit writes are transactionally revision-locked. Concurrent
  commands have one winner; stale dashboard revisions require reload.
- Enable requires the current configured test draft and latest successful account
  read in the same installation within 15 minutes. Rejected later reads supersede
  earlier success; live and NOWPayments cannot pass this conventional-gateway command parser.
- Before provider create I/O, an immutable native-session reservation stores the
  credential version, vault key, amount/currency, callback origin and configuration.
  A duplicate/uncertain create cannot replay under another account.
- Lifecycle operations load that pinned version, not the current selection, and
  verify a server HMAC over provider data. Disable stops new sessions, not reads,
  cancellation, capture or refunds of previously issued sessions.
- Stripe/Moyasar callbacks route by untrusted native-session metadata **only to
  select the pinned verifier**; provider verification still decides the action.
  iyzico callback claims never authorize payment; the owned completion route reads
  authoritative provider status using the pinned account.
- The owned session-config route returns only the original public key/callback,
  so account rotation cannot render an old intent with a newly selected public key.
- Native cart writes require the server bridge plus the original browser owner
  capability. Signed iyzico buyer projections are accepted only for update and are
  excluded from the merchant proof/output.
- History updates/deletes/truncation and destructive rollback with history fail.

## Evidence

- `pnpm test:payment-connection`: includes parser/probe tests and disposable
  PostgreSQL activation, concurrency, rotation, disable, replay and immutability.
- `pnpm test:checkout-native-schema`: additionally reboots the real Medusa payment
  module with all three merchant adapters, exercises actual native session creation,
  official Stripe and Moyasar constructors with synthetic API I/O, proof rejection,
  pinned amount validation and old-session recovery after disable.
- `pnpm typecheck`, storefront/dashboard production builds, existing gateway UX and
  iyzico browser acceptance remain separate checks.

Mocks are deliberately labelled synthetic. They do not verify real credentials,
wallets, account approval, webhook endpoint configuration/delivery, or provider
failure/recovery behavior on a live service. The full requested milestone remains
open for real-provider and production acceptance. The separate NOWPayments staging path
now composes shopper checkout/recovery without changing the ordinary production source gate.
