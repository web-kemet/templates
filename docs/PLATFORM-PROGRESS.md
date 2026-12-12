# Self-hosted platform conversion

## Approved product model

One versioned software product, separate self-hosted deployment/database/media/credentials per merchant. Agency installs and configures it; merchant dashboard supports daily operation. Not multi-tenant SaaS. bubbles is the first configured client. No client-specific source forks should be necessary for supported configuration.

The user authorizes milestones 1–3 without intermediate design approval. Do not silently invent commercial terms or credentials. Verify each milestone before proceeding. Payments/orders stay disabled.

## Scope and current status

1. **Merchant configuration and branding — in progress.** Initial persisted settings API, bilingual dashboard form, storefront logo/title/description/theme consumption implemented. Production builds passed; integration tests exercise alternate brand save/reload/theme/logo/title, invalid API input and unauthorized writes. Full acceptance is not yet complete.
2. **Media/navigation/storefront content — not started.** Durable uploads/storage abstraction, homepage configuration, menus, policies/SEO, safe references and publishing remain.
3. **Commerce configuration/product readiness — not started.** Profile assignment, shipping configuration, readiness diagnostics and tax settings remain. Preserve current delivery safeguards; never silently modify merchant products.

## Initial branding implementation

- `store.metadata.platform_brand`, schema version 1, in existing Medusa store persistence. No separate database migration required. Exactly one Medusa store required. Defaults applied on read, never reseeded over saved data.
- Authenticated `/admin/brand-settings` GET/POST; public `/store/brand-settings` GET returns explicit allowed public settings only. Reuses Medusa admin authentication and the existing dashboard merchant guard.
- All existing authenticated merchant users have settings access. Agency-specific roles, optimistic concurrency/audit history and production RBAC are not implemented yet. Concurrent settings writes are last-write-wins; metadata merges are not atomic.
- No payment/messaging/deployment secrets belong in these settings. Database, domains, credentials/storage remain deployment concerns.
- Dashboard `/en/settings` and `/ar/settings`: names/descriptions, logo URLs, favicon, contact/social/address, palette and locale preferences. URLs are HTTPS or safe local paths. This is URL referencing, not durable upload management. Locale preferences are persisted but single-language routing is not yet enforced; form explicitly says so.
- Storefront uses saved names for page titles and logo alternative text, logo URLs in header/footer, saved description in footer and metadata, favicon and six palette CSS variables.
- Brand API changes require backend deployment; backend/frontend should be deployed together. Branding lookup errors currently fail the page rather than silently show another merchant's defaults.

## Remaining milestone 1 acceptance work

- Audit and convert residual visible bubbles identity, including dashboard shell, contact block, hero/editorial copy and logo assumptions as appropriate. Keep demo content distinct from merchant identity.
- Wire contact/social settings to actual storefront content; introduce asset controls consistent with milestone 2.
- Implement meaningful enabled/default locale behavior and ensure manual/system locale remains correct.
- Contrast validation/warnings, branding form accessibility/mobile and invalid-form-retention tests.
- Explicit permissions policy and lost-update handling for settings.
- Restart persistence verification and bubbles visual regression.
- Update setup guide/root archive only when delivering a verified milestone; current root archive is still the previous shipping-coverage release.

## Verification so far

`node scripts/test-brand-settings.mjs` uses temporary alternate settings and restores original bubbles settings in `finally`. Requires local development `.local/accounts.json`, backend 9000, dashboard 3001, storefront 3000. Never run against production. English/Arabic save/reload and storefront second-brand title/logo/theme at four widths pass. Unsafe colors/URLs, missing name and invalid locale rejected; unauthenticated writes rejected. Cart and checkout bilingual regression passed after initial branding integration. Backend/public schema allowlisting strengthened afterward and needs a final rerun.

## Remaining hardcoded assumptions inventory

- Brand-specific `/bubbles/` media throughout hero, showcase and editorial sections; those are demo content pending milestone 2.
- Existing cookie/package/env names use `bubbles`; internal identifiers need not all become user settings, but document compatibility before renaming.
- Dashboard shell identity and copy, contact demo values and development notices still contain bubbles-specific assumptions.
- Seed/reconciliation scripts describe demo catalog/channel/location. Keep optional demo provisioning separate from clean installation.
- SAR assumptions and initial product pricing UI require commerce configuration work; no arbitrary currency capability should be claimed.
- Layout remains Furni theme, not an arbitrary visual page builder.
