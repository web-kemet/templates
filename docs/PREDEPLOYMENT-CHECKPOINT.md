# Predeployment source checkpoint — 2026-12-09

This is an evidence appendix, not production approval or a new completion score.
The source archive manifest identifies its exact committed source revision.

## Saudi unsigned XML structural validation follow-up

Unsigned standard/simplified invoice and credit-note preparation is implemented
for a narrow SAR/15% subset, with exact minor-unit totals and a separate basic
five-field UTF-8 QR payload. It is not linked to issuance or the simulation outbox.
The schema-resolution blocker is resolved using real pinned CCTS/XMLDSig schemas,
not removed imports or stubs. Five generated documents pass UBL 2.1 XSD validation;
five malformed controls are rejected. Reference integrity failure-path tests pass
5/5; combined document/client/outbox/fiscal Node regressions pass 14/14. The backend
build passed for the generator; this follow-up changes verification/docs only.
See [scope and repeatable validation](SAUDI-UNSIGNED-DOCUMENT.md).

This is not Saudi business-rule, signature or ZATCA acceptance. Signing, Phase 2
QR, onboarding, authority chain, trusted order/refund wiring, reconciliation and
external acceptance remain unfinished. Full consolidated acceptance was not
rerun; no keys, authority calls, deployment or staging changes were made.

## Durable ZATCA simulation tracking follow-up

An immutable request ledger now pins sandbox snapshot/digest, credential-version
reference, UUID, operation and exact payload before dispatch. One committed attempt
is permitted; concurrent callers, process-loss intent, uncertain outcomes and
result-storage failure do not trigger blind resubmission. Read-only summaries omit
raw XML/credentials. This is not full reconciliation, signing or legal issuance.
See [durable tracking limits/evidence](ZATCA-SIMULATION-OUTBOX.md).

Backend build and combined targeted checks **23/23 passed**, including real local
PostgreSQL concurrency/restart/failure-injection tests. The actual native fiscal
module fixture passed as well; a synthetic authority response leaves the invoice
as a draft. No real authority/provider request, deployment, keys, staging data or
agent-connector change occurred. The full consolidated suite was not rerun for
this slice. Signed XML/Phase 2 QR, onboarding, trusted order/refund adapters, corrected
submissions/reconciliation and external/target acceptance remain unfinished.

## ZATCA simulation transport follow-up

An internal fixed-origin simulation client now handles reporting, clearance and
compliance-validation request projection, bounded response parsing, private error
projection and explicit unconfirmed outcomes without automatic retry. It has no
production endpoint, route, background dispatch or credential-file read. Backend
build and combined synthetic-client/fiscal/private HTTP checks **22/22 passed**.
See [transport contract and remaining integration](ZATCA-SIMULATION-TRANSPORT.md).
This is not XML/signing, an outbox, verified cleared-document validation or an
accepted ZATCA integration. No authority request or deployment/key change occurred.
The entire consolidated suite was not rerun for this transport-only addition.

## Country-led tax setup follow-up

