# bubbles commerce

> **Turkish item-list import:** recognized Turkish XLSX/UTF-8 CSV headers, semicolon/decimal-comma conventions, Turkish SKU/source text, full preview and confirmed native draft creation are locally verified. Turkish text is not mislabeled as English/Arabic; translations remain a separate edit before dashboard publication. 9 focused tests, 47 broader regressions, disposable native acceptance and synthetic browser checks pass; deployed acceptance and Turkish UI remain deferred. Overall **~53%, not production-ready**. See [import contract](docs/BULK-PRODUCT-IMPORT.md).


> **Bulk upload v1 checkpoint:** EN/AR XLSX/CSV template → validation/full preview → explicit confirmation → background native draft products/variants/prices/initial stock → per-row results. Create-only, bounded, actor-owned, no publication or existing stock changes; native/schema and isolated browser checks pass. [Scope, security and deployment gates](docs/BULK-PRODUCT-IMPORT.md). Stats exports and Turkish UI are still separate unfinished slices. Overall **~53%, not production-ready**.

> **Current notification-slice closeout:** local implementation and synthetic acceptance cover merchant recovery/verification, admission and native-card payment receipts, the existing guarded manual-shipment action, and confirmed full-refund/cancellation notices. See [coverage, exclusions and deferred deployment acceptance](docs/NOTIFICATIONS-CLOSEOUT.md). Default off; no real delivery/deployment acceptance. Overall **~53%, not production-ready**. This supersedes older notification checkpoint statements below.


> Shipment email checkpoint: committed full-order manual “mark as sent” facts now produce EN/AR notifications through the selected Medusa email provider, with a separate explicit enable flag/watermark, durable duplicate prevention and labeled Orders status. Rollback/no-send and committed native shipment acceptance pass with synthetic delivery. See [scope and rollout](docs/SHIPMENT-NOTIFICATIONS.md). Overall **~53%, not production-ready**.


> Email provider checkpoint: one installation-selected **Brevo or SendGrid** provider using Medusa's abstraction; order receipts use its public notification module, confidential recovery uses the same provider class without native content persistence, and durable dispatch deduplication remains. See [provider options](docs/NOTIFICATION-PROVIDERS.md). Guarded manual-shipment receipts now have local synthetic verification; native captured-card and confirmed full-refund/cancellation notices now pass local synthetic verification; real delivery remains unverified. Overall **~53%, not production-ready**; no account/key/DNS action needed yet.


Customizable Medusa v2 commerce template. Demo vertical: soap, branded **bubbles**. See [ARCHITECTURE.md](ARCHITECTURE.md) for approved scope, milestones and release requirements.

## Requirements and completion plan

See [Requirements and roadmap](REQUIREMENTS-AND-ROADMAP.md) for the living user-requirement register, completion steps, pending inputs and deployment gates. Crypto uses external NOWPayments only: no locally hosted crypto operators/nodes.

## Deployment — local and production

Start with [Local and production deployment](docs/DEPLOYMENT.md). It covers new local
Linux/WSL demos, existing-data upgrades, the PostgreSQL-only alternative, and the
production deployment/rehearsal path with explicit release blockers. The full-stack
Compose candidate remains runtime-unverified; this is not a launch-ready release.
Current repository M5 work is **not** included in the older M4 standalone ZIP.

## Status

**Milestone 5 is in development and source-gated off:** NOWPayments lifecycle, checkout/completion scaffolding, diagnostics and pricing checks exist but the provider is unregistered and runtime acceptance is deferred. Eleven ledger migrations are unapplied; see [payment-slice review](docs/PAYMENT-SLICE-REVIEW.md).

**Blog CMS local development checkpoint:** bilingual draft/publish/unpublish, PostgreSQL concurrency and populated isolated editor/public-component browser checks pass. Actual authenticated deployment, restart and backup/restore acceptance remain open; see [Blog CMS checks and boundaries](docs/BLOG-CMS.md). Apply its additive migration before use; never reseed merchant content.

