# Original paid refund allocations — bounded staging implementation

This extends the existing inspected-unit refund path; it is not a new gateway or live
payment approval. Apply `Migration20261224010100` before deploying the matching backend
and dashboard. Existing staged installation/activation, owner/password/MFA, original
payment/account pinning and receipt/reconciliation requirements remain unchanged.
The VPS is paused; no migration has been applied to the host.

## Delivered behavior

- Price inspected units from original native line quantities, item-allocated discounts
  and tax rates, not list prices, a current promotion, or merchant-entered refund money.
- Handle inclusive/exclusive prices and inclusive/exclusive native adjustments using
  the same payable-total algebra as Medusa. Native adjustments are already assigned to
  items; this does not invent an order-wide discount redistribution.
- Require each original line's final paid amount and original shipping component to be
  exact minor units, with their sum matching both original order total and capture.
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

## Remaining restrictions — do not claim industry-standard coverage is finished

- Original pending version-1 order, fully shipped enrolled conventional payment,
  inspected units, existing supported test gateways and USD/EUR/SAR/TRY/GBP only.
- No full/partial-refund mixing or edits/pre-existing credit lines. Existing regional
  one-command/payment restriction remains; a regional partial refund can leave a
  remaining balance that this implementation cannot refund with another command.
- Fractional-minor-unit **original component totals** are still rejected. General native
  order-level rounding/apportionment across such components is not implemented. Exact
  whole-component totals may still be split across units using prefix allocation.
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

Overall delivery estimate remains about **60%** pending substantive reassessment and
connected acceptance. No credentials or VPS actions are needed for this local checkpoint.
