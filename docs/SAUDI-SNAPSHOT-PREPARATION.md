# Snapshot-bound Saudi unsigned preview

`ZatcaModuleService.prepareSaudiSandboxDocument(namespace, documentId, document)` is an internal read-only service. It reads the actual persisted sandbox record through `readSandboxFiscalSnapshot`, revalidates its canonical command digest and sandbox/draft/history invariants, and prepares unsigned XML only when the structured data matches that record.

## Binding

The service requires:

- Namespace-scoped record lookup; valid reserved `zf_` identifier, not an arbitrary invoice number.
- Document ID and invoice/credit kind equal the reserved record.
- Exact seller/buyer name, VAT number, commercial registration and structured address identity.
- Exact line IDs, quantities, allocated net/tax totals, and exact document totals.
- Zero prepayment: old snapshots do not store prepayment allocations, so nonzero values cannot be safely bound.
- Credit original reference equal the reserved original ID, with that original independently checked in the same namespace and order.

The resulting `binding` includes the actual stored digest, order ID and **preparation** number. `submission_ready` stays false. `binding.artifact_persisted` is false and `binding.scope` identifies the checked fields. The method does not persist or pin the XML artifact, UUID, invoice type, descriptions, timestamps, reason, payment method or caller-supplied ICV/PIH. Those supplemental inputs still pass the strict unsigned generator's validation, but the legacy snapshot contains no evidence for them. Repeated previews may differ in these fields. This is not full cryptographic document-to-snapshot proof and cannot authorize outbox submission.

## New structured reservations

`saudiUnsignedSnapshot(document)` validates the narrow structured input and projects it to the existing immutable sandbox snapshot format. Reserve that snapshot using the existing reservation service, then set the preview document ID to the returned reserved ID. For credits, use the original reservation ID as `original_invoice_id` and reserve against the same original/order through the existing credit-cap checks.

Addresses are encoded as a versioned JSON tuple including all supported address components and commercial registration. This is a lossless identity encoding, not a display address. It avoids ambiguous comma-joined values. Existing free-text addresses are not parsed, guessed, migrated or rewritten. They will fail a structured equality check; old snapshots remain intact. This helper does not prove an order was paid or connect to order events.

## Unchanged safety boundaries

No public/admin/customer issuance route, email, download, signing key, authority chain, scheduled task, outbox insert, network request or invoice-status promotion is added. The native module method uses its repository connection rather than accepting caller-supplied snapshot proof. Callers remain trusted internal code; no public route should expose arbitrary namespace/order references.

Signing, Phase 2 QR, complete Saudi business rules, onboarding, trusted paid-order/refund adapters, full immutable document binding, reconciliation and external acceptance remain unfinished. See `SAUDI-UNSIGNED-DOCUMENT.md` for XML structural validation and scope.

## Verified locally

- Backend build passed.
- Combined document/client/outbox/fiscal regression tests passed **14/14**. New database-backed assertions cover exact binding, changed seller/buyer/address/registration/line quantities/totals, missing and cross-namespace references, credit linkage, unchanged stored row, prepayment refusal and legacy-address refusal.
- Actual native module migration/service/ORM fixture passed; the new service prepares a bound unsigned preview, refuses mismatches and leaves invoice/order status unchanged.
- UBL 2.1 structural validation still passes for five generated documents and rejects all five malformed controls.
- No real authority/provider request, credentials, deployment or staging mutation. Full consolidated acceptance was not rerun for this slice.
