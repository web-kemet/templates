# Merchant UX feedback: correction pass 1

Status: source changes only, not deployed and not browser-accepted. Existing VPS
release e370e9a remains running. Do not reset its database, repeat provisioning,
or overwrite private environment settings when deploying later fixes.

## Implemented in this pass

- Underlined merchant content links, visible bordered download/page-heading links,
  focus indicators and clickable summary affordances.
- Countries are searchable localized checkbox choices; countries already assigned
  to a market are disabled and explained. Backend ownership validation remains.
- Optional image at product creation; routes through authenticated server-side
  WebP optimization before the new draft references it. Existing post-create media
  controls remain. A failed subsequent product create can leave an orphan image;
  no automatic garbage collection has been added.
- Removed technical integration inventory from the merchant payment page; operator
  configuration remains documented outside the merchant UI. This does not enable
  payments or change provider activation gates.
- Removed developer-page links from dashboard/storefront; production developer
  component routes return not found.
- Removed fixed development-store banner and seeded-product disclaimer. Cleaned
  development/stack language in backend default content. Existing stored published
  merchant content is NOT silently rewritten.
- Homepage section and navigation choices replace manually typed keys. Navigation
  choices preserve current order; this is not a drag-to-reorder editor. Shop stays
  mandatory. Currency/market backend behavior is unchanged.
- Policies can import bounded UTF-8 .txt files into editable fields, with validation
  and explicit save/publish still required. Text remains escaped/plain text. This
  does NOT support PDF/DOCX attachments or arbitrary HTML.
- Text/policy preview reflects unsaved textarea edits, rather than only saved values.
  This is a partial textual preview, NOT a rendered storefront live preview.
- Benefit labels identify their 'Why shop with us' section. Other generic labels
  need a broader contextual review.
- Storefront text explicitly selectable with visible highlighting; carousel mouse
  capture now excludes text elements. Actual browser behavior still needs testing.

## Open: do not call the feedback fully resolved

1. Staging CSV download failure: real authenticated browser/HTTP reproduction is
   required. Source has dynamic CSV/XLSX endpoints, not static missing files.
   Generator, parser and authorized route-handler tests pass; that does not prove
   deployed Next proxy/auth/HTTP behavior. Need response status/body from staging
   download (without exporting cookies, tokens, or HAR secrets).
2. Full merchant-friendly content editor: visual section map, contextual media
   selection, editable sample merchandising, clear empty/default states, real draft
   storefront preview and full EN/AR/TR content-authoring review remain.
3. Product showcase/sample imagery: audit and replace hardcoded theme-specific
   brand/visual fallbacks with deliberate editable starter content. Do not simply
   remove fallbacks and leave broken/empty carousels. Existing editable content is
   native store metadata; not everything is hardcoded, but coverage is incomplete.
4. Uploaded policy documents: .txt import is implemented, PDF/DOCX needs a defined
   safe document workflow (validation, bounded parsing or public document serving,
   accessibility, replace/delete/reference behavior). Not implemented yet.
5. Taxes: no country-based automatic legal rate assignment added. Rates vary by
   product, jurisdiction, registration and date. Need explicit reviewable tax setup
   guidance/provider integration and authoritative maintained data before proposing
   rates; currency is not tax jurisdiction. Do not silently apply a guessed rate.
6. Broader generic-label and button/link audit; user-facing guidance illustrations
   or a genuine preview, rather than screenshots implying unsupported features.
7. Existing merchant content with development wording needs explicit review/update;
   never overwrite merchant edits with defaults. Third-party license attribution is
   preserved; removal requires satisfying its attribution requirements elsewhere.
8. Browser/mobile/keyboard/RTL acceptance for all changed flows, actual creation
   with optimized images and CSV downloads on the deployed release.

## Checks executed

Backend build passed before final formatting. Backend, dashboard, storefront
TypeScript checks passed. Sixteen bulk-import/image tests passed, including an
additional authorized template route-handler check for CSV/XLSX and Turkish source.
No Docker deployment or VPS writes were performed by this source correction pass.
No full UI/browser acceptance has been run for the new controls.

Overall project delivery estimate stays about 60% (55–65% uncertainty), not a
production readiness score.

## Correction pass 2: content guidance and actual Next download regression

- Added localized visual placement diagrams linking to editor fields. They are
  explicitly guidance, not screenshots or a live rendered storefront preview.
- Added library choices and current-image previews for slide/section images; linked
  the existing upload library without replacing the native file provider.
- Featured products (bounded to three), footer pages and slideshow product links
  are now merchant-readable choices, not typed internal keys/handles.
- Download proxy now distinguishes expired/forbidden/missing/backend-failure states
  instead of converting every upstream server error into permission denied.
- Added a bounded real Next/browser regression for this reported failure: actual
  download handler over HTTP with synthetic authenticated upstream, plus actual
  country/content controls and draft submission in EN/AR/TR. This does not prove
  VPS authentication/downloads or real-provider behavior. See execution outcome
  in the latest session/commit; do not infer acceptance merely from script existence.
- First browser pass succeeded; final expanded pass adds product-picker bounds and
  saved product references. Final result recorded below after execution.

Master overall estimate revised to **about 61% (55–65%; weighted 60.7)**: target-host
staging credit is offset by newly observed merchant-UX gaps. This supersedes the
older ~60% note above. The full visual editor/PDF/DOCX/tax guidance/hardcoded-sample
coverage and actual deployed CSV failure remain open; no VPS rebuild is requested
for this partial source pass.

Final expanded regression: **PASS** via `node scripts/test-merchant-ux-feedback.mjs`.
Actual Next HTTP download BFF handled CSV/XLSX and Turkish variants, anonymous
requests, duplicate parameters and upstream failures. Chromium exercised EN/AR/TR
searchable countries, disabled assigned-country choices, three-product limit,
slideshow product-name selection, content-map anchors, TXT policy import,
media-library choice/current image, submitted draft references and 390px overflow.
Upstream database/auth are synthetic: this is not staging CSV/download acceptance.
The earlier expanded run stopped because its test tried selecting a collapsed slide;
the test now opens the actual details control first (no forced interaction).

Starter-image notices identify bundled images that can now be replaced through
library choices. Existing stored merchant content and defaults are not rewritten.
Browser pass preceded this final notice-only label addition; final dashboard and
storefront type checks passed afterward. Full storefront preview, document upload,
market tax setup and actual VPS acceptance remain open.