**Current scope:** one merchant account, one shipping point and simple mark-as-sent fulfillment; no staff invitations/roles or multi-warehouse management. Brevo paid-admission receipts now have a disabled staging consumer and read-only Orders status; [scope and verification](docs/ORDER-NOTIFICATIONS.md). Native captured-card and confirmed full-refund/cancellation notices now pass local synthetic checks; non-admission shipment operations remain outside this email slice. Overall ~53%, not production-ready; user-dependent keys/accounts/DNS are deferred until immediately before test deployment.

**Self-hosted platform milestones 1–3: core implementation and local acceptance delivered; deployment gates remain.** Branding, media/content, shipping/readiness and market/currency/tax controls are documented in [platform progress](docs/PLATFORM-PROGRESS.md) and [commerce configuration](docs/COMMERCE-CONFIGURATION.md). This is not a production-ready checkout: payments/orders, ZATCA, production security, actual S3/CDN, deployed backup/restore and shared multi-process locking remain incomplete/unverified. Earlier [M2 verification](docs/M2-VERIFICATION.md), [design direction](DESIGN.md) and [visual-gate findings](docs/M2-DESIGN-GATE.md) are historical foundation-phase records, not the current platform milestone status.

Implemented:
- pnpm/Turbo workspace; Medusa 2.23.2, with built-in admin bundling disabled.
- 12 bilingual Arabic/English demo soaps, 24 variants, three collections.
- Proposed development regions: Saudi Arabia/SAR, Turkey/TRY, US/USD; SAR store default.
- One stock location with 100 units per variant, a manual shipping option, publishable API key/channel links, `WELCOME10` percentage promotion.
- Opt-in Saudi 15% VAT (tax-exclusive demo prices); product and shipping VAT verified against live cart totals.
- Local admin/customer provisioning with random, ignored credentials.
- Conditional official Stripe provider configuration. No Stripe credentials or payment processing tests yet.
- ZATCA invoice persistence model + migration **only**; no signing, submission, or legal invoice issuance.
- Development notification sink (discards messages without logging personal data; never sends email). Local file/event/locking defaults are development infrastructure only.

## Template refresh

The storefront root now uses the local **Furni** layout seed; the merchant root uses **InApp**, both rebuilt with shared Nova-derived React/Tailwind primitives and the six-color bubbles palette. Component labs remain at `/en/dev/components` and `/ar/dev/components`. See [provenance and verification](docs/TEMPLATE-REFRESH.md). The storefront has since been corrected to a Furni-first port with a live Medusa catalog and guest cart; see [Furni port details](docs/FURNI-PORT.md). The merchant now has authenticated product CRUD/publication controls; see [merchant product slice](docs/MERCHANT-PRODUCTS.md). Other merchant areas remain planned. Payment and completed orders remain unavailable.

## Toolchain

Node 22, pnpm 10.28.2, PostgreSQL 17 recommended.

```sh
corepack enable
pnpm install --frozen-lockfile
```

## Docker staging (new packaging checkpoint)

Full-stack candidate: [Docker staging guide](docs/DOCKER-STAGING.md), `deploy/compose.yaml` and `Dockerfile`. After staging configuration/provisioning/migrations, use `sh scripts/compose.sh up -d` rather than multiple terminals. Docker runtime acceptance is pending; no crypto operator is included. The root `compose.yaml` below is still PostgreSQL-only.

## Local backend — embedded database (no Docker required)

In terminal 1:

```sh
pnpm dev:db
```

This starts Postgres on **loopback only**, port 54329. It generates `.local/postgres.json` and, if absent, `apps/backend/.env` with random credentials/secrets. The generated environment opts into Saudi VAT **for demo testing**. All generated credentials and database files are Git-ignored. Existing `.env` is never overwritten; make sure it points to the intended local database. Linux npm binary symlink hydration is explicitly allowlisted in `pnpm-workspace.yaml`.

