# Merchant gateway credential drafts

> Subsequent implementation: [merchant sandbox selection](MERCHANT-SANDBOX-SELECTION.md)
> adds separate, opt-in test-account verification/enable controls. The draft API below
> remains draft-only; live and NOWPayments activation are still blocked. This document
> describes the credential-storage boundary, not the later selection endpoint.

## Implemented boundary

Owner-only encrypted credential draft storage and EN/AR dashboard forms now exist for
Stripe, iyzico and Moyasar, at `/[locale]/payments/setup/[gateway]`. Test/live drafts are
separate; switching the environment is navigation, never activation or conversion.
NOWPayments continues to use `/[locale]/payments/connection` and its existing versioned
obligation-aware store. No second NOWPayments credential store was introduced.

**This is credential preparation, not verified account connection or working checkout.**
Saving a draft does not change deployment env credentials, provider registration, native
region assignment, webhook configuration, or shopper checkout. Disabling a draft does not
disable a Stripe gateway already registered from deployment env. The UI says this explicitly.
The draft API has no enable operation, and draft states cannot be `enabled` in the schema.
The separate merchant sandbox selection endpoint never changes those draft states.

## Storage and security

- Reuses existing `GATEWAY_SETTINGS_DRAFT_ENABLED`, owner allowlist, installation vault,
  bearer/native identity checks, session fence, fresh password/MFA verification, shared
  durable step-up throttle and origin boundary. Merchant does not configure these
  installation secrets; deployment operator bootstraps them as before.
- `GET/POST /admin/payment-gateways/:gateway` accepts only three fixed conventional
  gateway IDs. GET requires a single explicit/default-test environment; no arbitrary
  env-variable lookup. POST has a 4 KB parser limit, exact command/credential fields,
  revision bounds and separate save/disable confirmation. Errors and responses are
  fixed/redacted and private/no-store. Authentication runs before reading stored settings.
- Each secret is independently AES-256-GCM sealed, with installation, immutable version,
  gateway, test/live environment and credential name bound by AAD. Existing NOWPayments
  ciphertext encoding/AAD is unchanged. The deployment master key cannot be saved as a
  provider credential. No keys/passwords are returned or prefilled after save.
- `merchant_gateway_version` and `merchant_gateway_audit` are append-only; version pointer
  and audit revision changes commit atomically. Optimistic revision and row locks give one
  concurrent winner without orphan versions. Test/live/gateway references use composite FKs.
- New gatewaySettings migration `Migration20261218110100` is authored and tested only on
  disposable databases. Empty downgrade succeeds; history-bearing downgrade is refused.
  Source inventory is 21 payment-ledger + 2 merchantSecurity + 4 gatewaySettings migrations.

## Official Stripe reuse foundation

`readMerchantGatewayVersion` decrypts only an exact gateway/environment/installation/version
match; it never silently substitutes newer draft or env keys. `createVersionedStripeProvider`
constructs a fresh installed official Medusa Stripe provider per pinned version and explicit
capture policy. It does not mutate a shared singleton or replace its lifecycle methods.

This helper is internal, unregistered and has no shopper/API entry point. A caller MUST
obtain the version from a trusted durable session binding; no such binding/wiring is
claimed by this increment. Reading an old version supports future reconciliation, not
permission to create new payments while a draft is disabled. New-payment admission and
safe active-credential draining remain a separate required integration step.

## Validation executed

- Payment suite: **106 passing**. Includes strict command/mode/credential validation,
  closed HTTP routes, disposable PostgreSQL encryption/isolation, concurrent saves,
  immutable evidence, revision conflicts, audit-failure rollback and safe downgrade tests.
- Exact old-version decrypt/provider construction after replacement is tested; providers
  do not share capture/options state. Cross-gateway, cross-field, test/live and version
  ciphertext swaps fail. No Stripe SDK network call occurs in these tests.
- Merchant guide/form/server-action tests: **7 passing**, including EN/AR SSR, no prefilled
  credentials, live/disable confirmation, exact authenticated API forwarding and no secret
  echo in action results. Existing fresh auth/MFA policies are reused, not bypassed.
- Workspace typecheck, dashboard production build and isolated native checkout/schema
  regression pass. The new setup route appears in dashboard build output.
- No merchant/demo migrations, production state changes or gateway requests were made.

## Remaining to finish the requested integrations

1. Bind native Stripe sessions to immutable credential/config versions and use official
   lifecycle safely for native storefront checkout and webhook processing.
2. Implement provider checks with narrowly documented API behavior; a stored draft is
   never labelled verified just because key prefixes look correct.
3. Integrate the reviewed official Moyasar provider/managed form and native lifecycle.
4. Implement and accept iyzico Checkout Form, server-side result verification, authenticated
   events and native capture/refund/cancel behavior using the official API contract.
5. Finish NOWPayments native handoff and payable-obligation recovery independently.
6. Add accepted region activation/disable/drain operations and exact callback URLs; run
   provider-supported sandbox testing and browser authentication/return acceptance.

No claim that all requested gateways are integrated successfully is warranted yet.
