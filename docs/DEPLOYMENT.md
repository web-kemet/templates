# Local and production deployment

> **CloudPanel/shared Nginx:** use [CloudPanel staging](CLOUDPANEL-STAGING.md), not the
> direct-Caddy wrapper below. Local configuration only; host changes remain paused.

> Current delivery gates: [Current checklist](CURRENT-CHECKLIST.md). Run [consolidated local acceptance](CONSOLIDATED-ACCEPTANCE.md) before target deployment; it does not replace deployed acceptance.

This is the primary deployment entry point for the current repository source.

For developer/operator-owned infrastructure, email and encryption settings, start with the root [`.env.example`](../.env.example) and [environment setup/ownership guide](OPERATOR-ENVIRONMENT.md). The full-stack wrapper reads `deploy/.env`, not a shared root `.env`.

**Release status:** development candidate, not a production-approved commerce release.
M5 payment code exists but NOWPayments is unregistered, both source release gates are
closed. Migration state is installation-specific; inventory and apply additive migrations only through the documented upgrade procedure.
Blog/payment/runtime acceptance is still deferred. Nothing in this guide authorizes
payment activation or claims completed security, legal, ZATCA, S3/CDN or restore checks.

The standalone `bubbles-project.zip` remains an older M4 checkpoint; it has **not** been
rebuilt with the current M5 work. Do not use it as the current deployment artifact.
Use an approved, versioned repository checkout/artifact and deploy matching backend,
storefront and dashboard versions. Do not mix source, migrations or image tags.

For a new empty full-stack database, use [non-demo fresh provisioning](FRESH-INSTALLATION.md). Track integrated progress in the [staging launch checklist](STAGING-LAUNCH.md).

## 1. Choose the correct deployment path

| Path | Intended use | Database/media | Start method |
| --- | --- | --- | --- |
| Local Linux / WSL2 | Disposable demo or isolated local development | Embedded PostgreSQL 17 on 54329; local media | pnpm dev commands below |
| Local with Docker PostgreSQL | Alternative local database only | Root `compose.yaml`, PostgreSQL on loopback 5432 | docker compose + host pnpm apps |
| Full-stack staging | Deployment rehearsal with production-like HTTPS | `deploy/compose.yaml`, PostgreSQL/Redis, external S3 | `sh scripts/compose.sh ...` |
| Production | Future accepted, independently hosted merchant release | Separate project/DB/media/secrets/backups | Same full-stack candidate only after release gates pass |

The full-stack Compose candidate is not a localhost-HTTP profile: it requires three
HTTPS hostnames and configured media (S3 by default, or explicit persistent local staging). Root `compose.yaml` is database-only.
The wrapper always selects `deploy/compose.yaml` and `deploy/.env`; root docker compose
commands do not. Docker was unavailable in the development sandbox, so image builds,
actual Compose execution, ingress and service runtime remain unverified.

## 2. Local deployment: Linux / macOS considerations / Windows WSL2

Use Node **22.x**, pnpm **10.28.2**, Git and a supported PostgreSQL 17 environment.
The embedded launcher has prior Linux x64 development use; native binary support on
your platform is not guaranteed. Windows users should use Ubuntu under WSL2 and keep
source under `~/projects`, not OneDrive or `/mnt/c`; see [Windows setup](WINDOWS-LOCAL-SETUP.md).
For macOS/unsupported embedded binaries, use an independently configured local PostgreSQL
or the database-only Docker alternative below; do not assume embedded Linux acceptance
covers macOS. Never run development setup against a merchant production database.

From the application repository root, with Node 22 selected:

```sh
corepack enable
corepack prepare pnpm@10.28.2 --activate
pnpm install --frozen-lockfile
```

If your Node distribution lacks Corepack, install the pinned pnpm version through your
approved toolchain (`npm install --global pnpm@10.28.2`), not a second arbitrary version.
Use existing env files as-is until you have reviewed their target; never overwrite them
or copy secrets into chat. The local helper only creates `apps/backend/.env` if absent.

### A. Brand-new disposable local demo only

Terminal 1:

```sh
pnpm dev:db
```

This keeps embedded PostgreSQL running on `127.0.0.1:54329`. Database files and generated
credentials remain in ignored `.local/`; generated JWT/cookie secrets remain local.
The helper opts into Saudi VAT for demo testing, not merchant tax/legal approval.
If an existing `apps/backend/.env` points elsewhere, starting this helper does not switch
it to the new database. Verify the target privately before any subsequent command.

Terminal 2, **only after confirming this is a new disposable demo database**:

```sh
pnpm --filter @bubbles/backend db:migrate
pnpm --filter @bubbles/backend seed
pnpm dev:accounts
pnpm dev:backend
```