In terminal 2:

```sh
pnpm --filter @bubbles/backend db:migrate
pnpm --filter @bubbles/backend seed
pnpm dev:accounts
pnpm dev:backend
```

API listens on `0.0.0.0:9000`; `/health` is the health check. There is no website at `/` yet. Keep the development API behind trusted network access; local demo accounts have admin privileges. Actual account credentials are in `.local/accounts.json`, not in this README. The account helper only targets loopback databases and is not a production onboarding tool. If you intentionally recreate the database, clear `adminCreated` from the local account file before rerunning provisioning.

To run smoke checks in another terminal:

```sh
pnpm typecheck
pnpm build
pnpm --filter @bubbles/backend test:seed
pnpm test:smoke
```

`test:smoke` requires the running local API, seeded demo accounts and `SA_VAT_ENABLED=true` applied during seeding. It creates a development cart, checks VAT/shipping/promotion and authentication, and attempts an oversell which must be rejected. It does not complete an order, reserve stock or charge money. `test:seed` assumes a clean demo catalog; not intended for a merchant database with extra records.

### Alternative: Docker or existing Postgres

Set `POSTGRES_PASSWORD` in your shell, then `docker compose up -d` on a Docker-enabled machine. Copy `apps/backend/.env.example` to `apps/backend/.env`, set the matching database URL, independent JWT/cookie secrets and explicit CORS origins. Set `SA_VAT_ENABLED=true` only if desired, then run the same migration/seed/account commands. Do not run `dev:db` when using Docker/external Postgres.

### Seed safety

Development only; blocked when `NODE_ENV=production`. Serial reruns skip existing product handles, do not reset stock or merchant content, and reuse seeded records. Demo drafts marked `metadata.demo` may be published and assigned a collection. Do not run this against merchant data or run multiple seeds concurrently. It is not a transactional import/migration system. Disabling `SA_VAT_ENABLED` later does not delete an existing tax configuration.

Products remain clearly marked as demo with `media_pending`; final media and specifications are required before release. No medical claims, reviews or certifications are invented. Orders are not fabricated for dashboard metrics: the Admin orders endpoint is verified as an empty list before checkout work.

## Payments and compliance

Release scope: Stripe, Moyasar, Apple Pay, Tabby, Tamara, mada, STC Pay, iyzico and PayTR; configurable 15% VAT; built-in ZATCA e-invoicing.

Only manual payment is enabled in the tested development configuration. Set `STRIPE_API_KEY` and `STRIPE_WEBHOOK_SECRET` together to register the official Stripe provider; link its provider ID to supported regions as part of payment onboarding. Test mode and signed webhook/refund reconciliation must be verified before use. Prefer Medusa's native `/hooks/payment/[provider]` route instead of a duplicate custom Stripe webhook.

Other gateways remain later work. Methods such as mada/Apple Pay/STC Pay are routed through eligible gateways rather than implemented twice. ZATCA currently has a migrated database table only; **it is not compliant e-invoicing**. Merchant onboarding, gateway sandbox tests, production infrastructure, and qualified tax/legal review are release blockers. The development notification sink is forbidden in production; real delivery is M5 work.

Both frontends support Arabic/English, RTL/LTR layouts, responsive behavior and system-language detection with a manual override. Stock/placeholder media is permitted until final media is supplied.

## Historical isolated-demo verification (not current deployment acceptance)

- Dependency install, TypeScript and backend build passed.
- Fresh database migrations, seed twice, and duplicate-count checks passed on an isolated verification database.
- ZATCA migration/table query passed.
- API health; unauthorized admin/store access rejection; bad-password rejection; admin/customer login passed.
- Store API returns 12 bilingual products; 24 inventory items have 100 units each.
- Cart add, oversell rejection, shipping, 15% product/shipping VAT, and `WELCOME10` passed.
- Admin customers, inventory and empty orders list passed.

