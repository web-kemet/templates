# Checkout reconciliation and recovery — deployment draft

> Current inventory: **13 payment-ledger + 2 merchantSecurity + 1 gatewaySettings migrations unapplied**.
> M5 remains incomplete; [latest native boundary findings](CHECKOUT-PERSISTENCE-BOUNDARY.md).
> Earlier checkpoint counts below are historical. Turkish merchant UI is planned.

**Not an authorization to enable payments, run migrations, clear barriers or retry a
workflow.** Runtime/provider acceptance is deferred. Both payment source release gates
remain false. There is no generic completion retry/unlock/adoption endpoint. A disabled narrow
recorded-success barrier repair is described below.
This draft must be rehearsed with the deployment team before merchant activation.

## Inspect without changing state

Merchant dashboard: Payments → Completion diagnostics (`/{locale}/payments/completions`).
Use a known cart ID to narrow the paginated local completion list. The admin-authenticated
`GET /admin/checkout-completions` and `GET /admin/checkout-coordination` are read-only;
they do not query the provider, decide payment settlement or resume workflows. Disabled
means the source gate is closed, not that a completed payment failed. Unavailable means
evidence could not be loaded; never treat it as an empty list or a free write lane.

The diagnostics show IDs, allowlisted local state, timestamps, soft-delete markers,
occupied-barrier evidence and whether an order identity was recorded locally. They do
not reveal API/IPN/bridge secrets, checkout URLs, customer address/email or raw provider
payload. Keep merchant access restricted; internal cart/session IDs are still support
identifiers, not public links to share. Protect access logs and avoid sharing live IDs
or personal information in tickets or chat.

| Local evidence | Meaning | Must not infer |
| --- | --- | --- |
| completing | A durable completion reservation exists | The writer stopped, payment failed, or retry is safe |
| needs_review | Completion became uncertain | No provider charge, no native order or no stock effects |
| finished | Successful native result and matching link were recorded | Current settlement, shipment, refund or fiscal invoice status |
| occupied barrier | A writer retains its cart admission slot | Its process is orphaned merely because the row is old |
| no occupied barrier | No occupied row was found in this query scope | An uncertain completion may be retried |
| soft-deleted row | Historical identity may still block reuse | Deletion freed its all-history unique key |

## Preconditions for any future recovery operation

1. Restrict affected checkout admission and identify every app replica, worker,
   native workflow transaction and background continuation that could still write.
   Stop/quiesce the original writers and verify they cannot resume. A Redis lease
   timeout, HTTP disconnect, process restart or elapsed time is not sufficient proof.
2. Take the deployment-approved database backup and evidence snapshot. Record actor,
   incident reference, time, exact software/schema version and affected IDs in the
   approved audit system. Do not record secrets or full customer/provider payloads.
3. Reconcile the merchant-owned provider payment via approved server-side tooling:
   account, invoice/reference/payment ownership, asset/network, price/currency,
   exact quote/paid values, current status and any refund/late/multiple-payment facts.
   An IPN, browser return or local candidate observation alone is not evidence of
   successful settlement. Follow approved legal/commercial rules, not guessed tolerance.
4. Inspect native order_cart links, workflow transaction/compensation state, payment
   authorization/captures, order transactions, inventory reservations and emitted
   downstream effects. A partially linked native order must not be silently adopted.
5. Select a reviewed recovery outcome with explicit operator authorization. There is
   no approved generic unlock/retry/mark-paid procedure in this repository yet.
   **Do not delete rows, null slots, mutate completion states, fabricate orders,
   reissue invoices, invoke a second completion, reseed data or automatically refund.**
   Escalate to deployment engineering until a versioned, audited recovery mechanism
   with dry-run checks and fixture acceptance is implemented.
6. Verify order/payment/stock consistency and customer communication before restoring
   admission. Do not tell a customer to pay again while an earlier invoice is payable.
   Manual refunds require the separately approved provider/accounting procedure.

## Customer order summary

