# iyzico and Moyasar inspected-unit partial refunds — isolated staging

Extends the [partial-refund execution contract](PARTIAL-REFUND-EXECUTION.md) to original pinned iyzico and Moyasar test merchant payments. This is executable application code, locally verified with synthetic HTTP, **not real-provider or production acceptance**. Stripe is not used as a substitute account or transport.

## Scope and important difference from Stripe

The same owner/password/MFA/origin controls, durable original-cart admission lane, immutable financial reservation, one-shot dispatch, exact original-currency unit pricing, native accounting and stock isolation apply. Orders must be conventionally enrolled, pending version 1 and fully shipped. The shared [paid-allocation extension](REFUND-PAID-ALLOCATIONS.md) now supports exact native taxed/discounted components and explicit once-only original shipping, subject to its precision restrictions. Its new native taxed/shipping execution fixture is Stripe; regional taxed/shipping provider acceptance remains open.

**These regional adapters currently permit only one refund command per original payment.** This is an intentional bounded implementation limitation, not a claim that every provider/account universally prohibits repeated refunds. A completed partial refund does not enable another command for the remaining captured balance. The EN/AR/TR confirmation page states the limitation before submission. Choose the inspection to refund carefully; multiple inspections are not automatically combined. Stripe retains its separately tested sequential-refund contract.

Unlike Stripe's command-metadata receipt listing, the current regional integrations do not provide equivalent automatic recovery for an acknowledgement lost before a verified receipt is durable. Such an outcome remains reserved/review; no replacement command or blind POST retry is allowed. An aggregate refunded amount alone cannot establish success of this command.

## Provider-specific evidence

### iyzico

Uses the original signed native hosted-checkout session, pinned API/secret version and original trusted server refund-request IP. The existing Refund V2 adapter verifies captured settlement, commits its unique session/payment refund attempt, sends one request and checks the returned payment ID, conversation reference, currency, exact minor amount and response signature before storing a ready receipt.

The partial-refund inspector additionally checks the command-specific request HMAC (including original token/session, amount, native command identity, original API key and refund IP), session, ready state and receipt amount/currency/reference. A full-refund receipt or another command's receipt cannot satisfy this request hash. A creating/unknown attempt remains review; correlation reference is not treated as a provider idempotency guarantee.

If the verified native receipt exists but financial confirmation/accounting acknowledgement fails afterward, reconciliation reads that immutable ready receipt and finishes native accounting without another monetary request. If the original refund response was lost and no verified ready receipt exists, current recovery cannot manufacture one and stays review. No merchant-facing manual “mark refunded” bypass was added.

### Moyasar

Uses the original signed payment/session and pinned secret version. Preflight checks exact payment ID/captured amount/currency and zero previous refunds. The native adapter sends one POST, verifies the returned original payment and exact refunded amount, and exposes only minimal verified response evidence to the server wrapper; ordinary native refund outputs remain unchanged.

After that verified response, an immutable command-bound receipt is stored with original session/payment/provider, exact minor amount/currency and request HMAC. Its insert guard requires the already-dispatched original partial-refund command and matching original funding. Mutating/deleting/truncating receipts is refused. The internal `moyrf_...` reference is a local response-attestation identity, **not a fabricated provider refund ID**.

Reconciliation can use the durable response attestation after an accounting crash, including after disabling execution or rotating the current merchant selection/credentials. Without it, a later GET reporting a nonzero refunded aggregate—even the exact requested amount—requires review and never confirms this command or sends another POST. This sacrifices automatic recovery when evidence is insufficient rather than risking false accounting or duplicate money movement.

## Explicit installation

1. Apply migrations including `Migration20261219270100` and retain existing accounting/shipping/returns/refund protections.
2. Install the original partial-refund authority as documented in [partial refunds](PARTIAL-REFUND-EXECUTION.md). The regional upgrade accepts existing Stripe history.
3. In isolated Medusa 2.23.2 staging, run `src/scripts/install-regional-partial-refund-staging-guards.ts` via Medusa exec with existing staging operations flags and `REGIONAL_PARTIAL_REFUND_INSTALL_CONFIRM=isolated-staging-native-2.23.2`.
4. Retain `MERCHANT_PARTIAL_REFUNDS_ENABLED=true` for new execution; dashboard discovery additionally needs existing returns/preview flags. Recovery uses the original command with base staging operations policy and does not require the execution flag to remain enabled.

The installer transaction recognizes the original admission predicate and complete original confirmation body, refuses unknown/repeated installation, widens only the supported test providers, enforces the one-command regional bound and installs provider-specific receipt requirements. Installation itself makes no provider request or financial change. Regional wrappers require their marker and all five active receipt/marker guards alongside the core authority. Downgrade refuses installed authority or receipts; never discard money evidence. Snapshot/receipt backup/access/retention and bounded table-wide staging coordination still need deployed review/load acceptance.

## Evidence

`.local/acceptance-1b36cfad-cdd8-4e2e-91ce-1ab463f7d6ff/report.json`: **all 10 local gates PASS, 94 focused tests**. Release exits 2 because deployment acceptance is BLOCKED/not run.

Native `native-regional-partial-refunds.cjs` runs both gateways using actual native checkout/capture/selected-shipping/return/refund/accounting services and synthetic HTTP:

- Original pinned account after current selection/credential rotation; exact 11-of-22 inspected-unit refund.
- Durable verified response/receipt and exactly one native refund/transaction/credit; no payment/capture/inventory changes.
- Exact replay and repeated execute/reconcile never add a second POST.
- Lost refund response with no durable verified receipt stays review with no native refund, even when the remote aggregate changed.
- Forced deferred accounting crash leaves confirmation durable and accounting absent; execution-disabled recovery completes accounting without another POST.
- Second regional command is refused; premature/changed Moyasar receipt writes are rejected.

EN/AR/TR production-dashboard synthetic-admin browser flows identify iyzico/Moyasar correctly, display the one-command/evidence warning, submit the owner-confirmed action and perform accounting recovery. Existing Stripe, full-refund, return/restock and no-JavaScript regressions still pass. Targeted tests reject live pins, multi-command regional requests, missing authority and unknown guard upgrades before network/authority changes.

## Why this is not live production yet

Payment work was deliberately scoped to isolated staging. Current admission checks and signed session/configuration paths accept test pins; iyzico constructs its sandbox provider, and staging installation confirmations/runtime policy are explicit. **Production is not enabled by replacing one key or toggling the partial-refund flag.** Live admission/activation must be reviewed end-to-end and validated against actual provider behavior, account eligibility, deployed authentication/origins, trusted refund IP, timeouts/webhooks, recovery, backups and target load.

Synthetic tests prove local application invariants, not real settlement, processor receipt behavior or deployed security. Test deployment and actual-provider sandbox verification precede live-money approval. User-dependent accounts/keys/host/DNS and approval remain deferred until immediately before test deployment; never request secrets in chat. Regional receipt-less uncertainty handling and the one-command restriction remain explicit limitations, not production-ready claims.
