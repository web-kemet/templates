# Implementation reconciliation — what remains to build

Latest local security, install and source-export evidence: [predeployment checkpoint](PREDEPLOYMENT-CHECKPOINT.md). This does not close live/fiscal/target gates.

This is an evidence appendix to PRODUCT-DELIVERY-REPORT.md, not a new competing
completion ledger. Reviewed against source at `abfa43fa2`; documentation changes in
this checkpoint do not add functionality or constitute fresh runtime acceptance.
No staging access, data changes, provider requests or payment activation occurred.

## Correction

“Finish the connected purchase journey” was too broad and misleading as a new
implementation task. Checkout, provider-specific start/return/completion paths,
recorded-order projections and recovery controls already exist. Missing connected
browser/provider evidence must not be relabelled as missing implementation.

Older milestone documents describe earlier boundaries. In particular,
CHECKOUT-DELIVERY.md predates the native payment slices: its statement that payments
are not implemented is not the current source status. Conversely, later native
payment implementation does not mean live activation or provider acceptance exists.

## Already implemented — reuse, do not rebuild

| Capability                                                                                                                                    | Source/evidence                                                                                                                                                       | Actual boundary                                                                                                                                                                         |
| --------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cart, customer/guest address, eligible shipping, discounts and tax totals                                                                     | `apps/storefront/lib/checkout.ts`, `checkout-validation.ts`, `native-checkout-session.ts`; CHECKOUT-DELIVERY.md, SAVED-ADDRESS-CHECKOUT.md, MARKET-TAX-SETUP-AUDIT.md | Single supported physical shipping profile/point; no split/all-digital checkout claim. Address/shipping writes are not a single atomic operation.                                       |
| Native Stripe, Moyasar and iyzico payment starts and completion/return handling                                                               | `apps/storefront/lib/native-{stripe,moyasar,iyzico}-actions.ts`, provider policy/session helpers and corresponding return pages; NATIVE-\*-CHECKOUT.md                | Test-mode references/merchant staging paths, not production activation. Do not replace these with another checkout.                                                                     |
| Server-derived totals, stale-session refusal and pending/unavailable completion states                                                        | `apps/storefront/lib/native-checkout-session.ts`, `../components/native-stripe-checkout.tsx` and provider-specific components                                         | Browser success alone does not create a receipt. Real provider behavior is still unaccepted. No specific missing local checkout behavior was established by this audit.                 |
| Merchant test-provider selection and enable/disable                                                                                           | `apps/backend/src/lib/payment-connection/merchant-checkout.ts`, `merchant-selection-command.ts`; dashboard payment connection/setup pages                             | Selection uses saved **test** credentials. Stored live credential drafts are not live checkout activation.                                                                              |
| Owned orders, customer return intake, merchant inspection/restock/refund and customer status                                                  | `apps/backend/src/lib/order-operations/`, `apps/storefront/lib/customer.ts`; ORDER-TO-REFUND-INTEGRATION.md                                                           | Local shared-backend production browser journey already passed. Its original payment/capture/shipment was prepared by the native fixture, not entered through all browser forms.        |
| Paid tax/discount refund components, explicit original shipping reimbursement, fractional component allocation and uncertain-outcome recovery | REFUND-PAID-ALLOCATIONS.md; `apps/backend/src/lib/order-operations/`                                                                                                  | Do not describe these as missing tax/refund development. Edited/mismatched orders and some provider repetitions remain restricted; rejecting inconsistent money is not itself a defect. |
| Customer verification/reset/password changes, session fencing and saved-address checkout                                                      | CUSTOMER-LIFECYCLE-SETUP.md, SAVED-ADDRESS-CHECKOUT.md; existing customer server actions/services                                                                     | Actual inbox/HTTPS/edge acceptance remains. Customer email changes remain intentionally prohibited.                                                                                     |
| Lifecycle notifications, deduplication, unknown-send handling and workers                                                                     | `apps/backend/src/lib/customer-lifecycle-email.ts`, `jobs/customer-lifecycle-email.ts`; ORDER-TO-REFUND-INTEGRATION.md                                                | No duplicate notification subsystem is needed. Real sender/inbox acceptance is separate. Legacy paid-receipt flags are still off in the deployment recipe.                              |
| Scheduled simple discounts; bounded reports/jobs and product export; create-only draft import/templates                                       | PRODUCT-DELIVERY-REPORT.md C01/C02, CSV-IMPORT-EXPORT-AUDIT.md, PRODUCT-CATALOG-EXPORT.md                                                                             | Preserve documented limits. Export is not catalog restoration. The reported deployed CSV failure remains unroot-caused.                                                                 |
| Content/Blog/media editors, policy extraction, anatomy guides, rendered draft preview and exact starter-copy review                           | Existing components/services; CONTENT-DRAFT-PREVIEW.md, CONTENT-STARTER-COPY.md, POLICY-DOCUMENT-IMPORT.md                                                            | Latest source is not the deployed release. Preview is a read-only refreshed snapshot, not a new storefront or keystroke-live editor.                                                    |

