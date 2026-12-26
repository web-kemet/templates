# Internal fiscal sandbox snapshot ledger

This implements part of the unfinished fiscal foundation. It is not a legal
invoice feature, ZATCA certification or permission to activate production.

## Implemented boundary

The existing `zatca` module's `reserveSandboxSnapshot(command)` accepts a trusted
internal command with an installation namespace, 32-hex command key, order ID,
kind (`invoice` or `credit_note`), optional original snapshot ID and snapshot.
There is no new HTTP route, merchant control, background sender or provider call.
No production-environment option exists on this reservation method.

Snapshots explicitly say `sandbox_preparation_not_issued`. Currency is restricted
to SAR, values are canonical decimal strings of integer minor units (up to 15
digits) and quantities are positive integers. Supplier VAT-number validation is
format-only, not registration/eligibility validation. Text fields are bounded,
control characters/private-key fields/unknown fields are refused. Up to 100 unique
lines are normalized into deterministic order. Net/tax line sums and gross totals
must agree exactly; no binary-floating-point calculation or current-catalog tax
recalculation occurs.

The method does **not** establish that the referenced order exists, was paid or
matches the supplied amounts. Its future order adapter must obtain original paid
allocations and legal party/tax-category details from trusted sources. An unpaid
native fixture deliberately demonstrates that preparation does not claim payment
or legal issuance. Do not expose this low-level method directly to a customer or
merchant form, or call its output an invoice receipt.

## Persistence and recovery

- The additive migration retains the existing draft table and all old unnumbered
  snapshots. It adds nullable sandbox columns plus a per-installation counter.
- One original numbered sandbox snapshot per order/namespace. A new command key
  cannot manufacture a second original snapshot for the same order.
- A transaction-level installation lock serializes key replay, numbering and
  credit consumption. Sequence advancement and insertion commit together. A failed
  insert rolls the counter back; concurrent identical commands return one record.
- A replay with different content is refused, not treated as a fresh issuance.
  Stored normalized data is checked against its digest before replay/credit use.
- Credit notes reference an original numbered snapshot in the same order and
  namespace. Supplier/buyer identity must match. Combined credits cannot exceed
  original quantity, net or paid tax for any line. At most 1,000 credit snapshots
  per original are supported; additional notes require review, not silent bypass.
- Database triggers prevent numbered snapshot updates, soft/hard deletion,
  acceptance promotion and table truncation. Counters advance by exactly one and
  cannot be deleted/truncated. Normal rollback refuses existing numbered history.
  This is not protection against privileged schema/trigger modification.

Sandbox preparation numbers have a 32-bit positive-integer limit and are **not**
official invoice numbers, fiscal ICVs or authority hash-chain values. The SHA256
integrity digest is not a signature, identity proof or authority acceptance.
Do not promote these snapshots by editing status or environment: production and
submission/authority event history require their own reviewed implementation.

## Verification

`pnpm test:fiscal-sandbox` builds backend source then runs the focused suite on a
new disposable local PostgreSQL cluster; it never reads a merchant `.env`.
Coverage includes additive migration preservation and empty rollback/reinstall,
exact validation/credit limits, concurrent same-key and different-key requests,
competing over-credit requests, cross-order/namespace refusal, injected failure
*after* counter reservation, immutable mutations, downgrade refusal and database
restart with original idempotency/next-number preservation.

`CHECKOUT_FISCAL_SANDBOX_ONLY=true node scripts/test-checkout-native-schema.mjs`
checks the actual native module migration, DI-backed service, ORM retrieval and
immutable update refusal. It requires a current backend build and uses only the
disposable native harness configuration. It is not target Docker, restore,
provider, paid-order adapter, authority SDK or fiscal acceptance.

## Not implemented by this slice

Complete legal XML/tax-category/address schemas, cryptographic signing/QR and
certificate handling; authority numbering/hash chain; onboarding, reporting and
clearance acceptance; uncertain-outcome reconciliation/corrected submissions; debit notes;
automatic order/refund integration; customer invoice delivery; qualified tax/legal
review and ZATCA sandbox validation remain unfinished. Live payment admission is
also unchanged. No keys, deployment, staging data or agent-connector changes occur.

Follow-up: an [internal simulation outbox](ZATCA-SIMULATION-OUTBOX.md) now stages
payloads and commits a unique dispatch intent before network I/O. It does not
turn preparation snapshots into signed or legally issued invoices.
