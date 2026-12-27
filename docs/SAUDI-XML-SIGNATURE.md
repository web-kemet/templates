# Saudi signed simulation preparation — not authority-ready issuance

## Implemented

`signSaudiSimulationPreparation` generates a bounded XMLDSig/XAdES signed
preparation from the existing strict structured document model, a secp256k1
private key and a locally matching certificate. It does not accept arbitrary XML
for signing. Node's standard crypto signs canonical `SignedInfo` with SHA-256;
the signature uses XMLDSig's 64-byte IEEE-P1363 r||s encoding.

- `libxml2-wasm@0.7.2` provides actual Canonical XML 1.1, not an implementation
  relabeling exclusive C14N or C14N 1.0. The dependency ships its WASM runtime;
  application signing does not shell out to OpenSSL or require a Python sidecar.
- Invoice digest transformation excludes UBL extensions, aggregate signature
  elements and QR document references by namespace URI before C14N 1.1.
  Significant whitespace is preserved. XML/namespace prefixes are not rewritten.
- `SignedInfo` binds the transformed invoice digest and canonical XAdES
  SignedProperties digest. Properties include signing time, the SHA-256 digest
  of certificate DER bytes, issuer DN and decimal certificate serial number.
  Digests are base64 of actual digest bytes, not base64 of hexadecimal text.
- The signature declares C14N 1.1 and ECDSA/SHA-256. It includes its certificate,
  a UBL signature extension/reference and a correctly targeted SignedProperties
  reference. Canonicalization of properties/SignedInfo happens **in their final
  ancestor namespace context**, not as detached strings.
- Local certificate/key/curve/non-CA/validity checks run before signing; signing
  time must be a real UTC calendar time within certificate validity. The
  signature and unchanged invoice digest are self-checked before returning.
- XML parsing is bounded to 1 MiB with no recovery, no DTDs, no external entities
  or arbitrary processing instructions. WASM documents are disposed explicitly.
  Parse errors are private generic failures, not raw XML dumps.

## Snapshot-bound native service

`prepareSignedSimulationDocument` loads a real immutable sandbox reservation,
verified versioned identity, locally bound enrollment certificate and sealed
private key. It requires the configured installation/namespace, active identity,
matching seller VAT/name, a supported standard/simplified mode and matching
snapshot parties/addresses/line allocations/totals/original reference. It refuses
missing enrollment, retired credentials and changed sale data.

The identity is locked through preparation to serialize against retirement.
Neither private key nor credential envelopes are returned. No secret is copied
into settings, metadata, logs or an environment field.

This is a read-only signed preview: no artifact persistence, issuance event,
order/payment mutation, outbox insertion, network request, counter allocation or
hash-chain advancement occurs. `binding.artifact_persisted` remains false.
Dates, descriptions and supplied ICV/PIH remain supplemental preview inputs as
explained in `SAUDI-SNAPSHOT-PREPARATION.md`; full immutable issuance binding is
still required.

## Explicit non-acceptance boundary

Every result returns:

- `submission_ready: false`
- `issuer_trust_verified: false`
- `merchant_identity_verified: false`
- `authority_interoperability_verified: false`
- `qr_phase: not_generated`

A self-signed synthetic certificate can pass the local cryptographic checks.
These flags are intentional: issuer/merchant trust is NOT inferred from an issued
HTTP response or possession of a key. This implementation must not be passed to
reporting/clearance automatically or advertised as ZATCA-compliant issuance.

**XMLDSig/XAdES construction and a valid signature do not prove the exact Saudi
SDK/authority encoding/layout requirements.** Saudi-specific interoperability
(including any expected ECDSA representation, certificate/property profile,
standard-clearance versus simplified-reporting treatment) requires independent
applicable validation. Third-party invoice samples are not authority proof. No
sample-specific hexadecimal-digest quirks or algorithm substitutions are silently
copied to make a fixture appear accepted.

Phase 2 QR, authority chain allocation, complete fiscal/business-rule validation,
trusted paid-order/refund integration, merchant onboarding UI, authority-ready signed-artifact
issuance, submission/reconciliation and external acceptance remain unfinished.
Do not remove these gates merely because local signatures verify.

## Verification

```sh
pnpm test:saudi-xml-signature
# Optional independent structural schema check, using the previously prepared validator:
python scripts/test-saudi-ubl-schema.py --signed
```

Tests verify all four document variants, invoice/property/certificate digests,
C14N namespace/attribute/whitespace behavior and the C14N 1.1 xml:id inheritance
rule, malformed/DTD/processing-instruction/oversized-input refusal, certificate
and time mismatch, private-key non-disclosure and changed-data rejection.
OpenSSL independently verifies each generated signature after a standards-format
conversion from XMLDSig r||s to ASN.1 DER. The converter is test-only; signing uses
Node's established ECDSA implementation.

Disposable PostgreSQL tests exercise the native-service helper with an actual
reserved snapshot and encrypted synthetic enrollment, and verify identity,
party, namespace and retirement refusal. Synthetic keys are written only by
OpenSSL test fixtures to private temporary directories with mode 0600 and removed
in finally blocks. Application signing writes no plaintext key files.

The optional schema check validates four signed preparations against UBL 2.1,
XMLDSig and XAdES 1.3.2 schemas. It rejects eight malformed controls, including
invalid XAdES time, missing QualifyingProperties target and invalid signature
base64. The XAdES reference is pinned/checksummed alongside the other schemas;
no import is stubbed out. This is **not** Saudi business-rule validation,
cryptographic certificate trust or authority acceptance.

Local evidence: backend build passed; combined signature/enrollment/identity/
fiscal/document/client/outbox regressions passed **23/23**. The actual native
module fixture passed, including refusal to sign without enrollment evidence.
Signed UBL/XMLDSig/XAdES structural checks passed for four variants and rejected all
eight malformed controls. Reference-loader tests passed 5/5. Full consolidated
acceptance was not rerun. No real authority calls, deployment, staging changes or
merchant credentials were used. These results do not close Milestone 1.

A separate native method now persists signed simulation artifacts with a
server-assigned UUID and simulation-only counter/hash link. The read-only preview
methods described above are unchanged. See `SAUDI-SIMULATION-ARTIFACTS.md` for
idempotency, retirement-safe history and the explicit non-authority series.
