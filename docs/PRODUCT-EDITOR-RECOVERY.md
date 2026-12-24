# Product creation/editing: save recovery and feedback

## Local correction

The existing product editor now uses bounded server-action form state instead of redirecting away and discarding the entered text after every failed save. This is a correction to the existing product journey, not another catalog or checkout implementation.

- English/Arabic titles, descriptions, handle and initial SKU/price are kept in the form on validation/read/rejection failures. Only known bounded text fields are returned; arbitrary fields, passwords and file contents are not echoed or stored in browser persistence.
- Validation feedback links to marked fields and receives focus. Title/description/handle limits, SKU rules and currency precision reuse the existing validation contract. Oversized or duplicate image selections fail before upload.
- Image selections cannot be restored by a browser after submission. The page explicitly asks the merchant to reselect the file; it does not pretend the original file is still attached. The existing native image decoder/optimizer remains authoritative for file content and pixel limits.
- The editor fieldset and submit button are disabled while saving, with a localized pending label. This prevents normal repeated button submissions while pending; it is **not** a new durable idempotency mechanism or a guarantee against independently replayed requests.
- A known API rejection differs from an **unconfirmed** result. An unknown response after dispatch warns that the product may already have been saved and tells the merchant to check saved products/reopen the product before resubmitting. No automatic retry or rollback is performed.
- Success still follows an observed native save and uses the existing confirmed create/update redirect. Failure clears stale success/error query notices without putting entered text in the URL. The next successful retry is tested to clear the inline failure.
- Creation remains a **draft**, with tracked inventory, no backorders and the existing initial variant/price. Text editing preserves Turkish/custom metadata and does not send stock, variant price or publication changes.
- Publish/withdraw retains its separate existing confirmation and translation gate. Existing image, variant, market-readiness and taxonomy controls remain in place; this work does not certify every product as checkout-ready.
- Product create/detail pages now use a **same-origin** referrer policy in metadata and matching response headers. This fixes Chromium's no-JavaScript form posts otherwise sending `Origin: null` under the parent no-referrer policy. URLs are still withheld from other origins. Native authentication, Next origin validation and provider gates are not bypassed or widened.

## Verification boundary

Local results: dashboard production build passes; eight focused save/action tests and nine existing validation/title/setup tests pass. The existing 40-route production browser suite and the added product-editor/lifecycle cases pass, including the no-JavaScript rejected edit. Native transport remains synthetic as detailed below.

The maintained production dashboard browser suite uses actual Next routes, components, styles and save/lifecycle actions with a **synthetic native-admin transport**. Added scenarios cover EN/AR/TR validation and preserved text, image reselection, rejected and unconfirmed creation, reopening an already-saved result, editing, stale-success removal, successful retry, confirmed draft creation, pending controls, publish/withdraw, narrow screens, accessibility and a no-JavaScript rejected edit.

`tests/product-save.test.mjs` transpiles the actual action/validation modules in memory and substitutes only auth/admin/Next side effects. It checks authentication-before-work, bounded returned fields, currency precision, validation without writes, unchanged draft/tracked/no-backorder payload, rejected versus uncertain outcomes without auto-retry, preserved Turkish/custom metadata, exclusion of stock/price/status from text edits, and image-size/duplicate refusal before uploading.

Commands:

```sh
node --test tests/product-save.test.mjs
node --experimental-strip-types --test tests/merchant-validation.test.mjs tests/product-display-title.test.mjs tests/setup-status.test.mjs
NODE_OPTIONS=--max-old-space-size=1536 node scripts/test-turkish-dashboard-browser.mjs
NODE_OPTIONS=--max-old-space-size=1536 pnpm --filter @bubbles/dashboard build
```

The production browser suite takes several minutes; run it as a background process. Its fixture keeps strict TypeScript checking. The older connected merchant journey's submit selectors were narrowed to submit buttons so an optional file input's browser button role cannot make them ambiguous; that connected journey is **not** claimed rerun here.

## Remaining limits

No target/VPS writes, real image-provider request, live credentials or external payment/email action is required for these local checks. They do not replace native connected persistence/authentication, actual media upload/retention, stale multi-tab concurrency or deployment acceptance. A successful image upload can outlive a failed/unconfirmed product save; this change does not silently delete uploaded media. Keep the existing media review/cleanup contract.

The overall planning score remains 63.5/100 (about 64%). This bounded recovery/lifecycle regression slice is not a whole-product UI or functionality sign-off; F04 and the other named acceptance gates remain open.
