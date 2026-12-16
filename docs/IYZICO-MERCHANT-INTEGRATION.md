# iyzico optional merchant activation — implementation plan

Status: planned, not an implemented adapter, connection screen or verified checkout.
This elaborates the existing iyzico scope; it does not displace unfinished NOWPayments /
shared M5 payment-safety work or authorize provider requests, credentials or spending.

## Intended merchant experience

An independently deployed merchant can choose not to use iyzico. After agency release
acceptance, an eligible approved merchant selects sandbox/live, securely connects their
own account, validates settings and explicitly enables supported methods/markets. Routine
credential/configuration/toggle changes must not require source edits or backend restarts.
A software capability gate remains separate from merchant enablement: the merchant cannot
activate an unfinished adapter, unsupported currency/flow or failed prerequisite.

Conventional card acceptance is distinct from crypto eligibility. The pending Turkey
crypto review does not itself prohibit an iyzico card integration. Conversely, being
located in a target country does not establish iyzico merchant/acquirer eligibility.
Target markets remain SA, AE, JO, TR, OM, BH, US, GB, CA; provider approval/capabilities,
merchant establishment, shopper location, pricing currency and settlement are separate.

## Verified source observations, not live acceptance

Inspected official `iyzico/iyzipay-node` at commit
`1ad9c52e99ac40b73cb134624251735d5cec0f1b`:

- [README](https://github.com/iyzico/iyzipay-node/blob/1ad9c52e99ac40b73cb134624251735d5cec0f1b/README.md)
  documents API key + secret key, and `https://sandbox-api.iyzipay.com` in examples.
  Its direct-card example is **not** our chosen architecture: do not copy its raw-card
  fields, sample personal data or `console.log` patterns into production.
- [CheckoutFormInitialize](https://github.com/iyzico/iyzipay-node/blob/1ad9c52e99ac40b73cb134624251735d5cec0f1b/lib/resources/CheckoutFormInitialize.js)
  declares `POST /payment/iyzipos/checkoutform/initialize/auth/ecom`.
- [CheckoutForm](https://github.com/iyzico/iyzipay-node/blob/1ad9c52e99ac40b73cb134624251735d5cec0f1b/lib/resources/CheckoutForm.js)
  declares result retrieval via `POST /payment/iyzipos/checkoutform/auth/ecom/detail`.
- The same tree includes cancel/refund and webhook resources. Their presence is not
  evidence of account permissions, idempotency guarantees or an authenticated delivery
  contract. Re-check current official protocol/specifications before coding them.

No iyzipay package was added. Evaluate maintenance, request/response-signature coverage,
transitive dependencies and compatibility with Node 22 / Medusa 2.23.2 before pinning an
SDK or implementing an audited narrow transport. Do not accept arbitrary merchant API URLs.
Production host, signature canonicalization, result fields and callback/webhook contracts
must be confirmed against current official documentation, not inferred from endpoint names.

## Engineering deliverables

1. **Provider contract and eligibility matrix.** Confirm merchant onboarding/KYC,
   establishment and settlement requirements, pricing/settlement currencies, 3DS, supported
   countries, installment rules, physical/digital items, authorization/capture mode,
   partial refunds and cancel/void time windows. Fees/contracts belong to the merchant
   and provider; never hardcode marketing rates as guaranteed commercial terms.
2. **Versioned configuration.** Add provider-namespaced encrypted API/secret key versions,
   explicit sandbox/live separation, nonsecret settings, owner permissions, actual Bearer
   verification, origin checks, fresh password/TOTP, persisted throttling and append-only
   audits. GET never returns keys or provider/customer payloads. Validation invalidates on
   relevant revision changes. The current vault AAD and singleton/schema are NOWPayments-
   specific: extend through an additive reviewed design; never rename/reuse existing
   ciphertext context, credential IDs, account bindings or audit evidence for iyzico.
3. **Hosted checkout.** Prefer supported provider-hosted Checkout Form redirection; avoid
   raw PAN/CVV and do not blindly inject remote checkout HTML/scripts. Review CSP and PCI
   scope for the exact chosen flow. Minimize required buyer/basket/address data; confirm
   actual mandatory fields. Do not invent Turkish identity numbers or persist unnecessary
   personal data. Preserve AR/EN storefront/RTL; Turkish merchant/dashboard is separately
   planned. Confirm provider-hosted language support rather than promising Arabic support.
4. **Medusa adapter and durable attempt.** Reserve a stable provider/account/mode/cart/
   attempt identity before initialization; pin immutable quote, credential/config version,
   totals and item allocation. Use exact decimal/minor units, not floating-point totals.
   Map initialize/retrieve/authorize/capture/refund/cancel only for supported states.
   A retrieval using POST must not automatically be classified as a payment-creation
   write: establish endpoint semantics and retry safety explicitly.
5. **Callback + webhook verification.** Treat browser returns as untrusted hints. Bind
   provider tokens/IDs to the reserved attempt, retrieve authoritative results server-side,
   verify documented signatures, identity, amount/currency and terminal status. Distinguish
   hosted-form return, asynchronous webhook and customer redirect; do not assume they share
   a payload/signature scheme. Enforce body limits, durable deduplication, monotonic state,
   re-fetch/reconciliation, bounded retries and private/allowlisted logs. Never accept a
   callback token or conversation ID alone as proof of payment or exactly-once behavior.
6. **Shared checkout safety.** Complete the native cart/order/inventory persistence and
   recovery protections in [M5 architecture](M5-MERCHANT-ACTIVATION-ARCHITECTURE.md).
   Provider success cannot produce duplicate orders; unknown initialization outcome must
   block blind creation until supported reconciliation resolves it. iyzico is not a
   workaround for unfinished native coordination.
7. **Validation + activation + drain.** Check installation HTTPS/dependencies, correct mode,
   supported capabilities and a documented authenticated operation. Report exactly what
   was proven: read access is not checkout/write/refund permission. Enable via CAS of an
   accepted revision only after release/eligibility gates. Disable new attempts immediately
   while pinned existing attempts/callbacks/reconciliation continue. Do not delete payment
   sessions or revoke old credentials with unresolved obligations. Separate ordinary
   single-merchant integration from marketplace/submerchant APIs; marketplace is not scope.
8. **Acceptance and operations.** Isolated simulator/DB tests first, then merchant-owned
   sandbox with approved secure credentials. Exercise 3DS success/failure/abandonment,
   declines, timeout before/after provider acceptance, duplicate/out-of-order callbacks,
   amount/currency/identity tampering, concurrent completion/stock/config changes,
   disable with pending payments, cancel/refund failures and restore/recovery. Verify
   actual dashboard/storefront/hosted accessibility and mobile/RTL behavior. Approved
   limited live acceptance follows staging only, with explicit spending authorization.

## Responsibilities and sequence

**Agency engineering now:** provider contract/design, secure backend/dashboard and adapter,
shared persistence safety, isolated evidence and accurate remaining blockers. No credentials
from chat, no merchant deployment task transferred ahead of implementation readiness.

**Merchant later:** seek/confirm iyzico account approval and commercial terms; provide keys
only through accepted secure setup, choose eligible methods/markets, participate in sandbox
acceptance and explicitly approve any live transactions/refunds and spending limit.

**Agency deployment later:** install the accepted adapter capability once, provision
installation-specific master keys/origins/dependencies, rehearse additive migration,
least-privilege roles, backup/restore, and callback delivery. Merchant settings are then
runtime changes rather than source edits/restarts. No implementation completion date or
live activation is promised by this plan.
