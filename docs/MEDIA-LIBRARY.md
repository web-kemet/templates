# Media library and storage

## What is available

Dashboard `/en/media` and `/ar/media` provide an authenticated public-image library. Upload static JPEG, PNG or WebP, supply alternative text in both languages, then copy the returned URL into branding or storefront-content image fields. Dimensions, stored byte size and descriptions persist in `store.metadata.platform_media`. Existing product images are not automatically imported or changed.

The backend, not just the browser, validates uploads:

- Maximum 5 MiB input, 20 million decoded pixels and 100 library records
- Base64 and decoded image validation; reject SVG, animated images, corrupt data and unsupported formats
- Sharp decodes, applies orientation and re-encodes to WebP without carrying EXIF metadata
- Server-generated UUID filename; original filenames never become storage paths
- Required bounded bilingual alternative text
- Admin authentication, revision conflicts and the shared platform-settings lock
- Failed metadata saves attempt to delete the newly uploaded file; a provider failure during cleanup can still leave an orphan requiring operator cleanup

These files are public. Never upload identity documents, private customer records or secrets. Administrative rate limiting and quotas across all upload APIs remain production-hardening work. Native Medusa product upload APIs remain separate and do not automatically inherit this library's validation pipeline.

Description edits affect the library record only. Content placements hold their own saved alternative text; editing a library description does not silently republish a content draft.

## Reuse and deletion safety

Library uploads are immutable files. The UI allows changing descriptions, not replacing/deleting files. This prevents the library UI from deleting an image used by branding, products or published content. There is no complete reverse-reference index or garbage collector yet. The native Medusa admin upload-delete API and object-storage console can still delete objects; trusted operators must not use them on referenced files.

Local file-provider URLs are exposed as same-origin `/media/<file>` paths. Both Next apps proxy these to backend `/static/<file>` so the browser never needs a sandbox/local backend host. S3 URLs stay public HTTPS URLs.

## Storage configuration

### Local development

`MEDIA_STORAGE=local` (or unset in development) preserves Medusa's existing local provider. Files are in backend `static/` relative to the working directory; these are ignored by Git and excluded from the ZIP. Restarting the development process keeps files as long as the workspace disk remains.

This is not durable production storage. Backend production startup explicitly requires `MEDIA_STORAGE=s3` rather than silently using an ephemeral application filesystem.

### S3-compatible production storage

The installed Medusa S3 file provider is activated with deployment environment variables:

```dotenv
MEDIA_STORAGE=s3
S3_FILE_URL=https://your-public-media-domain.example
S3_BUCKET=your-bucket
S3_REGION=your-region
S3_ACCESS_KEY_ID=
S3_SECRET_ACCESS_KEY=
# Optional for an S3-compatible service:
S3_ENDPOINT=
S3_FORCE_PATH_STYLE=false
```

Use real values in deployment secrets, never Git or merchant/public content settings. `S3_FILE_URL` must be public HTTPS with no embedded credentials. S3 configuration is startup-validated for required values. The provider omits object ACL headers (`acl: false`), so configure read delivery through your bucket policy/CDN and least-privilege write credentials separately. Public images must actually be readable through the configured media domain; merely saving credentials does not prove readiness.

**Real-bucket integration is not verified in this workspace.** Before a merchant launch: upload, retrieve through the public URL, decode the image, restart the backend, retrieve again and verify bucket policy/CDN, CORS as needed, credentials scope and failure behavior. Do not claim storage is production-ready until that check passes.

Changing provider does not migrate old files or rewrite existing URLs. Inventory current URLs, copy old assets, verify them and preserve old delivery paths or explicitly migrate references with backups. Do not switch storage on a live client without that process.

## Backup and restore

Back up the database plus uploaded objects at a consistent operational checkpoint. The database holds library records and brand/draft/published references; object storage holds bytes. Enable bucket versioning/backups according to retention requirements. Preserve environment secrets separately in the deployment secret manager.

For development restoration, restore backend `static/` alongside the database and confirm same-origin `/media/` delivery. For S3, restore objects and database references together and test public delivery. A database backup alone cannot restore images. The source ZIP includes neither runtime uploads nor the merchant database.

## Hero/showcase configuration

Dashboard Content now contains six ordered slide slots and a 1–6 slide-count selector. The first N slots are used. Each slot has names, showcase image URL, hero product-image URL, photographic background URL and alternative text in both languages. Backgrounds are decorative. Paste library URLs or HTTPS image URLs; unsafe URL schemes and missing descriptions are rejected. Save draft is private; Publish updates the storefront.

Defaults retain the approved six-product bubbles photographs, hero cutouts, 3.5-second autoplay and parallax. Reduced motion, keyboard/swipe and still/no-JavaScript presentation remain. Showcase links can now target an exact published product handle; empty targets keep the original name search. Featured handles and publication validation are documented in `STOREFRONT-CONTENT.md`.

## Verification

`pnpm test:media-library` uses a local development database and creates temporary files/records, then restores the original library and deletes only the test uploads through native admin APIs. Never run this on production. English/Arabic tests cover upload, description editing, reload, same-origin file retrieval and WebP decode, absent EXIF, invalid/oversized input, revision checks, four viewport widths and axe accessibility. `pnpm test:storefront-content` verifies published hero/background/showcase URLs and bilingual alternative text, private imagery drafts and a one-slide layout. Existing six-slide hero regression passes.