These are explicit operator actions, not commands run while writing this guide.
`db:migrate` changes schema. `seed` creates demo catalog/channel/market/shipping data;
it is **not an upgrade/provisioning command for an existing merchant**. `dev:accounts`
creates local demo accounts and stores generated credentials in `.local/accounts.json`.
Keep that file private. Do not reuse sandbox or previously exposed credentials.
Do not continue after a failed migration/seed/provisioning command.

Terminal 3, once the backend is listening:

```sh
pnpm dev:frontends
pnpm dev:storefront
```

`dev:frontends` is a demo-specific local key/configuration helper, not a generic merchant
installer. It requires the seeded development publishable key and local account file,
refuses non-loopback DB targets, preserves existing frontend env files and prints no
tokens. Review preserved files if ports/configuration differ.

Terminal 4:

```sh
pnpm dev:dashboard
```

Open `http://localhost:3000/en` or `/ar` for the store, and
`http://localhost:3001/en` or `/ar` for merchant login. Backend health is
`http://localhost:9000/health`; the backend root is not the storefront. Use one consistent
browser hostname. Both frontends use server-side backend URLs and relative browser
routes; never configure a remote customer's browser to call its own localhost.

Defaults: `MEDIA_STORAGE=local`, `MERCHANT_SECURE_COOKIES=false`,
`MERCHANT_EMBEDDED_PREVIEW=false`, `MERCHANT_AUTH_DIAGNOSTICS=false`, and all crypto flags
absent/false. Provider secrets are unnecessary for ordinary local development. Do not
set NOWPayments flags true to "try the UI": closed source gates reject activation.
Development servers bind 0.0.0.0; protect them with a firewall/trusted network and do
not expose privileged demo accounts or local upload endpoints to the internet.

Stop app terminals with Ctrl+C, then stop the database terminal last. Do not delete
`.local/`, the database directory, uploads or env files to fix login/upgrade problems.
Those can contain the only copy of local data. Back up before intentional resets.

### B. Existing local merchant / restored data

- Do **not** run seed, dev:accounts or dev:frontends as an upgrade shortcut.
- Back up the database, local uploads/object storage and protected configuration.
- Preserve merchant accounts, prices, inventory, publication state and Store key/channel.
- Install the matching lockfile, review migrations, stop writers and apply the selected
  migration procedure deliberately. Default local db:migrate can also run associated
  Medusa scripts/link/search synchronization; review these effects before use.
- Manually maintain `apps/backend/.env`, `apps/storefront/.env.local` and
  `apps/dashboard/.env.local` from their respective `.env.example` contracts. Use existing
  merchant credentials and the correct installation's Store publishable key. No admin
  bearer/password belongs in storefront configuration.
- Start the three app dev commands after migration success. Recheck media URLs and
  commerce/channel/region configuration; code updates do not transfer media or data.

### C. Alternative local PostgreSQL with Docker

Use this **instead of** `pnpm dev:db`. Set a fresh `POSTGRES_PASSWORD` privately in your
shell, then from the repository root:

```sh
docker compose -f compose.yaml up -d postgres
```

Review/create `apps/backend/.env` from its example without overwriting an existing file.
Set DATABASE_URL for user/database `bubbles`, matching password, host `127.0.0.1`, port
5432; URL-encode nonhex passwords correctly. Generate independent JWT/COOKIE secrets.
Keep development mode/local media and exact localhost CORS origins. Then follow either
the new-demo or existing-data procedure above. Root Compose binds only DB port 5432
to loopback and retains its named volume. Do not run both database launchers against
one directory or confuse port 5432 with embedded port 54329.

## 3. Production deployment path — blocked until acceptance

The executable packaging candidate is documented in [Docker staging](DOCKER-STAGING.md).
Rehearse it on an isolated staging installation first. There is no separate certified
production manifest, one-click clean installer, or accepted zero-downtime/multi-replica
upgrade path. Using NODE_ENV=production is not production certification.

### Required before scheduling production

- An approved application release and matched immutable image tag; lockfile, migration
  review, dependency/image vulnerability review and an owner for rollback/restore.
- Linux host with Docker Engine/Compose v2, three merchant hostnames/DNS, reachable
  80/443 for direct Caddy TLS and restricted administrative access. Current ingress is
  direct-to-Caddy; another upstream proxy/CDN topology needs separate trust verification.
- Independent merchant project name, DB/Redis volumes, secrets, S3 bucket or genuinely
  isolated storage policy, public HTTPS media URL and off-host encrypted backups.
  Never reuse a staging project's DB/bucket/keys for production writes.
- Existing configured merchant records or a separately reviewed clean provisioning
  plan: staff access, Store publishable key/channel, inventory/stock location, market,
  currency, taxes and shipping. Compose creates no merchant accounts/catalog/links.
  A fresh-install provisioning wizard is not implemented; do not replace it with demo seed.
