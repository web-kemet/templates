# Checkout reconciliation and recovery — deployment draft

**Not an authorization to enable payments, run migrations, clear barriers or retry a
workflow.** Runtime/provider acceptance is deferred. Both payment source release gates
remain false. There is no automated completion recovery/unlock/adoption endpoint.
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

- Real PostgreSQL uniqueness, schema and graph-field behavior; ten pending ledger migrations.
- Redis lease loss, client disconnect, crash/restart, workflow compensation, same-cart
  concurrency, background/admin mutation coverage and legitimate retry/replay fixtures.
- Guest cookie ownership, merchant authorization, bridge-header redaction, rate limits,
  summary data minimization, pagination/filtering and populated Arabic/English RTL UI.
- Payment eligibility/settlement approval, recovery/audit tooling, evidence retention,
  backup/restore and actual S3/CDN/mail/HTTPS deployment acceptance.

No recovery or provider operation was performed while drafting this document.
