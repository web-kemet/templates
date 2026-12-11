# Merchant product images

## Delivered

Staff product detail pages now support one-file upload (JPEG/PNG/WebP, maximum 5 MiB; up to 12 images), move up/down, explicit thumbnail selection and confirmed detach. All actions verify the staff session and derive image ownership from the selected product. Media snapshots reject observed stale forms before mutation. This is not an atomic compare-and-set guarantee under concurrent writers.

The native file input uses Next server actions (6 MB request limit) and server-to-server Medusa `/admin/uploads`, then the product image/thumbnail update API. Credentials are never embedded in browser uploads. MIME type and magic bytes are checked; SVG, arbitrary URL entry and other file types are not offered. Full decoder/dimension/decompression checks, malware scanning, immutable audit history and object-storage lifecycle are **not** implemented and need production hardening. A file can remain orphaned if upload succeeds but product attachment fails. Detach intentionally does not delete underlying files, which could be shared.

Local Medusa stores uploads in ignored `apps/backend/static/`. Deployments must provide durable storage/file-provider configuration; ephemeral local disk is not production storage. The same-origin `/media/:file` rewrite forwards only the static-file path to the configured server-side backend origin; browser code never targets localhost. Medusa local static URLs are translated to this path. Non-local HTTPS URLs remain usable. Review CDN/provider origin handling for a production external-storage deployment.

Storefront cards, detail primary image/gallery and cart thumbnails now consume Medusa media, with existing Furni fallback imagery only when no product image exists. Furni card motion/plus interaction and hero geometry are unchanged; the hero/reference/editorial images remain temporary and are not silently substituted with rectangular package photographs. Existing bilingual customer/product descriptive text is unchanged. No organic/pH/product-performance claims were added from packaging text.

## Supplied files

All six original user attachments are preserved in `assets/bubbles-products/` with their supplied filenames. Exact scent mapping only:

- `bubbles-lavander.jpeg` → existing `bubbles-lavender`, attached as thumbnail/gallery image.
- `bubbles-honey.jpeg` → existing `bubbles-honey`, attached as thumbnail/gallery image.
- Aloe vera, strawberry, musk + charcoal and coffee: retained source files; no matching products exist in the current 12-product seed. No unrelated products were renamed or assigned these images, and no price/stock/description was invented for new scents.

For a fresh local database, run `node scripts/import-brand-media.mjs` after seed/account setup. It reads ignored local staff credentials, uses exact handles, skips nonexistent products and preserves existing thumbnails. It is a serial explicit development helper, not an automatic migration or production importer.

## Verification

- Both dashboard and storefront production builds passed; workspace typecheck passed.
- `pnpm test:media` passed in Arabic/English: invalid signature rejected, two uploads, order changes, thumbnail, stale media form rejected, actual image bytes accessible through the same-origin proxy, storefront gallery, confirmed detach, last-image thumbnail reset, six responsive widths and WCAG A/AA axe scans. Test fixtures are removed; uploaded test files remain on local development disk by design.
- Expanded Arabic image section screenshot spot-reviewed at `.local/ui-checks/media-ar.png`.
- Existing `pnpm test:merchant`, `pnpm test:variants` and `pnpm test:ui` passed after these changes. Repeated auth-heavy test suites hit the deliberate per-process login limiter during an initial run; dashboard restart reset only test process state, without weakening the limiter, and the complete regression sequence passed.
- Evidence in ignored `.local/media-*.log`. No payments/orders/compliance or full merchant/design milestone acceptance claimed.

Next: discounts/promotions; four unmatched product definitions still need catalog decisions before their images can be attached correctly.

## Subsequent brand-media continuation

Supplied transparent cutouts now replace honey/lavender primary thumbnails while preserving earlier photos in their galleries. Furniture imagery in storefront content has been replaced by supplied branded media or neutral pending-photo placeholders. See [BRAND-MEDIA.md](BRAND-MEDIA.md).
