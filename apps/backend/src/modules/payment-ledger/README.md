# Payment ownership and webhook inbox — development checkpoint

Registered persistence module; **not a registered payment provider**. Migration
`Migration20261212115533` adds two new tables only. It is generated, not yet applied
in this checkout. Apply with the normal Medusa migration command before using the
ledger; take a backup and review the migration on deployment. No seed or merchant
records are inserted. The down migration destroys these new records: never use it
as a routine financial-data rollback.

## Current invariants in code/schema (not runtime-verified)

- One session/payment/intent identifier per ownership record, first-writer claim.
  Amount is an exact positive minor-unit integer stored as text; account identity
  is a hash of the publishable key, with explicit test/live mode and currency.
- Claim helpers allow an exact repeat; differing data conflicts. They do not
  overwrite existing ownership. A generated deterministic ID and database unique
  indexes arbitrate concurrent inserts rather than in-memory locks.
- Inbox IDs are unique. Normalized event fingerprints permit identical repeats
  and reject an ID reused with different normalized content. Stored rows contain
  only event ID/type/status, ownership ID, fingerprint and processing state.
- Migration adds full-history unique indexes in addition to Medusa's generated
  partial unique indexes, so soft deletion cannot release financial identifiers.
  An explicit foreign key restricts deleting an owner with inbox events. Preserve
  these handwritten constraints when reviewing future generated migrations.
- Tables/helpers currently serve Moyasar only. Future providers must introduce
  explicit provider/account identifier namespacing before sharing this schema.
- There is deliberately no merchant mutation/delete endpoint for these records.
  Internal generated CRUD is not an immutable fiscal ledger; restrict access and
  avoid updates/deletes outside the intended processing service.

## Ingestion route

`POST /integrations/moyasar/webhook` has a 64KB parser limit and is OFF unless
`MOYASAR_WEBHOOK_INBOX_ENABLED=true`. Do **not** enable it at this checkpoint.
There is no worker yet. Inbox acceptance is not payment/order completion.

When enabled by later implementation, it requires an installation-specific
MOYASAR_WEBHOOK_SECRET (minimum 32 characters), compares the body secret token in
constant time, checks event schema/environment and bound owner/payment/amount/
currency/account. It stores an allowlisted pending event, not the raw request.
The provider verification-code handshake is explicitly not implemented (409).
Unknown owners return 409 instead of silently acknowledging/lossily discarding.
The route is not the native Medusa payment hook; the unregistered adapter's native
hook remains unsupported. No secrets are logged or returned by this code.

Authenticated event contents are **not** authoritative payment state. The future
worker must retrieve provider state and verify binding again. Stale/out-of-order
events must not regress state. Stable event IDs/fingerprints alone are not
end-to-end replay-safe processing or concurrency-safe order completion.

## Remaining integration work

Adapter ownership-claim invocation/dependency injection, durable intent-creation
idempotency and orphan recovery, transaction/worker leasing, reconciliation
attempts/backoff/dead-letter controls, monotonic state handling, session and order
workflow coordination, provider handshake, checkout return route/form, merchant
activation and mock/sandbox/security acceptance. Current adapter cannot rely on
this ledger yet and remains unregistered. No worker marks inbox rows processed.

## Deferred checks

Migration up/down on disposable database; preserve existing merchant data;
concurrent claim/event insertion; soft-deletion reuse rejection; ownership foreign
key; exact duplicate versus conflicting event; forged/wrong-mode/wrong-owner/
wrong-amount webhook; oversized or malformed input; disabled endpoint; secret
redaction; orphan/retry/out-of-order recovery; native hook not completing orders.
These runtime/server checks were not run under the deferred testing policy.

## NOWPayments creation reservations (later checkpoint)

The module now also stores `gateway_attempt` via additive migration
`Migration20261214104529` (generated, not applied). Unlike the original Moyasar-only
ownership/event tables, these creation rows explicitly namespace provider/session,
account and remote invoice identity. This does **not** make the original event or
ownership helpers safe for NOWPayments reuse. Creation orchestration lives in
`src/lib/nowpayments-invoices.ts`; no public route or adapter invokes it yet.
Account/config/price/network changes conflict; uncertain attempts require explicit
future reconciliation. Full-history unique constraints must be preserved in future
migration reviews. Both pending migrations must be applied in order before use.

## NOWPayments payment binding and inbox (later checkpoint)

New `gateway_payment_binding` and `gateway_notification` models are separate from
Moyasar's original tables. Generated `Migration20261214105652` adds them, with
full-history financial-key uniqueness and restrictive attempt/binding foreign keys.
It is not applied; all three payment-ledger migrations remain pending locally.
`src/lib/nowpayments-notifications.ts` performs authenticated, first-writer binding
and duplicate-detecting inbox admission. Route `/integrations/nowpayments/ipn` is
default-disabled and returns 202 only after authenticated matched persistence when
enabled by later deployment work. No processing worker or paid-state transition
exists. Identical semantic updates coalesce; settlement-amount changes are distinct.
No proof of exactly-once processing, authoritative settlement or order completion.

## Evidence reconciliation (later checkpoint)

Generated `Migration20261214110212` (not applied) adds bounded retry metadata on
notifications and immutable `gateway_observation` records with full-history unique
keys, restrictive foreign keys and due-pending lookup index. Default-disabled job
fetches current provider state under shared locking. A notification's `verified`
state indicates checked identity/price binding, never successful payment/order.
No payment/order transitions occur. See NOWPayments README for retry policy, fixed
safe error codes, crash/concurrency limits and remaining settlement/recovery work.
