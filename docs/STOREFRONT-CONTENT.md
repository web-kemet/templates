# Storefront content: draft and publish

This documents the locally verified content controls in platform milestone 2. Media details are in `MEDIA-LIBRARY.md`. Production storage/deployment gates remain open; blog management is a later milestone.

## Merchant workflow

1. Open dashboard `/en/content` or `/ar/content` as an existing Medusa administrator.
2. Edit bilingual home heading, hero description, button labels, SEO description, primary navigation or policies.
3. **Save draft** persists privately. The public Store API and storefront continue reading published content.
4. **Preview saved draft** shows a text-only preview of saved heading/description/policies inside the authenticated dashboard. It does not show unsaved inputs or simulate the whole storefront layout.
5. **Publish content** saves the submitted form and makes it public immediately. Reloading the storefront needs no rebuild.

Hero primary/secondary links still target Shop/About. Navigation is an ordered, comma-separated list from `home,shop,about,blog,contact`; duplicates/unknown keys are rejected and `shop` is required. Header navigation affects desktop and mobile. Footer quick-link groups have separate supported controls below. Removing a navigation entry does not delete or protect its page.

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

## Homepage, marketing sections and footer

The Content form also configures:

- Bilingual featured-product heading/description
- Why section heading/description/image/alt and four feature headings/descriptions
- Lifestyle heading/description, one-point-per-line list, primary image/alt and two decorative images
- About story heading/text
- Visible homepage sections from `products,why,help,popular,showcase,journal`. Visibility is configurable; Furni's layout order is fixed. Empty value hides all homepage sections below the hero.
- Three footer link groups, each an ordered comma-separated subset of `home,shop,about,blog,contact,account,cart,checkout`; empty groups are not rendered
- Bilingual footer note. Furni license attribution remains intact and is not removable through these controls.

All are plain text or validated image URLs under the same draft/publish lifecycle. Existing values/defaults are preserved when reading older content records. Deploy the backend and dashboard together: older forms do not submit newly required fields.

### Exact product targeting

Each active showcase slide can optionally target a product handle, assisted by a datalist of published products. Publishing requires all active exact targets and featured handles to exist, be published and belong to the store default sales channel. The backend validates this even for direct API callers. Draft saves can reference not-yet-published products. Only ASCII slug handles are supported by these controls.

An empty slide target preserves the original search link. Up to three distinct comma-separated featured handles control the homepage product intro and popular product row in the given order. Empty selection preserves the existing automatic selection. An explicit selection never silently substitutes unrelated products. Withdrawn/deleted targets are omitted from featured cards and their exact showcase link is disabled at the next server render. Already-open pages are not live-subscribed; the product route still decides current availability.

Publication checks do not guarantee price, stock or shipping readiness; those are commerce checks and the next milestone. Product updates are not atomically locked with content publication. Separate storefront publishable-key channel configuration must remain consistent with the installation's default sales channel.

### Additional verification

`pnpm test:merchandising` creates dedicated temporary products, verifies exact links, rejected draft/missing/wrong-channel targets, featured selection, editable sections/images/footer, hiding, withdrawn-target behavior, four widths and axe in both languages. It restores the original draft/published content and removes only its temporary fixtures. Run only against local development, never production. The content-editor phone overflow found during regression was fixed with explicit fieldset minimum sizing; both locale content accessibility/width tests pass.

## Untested / deployment gates and later work

- Real S3 bucket upload, public CDN retrieval, permissions and provider-failure behavior need deployment verification; no real bucket credentials were used here.
- Deployed database/object-storage backup and restore drill remains required. Local media retrieval is tested, not disaster recovery on production infrastructure.
- Arbitrary page building, section reordering, rich text, per-page SEO/social cards and indexing controls are not provided by this milestone. Existing development noindex remains.
- Blog/editorial content and newsletter subscriptions remain later work; homepage journal preview can be hidden, and newsletter inputs remain disabled.
- Granular content roles, audit history, shared production locking, complete media reverse-reference indexing/garbage collection and full security hardening remain documented production boundaries.

Payments/order placement remain disabled. The archive contains code and bundled assets, not live drafts, published content or uploaded media from your database/storage.
