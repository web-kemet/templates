# Partial-refund preview and exact allocation

Preview calculations are read-only and reserve no balance. A separate [executable Stripe staging path](PARTIAL-REFUND-EXECUTION.md) now provides durable reservations, one-shot monetary dispatch, command-scoped reconciliation and native accounting. A separately installed [iyzico/Moyasar extension](REGIONAL-PARTIAL-REFUNDS.md) now enables one partial command per payment, with provider-specific receipt requirements. See that contract for flags, installation, limits, current acceptance and unfinished scope.

Owner-only GET `/admin/merchant-returns/:id/refund-preview?inspection_id=...` reads
an inspected return and its original pinned captured payment in a repeatable-read,
read-only transaction. Optional `refund_shipping=true|false` defaults to false.
EN/AR/TR previews expose original-currency amounts, included shipping, hypothetical
remaining balance, current revisions and an evidence hash, never credentials or funding
snapshots. Previews reserve nothing. The hash is not execution authority: PostgreSQL
revalidates and prices the separate execution command.

The [original paid-allocation extension](REFUND-PAID-ALLOCATIONS.md) now handles exact
native tax/discount components, deterministic fractional-cent apportionment against an
exact original capture, cumulative unit allocation and explicit once-only
shipping reimbursement. The shared SQL projection is used by preview and admission;
`partial-refund-amounts.ts` also retains its independently tested BigInt unit-allocation
utility. Mismatched/fractional grand totals, changed evidence, pre-existing credits and
existing full-refund commands fail closed. Pending/unknown commands retain capacity.
`execution_available` indicates separate eligibility; `execution_enabled:false` marks
the preview response itself as non-executing. Apply the matching allocation migration
before deploying this version; original provider/staging gates remain unchanged.

Stripe command-scoped evidence validates original test payment identity, currency, captured amount, per-command metadata, amounts, unique remote references and all expected prior receipts; it never infers command success from aggregate refunded totals. Unexpected external refunds, missing prior receipts and pagination require review. Bounded GET-only inspection is distinct from the sole claimed monetary POST. Iyzico/Moyasar now use [separate verified regional evidence paths](REGIONAL-PARTIAL-REFUNDS.md); they do not reuse Stripe evidence or infer success from refunded aggregates.

Current local evidence and deployment limitations: [executable partial refund acceptance](PARTIAL-REFUND-EXECUTION.md#evidence-and-open-scope).
