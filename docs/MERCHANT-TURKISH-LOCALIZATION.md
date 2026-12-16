# Turkish merchant dashboard localization — confirmed requirement

Status: planned, NOT implemented or accepted. User requested inclusion in the roadmap
while payment development continues. Do not expose a partially translated `/tr` route.

## Scope

Merchant/admin/dashboard must support **Türkçe (tr), English (en), Arabic (ar)**.
Turkish is LTR. Storefront language scope remains Arabic/English unless separately
requested. No automatic translation or overwrite of merchant product/content data.

## Implementation steps

- [ ] Separate application locale capabilities: shared locale utilities may support Turkish,
      but storefront route validation/detection must explicitly retain its own ar/en allowlist.
      Current shared `isLocale`/proxy supports ar/en only; simply adding tr globally would
      unintentionally publish storefront routes and render English fallbacks as “Turkish”.
- [ ] Extract dashboard hardcoded ar/en ternaries into typed dictionary keys with complete
      en/ar/tr parity and build-time missing-key checks, preserving existing UI stack.
- [ ] Translate merchant shell/navigation, login, recovery/reset/verification, account/security,
      settings/branding, products/variants/media, inventory, shipping, promotions, content/blog,
      payment setup/activity/diagnostics and all delivered empty/error/validation/status states.
      Future M6–M9 merchant screens must use the same dictionary, not new hardcoded ternaries.
- [ ] Add Türkçe to merchant manual language selector; respect saved choice over browser
      preferences, support tr-TR negotiation, preserve route/filter state safely and avoid
      cross-application locale-cookie surprises when storefront lacks Turkish support.
- [ ] Localize dashboard metadata, accessibility labels, dialogs, dates and number formats
      with tr-TR conventions. Preserve actual merchant currency—Turkish UI does not convert
      amounts to TRY, change tax rules, pricing, regions, timezones or business eligibility.
- [ ] Add Turkish merchant-auth emails/pages end-to-end (currently mail accepts ar/en only),
      backend locale validation and signed/queued locale routing without changing token safety.
- [ ] Verify Turkish glyphs (ı/İ/ş/ğ/ç/ö/ü), long labels, mobile wrapping, keyboard/focus,
      links and password managers; technical IDs/emails remain unmodified. Language switching
      must not carry reset/verification tokens in query strings or consume them automatically.
- [ ] Dictionary/locale-routing pure tests, then populated dashboard/browser acceptance.
      Preserve existing Arabic RTL and English; no misleading completion claims from builds.

Turkish UI support is separate from provider/legal country eligibility. Turkey remains a
project market; enabling crypto there still requires qualified approval. No deployment,
credentials or translation service purchase is required to develop localization.