- Real S3/CDN upload/read/delete/access checks and an isolated database + object restore
  drill. S3 remains the default. Persistent local-media staging requires explicit opt-in
  and independent media backup; see [LOCAL-MEDIA-STAGING.md](LOCAL-MEDIA-STAGING.md).
- Production auth/cookie/HTTPS/CSRF/rate-limit/security acceptance and real transactional
  messaging configuration. The development notification sink is forbidden in production;
  actual notification/receipt delivery is not delivered by this Compose manifest.
- Payment release and qualified legal/settlement approval if payment acceptance is to
  be offered. Current NOWPayments remains blocked. No local crypto node/operator may
  be installed as a workaround; Türkiye crypto checkout remains blocked.

### Prepare environment and images (rehearse on staging first)

Use the repository root, not the old standalone ZIP. For a **new** deployment env only:

```sh
# If deploy/.env already exists, preserve and review it instead of copying over it.
cp deploy/.env.example deploy/.env
chmod 600 deploy/.env
```

Privately set a unique stable COMPOSE_PROJECT_NAME (for example `brand-prod`), a
release-specific APP_IMAGE_TAG, real STOREFRONT_HOST/DASHBOARD_HOST/BACKEND_HOST,
TLS_EMAIL, independent database/Redis/JWT/cookie secrets and S3 parameters. Generate
each secret independently; `openssl rand -hex 32` avoids URL-escaping errors in composed
DB/Redis URLs. Set the existing merchant's MEDUSA_PUBLISHABLE_KEY. Never paste env files,
rendered Compose output, credentials or backup contents into chat/version control.

The manifest passes no payment credentials and explicitly keeps crypto flags false.
Do not inject real secrets as Docker build arguments or NEXT_PUBLIC_* variables.
Do not assume setting keys or flags registers the unregistered provider. The backend
and storefront both reject attempted source-gated checkout activation at startup/build.

On a Docker-enabled build host (these commands have **not** been executed in Arena):

```sh
sh scripts/compose.sh config --quiet
sh scripts/compose.sh build backend
sh scripts/compose.sh build storefront
sh scripts/compose.sh build dashboard
```

Prefer CI/off-host builds with reviewed image provenance; transfer all three matching
images securely to the deployment host. Private-registry automation/digest pinning are
not supplied. Avoid building all apps concurrently on the initial small host. Current
2 CPU / 8GB RAM target is a budget, not a tested load/capacity guarantee.

### Restore/provision, migrate, start

```sh
sh scripts/compose.sh up -d postgres redis
sh scripts/compose.sh ps
```

Before import/migration, prove the target project/volume identity and back up existing
data. Restore a reviewed compatible dump through the deployment team's procedure;
never copy live PostgreSQL files across major versions. Restore media separately.
For an existing upgrade, stop **all** application replicas, workers, scripts and external
writers before changing schema or versions. Stopping one container does not prove no
workflow can resume. Current barrier migration upgrade/downgrade refuses occupied
slots, including historical deleted rows; do not clear them to force a migration.

Once backups/provisioning and migration review are approved:

```sh
sh scripts/compose.sh --profile tools run --rm migrate
# Only after migration success and all release checks:
sh scripts/compose.sh up -d backend storefront dashboard proxy
sh scripts/compose.sh ps
```

The migration tool applies registered module migrations with `--skip-scripts
--skip-links --skip-search`. It does not seed, create staff/keys, synchronize new module
links or replace content. Review required link/search synchronization separately; this
is not a complete clean-install procedure. Eleven pending payment migrations are the
current development inventory, not a hardcoded command to migrate selected filenames.
Use the matching built backend's migration history, and back up before any schema change.

Visit the configured HTTPS hostnames directly. App/DB/Redis ports are not published by
the full stack; only the proxy exposes 80/443. Dashboard production cookies are Secure,
HttpOnly, SameSite=Lax with embedded preview/diagnostics false. Caddy overwrites forwarded
host/proto headers. Inspect auth without sharing tokens; no production login bypass.

### Verify before admitting customers

Liveness alone is insufficient. Verify correct merchant branding/data/channel/market,
persisted staff login and logout, unauthorized rejection, guest cart behavior, taxes,
shipping/stock, bilingual RTL/mobile, blog permissions, real media persistence/CDN,
restart behavior, logs/alerts, scheduled backup and isolated restore. Accept real email
and legal/fiscal requirements separately; an order summary is not a ZATCA/tax invoice.