## Concrete remaining development / packaging

### P1 — staging wiring — local package and bounded preservation upgrade implemented

The original gap was the absence of supported conventional merchant checkout/order
wiring in the default Compose recipe. That recipe intentionally remains payment-off.
The follow-up adds an optional CloudPanel-only disabled-by-default overlay, strict
operator preflight/command wrapper, an atomic fresh native-schema guard installer,
and read-only installation verification before app startup. It reuses existing
checkout/order paths, not another purchase UI. See
[CONVENTIONAL-CHECKOUT-STAGING-PACKAGE.md](CONVENTIONAL-CHECKOUT-STAGING-PACKAGE.md).

Local backend build, focused policy/CLI/configuration checks, actual fresh native
migration/install/rollback/refusal checks and the normal full native workflow suite
pass. This is **not** actual Docker Compose/runtime, edge, provider or browser-paid
acceptance. It does not deploy, turn on live payments, enable crypto or change source
release gates. The default installer remains fresh-only. The separate explicit offline
payment-off upgrade preserves unpaid carts/catalog/customer/configuration data and
passes native rollback/preservation/reinstall-refusal checks. Any order/payment
history or partial installation blocks it. Actual target baseline/restore rehearsal
and Compose/runtime acceptance remain open; never reset that database to make it fit.
See [upgrade boundary and rollout plan](CONVENTIONAL-CHECKOUT-UPGRADE.md).

### Provider-specific webhook onboarding — locally implemented, not provider-accepted

The previous unconditional 409 for `webhook_verification` is replaced by isolated,
disabled-by-default test challenge intake, encrypted retention and owner/password/MFA
reveal for manual confirmation in Moyasar. English/Arabic/Turkish dashboard guidance,
native intake/replay/rotation/retention checks and bounded Chromium component checks
pass. No automatic provider request, payment finalization or verified-state claim.
The independent payment inbox stays off. Actual provider-dashboard confirmation,
public delivery and payment-event/reconciliation acceptance remain open. See
[MOYASAR-WEBHOOK-ONBOARDING.md](MOYASAR-WEBHOOK-ONBOARDING.md).

### P2 — production/live-mode admission (real missing implementation)

`merchant-checkout.ts` requires `MERCHANT_TEST_CHECKOUT_ENABLED`, exposes test mode
and selects `environment: "test"`. `merchant-selection-command.ts` requires the
`enable_test_checkout` confirmation. Native reference configuration is also bounded
to test usage. A live credential draft is not a working live admission/rotation/
disable/drain implementation.

A production-safe activation path is therefore genuinely unfinished. It needs the
accepted sandbox behavior and a bounded provider/market contract first. Do not
implement it by flipping booleans, renaming “test” to “live”, or removing guards.
Live-money activation still requires the user's separate approval.

### Saudi merchant simulation onboarding — connected to merchant setup

The existing encrypted simulation identity/enrollment backend is now connected to
Settings and the Saudi country-tax guidance. The merchant can prepare a device,
submit a one-time simulation enrollment code, reload durable status and permanently
retire private credentials. Owner/password/MFA, immutable actor history and unknown-
result/no-resend boundaries apply. English, Arabic and Turkish are implemented.
See [SAUDI-MERCHANT-ONBOARDING.md](SAUDI-MERCHANT-ONBOARDING.md).

This closes the absent **simulation merchant workflow**, not production onboarding
or paid-order/refund issuance. Simulation certificates remain pending validation;
legal issuance, authority production acceptance and target rollout stay open.

### Merchant test-payment credential lifecycle — connected controls

The existing test-checkout path now has explicit checked credential rotation,
saved-versus-selected revision visibility, pause/resume controls, a shared-stepup
cooldown and locked unknown-result recovery. All existing sessions retain their
original immutable account pins for callback/refund recovery. This is merchant
functionality on the supported test path, not production/live admission. See
[PAYMENT-CREDENTIAL-LIFECYCLE.md](PAYMENT-CREDENTIAL-LIFECYCLE.md).

### P3 — notification delivery-event monitoring — now implemented locally

