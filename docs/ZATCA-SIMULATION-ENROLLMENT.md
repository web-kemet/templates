# Durable simulation OTP enrollment

## Implemented service

The native fiscal module now provides internal `enrollSimulationIdentity` and
`readSimulationEnrollment` methods. Enrollment sends a saved, verified CSR to the
fixed simulation `/compliance` endpoint with the V2 header and a six-digit OTP.
It does not generate an identity implicitly, enroll against production, activate
checkout or expose a public route. No authority call is made by installation,
startup, reading status, or running the local test fixtures.

The OTP is used only in process memory/request headers. It is not stored in the
database, returned in summaries, or included in errors. The client refuses endpoint
overrides, follows no redirects, omits cookies, uses a ten-second fetch deadline
and bounds JSON responses to 64 KiB. Request IDs are retained losslessly as digit
strings; unsafe numeric JSON IDs are refused. Raw authority messages are not
returned or logged by this implementation.

## Durable state and recovery

`Migration20261210050031` stores exactly one enrollment attempt per versioned
identity. The service locks the active identity, verifies its CSR/key binding,
and commits `dispatching` intent before network dispatch. Concurrent callers or
repeated calls (including a different OTP) return the existing state without a
second dispatch. This is at-most-one application transport invocation, not an
exactly-once authority guarantee.

Terminal outcomes are `issued_pending_validation`, `rejected`,
`authentication_failed` and `unconfirmed`. Transport errors, ambiguous HTTP/body
responses, certificate mismatch, interrupted dispatch and failed result storage
never trigger blind enrollment replay. Result-storage failure leaves committed
intent and raises a private reconciliation-required error. Restart does not
clear that intent. There is intentionally no reset/override/automatic new-identity
fallback. Operator reconciliation/revocation and an explicit corrected-attempt
workflow are still unfinished; do not regenerate identities to work around an
unknown authority outcome.

An issued response is accepted into **pending validation** only after local
certificate/private-key, curve, non-CA and validity checks. Certificate token and
secret are encrypted separately with the existing purpose-separated fiscal vault.
Summaries never return either plaintext or encrypted credential material. All
summaries retain `submission_ready: false`, `issuer_trust_verified: false` and
`merchant_identity_verified: false`.

**An issued HTTP response and local key match do not establish authority trust,
VAT identity, onboarding completion, or legal issuance readiness.** A synthetic
self-signed certificate can satisfy these local checks; the test deliberately
proves the result remains pending. No credential resolver promotes these records
into invoice submission authorization.

## Retirement and history

History and state cannot be rewritten, deleted or truncated through normal SQL.
Normal downgrade refuses to remove populated enrollment history. Identity
retirement atomically erases the enrollment token/secret ciphertexts from the
primary row as well as the private-key ciphertext; public audit state remains.
Restoring retired credentials is refused. This is local erasure, not authority
revocation or erasure from existing backups/copies.

If retirement races an in-flight request, the authority may still have received
it. The result is marked unconfirmed with no credentials saved; operator review
may be necessary. The service uses consistent identity-then-enrollment locking
for intent/finalization/retirement to avoid reversing those locks.

The database-superuser, process compromise, keyring-access and encrypted-backup
limits described in `ZATCA-SIMULATION-IDENTITY.md` continue to apply. There is no
public merchant onboarding UI or permission/step-up route in this slice; those
must not be replaced with direct database access or environment credential copying.

## Verification

```sh
pnpm test:zatca-simulation-enrollment
```

The test uses disposable local PostgreSQL, generated synthetic certificates and
injected HTTP responses only. It checks concurrent single dispatch, durable intent
before the HTTP call, exact endpoint/headers/CSR, encrypted credential storage,
privacy, lossless IDs, response bounds, invalid/mismatched certificates, retirement
races and credential erasure, immutable history, injected result-storage failure,
and restart without redispatch. No actual OTP or merchant credential is required.

## Remaining before Milestone 1 can close

Merchant-facing onboarding/step-up, issuer and merchant binding validation,
authority acceptance, supported reconciliation/correction, authority-validated signed issuance
orchestration, Phase 2 QR/chain, trusted paid-order/refund wiring and
complete Saudi business-rule validation are not implemented by enrollment.
This work must not be described as the whole milestone being finished.

Local evidence: backend build passed; combined enrollment/identity/client/outbox/
fiscal/document regressions passed **20/20**, including real local PostgreSQL
restart and failure injection. The actual native module migration/service/ORM
fixture passed with enrollment-status reads and invalid-OTP refusal before any
network call. Existing five-document UBL XSD checks and five malformed controls
also passed. Full consolidated acceptance was not rerun. No authority/provider
request, actual merchant credential, staging change or deployment occurred.

The separate signed-preview helper now implements C14N 1.1/XMLDSig/XAdES
construction with local signature verification. It does not establish authority
interoperability or activate these enrolled credentials for submission; see
`SAUDI-XML-SIGNATURE.md`.