Known dependency warning: Medusa's transitive built-in dashboard includes `cva` requesting TypeScript >=6; backend pins 5.9.3 and passes typecheck/build. That dashboard is not bundled and does not dictate the future custom frontends' dependencies. No production infrastructure, gateway charge/webhook, or full purchase E2E has been verified.

## Frontend component previews (Milestone 2)

```sh
pnpm build
# In separate terminals:
pnpm --filter @bubbles/storefront start
pnpm --filter @bubbles/dashboard start
```

Preview ports: 3000 (storefront shell) and 3001 (merchant shell). Both provide `/ar/dev/components` and `/en/dev/components`; root uses browser-language detection with a saved manual override. Components come from the same UI package and include working dialog, drawer, form validation, size/quantity and example-table controls. Nothing in the preview submits an order or makes payments.

For hot reload: `pnpm dev:storefront` and `pnpm dev:dashboard`. Test with `pnpm test:locale`, `pnpm test:contrast`, and, while both frontends run, `pnpm test:ui`. These tests pass; **the separate taste-skill gate does not** (61 open findings). M2 acceptance stays open. The user subsequently authorized a scoped Furni correction and live cart wiring; this does not mark the full M3 milestone complete. Detailed limitations and reproduction steps are in the M2 report.

## Furni storefront and live guest cart

Copy `apps/storefront/.env.example` to `.env.local` and configure the seeded Medusa **publishable Store API key** (not an admin token). Run the backend before the storefront. Native server-side fetch keeps browser requests same-origin; no second commerce client library is added.

Storefront pages: home, shop, about, services, journal, contact, cart, checkout, product details and guarded order status. Cart supports live add/update/remove, coupons, address, tax and shipping. Checkout currently uses Saudi Arabia/SAR only. Payment, contact delivery and newsletter sending are not enabled. Customer registration/sign-in, profile, saved addresses and order-history reads are now implemented; see [customer accounts](docs/CUSTOMER-ACCOUNTS.md). Original Furni furniture imagery is retained temporarily to review layout fidelity and is explicitly labelled; final soap photography is still needed.

Run `pnpm test:furni` for the storefront suite, `pnpm test:shells` for both applications, and `pnpm test:ui` for the independent labs. See [full provenance, scope and checks](docs/FURNI-PORT.md).

### Store browsing continuation

The shop now supports bilingual search, collection/in-stock filters, name/price sorting and pagination in the URL. Product routes are `/ar/products/[handle]` and `/en/products/[handle]`; collection routes use `/[locale]/collections/[handle]`. Product pages select size and quantity with live availability before adding to Medusa. Furni motion/layout is preserved. Run `pnpm test:catalog` and `pnpm test:browse`; see [scope and verification](docs/STOREFRONT-BROWSING.md). Customer accounts were added in the subsequent [account continuation](docs/CUSTOMER-ACCOUNTS.md); payments and completed orders remain pending.

### Customer account continuation

`/ar/account` and `/en/account` now support registration, sign-in/out, profile edits, saved-address create/edit/remove and authenticated order-history reads from Medusa. Recovery/verification email and payment completion remain disabled; saved addresses are not automatically applied to checkout yet. `pnpm test:customer` exercises the flows and cross-customer mutation rejection against the local seeded backend. See [security boundaries and verification](docs/CUSTOMER-ACCOUNTS.md).

**Merchant controls:** the approved custom dashboard scope includes adding/editing/removing products, variants/prices/images/inventory and creating/managing promotions. The InApp dashboard now supports staff sign-in, live product listing, draft creation, information editing, publication/unpublication and confirmed removal. Simple existing-currency prices, draft variant creation/removal, option-value expansion and per-location stock adjustment are now connected. Product image upload/order/thumbnail/detach is now connected; simple order-wide percentage offers are now connected.

### Merchant product-management slice

