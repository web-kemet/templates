# Moyasar server transport — not an enabled payment adapter

Derived from Moyasar's MIT-licensed official Medusa plugin source at commit
`738e37710c964f262fc3bf8f3c11bf61cf0378c6`:
https://github.com/moyasar/medusa-plugin-moyasar/tree/738e37710c964f262fc3bf8f3c11bf61cf0378c6

Retain LICENSE. The npm package named by upstream returned 404 during this checkpoint; no unpinned package or archived Node SDK was installed. Only the client/types/currency layer was adapted, not the upstream provider service or checkout examples. No dependencies were added. Upstream documentation is a reference, not evidence of this implementation's correctness.

Implemented transport operations: create/retrieve/cancel intent; retrieve/capture/void/refund payment. Fixed HTTPS API origin, Basic auth server-side, redirects rejected, request timeout, bounded streamed response, bounded read retries only, redacted errors, fixed request field allowlist, basic resource/status/identity checks. No raw card creation endpoint. Amount conversion rejects unsupported currencies, unsafe/nonpositive amounts, excess precision and unsupported three-decimal trailing digits instead of silently rounding.

## Not production-ready

This code is not registered in Medusa and has no public API. No outbound provider requests have been made. The current sandbox network allowlist does not permit api.moyasar.com, so provider verification requires a permitted deployment/test environment. No full response schema validation, durable idempotency/event store, concurrency coordination, provider status mapping, payment/session amount binding, webhook authentication/reconciliation, callback route, region activation or storefront form exists yet. Generic transport types are not guarantees that every API response returns every field.

The future adapter must construct callbacks from trusted installation settings, compare returned amounts/currency/IDs with persisted sessions, select only non-sensitive fields for public session data, and never serialize raw responses into browser-visible metadata. Intent client secrets are scoped checkout credentials; keep them out of logs. Full raw payment responses may contain personal data and must remain internal. Payment capture/refund semantics and provider restrictions require sandbox validation. Never retry an uncertain write blindly; reconcile provider state first.

## Deferred test matrix

- Mocked transport: fixed origin/auth, no redirect following, JSON/body field allowlist, timeout, stream size cap, malformed JSON/schema, mismatched resource ID, safe error messages, GET-only retry cap and no mutation retry.
- Amount helpers: SAR precision, BHD/KWD trailing-zero restrictions, unsupported ISO codes, zero/negative/nonfinite and unsafe integer values, exact round trips.
- Provider sandbox: lifecycle endpoints, unknown outcomes and reconciliation, response shapes, currencies, partial refund/capture restrictions, authentication failures and rate limiting.

Workspace compilation/build checks are not substitutes for these tests. All runtime/server tests remain deferred by user policy unless development continuity requires them.
