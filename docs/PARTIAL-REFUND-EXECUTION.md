# Executable inspected-unit partial refunds — Stripe isolated staging

This adds real application execution (against synthetic Stripe HTTP in local acceptance), not merely a preview. **Not production-ready or live-provider-verified.** Iyzico and Moyasar now have a separately installed [bounded regional extension](REGIONAL-PARTIAL-REFUNDS.md), with one command per payment and stricter receipt-less uncertainty handling. NOWPayments partial-refund execution remains unsupported/fail-closed. Do not route those payments through Stripe as a substitute.

## Supported contract

- Original captured, pinned **Stripe test merchant payment**, conventionally enrolled through selected shipping; pending native version-1 order, every line fully shipped/fulfilled.
- One committed physical inspection per refund command. Refund all units of that inspection, regardless of damaged/restockable disposition; monetary refund does not restock.
- Five supported two-decimal original currencies: USD/EUR/SAR/TRY/GBP. Original paid allocations now include bounded native tax/discount treatment and explicit all-original-shipping reimbursement once; pre-existing credits and unsupported precision remain blocked. See [paid allocation scope](REFUND-PAID-ALLOCATIONS.md).
- At most 99 commands per order. One unresolved financial command at a time; its entire amount remains reserved for pending, failed, absent or unknown remote outcomes. Inspections cannot be refunded twice. Each subsequent command requires a fresh server revision.
- No full/partial-refund mixing. New shipping/delivery writes are blocked after financial reservation; perform any delivery attestation before refunding. Return request/decision/inspection records and separately authorized restocking remain independent; another inspected return may be recorded while a previous monetary outcome is unresolved, but cannot receive another monetary command until the earlier one is accounted.

## Installation and runtime

Apply migrations including `Migration20261219260100`, `Migration20261224010100` and `Migration20261224010200`, retaining existing native order/accounting, selected shipping, returns and conventional-shipping guards. Run `src/scripts/install-partial-refund-staging-guards.ts` through Medusa exec in isolated Medusa 2.23.2 staging with existing order-operations flags and:

`PARTIAL_REFUND_INSTALL_CONFIRM=isolated-staging-native-2.23.2`

The explicit transactional installer recognizes the existing shipping-accounting function and narrowly upgrades its quote/summary comparison to accept only the new independently asserted partial effects. Unknown guard versions or repeated installation fail. It preserves prior full-refund/shipping history and makes no monetary change. Native financial/link/pin deferred guards and truncate protection remain. Runtime checks require the installation marker and all 31 active core/truncate guards. Migration down deliberately refuses automatic rollback; never discard financial evidence.

Enable `MERCHANT_PARTIAL_REFUNDS_ENABLED=true`, plus existing isolated-staging order-operations/test-checkout flags. Dashboard discovery needs `MERCHANT_RETURNS_ENABLED=true` and `MERCHANT_PARTIAL_REFUND_PREVIEW_ENABLED=true`. Keep flags off outside explicitly prepared staging. No real provider activation or deployment was performed.

## API and owner controls

- GET `/admin/merchant-returns/:id/refund-preview?inspection_id=...`: calculation only; reserves nothing. `execution_available` advertises separate eligibility; the legacy `execution_enabled:false` field describes the non-executing preview response.
- POST `/admin/merchant-returns/:id/refund`: strict inspection/revision/command identity and `refund_inspected_units_original_account` confirmation. Browser amounts, currency, provider/account, quantities and credential versions are never accepted. Response contains bounded public financial state only.
- POST `/admin/merchant-partial-refunds/:id/reconcile`: `read_original_provider_only` confirmation; read-only provider recovery plus idempotent local accounting, never a refund POST. Recovery remains available after the monetary execution flag is disabled while the base staging order-operations policy remains active.

All writes require the original merchant owner, trusted origin and throttled password/MFA step-up; bodies capped at 4 KB. EN/AR/TR dashboard controls are available from the inspected-return preview and the return financial history. Native admin money paths are fenced before provider I/O, including after staging flags are disabled.

## Failure and accounting protocol

1. Acquire the original cart's durable checkout write lane before admission. An occupied/uncertain checkout write blocks a new financial reservation; a database/admission acknowledgement uncertainty retains the lane rather than allowing takeover.
2. Under a transaction/advisory/table barrier, PostgreSQL verifies original funding, native captured collection/capture transactions, exact inspection allocation, current revision and cumulative capture bounds. Commit the immutable reservation before resolving provider I/O.
3. Commit a unique dispatch marker **before** network access. Only that claimant can attempt the monetary POST. Replayed HTTP admission is read-only, not another dispatch. Another execute invocation cannot send another POST.
4. Inspect Stripe through the original signed session/credential version. Unknown external refunds, missing prior command receipts, pagination, incorrect account/payment/currency/amount or unexpected statuses require review. A missing target is eligible for the sole original POST only during the newly claimed dispatch, not during reconciliation.
5. Submit one bounded-time POST with command-specific metadata and idempotency key. The response alone is not confirmation. Independently retrieved command-specific success evidence is appended and bound to a unique remote reference.
6. Apply exactly one native refund, negative order transaction and credit line. Update native cumulative refunded/transaction/current/accounting/credit totals and payment-collection refunded amount in one transaction. Payment records, original captures, quantities, shipping and inventory remain unchanged. Deferred graph/snapshot guards reject missing or altered effects; a forced precommit crash rolls everything back while the remote confirmation remains durable for accounting-only recovery.

Timeout/lost response means **unknown, do not resubmit**. Failed/canceled/absent evidence does not free the reserved balance. Confirmation with failed local accounting means accounting pending, not another provider refund. An admission committed but never reaching its dispatch marker remains reserved for reviewed recovery; reconciliation will not automatically begin an undispatched monetary write. Do not delete journals, reset flags/claims, invent a replacement command or clear a checkout slot to force a retry. Exact replay uses the original identity; concurrent admissions may be refused by the checkout lane and must reload.

This is table-wide, bounded staging coordination, not load acceptance. Journals include historical native order/payment evidence and require deployed access, backup and retention controls.

## Evidence and open scope

`.local/acceptance-04969070-09db-48da-849b-1503b0b5ddc7/report.json`: **all 10 local gates PASS, 92 focused tests**. Release command exits 2 because deployment acceptance is BLOCKED/not run.

Native `native-partial-refunds.cjs`: original signed/captured Stripe checkout; split shipping; immutable return inspections; occupied checkout lane; concurrent reservation and replay; unresolved-capacity block; native money-bypass rejection with flags on/off; one POST despite lost acknowledgement; forced accounting precommit failure leaves no local refund; durable confirmation; concurrent read-only recovery after execution disable; second inspected refund brings exact cumulative total to capture; attempted summary/journal tampering; unchanged stock/captures/payment. Existing full refunds and iyzico/Moyasar regressions continue passing.

Production-dashboard synthetic-admin browser suite: EN/AR/TR amount/confirmation, wrong-password rejection, stale-page rejection without second reservation, pending financial history and original-provider reconciliation. Turkish no-JavaScript execution/reconciliation also passes. Browser admin and provider HTTP are synthetic, not actual provider or deployed authentication acceptance.

Still open beyond the [regional extension](REGIONAL-PARTIAL-REFUNDS.md): repeated regional partial commands and receipt-less automated recovery, general tax/discount allocation, shipping refunds, delivery-after-refund support, audited operational recovery of undispatched reservations, customer-facing financial statuses/notifications, and deployed/provider/security/load/recovery verification. No accounts, keys or decisions are required from the user for continued local implementation.
