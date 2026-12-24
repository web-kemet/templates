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

## Anatomy-guide integration into the content editor

The approved hero plus eight remaining guidance assets are integrated in source.
Nine sections group every existing content field with its corresponding illustration:
navigation/visibility, hero, product collection, benefits, product story, slides,
About page, footer and policies/search description. Typed field names/validation,
single-form save/publish and optimistic revision handling are retained. No hidden
conditional tab removes fields from submission. Old placeholder map diagrams are
removed. Top links navigate directly to these nine groups.

Transparent WebP derivatives preserve alpha and total approximately 0.95 MB for all
nine. Inline guides are lazy-loaded and dimensioned; section fields remain readable
without images. Wide layouts put the guide beside fields with section-bounded
sticky positioning; narrow layouts stack it first. The enlarged illustration uses
a native modal dialog, explicit close, Escape and returned trigger focus. Mobile
panning stays inside the dialog rather than stretching the page. Art labels are
English; the UI explicitly explains this in EN/AR/TR and uses localized headings,
alt text and accessible action labels.

This satisfies source integration of the chosen illustrated-guidance approach,
not a real-time storefront preview and not PDF/DOCX support. No VPS deployment,
provisioning reset, credential change or migration is performed by this change.
Dashboard production build and TypeScript passed. Expanded browser result is
recorded after final execution below.

Final integration verification: **PASS** (`scripts/test-merchant-ux-feedback.mjs`).
In EN/AR/TR Chromium: nine guide URLs load real images; every content-default field
is present exactly once; a draft submit retains all content keys and the selected
product/media references. Guides occupy a separate column on wide screens and
precede fields at 320/390/768px. No page overflow at 320/390/768/1440px. Modal close
button receives focus; Escape and explicit close restore trigger focus; enlargement
does not submit the form, and horizontal detail scrolling stays inside mobile modal.
The same bounded regression retains download-route, country, product-limit and TXT
policy-import checks. Upstream/auth remain synthetic; not deployed acceptance.
Two test assumptions were adjusted to the new layout: the hero is no longer the
first jump link, and sticky guides need not share a vertical position with fields
after scrolling. Assertions now target the correct link and verify separate grid
columns rather than a false sticky-position requirement.

Proof captures (private local artifacts): `.local/ui-anatomy/integrated-desktop.png`
and `.local/ui-anatomy/integrated-mobile.png`. These use an isolated component fixture,
not the live staging database. Original artwork remains in design-previews;
optimized page copies total 947,760 bytes. Overall stays about 61% (55–65% range).


## CSV audit increment (source only; no redeployment)

See [CSV template/import/export audit](CSV-IMPORT-EXPORT-AUDIT.md). Fixed hardcoded
template currencies and added EN/AR/TR sample/column guidance. Local build, unit,
browser and disposable native PostgreSQL checks passed. Merchant product-catalog
export remains open; import-results CSV and accounting reports are not equivalent.
Runtime batch execution is product-by-product and can leave earlier drafts on a
later failure; invalid preview rows block confirmation before creation. Staging CSV
failure, automatic tax setup/calculation and PDF/DOCX import remain unresolved.
The user requires outstanding implementation/local checks to be closed before
redeployment; do not propose an intermediate deploy. Overall remains about 61%.


## Product-catalog export increment (source only)

Added a distinct read-only catalog CSV download on Products, with localized
EN/AR/TR explanation, 50-product/200-variant/4-MiB bounds, authenticated private
BFF/backend, UTF-8/formula-safe serialization and explicit import/backup exclusions.
See [catalog report contract](PRODUCT-CATALOG-EXPORT.md). Earlier statements above
that catalog export is missing describe the initial audit and are superseded for
source implementation, not for staging acceptance. Other agreed blockers remain.


## Reviewed market-tax setup increment (source only)

Added a single-country guided workflow with native automatic calculation mode,
reviewed country defaults, saved-zero priority, unknown-rate blanks, advanced rule
protection and EN/AR/TR responsive UI. Native cart calculations now have direct
setup-to-tax regression evidence for discounted items, shipping, inclusive/exclusive
prices and explicit zero; existing paid tax/discount refund regressions rerun.
Reference suggestions are not live/independently verified current rates; merchant
legal applicability review remains mandatory. Multi-country/product/province rules
and real staging acceptance remain open. See [tax audit](MARKET-TAX-SETUP-AUDIT.md).
No redeployment; original staging CSV failure and PDF/DOCX import remain pending.


