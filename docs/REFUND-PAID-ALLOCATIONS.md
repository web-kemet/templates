# Original paid refund allocations — bounded staging implementation

This extends the existing inspected-unit refund path; it is not a new gateway or live
payment approval. Apply `Migration20261224010100` and `Migration20261224010200` before deploying the matching backend
and dashboard. Existing staged installation/activation, owner/password/MFA, original
payment/account pinning and receipt/reconciliation requirements remain unchanged.
The VPS is paused; no migration has been applied to the host.

## Delivered behavior

- Price inspected units from original native line quantities, item-allocated discounts
  and tax rates, not list prices, a current promotion, or merchant-entered refund money.
- Handle inclusive/exclusive prices and inclusive/exclusive native adjustments using
  the same payable-total algebra as Medusa. Native adjustments are already assigned to
  items; this does not invent an order-wide discount redistribution.
- Require original components to sum exactly to the original order total and captured
  payment, whose total must already be exact minor units. Fractional component cents
  are now assigned to fixed item/shipping budgets by the policy below.
- Split an original line using cumulative integer-prefix allocation. Subsequent units
  receive the remaining pennies; earlier pending/unknown amounts are never released.
- Shipping is excluded by default. The merchant can explicitly choose **all original
  paid shipping once**, including its native discounts/taxes, as part of an inspected
  return refund. This is an operator decision, not an automatic legal entitlement.
  Arbitrary partial-shipping amounts and standalone shipping-only commands are not
  provided. A reservation consumes shipping even before accounting/provider success.
- SQL prices both preview and admission. Clients cannot supply amounts, account IDs,
  exchange rates or allocation overrides. Command replay must retain its shipping choice.
- Total amount, included shipping and hypothetical remaining balance are displayed in
  EN/AR/TR. The read-only shipping-choice form never reserves funds. Execution retains
  the separate fresh password/MFA confirmation and one-shot dispatch protocol.
- New deferred quote/precision guards cover item taxes/discounts and shipping links,
  prices, taxes and discounts. Changes to enrolled original evidence fail closed;
  independent physical return/restocking does not become a money authority.

GET preview accepts optional `refund_shipping=true|false`; omitted means false.
The execution command accepts optional boolean `refund_shipping` with the same default.
The durable reservation stores that choice plus `shipping_amount`. Existing records
receive false/zero defaults without rewriting historical refund effects.

## Fixed penny-allocation policy

`largest_remainder_original_capture_v1` uses PostgreSQL numeric arithmetic, not binary
floating point. Each native order item is one component; **all shipping methods together**
form one shipping component because reimbursement is an all-original-shipping choice.
Compute exact raw paid components, including allocated native discounts/taxes. Their
sum must equal the exact captured minor-unit total and original quote. Floor component
minor units, then assign leftover pennies to descending fractional remainders. Ties
use ascending component keys in PostgreSQL `C` collation (`item:<native line ID>` before
`shipping`), independent of database row order, selected inspection or command order.

These fixed budgets are recomputed from immutable original evidence, not remaining
balance. Unit selection then uses cumulative integer prefix differences within each
item budget. Pending/unknown commands retain their units and amounts. A whole order
refunded through its inspections plus selected shipping consumes the original capture
exactly; no cent is created, lost, or reassigned to a later refund. Exact-cent orders keep
the same budgets as before. Zero-amount individual commands still cannot dispatch.

New durable command baselines contain the policy identifier and every component's raw
minor amount, assigned minor amount and signed rounding delta. The immutable journal
preserves these for accounting/recovery; old command baselines are not rewritten.
The owner-only preview exposes the same data and shows an EN/AR/TR notice when any
component receives a rounding adjustment. This is refund attribution, not a tax invoice
or a rule about which party is legally entitled to shipping reimbursement.

## Remaining restrictions — do not claim industry-standard coverage is finished

- Original pending version-1 order, fully shipped enrolled conventional payment,
  inspected units, existing supported test gateways and USD/EUR/SAR/TRY/GBP only.
- No full/partial-refund mixing or edits/pre-existing credit lines. The base regional
  one-command/payment restriction remains unless the optional Moyasar sequential upgrade is explicitly installed (iyzico unchanged); a regional partial refund can leave a
  remaining balance that this implementation cannot refund with another command.
- Fractional **grand totals** or any mismatch between raw original components, original
  quote and exact capture remain rejected. This does not change checkout precision,
  round a provider payment, absorb a discrepancy, or import externally rounded orders.
  Fractional component cents within an exact matching total are supported as below.
- Nonnegative rates with combined rate at most 100%; no negative/custom tax formula,
  fiscal credit-note generation, legal entitlement engine or bank settlement promise.
- Staging/provider activation and actual provider purchase/refund/webhook acceptance
  are still open. No new email notification acceptance is claimed.

## Local evidence

- Backend build, whole-project typecheck and 25 focused order/refund tests passed.
- Full disposable native Medusa/PostgreSQL suite passed. A native cart with two 10.00
  units, a 2.00 pre-tax discount, 20% tax and 0.40 paid shipping captures 22.00.
  Preview without shipping: 10.80. Explicit first refund: 11.20 including 0.40 shipping.
  Second inspected unit: 10.80; combined native refund accounting is exactly 22.00.
  Repeated shipping reservation, quote/precision tampering and over-refunds are rejected.
- Inclusive/exclusive price/discount combinations match native Medusa totals. Negative
  rates/over-discounts and fractional-minor-unit components are refused.
- Lost acknowledgement and forced accounting-commit failure recover without another
  provider POST. Protected native stock/captures remain unchanged. Provider HTTP is
  synthetic; the new taxed/shipping execution case is Stripe. Existing regional native
  regression cases also pass, but are not taxed/shipping real-provider acceptance.
- Production dashboard EN/AR/TR preview choice/recalculation and existing return/refund
  actions passed with the maintained synthetic admin fixture, including responsive/axe
  regressions. Not a cross-UI paid real-provider journey.
- Local evidence: `.local/refund-allocation-{build,native,focused,typecheck,browser}.log`.

### Fractional-component follow-up

- Full native suite passed with a **native paid cart**, not just arithmetic fixtures:
  two 10.00 units taxed at 8.875% yield 21.775; 0.20 shipping taxed at 12.5% yields
  0.225; captured/order total is exactly 22.00. Fixed budgets are 21.78 item / 0.22
  shipping. One inspected unit plus shipping refunds 11.11; the remaining unit refunds
  10.89. Native refunds/credit/summary total 22.00; stock/payment/capture protections hold.
- Lost provider acknowledgement, forced accounting commit crash, reconciliation after
  disable, duplicate shipping rejection and immutable rounding-baseline checks pass.
- Native SQL checks cover component-order reversal, equal remainders, sum conservation,
  floor/ceiling bounds, duplicate/negative/unsafe components, fractional captures and
  capture mismatch. A later preview keeps the original budgets after reservation.
- Production EN/AR/TR dashboard fixture checks pass for the rounding notice along with
  shipping selection/recalculation, responsive/accessibility and existing actions.
  Admin/provider responses remain synthetic; no new real-provider acceptance claim.
- Evidence: `.local/refund-rounding-{build,typecheck,native,browser,focused}.log`.

Overall delivery estimate remains about **60%** pending substantive reassessment and
connected acceptance. No credentials or VPS actions are needed for this local checkpoint.