Payment work has its own blockers: [slice review](PAYMENT-SLICE-REVIEW.md),
[writer audit](CHECKOUT-WRITER-AUDIT.md), [integration contract](PAYMENT-INTEGRATIONS.md)
and [recovery draft](CHECKOUT-RECOVERY-RUNBOOK.md). Internal/background/plugin writes
are not universally fenced by HTTP middleware. Never run seed/provision/reprice scripts
against a live checkout installation. Native financial mutations on frozen orders are
intentionally restricted pending approved operation-specific workflows. Do not open
checkout or describe the platform as launch-ready while these blockers remain.

## 4. Operations, backup and upgrades

```sh
sh scripts/compose.sh logs -f --tail=100  # Ctrl+C only stops following logs
sh scripts/compose.sh stop              # Retains volumes; plan customer downtime
sh scripts/compose.sh up -d             # Only for already provisioned/migrated images
```

Never run `down -v`, `volume prune`, `system prune --volumes` or destructive reseeding
on a merchant installation. A named volume/Redis AOF is not an off-host backup or an
exactly-once financial ledger. Back up PostgreSQL, media objects and secure deployment/
secret/certificate configuration; encrypt and restrict backups and rehearse restoration.
No unattended backup or automatic retention job is included by this guide.

Upgrade under a maintenance window: back up and verify restore, build reviewed matched
images, stop all writers, apply compatible reviewed migrations, start matching versions,
verify, then reopen traffic. Do not mix old and new backend gate/lock/schema code. Keep
the project name stable: changing it chooses new volumes and can look like lost data.
Old-image rollback requires schema compatibility; if incompatible use the approved
restore/forward-fix plan, not an improvised financial down-migration. Do not scale replicas
or split background workers until concurrency/locking and operational acceptance pass.

A later [disposable local restore rehearsal](LOCAL-RESTORE-REHEARSAL.md) now demonstrates same-binary cold PostgreSQL/media/private-keyring restoration, preservation upgrade and database restart. It does not supply an unattended backup service, authorize target changes or accept target/off-host/Redis/worker/in-flight replay recovery. Never copy an active PostgreSQL data directory or use a physical backup across incompatible binaries.

## 5. What has and has not been validated

Development source checks/typechecks/builds and static YAML checks have been performed
at the recorded checkpoints. No deployment, production migration, provider purchase,
Docker image build/runtime, Compose execution, Caddy TLS execution, real S3/CDN test,
restore drill or production acceptance was performed while writing this guide. Server-side
tests/approvals remain deferred to deployment unless needed for development continuity.
The earlier Arena embedded-login issue remains deferred, not solved by this document.

**Next immediate steps:** finish the enforceable native payment/quote/inventory boundary,
merchant-owned connection/activation controls and isolated simulated journey. Do not
request staging as a substitute for incomplete engineering. Turkish merchant UI is now
a planned requirement; see [localization checklist](MERCHANT-TURKISH-LOCALIZATION.md).
**Untested / needs your action:** no action now; at a scheduled deployment we will request
only the specific host/domain/storage/merchant-provider access and approvals required,
through secure deployment channels—not secrets pasted into chat.

Payment development closure and the single pending acceptance checklist: [M5 staging handoff](M5-STAGING-ACCEPTANCE.md).


## Optional merchant password reset and verification email

Brevo + Cloudflare setup and acceptance: [merchant auth email](MERCHANT-AUTH-EMAIL.md).
Off by default; includes two separate unapplied merchantSecurity migrations in addition
to the thirteen payment-ledger migrations already noted. A general migration command may
include both: review the entire plan before any execution. No actual DNS/email acceptance
is implied by the Compose configuration.

## Payment connection draft vault (development only)

[Connection draft setup/limitations](PAYMENT-CONNECTION-DRAFT.md) describes optional,
owner-only encrypted draft storage. Off by default; not consumed by checkout and never
activates NOWPayments. One separate gatewaySettings migration is unapplied in addition to
13 payment-ledger and 2 merchantSecurity migrations. Master keys stay outside DB/Git/chat;
no current user provisioning/deployment action is requested for this unfinished M5 slice.

## Private background report migration and operations

The bounded [private report job slice](PRIVATE-REPORT-JOBS.md) adds `Migration20261209000100`. Apply it through normal backed-up additive migrations before starting the matching backend/scheduler, without reseeding. No merchant migration has been applied by the disposable tests. Reports store private `bytea` output in PostgreSQL (8 MiB maximum, 10 accepted jobs/24h installation budget); account for WAL/backup/disk usage. The minute scheduler generates one job and clears expired content; download expiry still rejects access if cleanup is delayed. Preserve append-only audit and populated rollback protection. Backup retention may outlive active-file expiry and needs its own privacy policy. Validate target memory/load, worker startup/restarts, cleanup and restored-copy no-replay behavior before deployment acceptance.

**Staging exception:** persistent local media is now explicitly supported; see
[LOCAL-MEDIA-STAGING.md](LOCAL-MEDIA-STAGING.md) instead of the external-S3
prerequisites below when using this mode.
