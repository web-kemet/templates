# Blog CMS — development checkpoint

**Core CMS implemented with local lifecycle/editor checks passing; deployment acceptance remains open.** Whole-project delivery status: [current checklist](CURRENT-CHECKLIST.md). No migration, seed, merchant content or credentials are changed by the isolated tests below.

## Scope and implementation

- Dedicated Medusa `blog` module and `blog_post` table with an additive migration; not a growing array in public store metadata.
- One authenticated merchant account manages articles at `/en/blog` and `/ar/blog`, with 20-item lists and new-draft/editor actions. Staff invitations, role management and multi-user administration are out of scope. Native admin authentication still protects the API.
- Bilingual title, summary, optional author/SEO description, plain-text paragraph body, optional media-library/HTTPS cover and alternative text. No rich HTML, Markdown, WYSIWYG, categories, search, scheduling, comments, embedded media or CMS replacement.
- Save draft never changes the public snapshot. Publish explicitly replaces it; publish/unpublish require confirmation. Unpublish clears the public snapshot/slug/date and retains the saved draft. Unsaved fields remain in the editor, but are not persisted by unpublishing.
- Current-form text preview is escaped React text, not a complete storefront preview. Preview does not save or publish. Publication status and unsaved-edit warnings are shown. Fields are disabled while a mutation is pending, preventing later edits from being overwritten by its response.
- Revision comparison and write run inside one PostgreSQL transaction with a row lock. This works across processes/tabs without an expiring in-memory lock. The database partial unique index arbitrates competing publications to the same slug. Conflicts preserve form text. Direct database/native-module writers must not bypass the command's revision policy.
- Public list/detail endpoints expose published snapshots only. Lists omit bodies and draft-only posts/counts. Admin responses are private/no-store; public responses are no-store, and storefront fetches also disable caching.
- Storefront lists 12 articles/page; optional homepage journal shows up to 3. Empty homepage journals are omitted, not replaced with invented stories. Article bodies use escaped paragraphs; the same extracted `BlogArticle` component is used by the storefront and browser fixture.
- Article-specific title/description and optional HTTPS Open Graph cover metadata are implemented. Existing development-wide noindex is unchanged. Old demo `/article?story=N` routes return not found.

## Limits and semantics

- Title/slug/author: 160 characters; summary: 500; body: 40,000 per language; alt text: 300; SEO: 320; cover URL: 2,000. Admin body limit: 512 KB.
- Publish requires a lowercase ASCII/hyphen slug, both titles and both bodies. Cover images require both language alt texts on publish. Unknown draft/command fields and malformed revisions/pagination are rejected.
- Draft-only slug reuse is allowed. Published slugs are unique. Changing a published slug removes the old URL; redirect history is not implemented.
- Publication date is first publication for the current lifecycle. Unpublish then republish starts a new lifecycle/date.
- Unpublish is the non-destructive removal path; no hard-delete control. Empty drafts may remain private.
- Images are references, not copied into each article. Real object storage/CDN, retention and backup remain deployment concerns.
- Public failures never fall back to demo posts, a draft or another article. The optional homepage journal omits unavailable content; the listing reports temporary unavailability.

## Local checks and their limits

- `pnpm test:blog-cms`: backend build plus actual blog migration on disposable PostgreSQL. Covers draft/public isolation, summary body omission, stale revisions, simultaneous same-row writes, competing published slugs, URL changes, unpublish, validation/pagination and reconnect/read persistence. Reconnect is **not** a database/server restart or restore test.
- `pnpm test:blog-editor-browser`: disposable Next application using the real editor, server action, journal and article components, actual merchant/storefront CSS and shared theme tokens. **Admin authentication/data and public article data are synthetic adapters.** Covers populated EN/AR edit/save/confirmation/publish/unpublish/conflict retention, escaped text preview/article paragraphs, unsaved fields, pending-input protection, pagination, 320/390/768/1440px, RTL, axe, browser errors and English no-JavaScript save. This is not a real merchant login, live HTTP publication or delivery/storage test.
- The running local backend separately rejected anonymous GET and POST `/admin/blog-posts` with 401. This is not customer-token isolation or an authenticated end-to-end API audit.
- Workspace typecheck and backend build pass. Earlier read-only `pnpm test:blog-ui` checks use running apps/local accounts but do not publish or test the editor.

## Upgrade and deployment acceptance

Deploy backend, dashboard and storefront together. Back up database/media, apply the additive migration using normal Medusa migration procedures, and never reseed merchant content:

```sh
pnpm install --frozen-lockfile
pnpm --filter @bubbles/backend db:migrate
```

The migration down method drops the blog table; do not roll back published content without backup and explicit approval. It was applied earlier locally for development continuity, not as deployment acceptance.

Still required before release:

- Customer-token/anonymous rejection and authorized merchant create/save/publish/unpublish through actual HTTP; public counts/slug access and cross-origin/body-limit/security review.
- Actual app/server/database restart, existing-data upgrade, backup/restore and independent installation acceptance.
- Populated full storefront shell, live metadata, real media/CDN images and authenticated editor in the target deployment. Isolated component checks do not establish these.
- Deployment database permissions, operational backup/retention and review of any direct native/database writers.

No account, key or DNS action is needed from the user during this development checkpoint. User-dependent setup remains deferred until immediately before test deployment. Blog production acceptance does not imply payment, order, Brevo or ZATCA certification.