## Policy-document import increment (source only; supersedes TXT-only limitation)

TXT/PDF/DOCX plain-text extraction now supports editable review and explicit
field-replacement confirmation, while draft save/publish remain separate. Policy
files are not stored publicly or written to disk by extraction. Bounded workers,
archive/payload limits, timeouts and private authenticated BFF/backend are locally
verified. Legacy DOC, protected PDFs and image-only PDFs remain unsupported; OCR
and fidelity-preserving conversion are not provided. EN/AR/TR instructions and
responsive editor/browser regression passed, as did both production builds and
38 focused tests. See [policy import contract](POLICY-DOCUMENT-IMPORT.md).
No deployment or actual merchant document/save/publish acceptance yet. Original
staging CSV failure and the other agreed acceptance blockers remain open. Do not
propose redeployment merely because these source increments passed local checks.

## Connected CSV-template verification (local only)

Added and passed real password-login/cookie/native-backend template download
coverage in the existing shared production browser journey: EN/AR/TR import
pages, four CSV/XLSX template formats, anonymous rejection and a Chromium file
download parsed by the actual importer. The complete disposable native suite
exited 0 with both frontend production builds. No auth/route mocks for these
checks. See CSV-IMPORT-EXPORT-AUDIT.md for precise coverage and evidence.

This narrows the local evidence gap; it does **not** resolve the reported VPS
failure or authorize a redeploy. Source audit also found the decorative footer
image still hardcoded rather than merchant-editable; this remains to address.
Overall completion remains approximately 61%, with no staging data changed.

## Production-facing copy cleanup

Per merchant direction, removed the decorative footer illustration rather than
adding an editor control. Removed demo-photography notices and development/cart
engine wording from storefront components. Replaced the fictional-confirmation
explanation and contact-service implementation detail with plain, accurate
unavailable/empty-state text. Removed the engine-name heading from offers and
simplified EN/AR/TR merchant welcome/login, catalog, save, search and deletion
copy without changing their behavior or hiding limitations.

Payment staging/approval restrictions, unavailable operations, invoice-compliance
warnings and other consequential safety disclosures are intentionally retained.
This is not a claim that all technical wording throughout every screen has been
removed. Storefront and dashboard typechecks passed. No deployment or staging
writes; overall remains approximately 61%.

## Merchant-interface slice: named shipping coverage and accurate guidance

Completed both shipping-country entry paths (new zone and edit coverage) using the
existing localized searchable checkbox picker. Merchants no longer type ISO lists
or consult a code reference; coverage summaries show localized country names.
Editing retains every saved selection, including a country absent from the current
choice list, rather than silently dropping coverage. The existing server action,
revision/confirmation checks and backend country/nonempty validation are unchanged.
No shipping settings or production/staging records were mutated by this increment.

Also replaced customer-directory implementation language with EN/AR/TR operational
instructions and corrected offer guidance that incorrectly claimed scheduling was
unavailable; optional start/end dates already exist. Unsupported usage limits,
minimum spend and product targeting remain disclosed.

Dashboard typecheck PASS. Extended existing actual-Next browser regression PASS:
EN/AR/TR creation/edit forms submit expected country values through a synthetic
server action; search preserves selections, saved out-of-list coverage is retained,
and mobile/RTL has no overflow. Existing content/document/download regressions also
passed. Evidence: `.local/merchant-interface-slice.log`. This is not native backend
shipping mutation or deployed acceptance. No redeployment; overall remains ~61%.

The whole merchant-feedback backlog is not yet closed. Real rendered draft preview
and explicit handling of existing stored development wording remain separate open
implementation work; existing merchant content must never be silently overwritten.


## Rendered draft-preview slice (source complete; deployment pending)

Supersedes the earlier text-only preview limitation and the open local rendered
preview item. The new **Preview current edits** control captures unsaved form values
and uses the real storefront component and stylesheet, not a separate mockup.
Home, Shop, About, Contact and the four policy pages can be inspected at desktop or
mobile widths in English/Arabic, with EN/AR/TR merchant controls. An empty policy
has a clear empty state. Refresh and errors never save/publish; Close/Escape return
to the unchanged form. This is a refreshed visual snapshot, not keystroke-live editing.

