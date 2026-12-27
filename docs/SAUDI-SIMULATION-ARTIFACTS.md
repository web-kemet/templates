# Durable signed simulation artifacts and a simulation-only chain

## Implemented

The native fiscal module exposes internal `reserveSignedSimulationArtifact` and
`readSignedSimulationArtifact` methods. Reservation uses the existing immutable
snapshot, verified identity/enrollment and signed-preview checks, then saves the
exact signed XML. `Migration20261210050032` adds append-only artifact history.
No public API, download route, order hook, background sender or issuance status
change is added.

Reservation input contains an installation namespace, command key, reserved
snapshot ID, credential version, structured document and explicit signing time.
The document **must omit** `uuid`, `invoice_counter` and `previous_invoice_hash`.
The service assigns a random UUID and the next simulation counter/hash link.
Caller-supplied identity/link fields are rejected, not silently overwritten.

One transaction, serialized by installation, performs snapshot/identity checks,
server assignment, signing and immutable insertion. Database triggers independently
serialize and enforce contiguous simulation counters and previous-hash linkage,
active local enrollment and pinned document/snapshot references. Identity and
enrollment row locks serialize artifact insertion against key retirement.

There is one artifact per snapshot, even if a caller chooses a new command key.
The original command is fingerprinted with normalized structured content,
credential version and signing time. A repeated identical command returns the
saved XML byte-for-byte, without generating another signature/key/UUID/counter.
Changed descriptions, dates or other command metadata cannot silently alter a
saved artifact even where the older financial snapshot did not bind those fields.

Failed signing or artifact storage rolls the transaction back: no artifact or
simulation counter is committed. Concurrent successful requests with the same
command yield one saved artifact. New successful artifacts continue the same
installation series across credential-version rotation; key rotation does not
reset it. This is not network delivery tracking and does not change the separate
simulation enrollment/submission no-replay rules.

## Explicitly NOT an authority ICV/PIH chain

This series has a deliberately domain-separated **simulation-only** genesis:

`XbY4AcS6Y3kG20vUniUxioh1Clu6GoocYoo1AeXqOxY=`

It is SHA-256 of the literal
`bubbles:simulation-only-chain-genesis:v1:not-authority`, encoded as digest bytes
in base64. It is not presented as ZATCA's prescribed genesis, an existing EGS
chain head, or evidence of compliant ICV/PIH policy. Do not import, rename or
promote this series into a production series. Authority counter semantics,
applicable genesis/profile, failure/correction rules and the trusted issuance
boundary still require implementation/validation.

All results retain `submission_ready: false`, unverified issuer/merchant/authority
flags and `qr_phase: not_generated`, and carry
`chain_purpose: simulation_only_not_authority_chain`. The fiscal invoice remains
a sandbox draft. This implementation does not prove that an order was paid,
generate Phase 2 QR, stage an outbox request, call an authority, email an invoice
or authorize merchant sales. No authority-ready functionality is inferred from
successful cryptographic/schema tests.

## Historical access and integrity

Reads validate the stored normalized command/document identity, XML checksum,
transformed invoice digest and immutable financial snapshot. They return exact
saved XML, not freshly rendered XML. They are integrity checks, not a new general
XMLDSig verifier or certificate-trust proof. Historical reads and identical-command
replays require no decryption of the retired signing key and remain possible after
identity retirement; new signing with retired credentials is refused.

Ordinary update, deletion, truncation and populated downgrade are blocked.
Database superusers can bypass guards; these checks do not defend against an
administrator rewriting the database schema/history. Fiscal XML/structured data
contain sensitive merchant/buyer information and are **not encrypted by this new
table**. Protect database access, historical retrieval, backup encryption, access
and retention. The vault continues to protect private keys/authority secrets;
they are not copied into artifacts. Any future merchant read/download route must
use the existing owner authentication and must not expose arbitrary namespaces.

## Verification

`pnpm test:saudi-xml-signature` includes disposable PostgreSQL artifact tests:
concurrent exact replay, changed command refusal, new-key duplicate refusal,
server-assigned identity fields, linked consecutive artifacts, rollback after
injected storage failure, restart without re-signing, immutable history,
cross-installation refusal, retirement-safe reads, new-signing refusal for a
retired identity and continuation across credential rotation. Direct SQL skipped
counter/wrong-previous-hash attempts are rejected as well. Native module fixtures
exercise the new methods' missing-reference/invalid-input refusal without network.

Milestone 1 remains open for authority chain/profile validation, Phase 2 QR,
merchant UI, trusted order/refund issuance integration, reconciliation and
Saudi-specific acceptance. This is an internal durable simulation component,
not the completed Saudi invoicing product.

Local evidence: backend build passed; combined artifact/signature/enrollment/
identity/fiscal/document/client/outbox regressions passed **23/23**. The actual
native module migration/service fixture passed. Existing signed structural schema
checks passed for four variants and rejected all eight malformed controls. No
real authority/provider request, credentials, deployment or staging mutation.
The full consolidated acceptance suite was not rerun for this slice.
