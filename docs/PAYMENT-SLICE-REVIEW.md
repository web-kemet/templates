# Payment slice completion review

Status: **development implementation exists, not accepted end-to-end or production-ready**.
NOWPayments remains unregistered, both source release gates are false and deployment
flags are false. Ten ledger migrations are unapplied. No merchant actions/keys are
needed for the next development work. Existing M4 standalone ZIP is not an M5 release.

## Implemented, with runtime acceptance deferred

- Merchant-owned optional NOWPayments transport; durable invoice reservation/binding,
  authenticated IPN inbox, fresh evidence reconciliation, exact-decimal conservative
  settlement policy and guarded invoice-identity recovery.
- Unregistered Medusa lifecycle adapter; signed session ownership, trusted framework
  context comparison and fresh matching single-payment settlement checks. Unsupported
  cancellation/delete/refund operations explicitly reject, never pretend success.
- Source-gated storefront handoff and cookie-derived status/finalization; per-cart
  Redis queues and DB-unique persistent write barriers for cooperating Store routes.
- Durable at-most-once native completion dispatch plus finished-result replay; unknown
  outcomes remain blocked/review, with no automatic order adoption or duplicate dispatch.
- Confirmed-order lookup checks native links and local records; minimal summary and
  bounded native detail projection. Read-only bilingual merchant activity/diagnostics.
- Redacted config inventory, shared closed source gates, disabled deployment flags,
  blank-secret examples and draft recovery runbook.

This list means code exists, not that provider behavior, workflow semantics, database
constraints, concurrency, checkout security, graph fields or populated UI were tested.

## Findings corrected during this review

1. A TypeScript HTTP generic did not validate runtime payment responses. Added a pure
   allowlisted parser used by status reads and finalization responses. Unknown/malformed
   success becomes unavailable, not order confirmation. Non-order states discard injected
   order data; malformed optional details do not destroy a valid minimal confirmation.
2. Native summary validation used Number(total), which could turn null into zero.
   Native display IDs/amounts now reject null, booleans, empty strings, objects and
   nonfinite/out-of-range amounts. Unsupported native order states remain review.
3. Details are bounded and projected again at the storefront boundary; no arbitrary
   backend fields/customer information are forwarded to rendering.

## Remaining development (agent side — not awaiting user access)

| Priority | Work | Why it is not merely a deployment checkbox |
| --- | --- | --- |
| 1 | Complete guarded tax/shipping recalculation and invoice-price snapshot boundary | Current quote/revision checks are not a single authoritative transaction with all native mutations |
| 2 | Audit and coordinate native/admin/background writers and trusted-context call paths | HTTP lane protection is explicitly not universal Medusa DB fencing; context spread order needs caller audit |
| 3 | Implement reviewed recovery/retention tooling with bounded, audited, non-destructive semantics | Draft runbook/diagnostics are not an approved ambiguous-completion recovery mechanism; finished barrier rows accumulate |
| 4 | Prepare explicit payment module dependency wiring/registration patch, still gated | Adapter is absent from medusa-config; actual shared locking/ledger imports must not be assumed to resolve automatically |

Do not replace these items with “merchant must test it” or lift gates because builds pass.
No unsafe automatic refund/cancel/partial-order adoption is an acceptable shortcut.
PDF/email receipts, stock/notification/fulfillment/refund operational UX remain later
M6-related work and are not silently included as delivered payment functionality.

## Deployment-only acceptance (deferred by instruction)

- Apply reviewed migrations with backups and all writers stopped; migration upgrades/
  downgrades explicitly reject occupied legacy barrier slots. Do not clear a live slot.
- Real PostgreSQL uniqueness/history rules; Redis wiring/lease loss; HTTP disconnects,
  process crashes/restarts, same-cart contention and workflow continuation/compensation.
- Native Medusa order/payment/stock/link fields and side effects; no partial-order
  confirmation; merchant/account/domain isolation and upgrade preservation.
- Provider eligibility/network/country/legal approval (Türkiye remains blocked), approved
  fee/amount/late/multiple-payment terms and actual merchant-owned credentials.
- Provider API/IPN canonicalization/settlement fixtures; secret rotation/outstanding
  invoice policy; fixed HTTPS callbacks; server bridge parity/redaction; region methods.
- Guest cart ownership/rate-limit/access checks; populated Arabic/English/RTL/mobile
  UI and error/recovery paths; real S3/CDN/mail/HTTPS/backup-restore acceptance.

## Validation recorded for this checkpoint

Workspace typechecking and backend/storefront production builds are development checks.
Pure/mock response-boundary fixtures are authored, **not run**. No runtime test suite,
provider request, real cart completion, migration application, activation or credential
provisioning was performed. The dashboard was not changed by this response review.

## Follow-up: native pricing refresh boundary implemented (unaccepted)

Priority 1 now has a concrete pre-invoice item/shipping/forced-tax native refresh path,
rendered-price revision checks and stored financial evidence. Repricing requires customer
review without a new invoice. This narrows the gap but does not make native workflows
one database transaction or cover uncoordinated admin/background hooks. Runtime pricing/
tax/shipping fixtures and broader writer coverage remain release blockers. Additive
Migration20261214130207 is unapplied: eleven ledger migrations now pending.
