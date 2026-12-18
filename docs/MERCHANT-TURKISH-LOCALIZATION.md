# Turkish merchant dashboard — locally complete

**Status: implemented and locally accepted across the delivered dashboard.** This closes C06's local implementation scope, not real deployment/provider acceptance. Overall estimate is now **~67%, not production-ready**. The current delivery register is [Current checklist](CURRENT-CHECKLIST.md).

## Delivered

- Merchant-only locale capabilities (`@bubbles/locale/merchant`) support EN/AR/TR; Turkish is LTR and Arabic remains RTL. Shared storefront locale validation/negotiation still supports EN/AR only. No Turkish storefront route is published.
- **1,061 typed merchant UI messages** require complete English, Arabic and Turkish values. Dictionary tests reject missing/empty translations, mismatched interpolation names and unapproved English-as-Turkish copies. The developer component room also has its own complete Turkish message dictionary.
- Navigation, overview, products/new/edit, variants/prices/stock, product images, bulk import/validation, discounts, customer directory/detail/profile and saved-address editing, branding, content, media, commerce/tax, shipping, Blog editor, orders/refunds/email status, payment guides/drafts/activation/activity/diagnostics, reports/background jobs, security, login/recovery/reset/verification, metadata, error and empty states are localized.
- Collection/category organization and product-membership controls added in the [taxonomy continuation](MERCHANT-TAXONOMY.md) use the same typed EN/AR/TR dictionary.
- Native customer-order statuses and reference country/currency names have localized display labels. Merchant-entered titles, article bodies, market/shipping names, addresses, technical IDs, provider names, currency codes and exact monetary accounting values are **not automatically translated or rewritten**. Exact accounting strings and explicitly technical UTC/IANA/ISO boundaries remain inspectable without floating-point conversion.
- Every dashboard page exposes English / العربية / Türkçe links. The merchant proxy negotiates `tr-TR`, respects a saved manual preference, and uses the independent HTTP-only `bubbles-merchant-locale` cookie. Storefront `bubbles-locale` is untouched. Switching preserves path and report/search/filter parameters, removes authentication token parameters and does not carry URL fragments.
- Form actions, sign-in/session/logout redirects and merchant-security BFF payloads preserve Turkish instead of silently returning to English. Recovery tokens remain fragment-only, are removed from browser location before submission, and are not consumed merely by visiting or switching language.
- Merchant-auth reset/verification email templates, backend locale admission and authenticated encrypted queued payloads accept Turkish, with Turkish subjects/body, `/tr` links, LTR markup, unchanged token lifetime and tamper/origin binding. Real inbox delivery is still an external gate.
- Turkish number/date/reference-name formatting is locale-aware. Turkish UI does not choose TRY, change tax settings, markets, timezones, crypto eligibility, gateways or account approval. Storefront-content editing and Blog previews retain their original EN/AR source languages; missing Turkish storefront content is not invented.

## Local acceptance

`pnpm test:merchant-localization` runs dictionary/routing/source guards and the production-mode browser harness. Full acceptance also builds the backend and runs merchant email encryption/rendering tests plus the existing native and browser regression suites.

`tests/merchant-localization.test.mjs` checks merchant/storefront separation, saved preference and quality-weighted language negotiation, malformed values, directionality, all dictionary language/placeholder parity, Turkish glyphs/formatting, typed message references and prevention of binary form-locale redirects.

`scripts/test-turkish-dashboard-browser.mjs` copies the **real dashboard routes, layout, proxy, components, actions, CSS and public assets** into an isolated Next production fixture. Only the admin adapter and auth upstream are synthetic; no merchant database/provider is contacted. Its **36 route/scenario checks** cover:

- Populated native-shaped records across the dashboard, including media, import row validation, variant stock, customer addresses/orders, shipping/tax, order/refund/email status, payment diagnostics and report jobs.
- Open detail panels; 320/390/1440px overflow checks and WCAG 2 A/AA + 2.1 AA axe checks for every scenario; Turkish fonts/glyphs and longer labels.
- Actual language switching and manual cookie precedence, preserved search filters and independent storefront cookie.
- Real branding server-action save preserving merchant source text and `/tr`; real merchant-security BFF forwarding Turkish reset/verification requests to a local fake backend, with origin/bridge/session checks left intact.
- Turkish error states, existing EN/AR direction/navigation, no-JavaScript customer search and fragment-token removal without automatic consumption.

Latest consolidated result is recorded in [Consolidated acceptance](CONSOLIDATED-ACCEPTANCE.md). This is local/disposable/synthetic evidence, **not** proof of deployed authentication, real email delivery, provider eligibility or production readiness. Native authorization and business-operation boundaries are not bypassed in the application.

## Remaining external gates (not missing Turkish implementation)

Real authenticated target-host HTTP, inbox delivery, deployed font/media/storage behavior, and operational deployment/recovery acceptance remain unrun. Other unfinished product features remain separately listed in C07–C15; translating their limitations does not implement them. No credentials, DNS change, translation service or merchant-data migration is required by this localization change.
