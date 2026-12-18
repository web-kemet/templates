# Confirmed refund / cancellation notices — staging only

The guarded merchant full-refund/cancellation path now has an asynchronous email consumer. It uses the existing installation-selected Medusa Brevo/SendGrid notification providers, with no automatic failover. It does not alter refund execution, inspect a payment provider, or send synchronously inside monetary/accounting transactions.

## Scope and prerequisites

- Only the existing guarded full monetary refund path: Stripe, Moyasar and iyzico merchant commands. A cancellation here means an unshipped paid order canceled **with a confirmed full refund**. Shipped full refunds use refund wording, not cancellation wording.
- Not generic native cancellation events, unpaid cancellations, partial refunds, arbitrary dashboard/admin edits, returns, crypto refunds or chargebacks.
- `ORDER_REFUND_EMAIL_ENABLED=false` by default; production Compose forces false. Requires the existing `ORDER_EMAIL_ENABLED`, provider configuration, isolated-staging payment stage and test-checkout gates.
- `ORDER_REFUND_EMAIL_START_AT` must be a canonical UTC timestamp with milliseconds. It applies to committed refund-effect creation, independently of paid/shipment receipt cutoffs. Choose a controlled rollout cutoff rather than backfilling old operations.
- Account/API key/DNS/provider approval and inbox actions remain deferred until just before test deployment. None were performed for this work.

## Source and durability

Eligibility joins the immutable merchant refund command, remote confirmation, committed accounting effect and native order/refund/transaction/credit/collection/summary rows matching the recorded effect. Pending remote states, unknown monetary outcomes, confirmation without committed local accounting, rolled-back effects and suppressed notifications do not qualify. Recipient, locale and reference come from the protected original order baseline, not an arbitrary new email field.

The journal hashes the database source and rendered message/provider/from settings. Its insert trigger rechecks committed source/hash. A unique order/refund history is committed as `unknown` before network I/O. Only `unknown -> accepted` is permitted; update/reset/delete/truncate protections retain history. Invalid rendering sources are retained as unsent `review` entries.

Medusa notification key: `refund-result-v1:${orderId}`. One result notice combines cancellation and its full refund, avoiding separate competing notices for the same operation. Unknown provider responses, failed native notification persistence, local acknowledgment loss or pre-send crashes are terminal; there is no automatic retry. This trades possible lost notices for duplicate avoidance. It is not an exactly-once or inbox guarantee. Preserve journals with backups and consult provider evidence before manual follow-up.

English/Arabic wording says the payment provider confirmed the refund and the store recorded it. It explicitly does **not** promise that the buyer's bank has posted the funds. Merchant email status shows the result kind and provider acceptance/unknown/review states when this gate is enabled.

## Verification

Local, synthetic only:

- 21 focused tests, including separate staging gate/cutoff, disabled no-I/O behavior, bilingual refund/cancellation wording, escaping, recipient/amount validation, and existing recovery/provider/payment/shipment/native-card regressions.
- Full disposable native Medusa schema suite: confirmed cancellation and shipped full refund notices for Stripe/Moyasar/iyzico; concurrent ticks/replay; future cutoff no-send; forged source-hash rejection; protected journal history; pending/unknown refund no-send; rolled-back local accounting no-send; lost email response and lost local email acknowledgment remain unknown without resend. Native notifications and HTTP transports are synthetic.
- Backend/dashboard builds and workspace typecheck.

No real payments, emails, inbox delivery, production activation or deployment acceptance. Broader cancellation/refund lifecycle coverage and real staging acceptance remain unfinished. Whole-project delivery status: [current checklist](CURRENT-CHECKLIST.md).
