# Storefront content: draft and publish

This is the content-publishing portion of platform milestone 2, not complete media management or blog management.

## Merchant workflow

1. Open dashboard `/en/content` or `/ar/content` as an existing Medusa administrator.
2. Edit bilingual home heading, hero description, button labels, SEO description, primary navigation or policies.
3. **Save draft** persists privately. The public Store API and storefront continue reading published content.
4. **Preview saved draft** shows a text-only preview of saved heading/description/policies inside the authenticated dashboard. It does not show unsaved inputs or simulate the whole storefront layout.
5. **Publish content** saves the submitted form and makes it public immediately. Reloading the storefront needs no rebuild.

Hero primary/secondary links still target Shop/About. Navigation is an ordered, comma-separated list from `home,shop,about,blog,contact`; duplicates/unknown keys are rejected and `shop` is required. Configuration affects the desktop and mobile header, not the existing footer quick-link groups. Removing a navigation entry does not delete or protect its page.

Policies use `/en/privacy`, `/en/terms`, `/en/shipping`, `/en/returns` and corresponding Arabic routes. A policy with no text in the requested language returns 404 and has no policy-footer link in that language. No legal terms are generated automatically. Merchant/agency must supply approved policy content. Text is rendered as escaped plain text with preserved line breaks; HTML is not executable.

SEO description is installation-wide and falls back to the brand description. Per-page SEO, indexing controls and social cards remain future work; existing development noindex remains unchanged.

## Persistence and authorization

Version 1 content is stored in `store.metadata.platform_content` as separate `draft` and `published` records. No migration/seed needed. Missing metadata uses the existing bubbles copy and navigation; existing settings are not overwritten by defaults. This remains a demo default, not a clean-install onboarding wizard.

- Admin GET/POST: `/admin/storefront-content`
- Public GET: `/store/storefront-content` returns published fields only
- POST requires all allowed fields, `_operation` (`save` or `publish`) and current GET `_revision`
- Stale writes return 409; dashboard retains attempted values and asks to check/reload
- Body limit 512 KB; individual text limits enforced
- Explicit field allowlist; plain strings only; unknown metadata is not published
- Both branding and content custom routes serialize metadata writes on the same Medusa locking key

All authenticated Medusa administrators have access. Granular content/editor/agency roles and publishing audit history are not implemented. Local locking is in-memory: a shared provider is required before multiple backend processes. Native store metadata API writes bypass this custom route lock and must not independently edit platform metadata. This is not a guarantee against concurrent native metadata changes.

## Verification

`pnpm test:storefront-content` requires local development credentials and running backend/dashboard/storefront. It temporarily edits content and restores both original draft and original published fields in `finally`; never run it against a live merchant store.

Verified English/Arabic: private draft does not alter public output, explicit publish changes heading/navigation/policy, saved text preview, plain-text script safety, rejected unauthorized/invalid/stale writes, retained invalid form values, mobile/desktop header configuration, dashboard overflow at 320/390/768/1440 and WCAG A/AA axe checks. JavaScript-disabled draft save remains private. Empty policy returns 404. Existing branding, hero and checkout regression tests pass. Dashboard/storefront builds and workspace typecheck pass.

## Still outstanding in milestone 2

- Real-bucket storage deployment validation (provider configuration and local validated library are now implemented; see `MEDIA-LIBRARY.md`)
- Exact featured-product targets (hero/showcase imagery, bilingual alternative text and 1–6 slots are now configurable)
- Other homepage/editorial content and richer footer configuration
- Complete media reference indexing/garbage collection; current UI does not delete files and backup instructions are in `MEDIA-LIBRARY.md`

Blog management is a later milestone. Payments/order placement remain disabled. The archive contains code and bundled assets, not live draft/published content in your database.
