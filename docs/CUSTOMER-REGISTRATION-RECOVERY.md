# Interrupted customer registration recovery

Status: implemented and locally verified; not production/abuse-prevention acceptance.
Overall product estimate remains about 50%. This closes part of B02, not the whole
customer lifecycle workstream.

## Customer behavior

Native emailpass identity creation and customer creation are separate steps. If signup
was interrupted after the identity was created, submit **Create an account** again with
the same email/password and names. The storefront attempts native registration; if that
fails, it requires successful native password authentication before continuing. Unknown
credentials and wrong passwords get the same generic failure. There is no passwordless
email-based recovery shortcut here; password reset remains a separate reviewed flow.

The authenticated, customer-bearer-only `/store/customer-registration` endpoint accepts
**first_name and last_name only**. The backend derives email and binding from the native
identity, never from posted customer/email/identity IDs. The successful response contains
only `success: true`, not a token or identity metadata. A fresh normal login is required
before the storefront stores a session, then it verifies `/customers/me` and attempts
cart transfer. Cart-link failure retains its separate warning.

- Identity exists, no completion attempt: complete native customer-account workflow.
- Already bound to a valid native customer: return success, do not create a duplicate
  or overwrite profile names. Handles a lost completion response or final-login failure.
- Merchant/other-actor binding, ambiguous provider identities, missing/deleted/mismatched
  bound customer: reject. No cross-actor credential or account changes.
- Existing same-email customer not bound to this identity: **never attach it** by email.
  Native workflow uniqueness/validation applies; a conflict requires review.

## Uncertain outcomes and operator recovery

Completion requests serialize on the identity using a PostgreSQL advisory transaction
lock. Before starting the native multi-step workflow, the backend persists
`platform_registration_started` in native auth app metadata. A subsequent request first
checks the **current native customer binding**, not stale JWT actor fields. If it is
valid, the request is idempotently successful even with the marker present.

If a workflow attempt/crash leaves the marker but **no customer binding**, further
completion requests fail closed. This is deliberately not an automatic repair of
arbitrary partially written native data. The workflow and metadata writes span separate
transactions; no all-or-nothing guarantee is claimed. Failure even immediately after
reservation can need review. No marker-expiry or cleanup job reopens an uncertain attempt.

Operator procedure: privately inspect the native auth identity/provider binding, workflow
execution/compensation and customer records. Check whether a customer was created, bound,
compensated or soft-deleted. Do not remove the marker, delete identities/customers or
link a same-email customer merely to make retry succeed. There is no automated repair
command/UI; unresolved cases require reviewed native recovery. This endpoint's advisory
lock coordinates its own requests, not arbitrary operator/native customer-creation writes.

No new authentication provider, customer database, registration queue, password log,
public merchant registration or custom token format is added. Existing native customer
registration endpoints are not replaced globally; custom storefront signup now uses the
identity-checked completion route.

## Evidence

- Backend build, whole-repository typecheck and storefront production build passed.
- Focused profile validation and handler rejection tests; 4 KiB backend body cap.
- Existing full disposable native schema suite extended to cover actual pending identity
  completion, concurrent requests, lost-response replay, no profile overwrite, password
  rejection, ambiguous attempt stopping, merchant-bound rejection and no same-email
  account adoption. Native stock/refund assertions remain in the encompassing fixture.
- Actual HTTP authentication/middleware exercised anonymous/merchant rejection and an
  identity-only bearer completing/replaying registration.
- EN/AR **production storefront + actual disposable Medusa backend** browser checks passed:
  pre-created interrupted identity → wrong-password rejection → successful signup retry →
  logout → existing-account signup retry with no profile overwrite/duplicate customer.
- Logs under `.local/registration-{build,native,http,browser,typecheck,storefront-build}.log`.
  No real email/payment traffic, Redis/HTTPS/Docker acceptance or complete cart/purchase
  customer-browser regression is implied.

## Still open

Shared/IP-aware registration/login abuse controls, secure account email/password-change
coverage, saved-address checkout, full purchase/history/returns browser acceptance and
connected target deployment remain separate gates. The existing per-process auth limit
is not production-grade multi-instance protection. VPS modifications remain paused.