Preview is merchant-authenticated, bounded, read-only and kept in page memory.
There are no public draft links, snapshot database or uploaded-document persistence.
The actual renderer skips customer cart reads; an inert sandboxed frame prevents
shopping/link interaction. Existing anatomy guides remain separate explanations.
The dashboard uses the existing server-only installation publishable key for
current catalog/blog reads; matching compose/environment documentation is updated.
Stripe's SDK import is now the established pure entry so merely importing the
shared renderer does not eagerly load Stripe.js on the editor.

Production storefront/dashboard builds and typechecks PASS; two backend validation
tests PASS. The full disposable native suite exited 0, including real merchant
password/cookie auth, actual preview validation and starter-image HTTP serving,
unsaved home/policy rendering, mobile width, Arabic/empty-policy handling,
Escape/focus, anonymous asset/backend rejection, and unchanged draft revision and
published content. Existing connected CSV and customer-return/refund journeys also
passed. Payment/email transport remains synthetic; Blog is not registered in this
native fixture and its existing homepage fallback is exercised, not Blog acceptance.
Evidence: `.local/content-preview-native.log`,
`.local/checkout-native-schema-merchant-selection.log`,
`.local/shared-order-browser.log`. Contract: CONTENT-DRAFT-PREVIEW.md.

No deployment, VPS configuration or staging data changed. This closes the local
rendered content-preview implementation, not all merchant-feedback or production
acceptance. Overall remains approximately 61%.

Final full editor regression also PASS (`node scripts/test-merchant-ux-feedback.mjs`,
exit 0). It now builds/runs the fixture in production mode to cover the RSC client
manifest without development-compiler memory growth. EN/AR/TR exercised actual
shared storefront rendering, unsaved heading/policy text and XSS escaping,
mobile width, empty-policy handling, failed preview/retry, inert sandbox and
Escape/focus with no save action. Existing document/import/download/anatomy/image
selection/responsive and shipping-country coverage also passed. This fixture uses
synthetic session/backend responses; real native authentication evidence is the
separate connected suite above. Log: `.local/content-preview-editor-final.log`.

## Starter-copy cleanup slice (source complete; deployment pending)

Replaced the remaining 12 EN/AR pre-launch/source-default fields with neutral,
production-facing wording. Added localized **Review starter wording** to the actual
content editor for 16 exact known historical defaults, including the original
staging footer/catalog text. Each field shows its old text and suggested replacement;
applying one changes only that unsaved field, focuses it, and leaves save/publish
separate. Manual edits and policy documents are excluded; there is no automatic
stored-content rewrite or apply-all action. Existing stored public/draft values
remain intact until the merchant deliberately edits and saves/publishes them.
This supplies the explicit local review workflow previously outstanding for known
stored development wording; it does not claim to detect arbitrary merchant prose.

Backend build, dashboard/storefront typechecks, four matching/default/native-read
preservation tests and the two preview validation tests PASS. Full production
Next/Chromium EN/AR/TR editor regression PASS, including exact-match suggestions,
manual-edit preservation, focus, no-save/reload and submitted-field preservation;
existing preview/document/image/download/guidance/shipping checks also passed.
Browser upstream/session data is synthetic, not deployed content acceptance. No
VPS or staging writes, migration or redeployment. Overall remains ~61%.
Contract/evidence: CONTENT-STARTER-COPY.md; `.local/content-starter-copy-editor.log`.

## Upstream branding removal (source only)

Removed upstream theme/author branding from the ordinary storefront footer,
replacing it with a neutral EN/AR Licenses link. Public `/licenses.txt` retains the
required attribution, source, license and adaptation notice; distributed legal
notices remain intact. Removed the remaining engine-named merchant status message
in EN/AR/TR while preserving its payment-unavailable meaning. Internal component,
CSS and dependency identifiers are not renamed. Historical exact-match review data
and already stored merchant content are not silently rewritten; known stored old
wording still follows the explicit per-field review/save/publish workflow.

Three focused branding/notice/message checks and dashboard/storefront typechecks
PASS. No deployment/staging writes or real-host link acceptance claimed. Overall
remains ~61%.
