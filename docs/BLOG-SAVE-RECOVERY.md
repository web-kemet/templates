# Blog: bounded save recovery and native form access

This follow-up corrects the existing editor and list. It does not add a second Blog,
publication system or preview renderer. The agent connector remains on hold.

## Changes

- Save action retains only known article text fields at their existing native/UI
  limits: 40,000 characters per body, 500 per excerpt, 160 per title/author/slug,
  320 per SEO description, 300 per image description, 2,000 for the cover URL.
  Duplicate, file-valued, oversized and disallowed control-character inputs fail
  before a native write; arbitrary/password fields are not echoed. Multipart CRLF
  line endings are normalized to LF before bounds, matching the native validator.
- Publish preflight links missing slug/titles/bodies and cover-image descriptions.
  Drafts still permit incomplete content. Native validation remains authoritative
  for URLs, uniqueness, publication requirements and revisions.
- A lost/unknown save response is now **unconfirmed**, rather than pretending the
  write certainly failed. Text, old saved baseline and revision remain; an explicit
  link opens the saved article in a separate tab before retrying. No automatic
  retry or rollback is performed.
- Conflicts/invalid/known rejection remain distinct from successful save, publish
  or unpublish. Feedback receives focus; linked marked inputs have stable IDs and
  error links have 44px minimum height.
- Unpublish still sends no unsaved draft to the backend. The form retains bounded
  unsaved edits and dirty-state warning while the saved draft remains the native
  baseline. No change to the native revision/transaction/slug-race guards.
- Optional missing values now render controlled empty inputs rather than switching
  between undefined and strings.
- Blog list errors and empty later pages have retry/first-page links; retry retains
  the bounded current page. An unavailable list does not masquerade as no articles,
  or expose a create button before saved articles can be checked. Loaded records
  have the shared range display. Malformed page input falls back to page one.
- Detail load failure has an explicit retry link; known not-found remains 404.
- Both list/detail pages have matching same-origin referrer metadata and response
  headers. This fixes native no-JavaScript form Origin without sending article URLs
  externally or weakening authentication/origin checks.
- An unconfirmed create redirect now asks the merchant to check the article list
  before creating another draft. It does not claim an unseen creation rolled back.

## Local verification

- Dashboard typecheck and production build pass.
- 26 focused regression checks pass across Blog native/action behavior, product and
  discount save actions, archive/scheduler compatibility. Blog-specific checks
  include actual disposable PostgreSQL migration/transaction/revision/slug-race/
  unpublish tests and actual transpiled dashboard action/state modules with
  synthetic auth/admin/Next effects, including CRLF bounds.
- The existing 41-route production dashboard browser fixture passes with added
  EN/AR/TR Blog conflict/uncertain-save retention, publish requirements/error focus,
  confirmed save/publish/unpublish, retained unsaved text, list retry/first-page,
  320/390/1440px layouts, axe checks and no-JavaScript conflict recovery. It uses
  actual routes/styles/actions with a synthetic native-admin adapter.
- The first attempt to run a second webpack build concurrently with the browser
  fixture build was killed by the workspace memory limit. Sequential verification
  passed; do not run concurrent production builds in this constrained workspace.

```sh
pnpm --filter @bubbles/dashboard typecheck
pnpm --filter @bubbles/dashboard build
node --test tests/blog-cms.test.mjs tests/blog-save.test.mjs
NODE_OPTIONS=--max-old-space-size=1536 node scripts/test-turkish-dashboard-browser.mjs
```

## Not acceptance of everything

No external media fetch/upload, native deployed browser, search-engine delivery,
VPS, provider, inbox or staging mutation was exercised. The editor preview remains
its existing plain-text EN/AR preview; Turkish labels do not invent Turkish article
content. Retention is bounded form recovery, not browser persistence after leaving,
session expiry, crash recovery or unlimited offline storage.

The remaining storefront-content/media and customer/order screen reviews,
whole-application security and staging-candidate plan remain open. F01/F04 and the
canonical score/backlog are not closed by this slice.
