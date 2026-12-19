# Selected-item shipments — bounded admission-order implementation

Locally implemented and verified, isolated staging only. Overall ~67%, not production-ready. This is not completion of the entire order lifecycle or general native-order fulfillment coverage.

## What works

The EN/AR/TR Orders page links to `/[locale]/orders/shipments`. A merchant can record selected **whole quantities already handed to the delivery service**, from the original single shipping point. Zero leaves a line unselected. Only selected quantities reduce native stocked/reserved levels; the original live reservation is reduced to the unshipped quantity. Its identity, ownership and metadata are preserved. Shipping the remainder soft-deletes the exhausted reservation, creates another native fulfillment, and brings native fulfilled/shipped counters to the original ordered quantity.

The old full-dispatch path cannot be used after a selected shipment. The operational Orders list distinguishes partially shipped from fully shipped. Review-intake revisions also change after each selected shipment. After all quantities ship, delivery confirmation can attest receipt of **every shipment together**, updating all native fulfillment delivery timestamps and order-line delivery counters. No carrier service, payment provider or money movement is invoked.

Supported source: existing `gateway_admission_accounting` orders and their immutable `gateway_admission_inventory` commitments. The feature does **not** silently enroll conventional merchant-checkout orders outside that admission path.

## Bounds and unsupported cases

- Latest 100 accounted admission orders; at most 100 original lines, 100 shipment commands and 1,000,000 whole units per line.
- One original shipping point and exactly one original 1:1 tracked inventory component per line.
- Only pending, unchanged version-1 native orders, with intact quote/accounting evidence and reservations.
- Bundles/multiple inventory components per line, fractional quantities, untracked lines, foreign/native shipments, legacy full dispatches, returned/edited/delivery-recorded orders and active refund/cancellation review requests fail closed. [Explicit withdrawal](ORDER-REVIEW-DECISIONS.md) retains history and permits freshly revisioned eligible shipping; escalation remains blocking.
- No carrier labels/tracking, shipment edits/cancellation, automatic shipment emails, native workflow/event-bus emission, partial refunds, returns or restocking are implied.
- Delivery is full-order receipt attestation after all shipments, not per-parcel or per-item receipt tracking.

Conventional-payment partial fulfillment, remainder cancellation, returns, partial-refund accounting and wider financial exception handling still require their own implementations. Review-intake withdrawal/escalation now has the separate guarded path linked above. Existing full-refund recovery cannot be used as partial-refund evidence. Admission crypto refunds remain unsupported.

## Safety contract

API: `GET /admin/merchant-partial-dispatches`, `POST /admin/merchant-order-operations/:id/dispatch-items` (16 KB body cap; no queries). Merchant authentication, session fence, trusted write-origin checks, step-up throttling and fresh password/MFA precede execution. Strict parsing accepts only command/revision/explicit confirmation, credentials and unique line-ID/integer-quantity selections; it accepts no warehouse, provider, money, timestamps or effect overrides. Credentials are never saved in shipment history.

Snapshot revisions include native order/line/address/reservation/level data and shipment/review history. A conservative stale revision requires reload, including when shared stock changes for another order. Three concurrent exact same-command submissions create one shipment; replay returns its original native fulfillment. Changed selection under the same command identity is refused. A different command using an old revision is refused.

PostgreSQL constructs all expected native rows, residual reservations, cumulative counters and stock effects. The journal/stock-effect records are append-only. A single local transaction writes journal, fulfillment/address/items/order link, counters, levels and reservations. Deferred guards reject missing, duplicate or changed effects; a forced failure at commit rolls everything back. Raw numerics/timestamps stay inside PostgreSQL. Native quote, payment/capture/order accounting and other merchant content are unchanged. No provider call can be replayed because none is made.

The inventory guard gains only exact planned partial reservation/level exceptions and subtracts recorded selected quantities when calculating the remaining protected-reservation floor. Original full-dispatch exceptions and numeric/floor checks remain. Partial history is not permission for arbitrary reservation changes. Stock mutations must have exactly one journal stock-effect marker per planned level.

