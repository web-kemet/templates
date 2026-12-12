# Self-hosted platform conversion

## Approved product model

One versioned software product, separate self-hosted deployment/database/media/credentials per merchant. Agency installs and configures it; merchant dashboard supports daily operation. Not multi-tenant SaaS. bubbles is the first configured client. No client-specific source forks should be necessary for supported configuration.

The user authorizes milestones 1–3 without intermediate design approval. Do not silently invent commercial terms or credentials. Verify each milestone before proceeding. Payments/orders stay disabled.

## Scope and current status

1. **Merchant configuration and branding foundation — delivered, with boundaries below.** Persisted versioned settings, bilingual dashboard form, storefront/dashboard identity, contact/social fields, theme tokens, locale routing, low-contrast feedback and stale-edit rejection. Integration tests cover alternate branding, error preservation, authorization, accessibility and mobile; restart persistence verified. This is not the full content-management or production-hardening milestone.
2. **Media/navigation/storefront content — core implementation and local acceptance delivered; deployment gates remain.** Private drafts/publish, bilingual copy/sections/images, header/footer navigation, policies, global SEO description, library uploads and exact showcase/featured-product targeting are implemented and integration-tested. Defaults preserve bubbles. Real S3 bucket/CDN and deployed backup/restore verification are not completed and must pass before production. The theme has supported slots/visibility controls, not an arbitrary page builder. Blog/editorial placeholders remain a separate later milestone and can be hidden on the homepage. See `docs/STOREFRONT-CONTENT.md` and `docs/MEDIA-LIBRARY.md`.
3. **Commerce configuration/product readiness — core implementation and local acceptance delivered; deployment gates remain.** Bilingual shipping-profile assignment/readiness, manual country zones/flat rates, default market/currency, simple country default tax/optional VAT and distinct currency/region price-inclusion controls. Native data/workflows, confirmation/revision guards, preserved merchant data and fail-closed delivery guards. See `docs/COMMERCE-CONFIGURATION.md`. No payment/order/ZATCA completion is implied.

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
- Default market/currency and base-price entry are now configurable. Demo seed/reconciliation still use their original SAR/TRY/USD demo fixtures; they are not merchant data migrations. There is no automatic currency conversion.
- Layout remains Furni theme, not an arbitrary visual page builder.

### Milestone 3 — local acceptance delivered

- Authenticated product setup diagnostics use channel-specific Medusa inventory, the effective default market currency, ordinary base-price checks, publication/content/channel/profile checks and configured shipping-option availability. Advisory only, not an address/cart delivery guarantee.
- Confirmed native-workflow shipping-profile assignment with per-product revision/locking. Bilingual shipping screen creates profiles/fulfillment sets/country zones/manual flat rates, edits country-only coverage/simple rates, disables rates, and adds missing location-channel/manual-provider links without removing existing links.
- Markets screen creates only unassigned-country markets, selects a native default region/matching default currency while preserving supported currencies, configures automatic tax calculation, simple system country default tax/optional 15% VAT, and currency vs region-specific inclusion separately. Advanced configurations are read-only in the simplified UI.
- Removed storefront/default product-entry SAR selection. Product/variant base prices use configured currencies with ISO-style decimal precision. Existing simple variant prices are preserved when a draft receives a new configured-market currency price.
- End-to-end acceptance created isolated EUR market/tax/shipping, then a product through dashboard draft → priced → stocked → imaged → profile assigned → published → real storefront/cart delivery. Exclusive/inclusive 15% and tax-off totals verified. Fixtures restored/removed; existing merchant products/prices/stock/status unchanged.
- English/Arabic at 320–1440px, axe, JavaScript-disabled profile save; API authentication/confirmation/stale/validation/advanced-rule guards passed. Existing variants/first-price/checkout/cart plus branding/content/merchandising/media/hero regressions passed. Typecheck and backend/dashboard/storefront builds passed. Older variant regression URL assertions updated to match the existing precise cart result codes, not weakened behavior.
- **Remaining deployment gates:** shared multi-process locking, actual S3/CDN, deployed database/media backup+restore, production access review, merchant/accountant tax approval and clean second-install onboarding. All admins retain broad settings access. Existing native-admin writes bypass custom locks. Payments/orders/ZATCA remain later milestones and disabled/incomplete.

### Current testing policy and Milestone 4

The user now defers **all server-side tests and approvals until deployment**, except checks necessary for development continuity. Continue typechecking, builds and useful presentation checks; do not count deferred checks as passed or block development on credentials/deployment approvals.

4. **Blog CMS — initial implementation checkpoint, acceptance deferred.** Dedicated Medusa blog module/table/migration, bilingual dashboard article editor and saved text preview, draft/published snapshots and explicit publication/unpublication, cover/media URLs and alt text, public journal listing/article routes and homepage recent posts. Plain-text paragraphs only at this stage. No demo articles inserted. See `docs/BLOG-CMS.md` for exact implemented limits and deferred checklist. Typecheck/all three builds passed; additive local migration applied for continuity; read-only empty/listing English/Arabic responsive/axe checks passed. Full editor/populated article checks and all server-side acceptance remain pending, not passed.

Remaining milestone titles: **5 Payment gateway adapters; 6 Order completion; 7 Messaging and bot integrations; 8 Compliance and security; 9 Deployment, onboarding and upgrades.** Exact supported gateway/adaptor selections must be confirmed from the agreed commercial scope, not guessed.
