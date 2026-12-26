# ZATCA simulation transport — internal, not compliant issuance

The fiscal source now includes `createZatcaSimulationClient` in
`apps/backend/src/lib/fiscal/zatca-simulation-client.ts`. This is a narrow transport
building block, not a merchant-facing submission feature or production release.
There is no new route, background job, credential file, automatic submission or
payment activation. No actual ZATCA request was made during implementation.

## Implemented

- Fixed HTTPS origin and **simulation** environment only. Reporting, clearance and
  compliance validation map to explicit paths; no URL/environment/header override.
- Basic authorization using explicitly supplied simulation CSID token/secret,
  API version V2, JSON content types, language header and clearance header.
  No ambient `.env` read or default merchant credentials. CSIDs are opaque: the
  client cannot infer their environment/account from their text. Future credential
  onboarding must bind the correct merchant, environment and credential version.
- Strict command keys, UUID shape and canonical base64 encodings. Hash must decode
  to 32 bytes; invoice input is limited to 1 MiB. This does **not** validate XML,
  canonicalization, signature, invoice hash correctness or UUID/document binding.
  Those validations remain mandatory before exposing submission functionality.
- Native fetch deadline of 10 seconds, redirects refused, no cookies/cache, response
  stream limited to 2 MiB with cancellation on overflow. No automatic retries.
- HTTP success alone never establishes reported/cleared/validation-passed status.
  Operation-specific authority status and coherent validation arrays are required.
  Clearance additionally requires a bounded canonical returned document. Returned
  XML is **not** signature-verified by this transport.
- Errors/timeouts, malformed responses, inconsistent statuses and unexpected HTTP
  responses produce `unconfirmed`, not inferred rejection or success. Authentication
  refusal and explicit validation rejection are separate. Every result disallows
  automatic retry; raw authority text, credentials and transport exceptions are
  not propagated. Only counts are retained from validation messages.

`cleared_invoice` is an intentionally returned internal document, potentially
containing customer/business data. Never log it or expose the whole result through
an unprotected route. The `cleared` outcome means the response claimed clearance;
it is not independent validation of that document or fiscal compliance.

## Durable tracking follow-up

The [internal simulation outbox](ZATCA-SIMULATION-OUTBOX.md) now implements pinned
request staging and single dispatch with durable intent. It does not generate or
validate legal XML, bind an actual CSID account independently, reconcile unknown
outcomes or enable automatic/public submission. The constraints below still apply
when integrating the low-level transport; it is not independently idempotent.

## Required next integration boundary

Do not wire this low-level method directly to a dashboard form. Before invocation,
a durable submission workflow must pin the payload, UUID/hash, operation,
installation/environment and original credential version, record dispatch intent,
and provide reconciliation for unknown outcomes. Repeated method calls are not
deduplicated by the transport. There is no claim of exactly-once external delivery.
The immutable sandbox snapshot ledger is not that outbox and is not automatically
submitted. Production/core endpoints deliberately do not exist in this client.

XML generation, signing/QR, authority hash-chain handling, certificate onboarding,
trusted paid-order/refund adapters, reconciliation/corrected submissions, merchant UI,
authority validation and qualified fiscal review remain unfinished. Passing the
simulation transport tests does not close any of those obligations.

## Verification and reference boundary

Backend build passed. `pnpm test:zatca-simulation-client` runs the client tests with
synthetic fetch transports only. Fixtures verify request projection, fixed paths,
credential/error privacy, strict input bounds, status contradictions, bounded body
cancellation, maximum-sized input, explicit warnings/rejection and no automatic
retry. The combined client/fiscal/private-HTTP checks passed **22/22**; evidence
is private under `.local/zatca-simulation-*.log`. The client tests are included in
the consolidated acceptance runner; the whole suite was not rerun for this slice.

Contract cross-checks used public integration references, not successful authority
calls or an authority certification: [1](https://github.com/ashique19/zatca/pull/66)
and [2](https://lookpos.com/blog/zatca-api-integration-guide.html).
Current official API/schema requirements and actual simulation-account behavior
must be verified before enabling the eventual workflow. No provider, staging,
DNS, keys, deployment or agent-connector changes occurred.
