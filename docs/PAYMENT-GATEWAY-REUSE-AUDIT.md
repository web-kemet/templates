# Payment gateway reuse audit and implementation decision

## Decision and scope

Approved direction: merchants connect their own Stripe, iyzico, Moyasar or NOWPayments
account through the existing dashboard. Apple Pay, Google Pay, mada and STC Pay are
methods exposed by an eligible gateway/integration, not independent gateway adapters.
No promise that connecting credentials automatically enables every method.

This is a source/registry inspection, not sandbox certification. References are pinned
where possible. GitHub search results are discovery only: absence from search does not
prove absence of an integration. No provider endpoint or merchant account was accessed.
The sandbox permits GitHub/npm, not gateway APIs; current provider eligibility and
onboarding/API contracts still require verification in an allowed environment.

**Reuse native Medusa first. Do not extend the custom NOWPayments completion architecture
to every provider. Do not add a queue, workflow platform, marketplace account system,
smart routing or independent wallet framework.** This project has separate merchant
installations, not a shared platform merchant account.

## Evidence and disposition

### Stripe — reuse installed official provider

- Installed `@medusajs/payment-stripe` **2.23.2**, matching Medusa/framework 2.23.2.
- Source: [Medusa v2.23.2 Stripe provider](https://github.com/medusajs/medusa/tree/v2.23.2/packages/modules/providers/payment-stripe).
- Local inspection: constructor creates a Stripe client from startup options; lifecycle
  methods propagate idempotency keys; webhook handler verifies raw data using the webhook
  secret. `automaticPaymentMethods` is supported by the base provider.
- Existing application registration is in `src/lib/payment-module-configuration.ts` and
  currently reads deployment env credentials. This is NOT dashboard-managed activation.
- Decision: use official provider and supported Stripe-managed frontend components. The
  installed provider uses Payment Intents; it does not by itself implement Stripe hosted
  Checkout Sessions. Do not promise a hosted redirect without a separate integration.
- Smallest first milestone: prove native test-mode session/3DS/webhook/completion/refund
  with the installed provider and managed frontend. Then add secure credential selection
  without replacing its payment lifecycle.
- Runtime credentials: first test the smallest wrapper/factory using the official class
  with a pinned installation credential version for each operation. Do not mutate a shared
  singleton's options or read the newest key for an old payment. If the official extension
  surface cannot support this safely, record the limitation before writing a replacement.
- Verify wallet/domain/account requirements; the frontend integration must actually render
  eligible wallets. Automatic payment methods are not proof every wallet is available.

### Moyasar — official Medusa plugin exists; prefer reuse evaluation

- [Official repository, pinned commit](https://github.com/moyasar/medusa-plugin-moyasar/tree/738e37710c964f262fc3bf8f3c11bf61cf0378c6).
- Package declares version **0.1.0**, MIT license, Node >=20, framework `^2.12.0` (includes
  our 2.23.2 semver). Dev dependency is framework ^2.22.7. Compatibility is not yet tested.
- README describes native Medusa lifecycle, Payment Intents, official payment form,
  Apple Pay/mada/STC Pay support, webhook verification and partial refunds. These remain
  upstream claims until exercised. Its example is managed form, not proof of hosted checkout.
- `npm view medusa-plugin-moyasar` returned **404**. Do not use the README install command
  as if a published dependency were available. A reviewed pinned source build is an option;
  source availability means 404 is NOT justification for rebuilding the whole provider.
- Inspected service verifies a shared webhook secret and has a verification-code branch.
  It allows `data.callback_url` before configured callback; production integration must use
  a trusted fixed callback, not unrestricted shopper-controlled values. Review how native
  session identity, intent retries, given payment IDs and recovery are bound before reuse.
- Existing local transport explicitly derives from this exact upstream commit and retains
  attribution (`src/integrations/moyasar/README.md`); a local unregistered adapter also exists.
  Earlier chat claiming no established official candidate was misleading.
- Decision: compile/test the pinned upstream provider against our version before extending
  the local replacement. Compare official/local behavior and keep only necessary hardening.
  Keep the MIT notice if vendoring; prefer a published pinned package if it becomes available.
- Merchant setup per upstream: secret key, publishable key, webhook secret, fixed callback,
  webhook dashboard registration/verification, region enablement. Sandbox-test the exact
  current contract, including the documented one-refund-per-payment restriction.

### iyzico — candidate cannot be installed unchanged

- [Community candidate, pinned commit](https://github.com/calisys/medusajs-iyzico/tree/a6d89b5f0a17c8919482ae12fc83b013e2008315).
- README claims Medusa >=2.4; package peer dependencies actually pin framework/Medusa
  **2.4.0**, not our 2.23.2. Provider method signatures also need compatibility review.
- Advertised `@calisys/medusa-payment-iyzico` npm package returned **404**. Repository package
  name is `iyzico`, version 0.0.1. Package/README claim MIT but root LICENSE is absent in
  the inspected tree; clarify licensing before copying source.
- Checkout Form hosted URL/token flow is implemented. Inspected webhook handler maps body
  status/conversation/amount to Medusa actions without verifying a signature or fetching
  trusted payment state in that handler. Initialization allows extra price/paidPrice and
  callback overrides. These are unacceptable without enforcing trusted server inputs and
  authenticating/reconciling events. Do not install unchanged.
- [Older candidate](https://github.com/sinanaksu/medusa-iyzico) targets Medusa ^1.6.0/TypeORM;
  not a drop-in for v2.
- Official SDK: [`iyzipay` source](https://github.com/iyzico/iyzipay-node/tree/1ad9c52e99ac40b73cb134624251735d5cec0f1b);
  npm registry reports **2.0.71**, MIT. This is an API SDK, not a Medusa provider.
- Decision: keep community candidate as reference, not an approved dependency. Verify
  official Checkout Form/current signature contract and try a bounded compatibility review.
  If unsuitable, implement a thin native Medusa provider using the official SDK rather
  than a separate order engine or custom card/wallet implementation.
- Merchant setup to verify: API/secret keys, explicit sandbox/live environment, fixed
  callback, webhook authentication/registration, required buyer/address/basket fields,
  currency and installment restrictions. Never invent legal buyer identity data.

### NOWPayments — SDK does not replace Medusa lifecycle

- [Official JavaScript API SDK](https://github.com/NowPaymentsIO/nowpayments-api-js/tree/e1ea479aba1e53ae2ec6a6036bffb6db3d936170),
  package declares 1.0.5/MIT. It is an API client, not a Medusa lifecycle integration.
- Bounded GitHub searches (`medusa nowpayments`, `nowpayments medusajs`) found no candidate;
  this is not proof none exists. Existing project transport already handles hosted invoices;
  swapping HTTP clients alone would not eliminate recovery/amount/ownership work.
- Decision: preserve the existing small transport, vault and uncertain-write protections.
  Do not rewrite just to adopt an SDK. Keep activation closed until native handoff and
  late/partial/uncertain payment behavior are accepted. Use native Medusa lifecycle where
  compatible; do not force asynchronous crypto into card authorization assumptions.
- Merchant setup to verify: API key, IPN secret, callback/return URLs, approved fiat/assets/
  networks and account restrictions. No guarantee of universal coverage or availability.

## Merchant-facing setup contract (target, not implemented)

Gateway cards should distinguish **not connected / credentials saved / connection checked /
checkout verified / enabled / needs attention**. Map this presentation onto existing states
where possible instead of introducing a second state machine.

1. Choose a supported gateway; account creation/approval stays with the provider.
2. Enter gateway-specific credentials using existing authenticated owner controls,
   encrypted storage, revision checks and redacted responses. Separate test/live explicitly.
3. Display fixed callback/webhook URLs and exact provider dashboard steps. Do not claim
   auto-registration/OAuth or partner onboarding until that provider API is verified.
4. Use a documented safe check where available. Saving or validating a key is not a
   completed payment test. Avoid creating payments merely to test credentials.
5. Exercise a test checkout where supported, then explicitly enable eligible Medusa regions.
6. Show gateway-supported payment methods; advanced method settings initially remain in
   the provider dashboard. Surface unresolved wallet/domain requirements as instructions.
7. Disconnect stops new sessions first; existing payable sessions retain their original
   credential/config association until settled or explicitly reconciled. Do not reuse the
   NOWPayments table for unrelated gateways without a demonstrated requirement.

Merchant account credentials should not require `.env` edits/redeploys in the finished
flow. Installation encryption keys, origins and infrastructure remain deployment config.
Current NOWPayments-specific singleton draft storage is NOT a ready multi-gateway settings
system: extend the existing module incrementally for Stripe when its runtime integration
is proven; do not pretend the four-gateway dashboard connection flow already exists.

## Small implementation sequence / acceptance criteria

1. **Stripe native reference slice**, disabled except in isolated tests: installed official
   provider, provider-managed frontend, trusted cart total, session ownership, server-side
   settlement and native order completion. Test declined/3DS/abandoned/duplicate callbacks,
   webhook replay and refund. Do not route Stripe through the custom crypto completion path.
2. **Stripe merchant setup:** extend existing vault/settings owner controls minimally; fixed
   test/live selection and endpoints, redaction, connection check and region activation.
   Prove old sessions survive supported credential changes; safe disable before live use.
3. **Moyasar reuse spike:** pinned official source build/tests, native lifecycle and managed
   form. Review trust-boundary differences; choose upstream reuse plus minimal patches vs
   local adapter based on test evidence, not npm availability alone.
4. **iyzico bounded spike:** official SDK/Checkout Form and community compatibility review;
   accept/reject reuse based on verified signatures, server amounts, callbacks and lifecycle.
5. **NOWPayments:** integrate existing vault issuance with native handoff and prove crypto
   recovery. No additional generalized provider framework.
6. Repeat merchant connection pattern for accepted adapters; verify wallets through gateway
   integration. Staging and per-gateway activation acceptance remain mandatory.

Each gateway can ship independently after acceptance; do not require crypto activation to
use a conventional gateway. No package installation, runtime payment change, new database
migration, activation or live call was made for this audit.

## Implementation follow-up: merchant guide and reuse checks

The dashboard Payments page now includes a fixed four-gateway selection **guide**, in
English/Arabic. Query-string selection is navigation only, not persisted connection or
region activation. Each guide provides provider dashboard/developer links, account and
credential requirements, wallet/domain responsibilities, test instructions, next steps
and a return link. Existing technical inventory is collapsed and its visible gateway
list is restricted to the four approved choices. Enable remains explicitly disabled;
no fake connected/verified status or credential form was added.

Merchant owns account approval, eligible products/country and requested domain verification.
The application still owns working integrations, fixed callback URLs, safe credential
handling and accurate status. The guide does not shift developer-side responsibilities
to the merchant or claim that only credentials remain.

Validation executed:
- Rendered actual React/Next Link guide markup in English/Arabic with the installed React
  renderer: 4 tests pass (four providers, safe fixed links, invalid selection recovery,
  disabled activation, no credential inputs). These are SSR component tests, not browser
  navigation/accessibility acceptance.
- Installed official Stripe provider: 8 mocked SDK contract tests pass for minor units,
  session metadata/idempotency, retrieve-based authorization, refund/capture/cancel and
  real Stripe SDK webhook signature generation/verification, tamper rejection and event
  mappings. No native order workflow/storefront integration is established by these tests.
- Pinned official Moyasar source `738e37710c964f262fc3bf8f3c11bf61cf0378c6` downloaded to
  ignored scratch storage and `tsc -p tsconfig.build.json` passed against installed
  framework 2.23.2/TypeScript 5.9.3. Upstream lifecycle tests and sandbox calls did not run;
  compile compatibility alone does not accept its trust/recovery behavior.
- Payment regression suite: 101 pass. Workspace typecheck and dashboard production build
  pass. No new runtime dependencies retained, provider registrations changed, or live calls.

Still incomplete: native Stripe storefront/reference checkout, per-gateway dashboard
credential writes/runtime credential selection/activation, Moyasar reuse integration,
iyzico adapter and checkout, and NOWPayments native handoff/recovery. All four gateways
must not be described as successfully integrated from these changes.
