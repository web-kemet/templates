# Conventional merchant-payment selected shipping — isolated staging

Local acceptance only; not production or provider acceptance. Extends the existing selected-quantity shipping controls and EN/AR/TR dashboard to eligible conventional captured Stripe, iyzico and Moyasar merchant payments. No provider request is made by shipping. NOWPayments remains on its existing accounted admission path.

## Contract

A supported pending version-1 native order needs an original pinned test merchant account, captured unrefunded payment, exact original quote and accounting, and tracked one-to-one line reservations at one shipping point. The existing bounded selected-shipment engine applies (100 integer lines/100 shipments, at most one million units). Unsupported data fails closed. This is not multi-warehouse, carrier purchase, returns or partial refunds.

First shipment atomically enrolls immutable original funding and inventory snapshots; enrollment without its committed shipment is rejected. Candidate and enrolled revision projections agree across enrollment. Remaining units stay reserved. Later commands use the original snapshots, not a replacement payment/account. Payment/capture/transaction, quote, enrollment and inventory-floor tampering is rejected. Exact command replay remains read-only, including after the conventional feature is disabled. New conventional commands require the feature flag; disabling it preserves history.

The installer upgrades recognized existing snapshot/begin/assert function definitions to shared admission/conventional views. Unknown guard definitions or missing active partial-shipping/full-refund protections are rejected before installation. It preserves existing admission shipment history. The installation marker and immutable enrollment records are not ordinary merchant-editable settings. Table-wide native guard locks remain a bounded staging design, not load acceptance.

## Explicit installation

Apply migrations, then install the existing native accounting, dispatch, delivery, partial-dispatch, review and full-refund protections in their documented order. Never reinstall older dispatch definitions over newer guards. In the same isolated Medusa 2.23.2 staging environment, invoke `src/scripts/install-conventional-shipping-staging-guards.ts` through Medusa exec with existing order-operations staging flags and:

- `CONVENTIONAL_SHIPPING_GUARD_INSTALL_CONFIRM=isolated-staging-native-2.23.2`

Enable new commands only with `MERCHANT_CONVENTIONAL_SHIPPING_ENABLED=true` alongside existing partial-dispatch/order-operations flags. Installation itself makes no shipment or provider call. Migration rollback refuses installed guards or enrollment history rather than deleting operational evidence.

## Evidence and limitations

`pnpm test:acceptance:release` local evidence: `.local/acceptance-678ef8a6-d73c-4db2-998d-3a0ec8f2f6b1/report.json`: all ten local gates passed; 85 focused tests. Native fixtures exercise Stripe, Moyasar and iyzico captured checkouts, first selected shipment/residual reservation/second shipment, concurrent replay, stale/over-selection, rollback, enrollment-only rejection, capture eligibility, disabled commands and tamper protection. Full original-account refund tests continue after both split shipments, without restocking. Synthetic provider HTTP only.

Release command exits 2 because deployment acceptance remains BLOCKED/not run. Actual provider, deployed security/recovery/load and customer notification acceptance remain open. Returns, inspected restocking and partial refunds are separate unfinished lifecycle slices. An incompletely shipped order must not be treated as eligible for the existing full-shipped refund contract.
