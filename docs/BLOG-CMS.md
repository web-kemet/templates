# Blog CMS — Milestone 4 implementation checkpoint

**Status: initial implementation in place; server-side acceptance deferred to deployment by request.** Do not describe publication isolation, concurrency, persistence, security or full editor behavior as verified merely because builds pass.

## Implemented

- Dedicated Medusa `blog` module and `blog_post` table, rather than an ever-growing array in public store metadata. Generated additive migration and ORM snapshot are included.
- Dashboard `/en/blog`, `/ar/blog`: paginated article list and new-draft action. `/[locale]/blog/[post_id]`: bilingual title, excerpt, author, article body, optional SEO description, cover URL and alternative text.
- Saved draft text preview in the authenticated editor. This is the last saved text, not unsaved edits or a full storefront preview.
- Save draft, explicit publish and explicit unpublish controls. Draft and published JSON snapshots are separate. Draft-only slugs are not public; publication sets a unique public slug. Unpublishing clears the public snapshot/slug/date and keeps the saved draft. It does not save other unsaved form fields.
- Per-post revision checking and Medusa locking. Database uniqueness protects published slugs. A slug change is explicit: the old URL becomes unavailable, without a redirect-history feature.
- Public listing/detail routes project only published snapshots. Lists omit article bodies. No draft-preview token or public administrative endpoint is added.
- Storefront `/[locale]/blog` lists up to twelve articles with pagination, `/[locale]/blog/[slug]` renders an article, and the optional homepage journal shows up to three recent published posts. The approved journal/card geometry is reused. Empty homepage journals are omitted rather than populated with invented stories.
- Optional cover URL can come from the media library or HTTPS. Both alt texts are required when publishing with a cover. Both language titles and bodies and an ASCII slug are required to publish. Author fields are optional; no author or product claims are invented.
- Bodies are **plain-text paragraphs**, rendered as escaped React text. No arbitrary HTML, embedded scripts, Markdown parser, WYSIWYG dependency, scheduling, categories, search, comments or embedded-media blocks in this checkpoint. This is intentionally a small editor, not a page builder.
- Article-specific title/description and optional HTTPS Open Graph cover metadata. Existing development-wide `noindex` remains unchanged. Legacy `/article?story=N` demo placeholders are no longer published; they return not found.

## Upgrade / continuity

Deploy backend, dashboard and storefront together. Back up the existing database/media first. Apply the new additive blog migration using the normal Medusa migration procedure; do not rerun seed. In this development checkout the migration was applied solely to keep development usable. Other installed modules reported no pending migrations. No demo articles or merchant product/settings changes were inserted by this implementation.

```sh
pnpm install --frozen-lockfile
pnpm --filter @bubbles/backend db:migrate
```

Production upgrades/backup/restore and migration rollout approval are deferred to deployment. The migration down method drops the blog table: do not roll back published content without a backup and explicit approval.

## Limits and semantics

- Title/slug/author: up to 160 characters; summary 500; body 40,000 per language; alt text 300; SEO description 320; cover URL 2,000. Admin request size capped at 512 KB.
- Article list: 20 per admin page, 12 per storefront page. Body is not included in public list responses. Publication date is first publication for the current public lifecycle; unpublish then republish starts a new lifecycle/date.
- No hard-delete control in this checkpoint. Unpublish is the non-destructive removal path. Empty drafts can remain in the private list.
- All current Medusa administrators can manage articles. Granular roles/audit history remain later security work. Custom locking is in-memory locally; deploy shared locking before multi-process writers. Native module/database writers do not participate in custom revision checks.
- Images are URL references to the media library/deployment storage, not copied into each article. S3/CDN and media retention/reference protections remain deployment/upgrade concerns.
- Blog failure does not silently show demo posts. Public listing reports temporary unavailability; optional homepage section omits unavailable content. Direct article failures propagate rather than serve a draft or a different article.

## Checks actually performed

- Workspace typecheck passed.
- Backend, dashboard and storefront production builds passed.
- Additive local migration applied for development continuity (not a deployed migration/restore test).
- Read-only dashboard/storefront article listing UI: English/Arabic, widths 320/390/768/1440, axe and no browser errors passed. No articles were created or modified by these checks. `node scripts/test-blog-ui.mjs` requires the existing local admin account and running apps; it does not exercise publication or API assertions.

## Deferred acceptance — deployment checklist

Per the current testing policy, **do not run these server-side checks now unless they block development**:

- Anonymous/customer access to admin create/save/publish/unpublish must fail; public endpoints must never expose draft text, draft-only slugs or unpublished counts.
- Create/reload/restart persistence; draft edits on a published post must leave its public snapshot unchanged until explicitly published.
- Required bilingual content/cover alt validation, malformed payloads and unsafe URL rejection; user text must remain escaped on all public/editor/preview surfaces.
- Concurrent/stale editor rejection; simultaneous same-slug publication; native database unique-index behavior and rollback.
- Publish/unpublish/republish and slug-change visibility, publication dates, pagination boundaries and public count accuracy.
- Full editor UI, populated article cards/detail pages, failed-form retention, keyboard/RTL/mobile/axe, JavaScript-disabled actions and updated public SEO.
- Actual S3/CDN cover images; database + object-storage backup/restore; production shared locking; permissions/security review.

Milestone 4 is not labeled fully accepted at this checkpoint. Payments, order completion and messaging have not been started as part of this change.

## Latest hardening checkpoint

- Article commands now use a PostgreSQL transaction and `SELECT ... FOR UPDATE` on the article row. Revision comparison and write are atomic across processes/tabs; no expiring in-memory lock is relied on. The partial unique index arbitrates competing publications; a duplicate public slug returns conflict. The existing migration is unchanged.
- Reject unknown command/draft fields, malformed identities/revisions and invalid pagination. Public routes explicitly disable caching; admin responses are private/no-store.
- Editor displays saved publication status, previews current form text and warns on browser unload with unsaved edits. Unpublishing preserves unsaved form values separately from the actual saved draft. Preview never publishes and remains escaped plain text, not rich HTML.
- `pnpm test:blog-cms`: actual blog migration on disposable PostgreSQL, draft isolation, public summary omission, stale revisions, simultaneous same-row writes, competing slug claims, URL change, unpublish and reconnect/read persistence; validation/pagination cases. Passed locally. This reconnect test is NOT a database/server restart or restore acceptance test.
- Workspace typecheck and backend build passed. Populated editor/browser/mobile/RTL/axe, actual admin/store HTTP authorization, real restart/backup/restore and deployed security acceptance remain open. Do not treat this checkpoint as complete CMS acceptance. No credentials or DNS action is needed yet.