The existing market tax guide now derives VAT/KDV/sales-tax and fiscal requirements
from the selected market's country, with EN/AR/TR guidance. Saudi setup identifies
ZATCA and explicitly distinguishes unavailable legal issuance from tax calculation.
US single country-wide default writes are refused server-side, not merely hidden
in the UI; existing saved/advanced settings are preserved. This does not implement
a US state/local tax setup or complete ZATCA. See
[updated tax setup evidence](MARKET-TAX-SETUP-AUDIT.md#country-profile-follow-up).

Backend build, workspace typechecks, policy/localization/component-rendering
checks and the full disposable native workflow suite passed. No full interactive
browser/provider/target acceptance is claimed for these additions. No deployment,
keys, provider, agent-connector or staging-data changes were made.

## Fiscal foundation follow-up

The existing fiscal module now provides an internal immutable sandbox preparation
ledger: canonical exact SAR allocations, per-installation transactional numbering,
idempotency, one original per order, and capped original-linked credit snapshots.
See [implementation/limits](FISCAL-SANDBOX-LEDGER.md). Existing unnumbered drafts
are preserved. Nothing is exposed as a merchant/customer legal invoice feature.

Backend build passed. Focused fiscal/privacy/source checks: **18/18 passed**
(`.local/fiscal-sandbox-focused-final.log`). The disposable PostgreSQL suite covers
concurrency, rollback after a post-reservation insert failure, restart persistence,
credit caps, immutable history and downgrade refusal. Actual native module
migration, service and ORM checks also passed (`.local/fiscal-sandbox-native.log`).
The whole consolidated suite was not rerun for this fiscal-only addition; its
previous pass is historical, not evidence that fiscal authority acceptance exists.
Both fiscal checks are now included in the consolidated runner for future runs.

This is not XML/signing/QR, authority submission, legal invoice issuance or paid
order/refund wiring. The internal caller remains responsible for trusted original
allocations; even an unpaid order may have a **non-issued preparation** snapshot.
Live payment admission, fiscal completion and external/target acceptance remain
open. No deployment, keys, external provider or staging-data changes occurred.

## Follow-up: native customer contract, one merchant and runtime security

The next local completion slice closes native customer profile/address metadata
reads and writes, including expanded relations and native mutation responses that
return a parent customer. Native workflow ownership checks remain in use; supported
profile/address edits and deletion still work, and private metadata persists.
Native customer creation is closed in favor of the existing identity-bound
registration route. Customer email mutation is explicitly refused.

Native invitations and merchant replacement/deletion are closed independently of
rollout flags. Operator first-account provisioning and the merchant's custom
password-change route remain separate and unchanged; no staff feature was added.

The registered merchant-security module loader now refuses unsafe production
runtime configuration. It requires session fencing/abuse controls, independent
application secrets, canonical HTTPS origins and authenticated service URLs.
Email delivery can remain paused without disabling security. It does not enable
payment movement or validate external connectivity. See
[operator setup](OPERATOR-ENVIRONMENT.md#mandatory-production-runtime-security-admission).

Actual follow-up evidence (private `.local/` logs, not shipped merchant data):

- Consolidated `acceptance-c2ffdaa5-82c4-4523-84c8-9ed11f3a7357`: **passed overall**.
  All existing steps passed, including 150 focused regressions, native schema,
  independent installs, fresh install, preservation upgrade, cold restore, all
  four editor/browser suites, Turkish dashboard, both production frontend builds
  and production customer-auth HTTP. This supersedes the prior failed full run
  as the latest full-run result; it is still local/synthetic acceptance only.
- Production-runtime admission was added after that run began. Subsequent backend
  rebuild and **actual native module initialization** separately passed configured
  production startup and refused disabled protection, placeholder and reused
  secrets before the command body executed. Error logs did not expose the secret
  sentinel (`completion-production-startup.log`). Origins/cache URL were synthetic;
  no Redis/edge/provider availability is established by this check.
- Revised private HTTP/production policy tests: **12/12 passed**. The further
  backend build and native independent-install rerun **passed**, covering the final
  query boundary and HTTP alias checks (`completion-query-boundary-native.log`).
  These supplemental checks are not retroactively counted into the full run.

This is real additional implementation, **not completion of all remaining local
work**. Production/live payment admission and compliant fiscal issuance still
remain unfinished; this security gate must not be confused with those features.
The agent connector remains held. No deployment, keys, provider account, DNS or
staging data were changed. The earlier downloadable archive pins its older commit;
use a new clean-commit export for these changes, never assume that archive updates
when source changes.

## Delivered

- Customer-auth same-origin HTTP admission, bounded request/upstream streams,
  field and MIME validation, private projected session status and reset behavior.
- Private application response headers for authenticated APIs. Framework early
  authentication refusals precede custom middleware: shipped Caddy and CloudPanel
  edge policies supply the missing privacy headers. They are **not deployed or
  syntax-validated on the target**; direct backend exposure is not the supported
  public topology.
- Closed unused native order-ID-capability detail/transfer endpoints. The existing
  owner-checked/redacted customer detail remains the supported storefront route.
  Native-compatible history now enforces customer ownership and a fixed public
  projection, ignoring requested expansion of private metadata/customer fields.
- Independent branded installations with distinct accounts, catalog, credentials,
  keys and persistence; no shared merchant database or staff management added.
- Clean-commit project-only source export with commit/tree manifest, SHA256 digest,
  path/mode safety and exclusion of runtime data, configuration and unrelated art.
  See [source package instructions](SOURCE-PACKAGE.md).

## Actual local verification

Private evidence stays outside the source archive under `.local/`.

- Consolidated run `acceptance-75e9bc75-a133-45ab-ae0f-15529e7e444e`:
  types, backend build, 144 focused tests, disposable native schema, clean install,
  preservation upgrade, cold restore, import/Blog/customer/Turkish browser checks,
  dashboard/storefront production builds and production customer-auth HTTP passed.
  The run **failed overall** because its independent-install fixture incorrectly
  expected custom headers on an early native anonymous 401. That assertion was
  corrected to reflect real middleware ordering; edge coverage is source-only.
- Subsequent backend rebuild passed with the order privacy fix.
- Independent-install native reruns passed, including guest/customer/merchant
  known-ID refusal, usable owned detail/history, private authenticated headers and
  requested field expansion redaction (`predeployment-expanded-fields-native.log`).
- Latest private HTTP unit/source regressions: 5/5 passed. These are not running
  edge-proxy tests. Source-package policy tests: 3/3 passed.
- The preceding consolidated run is not retroactively labelled a clean pass;
  subsequent targeted evidence covers the corrected/added privacy slice.

## Operator handover boundaries

Use FRESH-INSTALLATION.md for an empty installation and the existing upgrade and
restore procedures for a merchant with data. Create the one merchant through the
operator command, then have the merchant change the password. Never reseed an
existing store. Source export is not a data/media/key backup or financial rollback.
Preserve the old application and a restorable private configuration/data/media
snapshot before a reviewed change. Validate the selected proxy configuration on
the actual target before reloading it; preserve unrelated shared-VPS services.

No target, staging data, provider, DNS or key changes were made in this batch.
The agent connector remains on hold. Do not turn on live payments by merely
supplying keys: live admission and applicable fiscal/ZATCA compliant issuance
remain unfinished implementation, not just absent evidence. Real sandbox delivery,
legal review, target HTTPS/worker/storage checks, off-host recovery and the original
VPS CSV download defect remain open. No claim that all pre-key work or sale-ready
handover is complete is made by this checkpoint or by creating its source archive.
