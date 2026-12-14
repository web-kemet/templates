# Run bubbles locally on Windows (WSL2 + Ubuntu)

This route avoids Arena's embedded-preview cookie transport. The current dashboard is a partial admin, not a production-complete storefront. No hosting account, payment credentials or real email address is needed for the existing development login.

> **Current source vs archive:** [Deployment](DEPLOYMENT.md) is the primary combined
> local/production guide. The root standalone ZIP remains an older M4 checkpoint;
> it has not been rebuilt with current M5/deployment work. To develop the latest source,
> obtain an approved repository checkout under your WSL home and run the matching
> lockfile/code. The archive steps below describe that archive, not latest M5 acceptance.
>
> **Existing data:** do not run seed/account/frontend demo helpers against a merchant
> database as an upgrade. Back up data/media/configuration, review migrations and use
> the existing-data procedure in the primary guide. No payment/provider keys are needed
> locally; leave crypto flags false. Both checkout source gates remain closed.

## 1. Install WSL2

In **Windows PowerShell as Administrator**:

```powershell
wsl --install -d Ubuntu
```

Restart Windows if requested. Open **Ubuntu** from the Start menu. Complete its Linux username/password setup. Use a normal Ubuntu user, not root. If WSL is already installed, do not reinstall it; open the existing Ubuntu distribution. WSL requires supported Windows, virtualization and any organization-required administrator approval.

Everything below runs in the **Ubuntu terminal**, not PowerShell. Node installed on Windows is not the Node installation used inside WSL.

## 2. Install Linux tools and Node 22

```bash
sudo apt update
sudo apt install -y git curl ca-certificates unzip build-essential libicu-dev

git clone --depth 1 --branch v0.40.3 https://github.com/nvm-sh/nvm.git "$HOME/.nvm"
. "$HOME/.nvm/nvm.sh"
nvm install 22
nvm use 22
```

If you already use nvm, skip cloning it and source your existing installation. For future terminals, source `~/.nvm/nvm.sh` and run `nvm use 22`, or add its standard initialization to `~/.bashrc`.

Enable the project package manager:

```bash
corepack enable
corepack prepare pnpm@10.28.2 --activate
node --version
pnpm --version
```

Expected: Node **v22.x**, pnpm **10.28.2**. If your Node distribution lacks Corepack, install the pinned package manager instead: `npm install --global pnpm@10.28.2`. Do not install/use a second pnpm version for this project.

## 3. Extract the current project ZIP

Download `bubbles-project.zip` from the root of the `arena/36416a84-templates` branch to Windows Downloads. Open the ZIP file on GitHub and select **Download raw file** (the download icon); do not select the repository-wide Code → Download ZIP. In Ubuntu, replace `YOUR_WINDOWS_USER` below with the Windows user folder name:

```bash
mkdir -p ~/projects
unzip /mnt/c/Users/YOUR_WINDOWS_USER/Downloads/bubbles-project.zip -d ~/projects
cd ~/projects/bubbles-local
pnpm install --frozen-lockfile
```

Keep the working project under Ubuntu's home (`~/projects`), not OneDrive or `/mnt/c`, for filesystem watchers/native dependencies. The ZIP contains its checkpoint application source, lockfile and assets—not sandbox credentials, `.env` files, uploads, databases, installed modules, Git history or the large original template library. Relevant source attribution is retained in `THIRD_PARTY_NOTICES.md` and docs.

## 4. Start the local development database — terminal 1

```bash
cd ~/projects/bubbles-local
pnpm dev:db
```

Leave it running. It initializes an embedded Linux PostgreSQL database on `127.0.0.1:54329`, and creates `apps/backend/.env` with generated local credentials/secrets **only if that file does not already exist**. Docker is not needed for this path.

If you see an embedded-Postgres native-library/architecture error, stop and share that error (not secrets). The existing embedded launcher has been exercised on Linux x64 in the sandbox; this guide is not a claim of testing your particular WSL installation. `compose.yaml` provides an alternative PostgreSQL path if needed.

## 5. New disposable demo only: migrate, seed and provision accounts — terminal 2

Only continue with this section for a new disposable local demo database. For restored
or existing merchant data, use the non-seeding upgrade procedure in [Deployment](DEPLOYMENT.md).

Open another Ubuntu terminal. Initialize Node if needed (`. ~/.nvm/nvm.sh && nvm use 22`), then:

```bash
cd ~/projects/bubbles-local
pnpm --filter @bubbles/backend db:migrate
pnpm --filter @bubbles/backend seed
pnpm dev:accounts
pnpm dev:backend
```

Leave the backend running. Do not proceed past a failed command. The seed creates twelve demo products, channels/regions/shipping and a development publishable API key. Account provisioning generates fresh random staff/customer passwords in `.local/accounts.json`. You do not use the earlier sandbox password.

## 6. Configure and run the storefront — terminal 3

With the database and backend running:

