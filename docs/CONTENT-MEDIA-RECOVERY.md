# Storefront content and media: bounded save recovery

This is a correction to the existing content editor and image library, not a new
CMS, upload provider or publication system. The agent connector stays on hold.

## Changes

- Content actions authenticate before processing and retain only known native
  content fields, revision and operation. Limits match the native validator:
  20,000 characters per policy, 1,000 for long descriptions/body/help points and
  300 for other content fields. Duplicate, file-valued, oversized and disallowed
  control-character values are rejected before writes. Native semantic validation
  remains authoritative; arbitrary/password fields are not echoed.
- Media actions retain only bounded operation, identity, revision and descriptions.
  Descriptions are required; uploads require one nonempty file of at most 5 MiB.
  Files/base64 and arbitrary fields are never returned as recovery state. Native
  format, pixel, ownership, library-limit and revision checks remain authoritative.
- Conflicts, known invalid/rejected requests and unconfirmed responses have distinct
  outcomes. An unconfirmed response does not imply rollback: the merchant is told
  to check saved content/media in a new tab before retrying. No automatic replay.
- Failed media uploads retain descriptions, intentionally clear the file picker
  and instruct reselection, with JPEG/PNG/WebP, 5 MiB and 20-megapixel guidance.
  Confirmed responses advance the revision; content edit overrides are cleared
  only after confirmed save/publish. Saving still does not publish.
- Localized EN/AR/TR feedback receives keyboard focus and fieldsets disable edits
  while requests are pending. Native forms retain descriptions without JavaScript.
- Content/media read failures provide localized retry panels, not empty-library
  claims. Optional product/media picker failures leave the saved content editor
  available and preserve saved selections. Product choice loading is bounded to
  ten pages/1,000 entries and warns when incomplete; this is not a new scalable
  catalog-search implementation.
- Content/media referrer metadata and response headers are both same-origin,
  permitting native no-JavaScript form posts without weakening authentication or
  origin validation or sending page paths to external sites.

## Local evidence

- Dashboard typecheck and sequential backend/dashboard/storefront production builds.
- Eight focused tests (`pnpm test:content-media-save`) exercise actual transpiled
  action/state modules with synthetic auth/admin/Next effects, native schema parity,
  bounded/no-secret retention, conflict/unconfirmed/confirmed outcomes and revision
  advancement. Compiled native route tests use synthetic store/locking/file services,
  not PostgreSQL: content draft/publish separation, stale-write refusal and metadata
  preservation; media identity/revision refusal, real Sharp WebP optimization/EXIF
  removal and uploaded-file cleanup after a failed persistence operation.
- The existing 41-route production dashboard browser fixture passes with added
  EN/AR/TR content/media read retries, optional picker outage, conflict/unconfirmed
  retention, confirmed save/publish, media reselection/update/revision, focused
  feedback, 320/390/1440px and axe checks, plus no-JavaScript media conflict recovery.
  These are actual production routes/components/actions with synthetic native
  transport, not connected provider or deployed acceptance.
- All 32 combined content/media, Blog/product/discount save-action and dependency
  regression tests pass. Test counts are evidence boundaries, not product-completion
  credit. This run does not repeat the separate Blog PostgreSQL suite.

## Remaining gates

No VPS/provider/staging changes, spending or redeployment. Actual target storage,
optimizer/runtime packaging, durability and connected storefront/editor journeys
remain unaccepted. The original deployed CSV download defect remains unroot-caused.
Customer/order/shipping/return/refund screen review, broader security/privacy/HTTP
review and the data-preserving release/rollback plan remain open. F01/F04 and the
63.5/100 planning score are unchanged; this is not whole content/media sign-off.