Guards use table locks and validate retained partial histories; this bounded staging implementation has **no target-load/distributed/failover acceptance**. Database baselines contain historical native address records: access, retention and backup security remain operational obligations.

## Explicit staging installation / history-preserving delivery upgrade

Apply normal migrations first. They create fail-closed journal tables; flags alone cannot authorize native mutations. Keep the existing Medusa 2.23.2 checkout/quote/accounting guards. Installation order: existing manual-dispatch guards → current multi-shipment delivery guards → partial-dispatch guards. Do not reinstall old manual-dispatch guards afterward.

If delivery guards were already installed, the delivery installer now has an explicit **transactional upgrade** mode. It verifies active delivery guards, replaces the functions without deleting or rewriting journal facts, retains support for older single-fulfillment effects, and triggers validation of retained delivery effects before commit:

```sh
# Existing isolated-staging environment and merchant configuration are required.
ORDER_DELIVERY_GUARD_INSTALL_CONFIRM=isolated-staging-native-2.23.2 \
ORDER_DELIVERY_GUARD_UPGRADE_CONFIRM=preserve-existing-delivery-facts-native-2.23.2 \
pnpm --filter @bubbles/backend exec medusa exec ./src/scripts/install-order-delivery-staging-guards.ts

PARTIAL_DISPATCH_GUARD_INSTALL_CONFIRM=isolated-staging-native-2.23.2 \
pnpm --filter @bubbles/backend exec medusa exec ./src/scripts/install-partial-dispatch-staging-guards.ts
```

Both scripts require `MERCHANT_ORDER_OPERATIONS_ENABLED=true`, `MERCHANT_TEST_CHECKOUT_ENABLED=true`, `PAYMENT_CHECKOUT_STAGE=isolated-staging`. Then explicitly set `MERCHANT_PARTIAL_DISPATCH_ENABLED=true` to expose new commands. The partial installer requires active manual-dispatch and multi-shipment delivery guard definitions and no partial history. It does not touch existing full-dispatch/delivery journal facts. Upgrades are explicit operator actions, not HTTP or startup tasks. No production installation is authorized by these tests.

## Evidence

`.local/acceptance-91481604-7611-4212-be20-3780c2aa7ba0/report.json`: all 10 local suites PASS; 83 focused tests; 38 populated Turkish dashboard scenarios. Release mode returns 2 because deployment acceptance is BLOCKED/not run.

- Native fixture: existing real accounted order → ship one unit → verify live residual reservation and exact stock decrement → ship remaining units → verify a second native fulfillment, exhausted-reservation release and unchanged payment accounting → confirm delivery across both shipments.
- Native rejection: stale revision, over-shipment, foreign line, journal-only forgery, changed same-command selection, duplicate command, mutation of native counters/reservations, and append-only history.
- Forced deferred failure rolls back every native/journal/stock effect; concurrent exact replay produces one shipment.
- Explicit delivery-guard upgrade retains existing delivery journal rows byte-for-byte and keeps earlier native delivery/refund tests passing.
- Production-built real dashboard/proxy/actions with synthetic authenticated adapter: EN/AR/TR selected quantity, wrong-password and stale-tab rejection, second shipment completion, mobile/RTL/axe, and no-JavaScript submission.
- Workspace typecheck and backend/dashboard/storefront production builds PASS.

This is not real login, deployed merchant HTTP, physical delivery, real-provider, restart/restore, legal or production acceptance.

## Conventional captured merchant payments

The same selected-quantity controls can now enroll eligible original captured Stripe, iyzico and Moyasar test merchant payments atomically with their first shipment. Separate explicit installation/flag required; see [conventional shipping](CONVENTIONAL-SHIPPING.md). Native coverage includes two split shipments followed by existing full-refund paths on all three gateways. Returns and partial refunds remain out of scope for this slice.
