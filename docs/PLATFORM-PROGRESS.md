# Self-hosted platform conversion

## Approved product model

One versioned software product, separate self-hosted deployment/database/media/credentials per merchant. Agency installs and configures it; merchant dashboard supports daily operation. Not multi-tenant SaaS. bubbles is the first configured client. No client-specific source forks should be necessary for supported configuration.

The user authorizes milestones 1–3 without intermediate design approval. Do not silently invent commercial terms or credentials. Verify each milestone before proceeding. Payments/orders stay disabled.

## Scope and current status

1. **Merchant configuration and branding foundation — delivered, with boundaries below.** Persisted versioned settings, bilingual dashboard form, storefront/dashboard identity, contact/social fields, theme tokens, locale routing, low-contrast feedback and stale-edit rejection. Integration tests cover alternate branding, error preservation, authorization, accessibility and mobile; restart persistence verified. This is not the full content-management or production-hardening milestone.
2. **Media/navigation/storefront content — core implementation and local acceptance delivered; deployment gates remain.** Private drafts/publish, bilingual copy/sections/images, header/footer navigation, policies, global SEO description, library uploads and exact showcase/featured-product targeting are implemented and integration-tested. Defaults preserve bubbles. Real S3 bucket/CDN and deployed backup/restore verification are not completed and must pass before production. The theme has supported slots/visibility controls, not an arbitrary page builder. Blog/editorial placeholders remain a separate later milestone and can be hidden on the homepage. See `docs/STOREFRONT-CONTENT.md` and `docs/MEDIA-LIBRARY.md`.
3. **Commerce configuration/product readiness — not started.** Profile assignment, shipping configuration, readiness diagnostics and tax settings remain. Preserve current delivery safeguards; never silently modify merchant products.

## Initial branding implementation

- `store.metadata.platform_brand`, schema version 1, in existing Medusa store persistence. No separate database migration required. Exactly one Medusa store required. Defaults applied on read, never reseeded over saved data.
- Authenticated `/admin/brand-settings` GET/POST; public `/store/brand-settings` GET returns explicit allowed public settings only. Reuses Medusa admin authentication and the existing dashboard merchant guard.
- All existing authenticated merchant users have settings access. Agency-specific roles, audit history and production RBAC are not implemented yet. Settings access intentionally follows existing Medusa administrator access. POST requires the GET revision; stale edits receive 409. Updates through this endpoint serialize using Medusa locking. Local verification uses the in-memory provider: configure a shared locking provider before multi-process deployment. Native store metadata updates do not participate in this lock and must not independently edit platform_brand.
- No payment/messaging/deployment secrets belong in these settings. Database, domains, credentials/storage remain deployment concerns.
- Dashboard `/en/settings` and `/ar/settings`: names/descriptions, logo URLs, favicon, contact/social/address, palette and locale preferences. URLs are HTTPS or safe local paths. Branding accepts URL references; the media library now supplies validated upload URLs. Production object-storage credentials and deployment verification remain separate. Enabled/default locales control storefront redirects, including manual choice, cookies and system preference. Dashboard stays bilingual. Disabling a language does not delete its content.
- Storefront uses saved names for page titles and logo alternative text, logo URLs in header/footer, saved description in footer and metadata, favicon and six palette CSS variables.
- Brand API changes require backend deployment; backend/frontend should be deployed together. Branding lookup errors currently fail the page rather than silently show another merchant's defaults.

## Delivered acceptance and remaining platform boundaries

- Names, logo, favicon, descriptions and six palette values change without source edits. Header/footer and dashboard identity consume settings; contact and social fields render on the storefront.
- Field/URL validation and versioned public allowlisting reject unsafe input. Failed form submission retains entries. Low-contrast feedback is advisory, not an automatic theme repair; image and every interactive state still need merchant visual review.
- API unauthorized writes and stale edits are tested. All authenticated Medusa administrators may configure branding in this release. Do not hand this role to an untrusted content-only user; granular roles belong to security work.
- Full backend restart preserved the exact saved public settings and revision. English/Arabic branding/mobile/axe tests and existing hero/cart/checkout regressions pass.
- Hero copy and hero/showcase imagery are now configurable in milestone 2; other editorial demo copy/media remain unchanged; settings are not yet a clean-install onboarding wizard.
- API and dashboard must deploy together: authenticated settings POST now requires `_revision` from GET. Storefront settings are no-store; no rebuild needed for ordinary settings changes.
- Root archive refreshed for this foundation checkpoint; contains code/assets, never the live database or environment secrets.

## Verification so far

`node scripts/test-brand-settings.mjs` uses temporary alternate settings and restores original bubbles settings in `finally`. Requires local development `.local/accounts.json`, backend 9000, dashboard 3001, storefront 3000. Never run against production. English/Arabic save/reload and storefront second-brand title/logo/theme at four widths pass. Unsafe colors/URLs, missing name and invalid locale rejected; unauthenticated writes rejected. Cart and checkout bilingual regression passed after initial branding integration. Additional tests pass for schema validation, stale revision rejection, failed form retention, contrast feedback, contact fields, dashboard accessibility and enabled/default locale redirects.

## Remaining hardcoded assumptions inventory

- Brand-specific `/bubbles/` media remain the optional default for hero/showcase; these slots are now configurable. The Why/Lifestyle section imagery is now configurable; blog/editorial placeholders belong to the later blog milestone.
- Existing cookie/package/env names use `bubbles`; internal identifiers need not all become user settings, but document compatibility before renaming.
- Development notices and editorial copy still contain demo assumptions; merchant identity/contact now use settings.
- Seed/reconciliation scripts describe demo catalog/channel/location. Keep optional demo provisioning separate from clean installation.
- SAR assumptions and initial product pricing UI require commerce configuration work; no arbitrary currency capability should be claimed.
- Layout remains Furni theme, not an arbitrary visual page builder.
