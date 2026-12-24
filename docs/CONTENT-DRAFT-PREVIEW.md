# Private rendered content preview

## Merchant workflow

1. Edit content normally; saving is not required.
2. Choose **Preview current edits** beside Save/Publish.
3. Select Home, Shop, About us, Contact or one of the four policy pages.
4. Choose English or Arabic content and desktop (1280 px) or mobile (390 px).
5. Inspect the rendered snapshot. Close with Close or Escape to return to the editor.
6. Refresh the preview to include subsequent changes. Save and Publish remain separate.

The Turkish dashboard has Turkish controls. It previews the actual English/Arabic
storefront content; it does not fabricate a Turkish storefront translation.

## Implementation and boundaries

- Uses the actual `FurniStorefront` component and its stylesheet, not a second
  imitation renderer. Optional preview props supply normalized unsaved content and
  current branding. Ordinary storefront requests continue to use published content.
- The server page supplies the action to the client editor so the shared storefront
  client components are registered in the route's production RSC manifest.
- A protected Next server action authenticates the merchant and submits the full
  current form to native authenticated `POST /admin/storefront-content/preview`.
  That backend endpoint validates/normalizes content only: it does not save,
  publish, update revisions, create records or access persistence.
- Server-action input is bounded to 512 KiB of text. Duplicate fields, files,
  unsupported page/language choices and invalid content are rejected. Existing
  Next same-origin server-action protection remains in force.
- The returned component tree remains in the current page's memory. No share link,
  public preview endpoint, snapshot database, temporary upload or new token is created.
- The actual renderer skips reading the customer cart in preview mode. Preview
  page choices exclude account, cart, checkout, payment, article and order routes.
- The result is portaled into an iframe with its own viewport and copied application
  styles. The preview root is `inert`; the iframe sandbox permits same-origin DOM
  access by the merchant page but does not permit forms, scripts, popups or top-level
  navigation. Trusted React code runs in the parent application. Store links and
  shopping interactions are disabled; this is a visual inspection tool, not a test shop.
- The merchant uses the external page/language controls rather than clicking inside
  the preview. Carousels can advance automatically, but manual controls inside the
  inert result cannot be used. Desktop preview scrolls horizontally on narrow screens.
- An empty policy has an explicit empty state rather than a nonexistent page.
  Invalid content or unavailable services produce a failure message without saving.
- Brand settings and published catalog/blog data are current, not unsaved product,
  brand or blog edits. Product prices follow the same Store API renderer; preview
  does not certify tax, payment, stock availability or publishing eligibility.
- Bundled starter images are served by a bounded-path, merchant-authenticated image
  route from the existing storefront asset directory. Uploaded images keep the normal
  media URL behavior. There is no arbitrary file-reading or remote-fetch endpoint.

## Runtime wiring

Dashboard requires the same server-only `MEDUSA_PUBLISHABLE_KEY` already used by the
storefront for public catalog/blog reads. `deploy/compose.yaml` now supplies the
existing installation variable to both applications. Do not create another key or
paste credentials into chat. Local dashboard configuration documents the variable.
Deploy the matching backend validation endpoint with the dashboard, not the dashboard alone.
The Docker workspace already includes storefront source/assets; dashboard preview
intentionally reuses them. This runtime wiring is source only until the agreed
release deployment; no VPS environment or data was changed.

## Verification

Backend build, dashboard/storefront typechecks, both frontend production builds,
two read-only validation tests and the full disposable native/shared-browser suite
passed. Native browser evidence includes real merchant login, actual starter-image
HTTP, unsaved content and unchanged saved/public state. Payment/email HTTP remains
synthetic. Blog is absent from that native fixture; the homepage fallback does not
constitute Blog acceptance. No container/VPS or deployed preview acceptance claimed.

The full existing production editor fixture also passed EN/AR/TR unsaved render,
plain-text/XSS, mobile viewport, empty policy, failure/retry, Escape/focus and no-save
checks, alongside its prior document/download/guidance/shipping checks. It uses
synthetic session/backend data, not native authentication or staging acceptance.
Log: `.local/content-preview-editor-final.log`.

Regression coverage lives in `tests/content-preview.test.cjs` (read-only native validation) and the existing
`scripts/test-shared-order-browser.mjs` connected production browser journey. The
older mutating developer content script is not a staging acceptance command.