```bash
cd ~/projects/bubbles-local
pnpm dev:frontends
pnpm dev:storefront
```

The frontend helper authenticates against your local backend and writes the local storefront publishable key and dashboard config. It refuses non-loopback database configurations, never prints tokens and preserves existing frontend env files. The fresh dashboard configuration turns **off** Arena embedded-preview mode and temporary diagnostics. It does not change your database or passwords.

Leave this terminal running.

## 7. Start the dashboard — terminal 4

```bash
cd ~/projects/bubbles-local
pnpm dev:dashboard
```

Leave this terminal running. All four terminals must use Node 22 and the same extracted project.

## 8. Open it in Windows Chrome

- Storefront: **http://localhost:3000/en**
- Merchant: **http://localhost:3001/en/login**
- Backend health: **http://localhost:9000/health**

Open these directly in Chrome, **not inside Arena**. Windows normally forwards localhost to WSL2 services. If health cannot be reached, check that each terminal is still running, ports are free and Windows/WSL networking/firewall permits local access. Do not expose these development services to the public internet.

For the new local staff credentials, run in another Ubuntu terminal:

```bash
cd ~/projects/bubbles-local
node -e 'const a=JSON.parse(require("fs").readFileSync(".local/accounts.json","utf8")); console.log("Email:",a.admin.email); console.log("Password:",a.admin.password)'
```

This deliberately displays your **local** password on your own terminal. Keep it private. The `.example` email works for development password login; email recovery/delivery are not implemented. Do not send `.local/accounts.json`, environment files or token values in chat or commit them.

### First local acceptance check

1. Sign into the merchant.
2. Confirm five recently updated product rows on Overview.
3. Click **Manage products**: the full list should have twelve seeded products.
4. Reload and open a product: you should remain signed in.
5. Open Discounts & offers, then sign out.

Local integration tests already passed in the sandbox. This check establishes whether your actual Windows/WSL environment works; it is not presumed to have passed until you try it.

## Reconcile the six actual products

Once the backend is running, preview the brand-catalog changes from a spare Ubuntu terminal:

```bash
cd ~/projects/bubbles-local
pnpm catalog:reconcile
```

Review the listed handles, then apply explicitly with `pnpm catalog:reconcile --apply`. See `docs/CATALOG-RECONCILIATION.md`. Existing correct products and edits are preserved; irrelevant original demos are withdrawn as drafts, not deleted. Missing real products are created as unpriced, unstocked drafts with supplied images. Set approved specifications, a first SAR price and real stock before publishing; this does not invent sale prices or quantities. Your Windows DB is changed only when you run the apply command locally. The twelve-product check above describes the initial seed, not the post-reconciliation catalog.

## Optional: restore supplied product photos to local Medusa

With the backend running, run once from a spare Ubuntu terminal:

```bash
node scripts/import-brand-media.mjs
node scripts/apply-cutout-media.mjs
```

These attach photos/cutouts only to exact matching scents and preserve galleries as documented. Other supplied assets, logos and lifestyle placements are already included in frontend public files. Sandbox uploaded files/database state were not exported. Four unmatched scents are not silently created as products.

## Troubleshooting / stopping

- `ECONNREFUSED` on 54329: database terminal is not ready/running.
- `ECONNREFUSED` on 9000: backend is not ready/running.
- Empty storefront / missing key: run `pnpm dev:frontends` after seed and backend startup. If it preserves an existing env file, inspect that file locally; restart frontend processes after changes.
- Login rate limit: wait for the 15-minute window, or restart the **development dashboard only** after repeated test attempts. Do not weaken production limits or recreate accounts.
- Missing images: run the optional local imports; the original source images and their optimized public derivatives are in the ZIP.
- A port is already occupied: stop the other local application. Do not randomly change one port without updating env/CORS and frontend configuration.
- To stop: Ctrl+C each frontend/backend first, then Ctrl+C the database terminal. Local DB data remains under `.local/` for the next run. Do not delete `.local/` unless you intentionally want to lose that local data.

No payments, completed orders, production staff roles, password recovery or compliant ZATCA issuance are implied by local startup.

### Checkout contact and delivery

Open `/en/checkout` or `/ar/checkout` after adding a priced, stocked product to the cart. Save delivery details, choose a delivery method and confirm it. Billing currently uses the delivery address. Payments and order placement remain disabled. See `docs/CHECKOUT-DELIVERY.md` for test commands and known fulfillment/provider limitations.

### Merchant branding foundation

After starting backend and dashboard, open `/en/settings` or `/ar/settings` on the dashboard. Existing Medusa administrators can set public names/descriptions, logo/favicon URLs, contact/social details, palette and storefront languages. Upload/storage controls come in the media milestone; use existing local asset paths or HTTPS image URLs for now. Saving a stale tab requires reloading before retrying. Public configuration persists in the Medusa database under store metadata and is not included in the ZIP. No new seed or database migration is necessary. Do not place gateway keys or passwords in these public fields.