The return page uses only the browser's existing cart cookie and a server-only bridge.
A finished completion plus matching native links permits a minimal order confirmation.
The detail projection contains at most 100 native item rows, native subtotal/shipping/
tax/discount values, and the order total. It does not recalculate these amounts. Invalid
or missing detail fields suppress the detail block rather than inventing zero values;
truncation is explicit. This is **not a tax invoice, shipment confirmation, current
refund statement or full receipt/PDF/email feature**. Missing cookie or canceled/partial
order evidence cannot be replaced by a query-string order ID or provider success flag.

## Acceptance still required

- Real PostgreSQL uniqueness, schema and graph-field behavior; twelve pending ledger migrations.
- Redis lease loss, client disconnect, crash/restart, workflow compensation, same-cart
  concurrency, background/admin mutation coverage and legitimate retry/replay fixtures.
- Guest cookie ownership, merchant authorization, bridge-header redaction, rate limits,
  summary data minimization, pagination/filtering and populated Arabic/English RTL UI.
- Payment eligibility/settlement approval, recovery/audit tooling, evidence retention,
  backup/restore and actual S3/CDN/mail/HTTPS deployment acceptance.

No recovery or provider operation was performed while drafting this document.

## Disabled audited maintenance tools (source implemented, unaccepted)

`POST /admin/checkout-maintenance` requires native staff authentication, source release
acceptance, `CHECKOUT_MAINTENANCE_ENABLED=true`, a confirmed incident and an exact
allowlisted body (4 KB max). It is currently 503, not an available live repair tool.
Only deployment operators with approved incident access should use this route after
acceptance; there is no separate fine-grained operator role implementation in this slice.
Restrict it at deployment access controls; do not expose to routine merchant staff.

Every request includes `operation`, `incident_reference` (3–80 identifier characters),
and `confirm: true`. No free-text notes or sensitive payloads. Operations:

- `assess_recovery`, plus `cart_id`: creates an audit and returns redacted counts,
  deletion findings, revision and whether narrow release qualifies. No provider request
  or mutation of financial/workflow evidence. This is not an approval of settlement.
- `release_recorded_barrier`, plus `cart_id` and assessment `revision`: **only after all
  earlier quiescence/reconciliation preconditions**, one historical checkout, one finished
  completion, one uncertain occupied barrier and one matching native order link, with
  verified recorded order and completion/barrier unchanged for at least ten minutes.
  Age is an additional rejection condition, NEVER proof that a writer stopped.
  Transaction locks/rechecks checkout + completion and CAS-clears that exact barrier,
  with same-transaction audit. The checkout remains frozen. No native workflow retry,
  financial mutation, order adoption, refund, cancellation or new invoice occurs.
  `active`, unfinished, ambiguous, partial, deleted or stale evidence stays blocked.
  Native order evidence is queried before the transaction, not locked across native
  modules: verified writer quiescence is mandatory, not supplied by this endpoint.
- `plan_retention`: requires deployment-approved `CHECKOUT_BARRIER_RETENTION_APPROVED=true`
  and explicit `CHECKOUT_BARRIER_RETENTION_DAYS` (integer 1–36500); there is no default.
  Returns cutoff/revision and at most 100 oldest finished, unoccupied barrier candidates.
- `apply_retention`, plus exact preview `cutoff` and `revision`: use within one hour;
  changed/locked candidate sets fail revision comparison. Deletes only finished rows
  whose slot is null, in the same DB transaction as the audit. Repeat preview per batch.
  No checkout, completion, invoice, inbox, payment or audit evidence is deleted.

Migration20261214134409 creates append-only audit records (actor, incident, operation,
subject/revision hashes and count). Database triggers reject update/delete/truncate;
rollback refuses a populated audit table. This is not tamper-proof against a database
owner/superuser: restrict DB privileges, protect backups and retain external incident
evidence. A failed audit insertion rolls back retention/release. Audit and financial
retention/archiving remain separate policy decisions. No cleanup scheduler is installed.

Full pending rehearsal: [single M5 acceptance checklist](M5-STAGING-ACCEPTANCE.md).
