# Native collection and category management

**Locally implemented and accepted; not deployed acceptance.** This closes the bounded collection/category management portion of C11, not customer mutations or complete promotion management. Whole-product status: [Current checklist](CURRENT-CHECKLIST.md), **~67% estimate, not production-ready**.

## Merchant functionality

EN/AR/TR `/[locale]/taxonomy` provides collection/category tabs, 25-record pages, create, edit and explicitly confirmed empty-record deletion. Collections edit native title and URL handle. Categories edit native name, handle, description, parent, sibling rank, active and internal flags. Existing native names are merchant content and are never automatically translated.

Product detail now includes collection/category assignments: one optional native collection and up to 100 category IDs, preserving the product's unrelated content, metadata, price, inventory and publication state. Removing every category or the collection is explicit. Inactive/internal assignments remain supported native relationships; they are not a promise of public storefront visibility. Handle, membership and visibility changes can affect storefront URLs, browsing and native promotion eligibility; review storefront behavior after commercial changes.

## Backend boundary

- Authenticated **merchant-user** GET/POST `/admin/merchant-taxonomy` and GET `/admin/merchant-taxonomy/product/:id`. Customer, anonymous and API-key actors are rejected before DB/native workflow access. Existing Medusa authentication and session fencing remain in effect.
- Strict operation/field/ID/boolean/confirmation/revision allowlists; 16 KiB POST bound. No arbitrary metadata, price, stock, account or provider fields can be passed through.
- Native Medusa 2.23.2 collection/category create/update/delete and product update workflows perform mutations. SQL is used only for bounded projected reads/counts; no parallel taxonomy data store or direct business-table writes were added.
- Read-only repeatable-read snapshots, two-second SQL statement deadline, explicit projection and at most **500 collections + 500 categories**. Existing over-limit/unsupported records fail explicitly, never silently truncate. Creation of record 501 is rejected. UI pages contain at most 25 records; assignment/parent selectors use the full bounded set.
- Names up to 200 characters, handles up to 100, category description up to 2,000; control/bidi-invisible characters rejected. New/edited handles use lowercase ASCII letters, digits and single hyphens; Turkish glyphs are preserved in native names/descriptions. Rank is an integer 0–10,000. Description validation currently excludes control characters, including line breaks.
- Parent checks reject missing nodes, self-parent, cycles and moves taking **any descendant** beyond 32 levels. Parent selection supports roots and existing native categories.
- Revision digests include the bounded native state and relationship counts; product assignment revisions also include the product/current memberships. Stale forms and duplicate retries after confirmed creation are rejected before mutation.
- Medusa's locking module serializes cooperating taxonomy commands. Native workflows remain separate transactions: this is **not** a serializable transaction or global lock over external/native API writers. Configure/test a shared locking provider for replicas; do not run concurrent out-of-band taxonomy/import/catalog writers during these edits. Local native fixtures use Medusa's in-memory provider. Worker/crash/lock-loss and target-replica acceptance remain deployment work.
- Deletion requires typing the exact current handle, explicit confirmation, **zero product references (including soft-deleted products)** and no live direct children. Products are never deleted or silently detached. Native deletion is soft deletion; no restore UI is provided.
- Responses are private/no-store/no-referrer/nosniff and use generic errors. Uncertain outcomes require inspecting current native records before any follow-up; no automatic retry occurs.

## Evidence

- `tests/merchant-taxonomy.test.cjs`: six tests for admission-before-DB, strict payloads, native IDs, 100-category assignment cap/duplicates, confirmation, hierarchy cycles/missing parents and whole-subtree depth bounds.
- Disposable `scripts/fixtures/native-merchant-taxonomy.cjs`: real native workflows create/edit/reparent/change visibility/delete, collection/category assignment and detachment, unchanged product content/metadata, stale/duplicate/cycle/children/reference/wrong-handle rejection, metadata projection exclusion, the 500-record creation limit and an externally introduced over-limit dataset failing closed.
- The production-mode real dashboard browser harness now covers **36 populated route/scenarios**, adding collection pages, category pages and pagination. Open panels are checked at 320/390/1440px with axe. Real server actions exercise create/edit/delete, category parent/rank/visibility and product memberships against a stateful synthetic admin adapter; EN/AR labels, escaped injected text and Turkish redirects are checked. This is not deployed native HTTP/auth proof.
- `pnpm test:merchant-taxonomy` runs build/unit/browser checks. The disposable native suite is included in consolidated acceptance and must not run concurrently with a backend build.
- Latest consolidated evidence: [Consolidated acceptance](CONSOLIDATED-ACCEPTANCE.md), 10 local suites / 80 regression tests passed. Release exit 2 still blocks deployment approval.

## Not delivered by this feature

Customer create/edit/address/account/consent workflows; advanced promotion campaigns/rules; bulk taxonomy import/export; taxonomy-specific EN/AR content translation; more-than-bound processing; branch/subtree deletion; restore; native product/stock/payment lifecycle expansion; real-host/provider/legal/deployment/recovery acceptance. No merchant DB, provider, DNS or credentials were touched by verification.
