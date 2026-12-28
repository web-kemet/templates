# Saudi native order/refund document connection

## Delivered boundary

Native committed captures create immutable accounting evidence for an invoice request. Native succeeded, accounted refunds create credit-note evidence tied to the original capture snapshot. A scheduled local worker projects bounded document sources; the authenticated merchant can inspect them under **Orders → Saudi order documents** in English, Arabic or Turkish.

**These are source records, not issued tax invoices.** This connection alone does not issue, sign, report or clear documents. The separate opt-in [Saudi production issuer](SAUDI-PRODUCTION-ISSUER.md) now consumes these immutable sources and provides production numbering, signing, dispatch/reconciliation and authenticated issued artifacts. `production_issuance_available` reports a validated production issuer configuration with submission enabled and an active, unpaused credential, not authority acceptance. Simulation identities remain isolated and no live payment admission is enabled.

## Data path

1. Migration `Migration20261230010100` installs a deferred native `order_transaction` insertion trigger. Capture evidence is taken when the transaction commits, after the payment collection/capture/summary changes are visible. Incomplete captures wait for the final capture transaction. Invoice identity is `invoice:<order_id>`; credit identity is `credit:<refund_id>`.
2. Evidence includes original native item quantities/prices, tax and discount allocations, shipping, capture transactions, original merchant payment installation/environment pin, and buyer addresses. Payment provider payloads and order metadata are excluded. Sources above 1 MiB are retained as bounded review markers rather than projected documents. This limit bounds retained evidence, not the size of the initial SQL aggregation.
3. `saudi-order-documents` runs once per minute, at most 20 local transactions per run, with statement/lock timeouts and the existing accounting advisory lock. It performs no provider or authority requests. Concurrent workers cannot create duplicate documents. Unexpected worker infrastructure failures roll back and remain eligible for a later run; unsupported evidence is recorded once as `review_required`. The deferred intake trigger is part of the accounting transaction: an intake SQL failure rolls back local accounting rather than acknowledging accounting without its audit source. Existing unknown-outcome payment/refund reconciliation remains necessary; never replay a provider POST to repair this.
4. Invoice sources require one original fully accounted payment/collection and version-one SAR order shipping to Saudi Arabia, correct installation/environment/provider pin, exactly matched captures and order totals, bounded integer quantities, and supported 15% VAT. Other tax categories require review; they are not silently treated as 15%. Largest-remainder attribution preserves exact captured cents across original discounted items and shipping. VAT-exclusive net is a distinct field from the refund ledger's gross paid allocation.
5. Credits require a succeeded native refund, matching negative accounting transaction and confirmed full/partial-refund command effect. Original source digest, original document link, cumulative quantities and original gross/net/tax allocation are checked. Shipping is credited only when included by the original accounted refund command. Unknown, pending and provider-only outcomes are not treated as refunds.
6. Immutable source documents use `test_source_connected`, `awaiting_production_issuer`, or `review_required`. No customer invoice email is emitted. Read APIs expose bounded status/totals only, not addresses, credentials or raw evidence.

## Installation controls

Apply normal backend migrations before enabling the worker. Merchant fiscal read access also requires the existing owner authentication/vault/fiscal settings configuration (`SAUDI_FISCAL_SETTINGS_ENABLED=true`); no new credential collection is introduced.

```dotenv
SAUDI_ORDER_DOCUMENTS_ENABLED=false
# Required when enabled; must match the payment installation.
PAYMENT_INSTALLATION_ID=
# test or production; production reads live-pinned payment evidence only.
SAUDI_ORDER_DOCUMENTS_ENVIRONMENT=production
# Explicit canonical UTC timestamp, e.g. 2026-12-09T00:00:00.000Z
SAUDI_ORDER_DOCUMENTS_START_AT=
```

The migration captures new native SAR accounting evidence independently of the worker flag and email preferences. The flag stops projection, not audit intake. The cutoff selects event insertion time, not historical order creation time. There is **no automatic historical backfill**; do not fabricate a new accounting transaction to import older orders. Test and production evidence are never interchanged. Production mode cannot manufacture live payments when payment admission remains test-only.

Source evidence contains buyer personal data and must be covered by database access controls, encrypted backups and the merchant's applicable retention policy. History cannot be updated, deleted or truncated through ordinary DML. Downgrade refuses a nonempty history. Do not force-drop the audit tables to roll back an installation. The trigger-depth guard prevents ordinary direct intake insertion; it is not a security boundary against a database owner who can change functions/triggers.

## Review and remaining issuer work

Review is fail-closed and immutable; reloading the merchant page does not override evidence or replay a provider refund. A future correction must append an audited decision, not rewrite an original source. No automatic review override is included.

Still required before describing this as Saudi production invoicing: a production issuer consuming these sources with approved seller/buyer/tax-category validation, durable invoice numbering/hash-chain reservations, supported original-credit references, production certificate onboarding/signing and authority transport, unknown-outcome reconciliation, issued customer artifacts and release/authority acceptance. Existing simulation work is not evidence of production acceptance.

## Local verification

- `pnpm --filter @bubbles/backend typecheck`
- `pnpm --filter @bubbles/backend build`
- `pnpm --filter @bubbles/dashboard typecheck`
- `node --test tests/saudi-native-order-documents.test.cjs`
- `node scripts/test-checkout-native-schema.mjs` — disposable PostgreSQL/native application workflow; synthetic provider transports only.
- `node scripts/test-turkish-dashboard-browser.mjs` — actual merchant routes with synthetic admin adapter, not deployed authentication or authority acceptance.

No deployment, staging data mutation, production payment or ZATCA request is part of these checks.
