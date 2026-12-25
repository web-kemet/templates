# Local security review: merchant HTTP boundary slice

This is a bounded defensive review/correction of dashboard HTTP entry points and
its existing authenticated admin transport. It is **not F01 security acceptance**,
a penetration-test certificate or a deployed edge review. Agent-connector code and
features stay on hold. No provider/VPS/staging mutations, redeployment or spending.

## Inspected surface and concrete findings

| Surface | Finding / disposition |
| --- | --- |
| Native merchant login route | A missing or understated Content-Length allowed `request.text()` to accumulate the complete body before enforcing 4 KiB. Replaced with byte-bounded streaming admission and cancellation. Duplicate/unknown form fields and lookalike content types now fail before authentication. |
| Import CSV/XLSX templates, reference/results downloads | Successful upstream bodies were relabelled by requested format without checking their MIME type. Require the expected CSV/XLSX media type before any file bytes are returned. This does not establish the cause of the original VPS download defect. |
| Direct report CSV/XLSX downloads | Job downloads checked supported MIME types, but direct downloads did not match the requested format. Both paths now enforce the expected media type. |
| Catalog CSV export | Existing type and 4 MiB checks retained; shares the private response policy and cleanup on rejected upstream responses. |
| Policy-document upload | Fetch Metadata alone rejected `cross-site` but admitted missing Origin and same-site sibling origins when that header did not say cross-site. Require a valid matching HTTP(S) Origin as well; exact octet-stream admission. Native authenticated extraction remains authoritative. |
| Authenticated admin transport | Generic admin fetch used implicit redirect following, unlike the existing login/bridge/download transports. It now sets `redirect: error`, preventing a redirected read/write or method rewrite. This is not a claim that standard fetch forwards Authorization to foreign origins. |
| Login/download/upload responses | Share private/no-store, no-referrer, nosniff, same-origin resource policy and noindex/nofollow headers, including local refusal/error responses. Explicit cross-site download requests are refused before cookies/upstream work. |

Also read the existing merchant security/session endpoints, cookie/login transport,
locale proxy, customer-auth bridge and backend middleware definitions to orient the
review. These inspections do not close their complete authorization/privacy/replay
contracts; the remaining work below is intentional, not claimed passed.

## Behavior and constraints

- Native login still accepts the existing email/password/MFA/locale fields, invokes
  the existing authentication/MFA flow and issues only its completed session cookie
  before the existing 303 session check. Authentication policy, cookie options,
  origin admission, abuse controls and account bootstrap were not replaced.
- Login stream accumulation stops at 4,096 bytes even with no Content-Length or an
  understated one. Invalid declared lengths, read failures and duplicate fields
  have opaque private errors. A byte limit is not a slow-upload/time/rate limit;
  target request-duration/connection budgets remain separate work.
- Policy uploads pin `MERCHANT_DASHBOARD_ORIGIN` when configured. Without it, the
  fallback compares Origin to the scheme/host from request/forwarded headers and
  rejects ambiguous header lists. That fallback **requires a trusted edge which
  replaces forwarded headers**; it is not protection against an exposed application
  port whose forwarded headers are caller-controlled. Configured public-origin
  pinning and target edge verification remain deployment requirements.
- Existing policy bounds stay 2 MiB upload, 128 KiB extracted-response bytes and
  20,000 extracted characters. No anonymous document parser, arbitrary upstream
  URL, email editing or new merchant/staff permission was added.
- Existing download limits stay 1 MiB for import files, 4 MiB for catalog CSV and
  8 MiB for report files. Fixed backend paths, format/query validation, bearer
  cookies, no-store, deadlines, no redirects and local attachment filenames remain.
  Upstream error/wrong-type bodies are cancelled and never echoed as downloads.
- MIME checks do not prove document integrity or make a compromised backend
  trustworthy. The native generators/parsers retain their own format, archive,
  formula, ownership and size safeguards; they were not replaced by this helper.
- Normal dashboard links and direct/bookmarked authenticated downloads remain
  usable. Requests explicitly marked cross-site are refused; an external-site link
  directly to a private download is not the supported flow—open the dashboard first.
  Fetch Metadata and resource-policy headers supplement, not replace, authorization.
- Merchant login's existing host-based Origin check and preview cookie policy were
  left unchanged. Embedded-preview cookie debugging remains parked. The remaining
  full public-origin/forwarded-header trust review must not be mistaken for done.

## Verification boundaries

- Eleven focused tests run actual transpiled HTTP helper/route/admin modules with
  synthetic cookie/auth/Next effects. They cover absent/lying/invalid lengths,
  cancellation before draining, UTF-8 byte limits, duplicate login fields, allowed
  native-login cookie/redirect shape, policy origin/no-body-work refusal, download
  MIME/size/auth/query refusals, opaque private errors and byte preservation across
  CSV/XLSX/template/reference/results/direct/job variants. A disposable local HTTP
  server plus real fetch demonstrates that the actual admin transport does not
  visit a redirect destination. No real credentials or external network involved.
- The expanded full production dashboard browser fixture exercises actual Next
  HTTP routes with a synthetic native upstream: CSV/template/XLSX byte preservation,
  wrong-MIME/cross-site/anonymous refusal, private headers, actual same-origin browser
  policy upload, missing/foreign Origin refusal and bounded/duplicate login errors.
  Its XLSX sentinel bytes are transport fixtures, not proof of spreadsheet parsing.
