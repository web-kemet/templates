# Fiscal sandbox preparation — NOT compliant e-invoicing

The existing draft model now has an internal sandbox reservation service:
`reserveSandboxSnapshot`. It provides immutable normalized snapshots, exact
SAR minor-unit totals, transactional per-installation preparation numbering,
command-key idempotency and original-invoice-linked credit allocation limits.
No public/customer/admin issuance route is exposed.

Existing unnumbered scaffold drafts are preserved by the additive migration;
they are not certified, sealed, renumbered or converted. New numbered snapshots
are always `sandbox` / `draft` / `sandbox_preparation_not_issued`. Database guards
refuse their update, soft/hard deletion, status promotion and table truncation.
Normal downgrade refuses to remove numbered history. These guards do not defend
against a database superuser changing schema or disabling triggers.

This is **preparation**, not issuance: the internal caller is trusted to supply
reviewed original paid allocations and the installation namespace. The service
does not validate order/payment settlement, merchant identity, VAT applicability
or eligibility. There is no automatic order/refund hook or legal invoice download.
Buyer/address text is a preparation snapshot, not a complete Saudi address schema.
Preparation numbers are NOT official invoice numbers, authority ICV values or a
ZATCA invoice hash chain. The integrity digest is not a signature or certificate.

Still missing: comprehensive Saudi business-rule/tax-category validation, authority-validated signed fiscal
XML, Phase 2 QR, sequential authority-chain handling, certificate onboarding,
accepted reporting/clearance orchestration, reconciliation/corrected submissions, debit notes, order/refund
wiring and accepted jurisdictional review/ZATCA sandbox evidence. Production fiscal
issuance remains unavailable. Never put signing keys into snapshots or metadata.

See `docs/FISCAL-SANDBOX-LEDGER.md` for limits and actual verification evidence.

An internal simulation-only reporting/clearance/compliance transport is now
implemented separately. It has bounded private response handling and no automatic
retry. A durable internal simulation outbox now pins requests and prevents blind
redispatch after committed intent; reconciliation and issuance integration remain
unfinished. See `docs/ZATCA-SIMULATION-OUTBOX.md` and
`docs/ZATCA-SIMULATION-TRANSPORT.md`; no authority or legal acceptance is claimed.

Unsigned structured Saudi XML preparation and a separate basic five-field QR
payload are implemented for the narrow SAR/15% subset. Five generated fixtures
pass independent UBL 2.1 XSD validation; this is not signed Phase 2 XML or a
compliant Phase 2 QR. See `docs/SAUDI-UNSIGNED-DOCUMENT.md` for the repeatable
check, supported cases, and remaining issuance boundaries.

`prepareSaudiSandboxDocument` now provides an internal read-only preview bound
to an actual immutable reservation's parties, structured addresses, line allocations,
totals, kind and original reference. It rejects cross-namespace/mismatched data and
unbound prepayments; it does not persist/pin the complete XML or authorize submission.
See `docs/SAUDI-SNAPSHOT-PREPARATION.md`.

Simulation signing identities now have internal native service methods for
versioned reservation, verified read and irreversible retirement. CSR generation
and encrypted private-key persistence reuse the installation vault keyring. They
return `identity_state: prepared` with `submission_ready: false`. No invoice
signing is implemented by these methods. See `docs/ZATCA-SIMULATION-IDENTITY.md`.

`enrollSimulationIdentity` now commits one durable dispatch intent per identity
before simulation OTP enrollment. Issued credentials are encrypted, locally
key-bound and explicitly pending trust validation. Unknown outcomes cannot be
blindly replayed. See `docs/ZATCA-SIMULATION-ENROLLMENT.md`.

`prepareSignedSimulationDocument` now builds a snapshot/identity-bound signed
preview using libxml2 C14N 1.1 and standard XMLDSig/XAdES ECDSA/SHA-256. Local
signature verification is not Saudi interoperability or legal issuance. No Phase 2
QR, chain allocation or submission is performed. Every signed result remains
`submission_ready: false`. See `docs/SAUDI-XML-SIGNATURE.md`.

`reserveSignedSimulationArtifact` now persists exact signed XML with server-assigned
UUID/counter/previous-hash links in a separate simulation-only series. Identical
commands return stored XML, including after signing-key retirement; mismatches and
new-key duplicates are refused. This is not the authority ICV/PIH chain and does
not stage or submit invoices. See `docs/SAUDI-SIMULATION-ARTIFACTS.md`.