The follow-up source slice implements authenticated bounded Brevo event intake,
durable recipient suppressions, guarded auth/order/lifecycle sends, a localized
merchant monitor and retention. See [EMAIL-DELIVERY-MONITORING.md](EMAIL-DELIVERY-MONITORING.md)
for the exact contract and evidence. The historical absence finding above has been
resolved in source; do not schedule it again. Actual provider webhook/HTTPS and
operator activation acceptance remain, with defaults off and no staging writes.

### Conditional / launch-contract gaps — not automatic new scope

- **iyzico repeated partial refunds:** still one command per original payment;
  optional Moyasar sequencing and Stripe's sequential path already exist. See
  REGIONAL-PARTIAL-REFUNDS.md and the provider-specific installation code. Whether
  wider iyzico repetition is required must follow the agreed supported contract and
  provider evidence, not an assumption that all gateways behave alike.
- **Wider/edited order support:** existing money guards intentionally reject unsupported
  mismatches. Do not silently widen financial support or call fail-closed behavior
  a missing rounding fix; actual paid tax/shipping/fractional allocations are built.
- **Legal invoices/ZATCA:** the follow-up [sandbox snapshot ledger](FISCAL-SANDBOX-LEDGER.md)
  adds immutable exact snapshots, transactional preparation numbering, idempotency
  and capped original-linked credit snapshots through the existing module. This
  internal method is not settlement validation, authority numbering, signing,
  submission or compliant invoice/credit-note issuance. Those remain unfinished;
  tax calculation does not satisfy invoice obligations. Jurisdiction/provider
  onboarding and qualified review remain external requirements.
- **NOWPayments/wallets/legacy gateways:** implementation and release/eligibility
  boundaries differ. The closed NOWPayments source gate is specifically crypto-
  related; it must not be described as proof that all conventional checkout code
  is absent. Do not add providers, wallets, nodes or spend without the agreed scope.
- **Contact form/newsletter:** both are explicitly disabled in
  `apps/storefront/components/furni-storefront.tsx`. These are real UI limitations,
  not functioning integrations. This audit does not establish a requirement to build
  a marketing/subscription system. Keep their disposition visible rather than
  quietly promising them or adding them to the core purchase rewrite.
- **Backup/upgrade/release tooling:** procedures and Docker packaging exist; no
  complete operational acceptance is recorded. Build only the concrete missing
  automation discovered during a bounded restore/upgrade rehearsal, not another
  deployment framework. Second-install and final handover work remain.

## Acceptance work — not yet evidence of missing code

1. Browser-entered checkout, provider return/order history and merchant shipment entry
   against one connected deployment. Existing shared browser evidence begins after
   fixture-prepared payment/shipment. Failure may expose defects, but none should be
   invented in advance.
2. Real approved provider sandbox onboarding, purchases/captures/refunds, webhook
   behavior and original merchant-account eligibility. Current provider transport
   in local native fixtures is synthetic.
3. Actual Brevo verification/recovery/lifecycle mailbox receipt and sender/domain
   configuration. Do not request credentials until immediately before those tests.
4. Updated target-host merchant issues: original CSV failure, policy import, tax,
   media persistence, draft preview and branding changes. Current local results do
   not establish the behavior of the old deployed release.
5. Target Redis/workers/media, secure origins/trusted edge, backup/off-host restore,
   upgrade/rollback/restart/load and second independently branded installation.

## Decision from this audit

Do **not** schedule another broad “finish checkout” slice. The fresh-only **P1 package is now implemented locally**; do not rebuild it.
The provider-specific onboarding/live-admission gaps and a preservation-safe
existing-history upgrade remain explicit. Execute connected acceptance only when prerequisites and
standing no-midway-redeployment restriction permit. P2 and conditional items
must remain explicit; P3 is now source-complete with rollout acceptance separate; shipping is not merely “run some tests”.

At the original reconciliation checkpoint the overall estimate remained ~61%;
that historical figure is now superseded by the current reassessment in
[PRODUCT-DELIVERY-REPORT.md](PRODUCT-DELIVERY-REPORT.md), section 7. This appendix
does not maintain an independent score or claim deployed/provider acceptance.
No deployment or staging writes occurred.

## Local restored-copy follow-up

The existing native harness now includes a bounded [cold restore rehearsal](LOCAL-RESTORE-REHEARSAL.md): PostgreSQL/media/private configuration, integrity failure refusal, independent restore after synthetic source loss, original credential namespace/keyring, migration rerun, preservation upgrade and restart. This closes a local evidence gap, not Docker/target/off-host backup or in-flight worker recovery. No duplicate backup subsystem, target changes or additional spend.