- Existing import/merchant-UX fixtures were updated to copy the shared production
  dependency, supply real generated template MIME headers and use Origin for
  intended policy requests; they do not bypass the new checks.
- Existing cookie, login/MFA, native order/refund and customer/content/product/Blog/
  discount/dependency regressions are retained. Those previously scoped tests do
  not turn this slice into complete backend ownership/provider acceptance.

## Closeout

Verified locally on 2026-12-09:

- Dashboard typecheck: PASS.
- Sequential root production build: PASS, all three applications.
- Focused HTTP isolation: 11/11 PASS; final combined regression selection: 72/72
  PASS (includes those eleven; not additive).
- Full production dashboard browser fixture: PASS, including new HTTP assertions.
- Merchant UX/policy/template browser fixture: PASS.
- Bulk-import/report/catalog-export browser fixture: PASS.
- Script syntax and `git diff --check`: PASS.

The UX fixture had a stale direct-child preview-button selector after the existing
pending-fieldset change; corrected to target the actual fieldset. The import fixture
now copies the existing product-editor dependency and uses its current action
signature. These are fixture compatibility repairs, not expanded product scope.
An interim combined test invocation overlapped the backend build's deletion of
compiled modules; the final 72/72 result was rerun after all builds completed.
No deployed/provider, full connected lifecycle or penetration-test acceptance is
claimed. No migration, staging change or agent-connector work occurred.

## Remaining local security work — F01 stays open

1. Trace backend single-merchant admission/session fences and customer ownership
   across native and custom routes, including account recovery/change-password,
   revocation and disabled/expired/error cases. No staff/invite/email-change scope.
2. Finish public-origin/proxy/header/cookie/cache boundaries across both storefront
   and dashboard; cover supported deployment and preview configurations without
   bypassing authentication or resuming parked embedded-cookie debugging.
3. Review upload/media/static/private-download access, export privacy and retention,
   webhook admission/replay and secret/log redaction end to end, not only these BFFs.
4. Review timeout/rate/size/process/resource budgets and failure isolation, then
   record fixes, residual risks and exact target-dependent verification gates.
5. Prepare the data-preserving release/rollback candidate and operator/merchant
   checks only after locally established issues are addressed. Actual Docker/
   HTTPS/media/Redis/worker/restore/load/provider checks remain separate authorized
   target work. No arbitrary paid-history upgrade or production admission is implied.

F01/F04, the 63.5/100 planning score and the original VPS CSV defect are unchanged.

## Subsequent implementation and native acceptance checkpoint

Implemented on 2026-12-09 (local only; no target/provider changes):

- Native merchant sign-in now uses the complete configured public Origin, not
  host-only comparison. A caller cannot override a configured pin with forwarded
  headers; scheme/port mismatches and ambiguous unpinned proxy headers fail before
  authentication. Existing cookie/MFA/native authentication behavior is unchanged.
- All four account-recovery/verification actions use the shared bounded reader,
  exact JSON media-type admission and private response policy. Invalid declared
  lengths cancel input; inherited object properties cannot select an upstream
  action. Fixed paths, credential sources, no-redirect transport and clearing the
  merchant cookie only after successful reset remain covered.
- Session-check redirects and backend outages use the same private headers.
- Fifteen actual-module HTTP tests pass; the final authentication/registration/
  password/session/email-monitoring selection passes **42/42**, including those
  fifteen (not additive). The full production dashboard browser fixture passes,
  including actual sign-in/recovery route refusals and successful reset cookie
  removal, with synthetic native HTTP/auth transport.
- Full workspace typecheck passes (4 tasks); production builds pass (3 apps).
- The full disposable native-schema lifecycle passes: actual native accounting,
  customer-ID ownership (including matching email), registration/recovery/password
  changes and durable revocation, import/report jobs, shipping/returns/restock/
  refunds and crash/duplicate/uncertain-effect safeguards. Gateway/email HTTP is
  synthetic; this is not external-provider or deployed acceptance.
- Fresh checkout-package installation and the supported payment-off preservation
  upgrade pass. Cold PostgreSQL/media/private-config backup, corruption refusal,
  independent same-binary restored copy, migration rerun, upgrade and restart pass.
  This is not arbitrary paid-history upgrade, target Docker or off-host recovery.
- The first native lifecycle attempts stopped at a crash-worker startup failure.
  Captured worker diagnostics established that pnpm's shell launcher resolved
  relative to the disposable symlinked node_modules directory. Both subprocess
  sites now invoke Node with the package-resolved CLI entry point. The complete
  native rerun passes, including real process-death/rollback and reconnect probes;
  failed attempts were not counted as acceptance.

Evidence is in ignored `.local/auth-boundary-{tests-final,regressions-complete,browser}.log`
and `.local/sale-readiness-{types,build,native-final,install,upgrade,restore}.log`.
The earlier remaining-work list is not closed wholesale by these checks. F01/F04,
real target/provider acceptance, legal/fiscal scope and the VPS download defect
remain open. No agent-connector work, staging mutations, deployment or spend.
