# Exactly-once inspected-return restocking — isolated staging

Extends [physical return records](PHYSICAL-RETURNS.md) with a separate, explicitly confirmed stock action. This is not a refund. Native order-return counters remain unchanged; use the return journal for this operational state. A separate [bounded Stripe test-mode partial-refund path](PARTIAL-REFUND-EXECUTION.md) now exists. Broader gateway/allocation support and customer-facing statuses/notifications remain unfinished.

## Scope and installation

Apply migrations including `Migration20261219250100`. Keep existing native shipping/accounting guards installed. Migration creates fail-closed tables and exact-effect guards; it does not enable stock execution. Invoke `src/scripts/install-return-restock-staging-guards.ts` using Medusa exec in isolated Medusa 2.23.2 staging, with existing order-operations staging flags and `RETURN_RESTOCK_INSTALL_CONFIRM=isolated-staging-native-2.23.2`. Installation checks all six active restock triggers and inserts an immutable marker; it makes no stock/payment change. Migration downgrade refuses installed authority or restock history.

Enable `MERCHANT_RETURNS_ENABLED=true` and `MERCHANT_RETURN_RESTOCK_ENABLED=true` alongside existing order-operations flags. POST `/admin/merchant-returns/:id/restock` requires owner authentication, trusted write origin, throttled password/MFA step-up, current server revision, command identity, exact inspection identity and `restock_inspected_restorable_units_original_point` confirmation. Body limit: 4 KB. The dashboard exposes a separate action in EN/AR/TR. No client-supplied quantity, location, inventory item, amount, payment account or stock baseline is accepted.

## Effects and failure handling

Only a committed inspection belonging to this order grants authority. Restockable counts are taken from its immutable classification; damaged units never add stock. Original inventory identity and single shipping point come from the existing selected-shipment effect journal, not mutable product configuration or a browser location selector. Ambiguous/missing mappings, deleted points/levels, inconsistent raw stock/reserved values, unsupported order state and any financial command fail closed.

PostgreSQL computes exact before/after inventory-level rows, grouping multiple lines sharing an inventory item. Only stocked quantity/raw stocked quantity and update timestamp change; reservations, payment/capture/refund records, shipment history and order counters remain unchanged. A unique inspection constraint permits one restock per inspection. Deferred checks require every planned level to have its exact native effect and exactly one effect receipt in the same transaction. Missing effects, altered effects, repeated updates and journal mutation are rejected; forced failure rolls everything back. Exact command replay is read-only, including after the restock execution flag is disabled. A replacement command is not a retry: reload and inspect history after an unknown response.

Global advisory and table barriers coordinate with the existing bounded native operations. This is not throughput/load acceptance. Later legitimate stock operations remain possible; historical before/after snapshots are not a permanent freeze of on-hand quantities. Stock movement reporting/customer status integration is still a separate unfinished task.

## Evidence

`.local/acceptance-dafa881f-81e8-4294-af5e-ee97628048d4/report.json`: all ten local gates PASS, 87 focused tests; release exit 2 is expected because deployed/provider acceptance is BLOCKED/not run.

Native Stripe/Moyasar/iyzico fixtures exercise inspected original-point stock increase, exact replay, stale/replacement command refusal, immutable evidence, missing-effect deferred rejection, crash rollback, damaged-only rejection and disabled-execution replay. Existing captured payment, split-shipping, delivery/refund regressions continue to pass. Native return acceptance is rolled back afterward to preserve independent full-refund fixtures.

The production dashboard synthetic-admin browser suite now includes a populated Turkish returns route with responsive/axe checks and EN/AR/TR request, wrong-password rejection, approval, stale-page rejection, mixed restockable/damaged inspection and separate restock confirmation/history. Synthetic admin/provider HTTP is not deployed authentication, actual provider or real merchant persistence acceptance. Dedicated no-JavaScript return interaction and real-provider/deployment/recovery/load verification remain open.