Deploy backend, dashboard and storefront together. `pnpm test:brand-settings` mutates and restores public settings against your local development database—never run it on a live client store. See `docs/PLATFORM-PROGRESS.md` for verification and role/locking limitations.

### Draft/publish storefront copy

Dashboard `/en/content` or `/ar/content` now manages initial storefront copy, header navigation and policy text. Save draft does not change the live storefront; Publish content does. See `docs/STOREFRONT-CONTENT.md` for limits, verification and remaining media work. Deploy backend and frontend together; no new seed/migration is required. Existing defaults preserve the bubbles presentation. Database content is not bundled into the ZIP.

### Media library and hero imagery

Open dashboard `/en/media` or `/ar/media`, upload a static JPEG/PNG/WebP and supply bilingual descriptions. Copy its `/media/...` URL into branding or Content image fields. Content now supports 1–6 hero/showcase slots with separate background/product images and bilingual alternative text. Draft changes remain private until published.

Run `pnpm install --frozen-lockfile` after updating; the backend now directly depends on Sharp. Media uploads are decoded/re-encoded, not trusted by filename. See `docs/MEDIA-LIBRARY.md` for limits, S3 configuration, backups and unresolved deployment checks. Development uses existing local uploads; production now requires S3-compatible storage. Upload bytes are not included in the ZIP.

### Homepage merchandising and footer

Content now includes visible homepage sections, Why/Lifestyle/About copy and imagery, footer link groups and exact product targets. Enter a published product handle in a slide's optional target field, or leave it empty to keep search navigation. Featured handles select up to three products. Publication rejects missing/draft/wrong-channel targets. See `docs/STOREFRONT-CONTENT.md`; `pnpm test:merchandising` runs only against a disposable development database and restores its temporary changes.

**Untested deployment requirements:** verify real S3/CDN access and perform a deployed database plus object-storage backup/restore drill before launch. Neither check is replaced by local browser tests.


### Markets, taxes and shipping (Milestone 3)

Dashboard `/en/commerce` or `/ar/commerce` controls default market/currency, country default tax/optional VAT and explicit automatic-tax and price-inclusion settings. Ordinary base prices use currency inclusion; region-specific prices use region inclusion. Dashboard `/en/shipping` or `/ar/shipping` manages shipping profiles, location links, shipping fulfillment sets, country zones and manual flat rates. Each product edit page has readiness checks and confirmed profile assignment. These settings are live on save, not storefront-content drafts.

New product/variant prices use the configured default currency. Existing merchant products are never automatically repriced, stocked, republished or profile-assigned. Existing default-currency installations resolve an unambiguous matching market without migration. Configure new market prices and country shipping rates before changing a live default. No currency conversion, live carriers, payment completion or ZATCA compliance is implied.

See `docs/COMMERCE-CONFIGURATION.md` for the workflow, tax semantics, simple-vs-advanced safeguards and local test commands. Backend/dashboard/storefront must update together; no reseed or new migration is needed. Local acceptance includes EUR pricing/delivery, 15% exclusive/inclusive/tax-off arithmetic, English/Arabic/RTL, responsive/axe and no-JavaScript profile save. Live tax choices still require your accountant; production DB+media restore, real S3/CDN and shared locking remain unverified deployment gates.

### Blog CMS implementation checkpoint (Milestone 4)

This release adds a `blog` module and additive database migration. Unlike the earlier configuration-only updates, **run the normal Medusa migration command before using these new blog pages**. Back up existing data first; never reseed an existing merchant to upgrade. Deploy/restart backend, dashboard and storefront together.

Dashboard `/en/blog` or `/ar/blog` now supports bilingual article drafts, saved text preview and explicit publication/unpublication. Storefront articles use `/en/blog/{slug}` and `/ar/blog/{slug}`. Homepage recent articles come from published posts; no invented demo stories are inserted. Cover images use the existing media library URLs. This first editor uses plain-text paragraphs, not arbitrary HTML/rich blocks.

See `docs/BLOG-CMS.md`. Typechecks/builds and read-only listing UI checks passed; editor/publication/API/persistence/security and deployed migration acceptance are **deferred to deployment**, unless a check blocks development. Do not infer those checks passed from successful local startup.

## Optional Docker staging packaging (new, runtime verification pending)

A full-stack Compose candidate now exists separately from the old root database-only
Compose file. Use Docker Desktop with WSL2/Linux containers and follow
[Docker staging setup](DOCKER-STAGING.md). After configuration, provisioning and explicit
migrations, `sh scripts/compose.sh up -d` runs services in the background without
multiple Ubuntu terminals. Existing WSL setup remains supported. The new stack requires
HTTPS hostnames and external S3 media; it is not yet a validated one-click installer.
No local crypto operator is included. The downloadable ZIP may lag development; verify
it contains `deploy/compose.yaml` before following the new guide from an archive.