Dashboard root now requires Medusa **staff** sign-in (`/ar/login`, `/en/login`), not a customer login. Real catalog routes: `/[locale]/products`, `/[locale]/products/new`, `/[locale]/products/[id]`. New drafts use one SAR-priced variant with managed inventory and no stock. Existing product names/descriptions/handle can be edited; publish/unpublish and typed-confirmation removal are connected. Variant/SKU/simple base-price editing, draft variant/value addition/removal and simple per-location stock adjustment are connected. Product image upload/order/thumbnail/detach is connected; simple percentage offers are connected; operational orders/customers remain planned. No fake KPI values are shown.

Set the server-only backend URL using `apps/dashboard/.env.example`. Local development staff credentials remain in ignored `.local/accounts.json` (prepared by the existing `pnpm dev:accounts` helper), never frontend source. Run `pnpm test:merchant-validation`, `pnpm test:merchant` and `pnpm test:variants`; see [scope, security boundaries and verification](docs/MERCHANT-PRODUCTS.md).

Merchant continuation: [prices, variants and stock — supported scope, concurrency limits and live-cart verification](docs/MERCHANT-VARIANTS-STOCK.md).

Merchant images: [scope, supplied-image mapping, storage limits and verification](docs/MERCHANT-MEDIA.md). Run `pnpm test:media` against the running local apps.

Merchant offers: [supported percentage-offer scope and limits](docs/MERCHANT-OFFERS.md). Run `pnpm test:offer-validation` and `pnpm test:offers`.

Supplied brand media is now integrated across the Furni storefront, with transparent product imagery, wordmarks, favicon and lifestyle photography: [mapping, preparation and verification](docs/BRAND-MEDIA.md). Run `pnpm test:brand-media`.

Embedded merchant preview: the local preview opts into secure partitioned session cookies for cross-site HTTPS embedding. Standard deployments remain SameSite=Lax by default. See `apps/dashboard/.env.example` and the embedded-preview section in [merchant auth architecture](docs/MERCHANT-AUTH-ARCHITECTURE.md). Regression: `pnpm test:merchant-embedded`.

## Standalone bubbles project download

Download [`bubbles-project.zip`](bubbles-project.zip) from the repository root using GitHub’s **Download raw file** button. This contains only the bubbles application, assets, tests and documentation—not the original `_templates` library, credentials, local database, uploads or installed dependencies. Extract it and begin with `bubbles-local/START-HERE-WINDOWS.md`. Fresh accounts and frontend environment files are generated during setup.

## Approved six-product catalog

For an existing local development database, run `pnpm catalog:reconcile` to preview, then `pnpm catalog:reconcile --apply` to preserve real products, withdraw known legacy demo records and create missing products as unpriced drafts. See [the reconciliation guide](docs/CATALOG-RECONCILIATION.md) before applying. No user prices or stock are inferred; complete new drafts in the merchant dashboard before publication.

### Checkout delivery milestone

Contact/address validation and delivery confirmation are available in English and Arabic; payments and order placement remain disabled. See [checkout delivery notes](docs/CHECKOUT-DELIVERY.md) for verification and pre-production boundaries, including shipping-profile coverage. Run `pnpm test:checkout-validation` for pure validation tests and `pnpm test:checkout` against a disposable local development database.

### Self-hosted merchant branding

The platform conversion targets one independent installation per merchant, with bubbles as the first configured client. Dashboard `/en/settings` and `/ar/settings` manage the initial public branding foundation. See [platform progress and deployment boundaries](docs/PLATFORM-PROGRESS.md). Media/content configuration and merchant shipping/readiness remain the next milestones; payments/orders remain disabled.

Native captured-card staging receipt scope and verification: [NATIVE-CARD-RECEIPTS.md](docs/NATIVE-CARD-RECEIPTS.md).

Guarded full-refund/cancellation staging notices: [REFUND-CANCELLATION-NOTICES.md](docs/REFUND-CANCELLATION-NOTICES.md).
