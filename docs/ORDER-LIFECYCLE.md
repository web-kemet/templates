# Order lifecycle — delivery and bounded selected shipments verified locally; lifecycle still partial

Overall approximately 67%, not production-ready. The request to finish the order lifecycle is **not yet fully satisfied**. Physical delivery confirmation and [selected-item shipments](PARTIAL-FULFILLMENT.md) now have local evidence. [Non-executing review withdrawal/escalation](ORDER-REVIEW-DECISIONS.md) is also locally verified. Returns, partial refunds, conventional-payment partial fulfillment and wider financial exception handling remain open.

## Supported transitions

- Untouched accounted admission order → full manual dispatch: existing guarded single-shipping-point stock/reservation transaction.
- Supported accounted admission order → selected-item shipments with residual reservations → remaining shipment: [bounded partial fulfillment](PARTIAL-FULFILLMENT.md).
- Fully shipped eligible native order → manual delivery confirmation across all shipments: new EN/AR/TR `/[locale]/orders/lifecycle` page, linked from Orders.
- Supported conventional unshipped paid order → full original-account cancellation/refund: existing path.
- Supported conventional fully shipped or delivery-recorded order → full original-account refund, without restocking or undoing physical delivery: existing financial path, now also tested after delivery confirmation.

Delivery is an owner's attestation that the customer received every item, **not carrier tracking or carrier proof**. It sets native fulfillment `delivered_at` and exact native order-line delivered quantities. It does not mark the native order financially completed, change payment accounting, close financial obligations, return items, restock, purchase carrier services or emit native workflow/event-bus/notification effects. Native order status stays pending; the dashboard operational state distinguishes delivered from shipped.

## Admission and safety

Eligible: nondeleted version-1 pending native order; one to 100 live shipments from one shipping point; every line fully fulfilled/shipped and not already delivered/returned/written off; at most 100 lines; fulfillment items exactly match ordered quantities; one fully captured unrefunded native payment; no reserved merchant refund command. Not-yet-fully-shipped orders, multi-point shipments, cancellation, active/completed refund commands, returns and unsupported order versions fail closed.

All writes require original merchant authentication, trusted write origin, throttled fresh password/MFA step-up, strict command projection, explicit full-delivery confirmation, server-issued revision and command identity. POST bodies are capped at 4 KB. No timestamps, quantities, amounts, provider or inventory effects are accepted from HTTP.

PostgreSQL constructs expected native effects under a durable transaction/advisory barrier. The delivery journal is append-only. Deferred guards require every native effect in the same transaction, reject counter/fulfillment/link/item tampering, and prevent truncation. Three concurrent same-command submissions produce one effect; exact replay is read-only; another command is refused. A forced failure at commit rolls back both journal and native effects. A lost acknowledgement must be resolved by reloading, not assuming failure or submitting a replacement operation.

The explicit installer upgrades only the two exact fulfillment/order-counter snapshot comparisons in the existing dispatch guard. Original quote, accounting, reservation and stock protections remain. It rejects unknown guard source rather than applying an approximate patch. It accepts existing dispatch history (covered by native fixtures), but fresh installation refuses existing delivery history. A separate explicit history-preserving upgrade mode supports existing delivery journals; see [partial fulfillment installation](PARTIAL-FULFILLMENT.md). Installation is one-time, not a startup action or automatic migration of merchant effects. Table-wide guards and latest-100 listing are a bounded staging design, not target-load acceptance.

API reads project only order ID/display number/currency/revision/delivery timestamp. They do not expose stored baselines. Journal snapshots contain native historical order/address records, so backup/access/retention protections remain required. HTML uses same-origin referrer policy so no-JavaScript Server Actions retain same-origin validation while external sites receive no customer/order URL referrer.

## Isolated staging installation

Apply normal migrations first. This creates a fail-closed delivery journal, not delivery authority. Keep existing Medusa 2.23.2 checkout/accounting guards; where manual admission dispatch is used, install its guards **before** delivery guards. Do not reinstall dispatch guards afterward.

With the existing isolated-staging owner/vault/origin configuration:

