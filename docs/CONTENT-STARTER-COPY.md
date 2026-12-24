# Production starter wording and existing content

## What changed

The English/Arabic starter content no longer describes a store that is being
prepared, future staff, unpublished contact details or a policy to be added before
launch. The replacement text describes browsing the collection, the cart, contact
page and returns policy without inventing a company history or service promises.
Twelve source-default fields changed. Image references, legal policy bodies,
content structure and publish behavior did not change.

## Existing merchant content is preserved

No migration or database rewrite runs on read, install, upgrade or page load.
Explicitly stored draft/published fields continue to override defaults. Fields
with no stored override use the current source defaults, as before.

The content editor offers **Review starter wording** only when a field exactly
matches one of 16 known old starter strings. These cover the 12 updated fields
plus four older footer/catalog descriptions from the original staging release.
This is not an AI rewrite, broad keyword scan, translation or publish blocker.
Different wording, even a whitespace-only variation, is left alone. Policy fields
are never included, even when their text happens to match an old starter string.

1. Open the content editor and expand Review starter wording, if present.
2. Read the current text and the suggestion beside the named content field/language.
3. Choose Use this wording for a particular field, or leave it unchanged.
4. Focus moves to that editable field. Edit further if needed.
5. Preview current edits to inspect the storefront without saving.
6. Save the draft or publish through the existing separate controls when ready.

Applying a suggestion changes only the unsaved field. Reloading before saving
restores the stored content. A field changed since the suggestion was generated
is not overwritten. English/Arabic suggestions are independent; Turkish dashboard
labels do not create Turkish storefront text. There is no apply-all or automatic
cleanup action.

## Maintenance and verification

`packages/locale/src/content-starter-copy.ts` contains the exact historical mapping
and pure matching helpers; the editor applies only canonical mapped replacements.
The backend's source defaults remain in its existing native module. Tests require
every mapped replacement to match those defaults, avoiding silent drift.

Executed locally:
- Backend production build and dashboard/storefront typechecks: PASS.
- Four matching/default/preservation tests: PASS. Includes native content-record
  reads with stored old/custom draft/public text and no mutation.
- Two existing read-only content-preview validation tests: PASS.
- Full existing production Next/Chromium editor regression: PASS in EN/AR/TR.
  Exact suggestions, manual-edit preservation, field focus, explicit per-field
  application, no-save/reload behavior and submitted values passed alongside the
  existing preview, document, image, download, responsive and shipping checks.

The editor regression uses synthetic authentication/backend records; it is not
VPS or actual merchant-content acceptance. No deployment or staging writes.
Unknown merchant-written content still needs normal merchant review; this workflow
only identifies the known starter strings, and does not certify launch readiness.

Evidence: `.local/content-copy-backend-build.log`,
`.local/content-starter-copy-editor.log`. Reproduce focused tests after the backend
build with `node --experimental-strip-types --test tests/content-starter-copy.test.mjs`
and `node --test tests/content-preview.test.cjs`.
