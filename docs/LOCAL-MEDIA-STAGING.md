# Persistent local media (CloudPanel staging)

External S3 is optional. This configuration is for public catalog/blog images,
not confidential attachments or private document delivery. Medusa's local provider
is development-oriented; this explicit staging opt-in does not establish production
readiness. Private uploads are directed outside the static directory.

## Existing installation

Use the updated source package; keep the existing private `deploy/.env`. Never
replace it with an example or paste its contents into chat. Set only:

```dotenv
MEDIA_STORAGE=local
LOCAL_MEDIA_PERSISTENT=true
```

Keep `BACKEND_HOST=staging-api.dukkanova.cloud` and existing loopback port overrides
23100 / 23101 / 23900. Compose derives LOCAL_MEDIA_URL from BACKEND_HOST.
S3 settings may remain empty. The B2 key is not used; revoke it if no longer needed.
Use only `sh scripts/compose-cloudpanel.sh` for this shared VPS.

The backend uses a project-scoped `media_data` named volume mounted at
`/app/apps/backend/.medusa/server/static`. The image creates that directory owned
by the non-root node user before Docker initializes a fresh volume. An existing
volume's permissions must be checked separately. Preserve COMPOSE_PROJECT_NAME
across upgrades: changing it selects different database and media volumes.
**Never run `down -v`, volume prune, or destructive cleanup.**

The existing Next /media rewrite proxies a single filename to backend /static.
Product files also have public HTTPS backend URLs. CloudPanel HTTPS ingress must
proxy /static and /media (the supplied location / does so), retain staging access
controls and keep the backend port loopback-only. No host filesystem directory is
exposed through Nginx. Local private files are not under /static.

## Upload policy

Merchant product uploads and media-library uploads share server-side Sharp
processing: static JPEG/PNG/WebP only; <=5 MiB input, <=20 million decoded pixels;
auto-orientation, metadata stripping, fit within 2000x2000 without enlargement,
WebP quality 85. Original files are not retained by this path. Existing stored
images are not retroactively converted. Native Medusa /admin/uploads is not this
custom image-processing endpoint; installation scripts using it do not gain these
transformations. Credentials are required for both admin paths.

Product count remains 12 images per product; library limit remains 100.
Removing a product image detaches it, not deletes the stored file. Repeated
uploads can accumulate orphan files; monitor volume size, do not delete files
blindly. There is no automatic total media quota or garbage collector.

Dashboard Server Actions allow a 6 MiB multipart body; backend JSON endpoints allow
8 MiB to accommodate base64 expansion of a 5 MiB file. Supplied CloudPanel proxy
snippet allows 8 MiB. Verify panel-level limits too. Over-limit framework requests
may receive a generic 413 before the application can display a localized error.
The 5 MiB file and decoded-pixel checks are independently enforced server-side.

## Acceptance still required on the actual VPS

1. Build images with controlled resource usage; check disk/free memory first.
2. Start isolated data services and provision following FRESH-INSTALLATION.md.
3. Upload JPEG/PNG product and library images; verify WebP format and dimensions,
   and both dashboard/storefront display over HTTPS (including locale pages).
4. Confirm unauthenticated admin upload requests are rejected.
5. Check 5 MiB boundary, corrupt input, animation and oversized pixel errors.
6. Recreate ONLY the backend container through the CloudPanel wrapper; confirm
   the same images still load and the media_data mount remains attached.
7. Check ownership, volume size, disk usage and existing-site health.
8. Create an independent media backup and demonstrate restore before production.

Local tests are not a substitute for steps 1–8. Do not activate payment gates.

## Switching to S3 later

Set MEDIA_STORAGE=s3, fill S3_FILE_URL, S3_BUCKET, S3_REGION, S3_ACCESS_KEY_ID,
S3_SECRET_ACCESS_KEY and optional endpoint/path-style settings. Backend validates
required fields at startup. Test real provider upload/read/delete before accepting.
Existing local media is NOT migrated automatically: retain its volume and URLs
until an explicit migration has copied files and updated references safely.

## Local verification for this change

Backend build and backend/dashboard type checks passed. Six focused tests in
`tests/image-optimization.test.cjs` passed (after backend build). Native local
provider filesystem persistence/read/delete passed; this is not Docker volume or
HTTPS acceptance. Production-mode configuration accepted local opt-in, rejected
missing opt-in, and retained required S3 configuration validation. Compose YAML
parsed successfully; Docker is unavailable in the development workspace.

## Internal database TLS

The Compose database URL explicitly uses `sslmode=disable` for the private
Docker PostgreSQL service, which does not configure TLS or publish a host port.
Medusa migration configuration otherwise treats hostname `postgres` as remote
and can request SSL despite other connections succeeding. This setting is not
for external databases and is unrelated to CloudPanel HTTPS certificates.