```sh
MERCHANT_ORDER_OPERATIONS_ENABLED=true \
MERCHANT_TEST_CHECKOUT_ENABLED=true \
PAYMENT_CHECKOUT_STAGE=isolated-staging \
ORDER_DELIVERY_GUARD_INSTALL_CONFIRM=isolated-staging-native-2.23.2 \
pnpm --filter @bubbles/backend exec medusa exec ./src/scripts/install-order-delivery-staging-guards.ts
```

Then explicitly set `MERCHANT_ORDER_DELIVERY_ENABLED=true` to expose the transition. Disabling the flag stops new delivery commands without removing recorded native facts/protections. No production installation is authorized or claimed by these local checks.

## Evidence

`.local/acceptance-91481604-7611-4212-be20-3780c2aa7ba0/report.json`: all ten local suites PASS, 83 focused tests, 38 populated Turkish dashboard scenarios. Release command deliberately returns 2: deployment BLOCKED/not run.

- Native Medusa schema: actual guarded admission dispatch → delivery and conventional captured/shipped order → delivery → original-account full refund. Tests cover stale revisions, journal-only forgery, deferred precommit failure, concurrent replay, tampering and unchanged inventory/financial transactions during delivery.
- Production-built real dashboard pages/actions with synthetic authenticated adapter: EN/AR/TR confirmation, wrong-password rejection, stale-tab rejection, UTC delivery status, mobile/RTL/axe and no-JavaScript submission.
- Backend/dashboard/storefront builds and workspace typecheck PASS.

No real customer delivery, deployed HTTP ownership, distributed runtime/load, provider, legal or recovery acceptance is implied.

## Still required to finish the lifecycle

1. Return request, approval/rejection, receipt inspection, disposition and exactly-once single-point restock semantics using native return records; distinguish damaged/non-restockable items.
2. Partial refunds with exact original-currency/tax/shipping allocation, cumulative bounds, original-account evidence, reconciliation and no-resubmit behavior for uncertain outcomes. Existing full-only provider recovery must not be reused as proof of arbitrary partial refunds.
3. Expand partial fulfillment beyond the now-verified accounted admission path to conventional merchant-payment orders; implement remainder cancellation. Keep the existing bounded selected-shipment path and single-point reservations intact.
4. Wider provider/operator exception handling beyond the now-verified review-intake withdrawal/escalation path. Financial commands cannot be cleared by closing a review; unknown outcomes retain their existing original-command reconciliation requirements.
5. Customer-facing return/status journeys and corresponding notification facts/templates with locale/privacy/replay protections.
6. Deployed authenticated, provider sandbox, restart/restore and target-load acceptance.

Selected shipping now also supports explicitly enrolled conventional captured test merchant payments: [installation and evidence](CONVENTIONAL-SHIPPING.md). This does not broaden return or partial-refund authority.

Physical return request/approval/rejection/inspection records are now available behind a separate staging flag: [contract and limitations](PHYSICAL-RETURNS.md). These records do not yet restock or refund; active returns block the incompatible existing full-refund path. Full lifecycle delivery remains incomplete.

Inspected restockable units now have a separate [exactly-once original-point restock action](RETURN-RESTOCKING.md), behind explicit installation and execution flags. Damaged units never increase stock. Return inspection by itself remains non-executing. Partial refunds and customer lifecycle notifications remain unfinished.

Inspected returns now have a [read-only partial-refund preview](PARTIAL-REFUND-PREVIEW.md) with exact integer amounts and original payment binding. It reserves no balance and issues no money. Partial-refund execution/accounting/reconciliation remains unfinished; the old full-refund block is not bypassed.

Executable partial refunds now exist for bounded inspected-unit **Stripe test-mode** conventional orders: [installation, safety contract and acceptance](PARTIAL-REFUND-EXECUTION.md). This supersedes the earlier preview-only limitation for that supported scope, not for iyzico/Moyasar or general tax/discount allocations. Customer lifecycle notification integration and deployment verification remain unfinished.

The [iyzico/Moyasar regional partial-refund extension](REGIONAL-PARTIAL-REFUNDS.md) now adds executable inspected-unit refunds on original pinned test accounts: one command per payment, durable verified receipt required, receipt-less uncertainty stays review without blind retries. All production/provider verification remains separate.
