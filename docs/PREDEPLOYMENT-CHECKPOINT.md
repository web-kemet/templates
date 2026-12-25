# Predeployment source checkpoint — 2026-12-09

This is an evidence appendix, not production approval or a new completion score.
The source archive manifest identifies its exact committed source revision.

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
