# Durable internal ZATCA simulation submission tracking

The fiscal implementation now has an internal staging/dispatch ledger around the
simulation-only client. This is not signed invoice issuance, a merchant-facing
submission feature, a complete retry/reconciliation system or production approval.
No route, scheduled sender, credentials or automatic startup dispatch was added.

## Persist before dispatch

`reserveZatcaSimulationSubmission` pins an immutable request to a numbered sandbox
snapshot in the same installation namespace. It records the snapshot's digest,
explicit credential-version reference, operation, UUID, exact request body and
request fingerprint. Credentials and private signing keys are **not** recorded.
The pinned XML/base64 and any returned cleared document contain potentially
sensitive invoice data: protect the database/backups and do not expose or log raw
rows/results. Encryption/retention policy for eventual real fiscal data still
requires review; only synthetic test data was created during this work.

The method validates transport shape/encoding, not fiscal semantics. It does not
prove XML signature/hash/UUID-to-snapshot correctness, payment settlement, CSID
account/environment eligibility or tax/legal validity. A future trusted order and
signing adapter must establish these facts before calling it. Do not wire it
directly to an untrusted form or treat staged data as authority-ready.

- A command-key replay returns the same submission. Changed payload/account-version
  references under the same key are refused.
- A new key cannot bypass a duplicate snapshot or UUID. Reporting and clearance
  share one phase, while compliance validation has a distinct phase; compliance
  can use a different credential version without becoming legal invoice issuance.
- UUID uniqueness is case-insensitive through a normalized stored identifier.
- Request records are immutable. Database constraints bind them to the original
  sandbox namespace/digest and restrict operation/phase and result shapes.

## One dispatch attempt, no blind retry

`dispatchZatcaSimulationSubmission` locks the request, verifies its fingerprint and
commits a unique `dispatching` attempt **before** resolving credentials or invoking
the fixed-origin simulation transport. Only the winning caller resolves the pinned
credential version and calls transport. Credential rotation does not rewrite the
request or silently choose a current account; the supplied internal resolver must
return that exact merchant/environment/version from secure credential storage.
Opaque CSIDs cannot be independently account-verified by this helper.

The attempt can move once to an explicit terminal transport outcome. Terminal
history cannot be reset, changed or deleted through ordinary DML. Request/attempt
truncation and normal downgrade with history are refused. Privileged schema/trigger
modification remains outside those protections.

If a process stops after dispatch intent, it stays `dispatching`. That state can
mean either in-flight or interrupted; it does **not** prove the authority did not
receive the invoice. Later calls do not resolve credentials or resend. Likewise,
timeouts/authentication failure/unknown results do not grant permission to replay.
If the authority response arrives but recording it fails, the committed intent
remains and the caller receives a reconciliation-required error, not another send.

This is at-most-one **application transport invocation**, not a guarantee of
exactly-once external delivery. There is deliberately no automatic resend, state
reset, manual acceptance override or invented authority lookup endpoint. Read-only
summaries omit payloads, credentials and returned invoice content. Reconciliation
and corrected-submission rules are still unfinished and require the actual
provider/authority contract; blocking ambiguity is not completion of that work.

## Verification scope

The focused disposable-PostgreSQL fixture exercises additive migration rollback,
concurrent same-key staging and dispatch, changed-version/duplicate/cross-namespace
refusal, pinned credential resolution, uncertain network outcomes, missing keys,
injected result-storage failure after a synthetic successful response, committed
intent surviving database restart, immutable history and downgrade refusal.
The native fiscal fixture additionally exercises migration/module coexistence and
single dispatch against synthetic authority responses, with the invoice remaining
`draft`. No actual ZATCA request, merchant data, deployment or key changes occur.

## Still unfinished

Complete XML/signing/QR and authority hash-chain construction, certificate
onboarding and secure fiscal credential storage, trusted paid-order/refund adapter,
corrected submissions and reconciliation, merchant/operator workflow, retention,
real authority validation and legal acceptance. Production endpoints and live
payment admission remain unavailable. The earlier transport and snapshot
boundaries continue to apply.

Backend build passed; combined outbox/transport/fiscal/private HTTP checks passed
**23/23** (`.local/zatca-outbox-tests-final.log`). The actual native fiscal module
fixture also passed (`.local/zatca-outbox-native.log`). The entire consolidated
suite was not rerun; the new outbox test is included in it for future runs.
