# Partial-refund calculations and read-only evidence — execution unfinished

This is **not partial-refund execution**. It adds a server-owned preview from an inspected return and original pinned captured merchant payment, exact integer allocation primitives, and a read-only Stripe command-receipt inspector for the future reconciliation path. No new refund admission, fund reservation, provider write, native credit/refund accounting, stock change or customer notification is performed.

## Preview

Existing isolated-staging order-operations policy plus `MERCHANT_PARTIAL_REFUND_PREVIEW_ENABLED=true` is required. Owner-only GET `/admin/merchant-returns/:id/refund-preview?inspection_id=...` accepts only the inspection identity. EN/AR/TR dashboard previews link from inspected returns. Reads use repeatable-read/read-only transactions and return no account credentials or stored funding snapshots.

Supported adapter: conventional selected-shipping enrollment with original pinned test Stripe/iyzico/Moyasar payment, pending native version-1 order and committed inspection. Existing original shipping-accounting assertions must still hold. Initial amount basis requires no tax lines, discount adjustments or credit lines; exact line unit prices times integer quantities plus original shipping must equal captured payment and original quote total. Unsupported precision, changed quote/accounting, active full-refund commands and unsupported data fail closed. Shipping reimbursement is explicitly zero. Damaged/restockable classification does not change refund valuation; it is a separate physical disposition.

The preview covers all units of one inspection. It includes exact major/minor amounts in the original supported two-decimal currency, a hypothetical remaining captured balance, current return revision and a hash tied to original funding/inspection. **The preview is not a durable reservation.** Multiple previews can show the same available funds, and none can be used as execution authority. There are no new command journals or partial-refund accounting entries yet. Preview projections currently refuse any already-refunded funding rather than guessing how previous external money movements should be allocated.

## Exact allocation primitive

`partial-refund-amounts.ts` uses BigInt, never floating-point money arithmetic. Each immutable original line allocation has a fixed total minor-unit amount and quantity. A command receives the difference between cumulative integer prefix allocations, preserving final pennies across split commands. All reserved/in-flight/unknown/refunded prior allocations must remain in the input; unknown outcomes never release quantity or monetary capacity. Prior quantities/amounts are checked against the original prefix; duplicates, unsupported currencies, unsafe bounds, over-selection and capture overflow fail closed. This primitive is tested but is **not yet connected to durable reservation/accounting authority**. General discounted/taxed native allocation remains unfinished.

## Read-only provider evidence

`inspectPartialOrderRefund` on the merchant Stripe wrapper resolves the original signed session/credential version and uses bounded GET-only Stripe requests; no partial-refund write method or HTTP execution route is added. Test-mode captured payment ID, currency, amount received and status must match. Each remote refund must carry the exact expected `merchant_partial_refund_id`, amount, payment identity, currency and unique reference. Unknown external refunds, missing prior receipts, duplicate receipts/commands, pagination and unexpected statuses require review; aggregate refunded totals cannot confirm a command. Response bodies are limited to 256 KiB. Pending remains pending; failed/canceled remains review, not a retry instruction.

Only Stripe command-scoped inspection is implemented. Moyasar and iyzico explicitly refuse this new inspector before network I/O. Existing full-refund behavior remains unchanged. No actual provider or eligibility verification is implied.

## Local evidence

Consolidated `.local/acceptance-f3c7bafc-0b8c-4592-a9bb-9a7d72dc5e91/report.json`: ten local gates PASS, 90 focused tests; deployment BLOCKED/not run, exit 2. Native Stripe/Moyasar/iyzico fixtures validate inspected-return preview amounts, deterministic hashes and unchanged original payments. Browser EN/AR/TR return flows open previews, verify original-currency amount and assert there is no execution form. Existing return/restock/refund regressions pass.

A subsequently added provider read-only/bounded-response test passed in `.local/partial-refund-focused.log` (all 15 order-operation tests). It uses synthetic binding/fetch, not provider access. Dedicated no-JavaScript preview interaction, general tax/discount allocation, durable cumulative command admission, uncertain-outcome reservation/reconciliation integration, native partial-refund accounting and deployed/provider acceptance remain open.
